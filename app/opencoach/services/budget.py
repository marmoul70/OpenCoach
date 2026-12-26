"""Budget sportif : éléments de l'athlète, dépenses et totaux par année."""

from __future__ import annotations

from collections import defaultdict
from collections.abc import Iterable
from dataclasses import dataclass, field
from datetime import date, datetime, timezone
from uuid import UUID, uuid4

from sqlalchemy import select
from sqlalchemy.orm import Session

from opencoach.database.models import (
    AthleteGear,
    Bike,
    BudgetEntry,
    NutritionProduct,
    Race,
    Shoe,
    Watch,
)
from opencoach.equipment.gear_catalog import (
    CLOTHING_CATEGORIES,
    GEAR_CATEGORIES,
    STRENGTH_CATEGORIES,
    strength_load_fields,
)
from opencoach.planning.race_nutrition import PRODUCT_KINDS
from opencoach.services.nutrition_expiry import expiry_status

CATEGORIES: dict[str, str] = {
    "shoes": "Chaussures",
    "bikes": "Vélos",
    "watches": "Montres",
    "clothing": "Habillement",
    "accessories": "Accessoires",
    "strength": "Renfo",
    "races": "Courses",
    "nutrition": "Nutrition",
    "other": "Autres",
}
_SHOE_CATEGORIES = frozenset({"road", "trail", "mixed"})
_BIKE_CATEGORIES = frozenset({"road", "gravel", "mtb", "indoor"})
# En dessous, le coût au kilomètre d'une paire ne veut rien dire.
COST_PER_KM_MINIMUM = 50


class BudgetError(ValueError):
    """Demande impossible (élément inconnu, champ manquant)."""


@dataclass(slots=True)
class BudgetItem:
    kind: str
    ref_id: str | None
    category: str
    name: str
    detail: str | None = None
    active: bool = True
    deleted: bool = False
    distance_km: float | None = None
    # Course : date retenue quand l'achat n'est pas daté.
    event_date: date | None = None
    # Nutrition : portions par emballage, proposées pour un nouvel achat.
    pack_servings: float | None = None
    entries: list[BudgetEntry] = field(default_factory=list)

    @property
    def total_cents(self) -> int:
        return sum(entry.amount_cents or 0 for entry in self.entries)

    @property
    def cost_per_km(self) -> float | None:
        if (
            self.kind != "shoe"
            or not self.total_cents
            or not self.distance_km
            or self.distance_km < COST_PER_KM_MINIMUM
        ):
            return None
        return round(self.total_cents / 100 / self.distance_km, 2)


def _name(*parts: str | None) -> str:
    return " ".join(part for part in parts if part)


def gear_budget_category(gear_category: str) -> str:
    if gear_category in CLOTHING_CATEGORIES:
        return "clothing"
    return "strength" if gear_category in STRENGTH_CATEGORIES else "accessories"


def load_items(db: Session, athlete_profile_id: UUID) -> dict[tuple[str, str], BudgetItem]:
    """Tout ce que possède l'athlète, et ses courses."""

    def rows(model):
        return db.scalars(select(model).where(model.athlete_profile_id == athlete_profile_id))

    items: list[BudgetItem] = []
    for shoe in rows(Shoe):
        items.append(BudgetItem(
            "shoe", str(shoe.id), "shoes", _name(shoe.brand, shoe.model),
            detail=f"{round(shoe.distance_km or 0)} km", active=shoe.active,
            distance_km=shoe.distance_km,
        ))
    for bike in rows(Bike):
        items.append(BudgetItem(
            "bike", str(bike.id), "bikes", _name(bike.brand, bike.model),
            detail=f"{round(bike.distance_km or 0)} km", active=bike.active,
        ))
    for watch in rows(Watch):
        items.append(BudgetItem(
            "watch", str(watch.id), "watches", _name(watch.brand, watch.model), active=watch.active,
        ))
    for gear in rows(AthleteGear):
        items.append(BudgetItem(
            "gear", str(gear.id), gear_budget_category(gear.category), _name(gear.brand, gear.name),
            detail=GEAR_CATEGORIES.get(gear.category), active=gear.active,
        ))
    for product in rows(NutritionProduct):
        items.append(BudgetItem(
            "nutrition", str(product.id), "nutrition", _name(product.brand, product.name),
            detail=PRODUCT_KINDS.get(product.kind), active=product.active,
            pack_servings=product.servings_per_pack,
        ))
    for race in rows(Race):
        items.append(BudgetItem(
            "race", str(race.id), "races", race.name, event_date=race.date,
            active=race.status == "planned",
        ))
    return {(item.kind, item.ref_id): item for item in items}


def effective_date(entry: BudgetEntry, item: BudgetItem) -> date | None:
    return entry.purchased_on or item.event_date


def load_budget(db: Session, athlete_profile_id: UUID) -> list[BudgetItem]:
    """Éléments avec leurs dépenses, y compris celles d'éléments supprimés."""

    items = load_items(db, athlete_profile_id)
    extra: dict[tuple[str, str], BudgetItem] = {}
    entries = db.scalars(
        select(BudgetEntry)
        .where(BudgetEntry.athlete_profile_id == athlete_profile_id)
        .order_by(BudgetEntry.purchased_on.desc(), BudgetEntry.created_at.desc())
    )
    for entry in entries:
        key = (entry.kind, entry.ref_id or "")
        item = items.get(key)
        if item is None:
            # Dépense libre (une par ligne) ou élément supprimé depuis.
            key = (entry.kind, entry.ref_id or str(entry.id))
            item = extra.setdefault(key, BudgetItem(
                entry.kind, entry.ref_id, entry.category, entry.label,
                deleted=entry.ref_id is not None,
                active=entry.ref_id is None,
            ))
        item.entries.append(entry)
    return [*items.values(), *extra.values()]


def year_totals(items: Iterable[BudgetItem], today: date) -> list[dict]:
    """Total et répartition par catégorie, une ligne par année sans trou."""

    totals: dict[int, dict[str, int]] = defaultdict(lambda: defaultdict(int))
    for item in items:
        for entry in item.entries:
            day = effective_date(entry, item)
            if entry.amount_cents and day is not None:
                totals[day.year][item.category] += entry.amount_cents
    years = range(min([*totals, today.year]), max([*totals, today.year]) + 1)
    return [
        {
            "year": year,
            "total_eur": sum(totals[year].values()) / 100,
            # Année en cours : mois entamés seulement.
            "monthly_eur": round(
                sum(totals[year].values()) / 100
                / (today.month if year == today.year else 12),
                2,
            ),
            "categories": {
                key: cents / 100 for key, cents in totals[year].items()
            },
        }
        for year in years
    ]


def undated_total(items: Iterable[BudgetItem]) -> float:
    return sum(
        entry.amount_cents or 0
        for item in items
        for entry in item.entries
        if effective_date(entry, item) is None
    ) / 100


def expiring_entries(items: Iterable[BudgetItem], today: date) -> list[dict]:
    """Lots de nutrition périmés ou qui le seront sous 30 jours."""

    result = []
    for item in items:
        if item.kind != "nutrition" or item.deleted:
            continue
        for entry in item.entries:
            status = None if entry.finished else expiry_status(entry.expires_on, today)
            if status is not None:
                result.append({
                    "entry_id": str(entry.id),
                    "ref_id": item.ref_id,
                    "name": item.name,
                    "expires_on": entry.expires_on.isoformat(),
                    "days_left": (entry.expires_on - today).days,
                    "status": status,
                })
    return sorted(result, key=lambda row: row["expires_on"])


def create_item(
    db: Session,
    athlete_profile_id: UUID,
    kind: str,
    fields: dict,
) -> str:
    """Crée l'élément au bon endroit (Matériel, Nutrition) ; renvoie son id.

    Une course a trop de réglages pour être créée ici : elle se choisit
    dans la liste. Ne committe pas.
    """

    name = (fields.get("name") or "").strip()
    brand = (fields.get("brand") or "").strip() or None
    if not name:
        raise BudgetError("Le nom est obligatoire.")
    common = {"athlete_profile_id": athlete_profile_id, "brand": brand, "active": True}

    category = fields.get("category")
    if kind == "shoe":
        if category not in _SHOE_CATEGORIES:
            raise BudgetError("Type de chaussure inconnu.")
        record = Shoe(
            id=str(uuid4()), model=name, category=category,
            # Paire neuve : les prochaines sorties s'y ajoutent.
            mileage_reference_at=datetime.now(timezone.utc).replace(tzinfo=None),
            **common,
        )
    elif kind == "bike":
        if category not in _BIKE_CATEGORIES:
            raise BudgetError("Type de vélo inconnu.")
        record = Bike(id=str(uuid4()), model=name, category=category, **common)
    elif kind == "watch":
        record = Watch(id=str(uuid4()), model=name, **common)
    elif kind == "gear":
        if category not in GEAR_CATEGORIES:
            raise BudgetError("Catégorie de matériel inconnue.")
        record = AthleteGear(
            name=name, category=category,
            **strength_load_fields(category, fields.get("load_kg"), fields.get("band_level")), **common,
        )
    elif kind == "nutrition":
        if category not in PRODUCT_KINDS:
            raise BudgetError("Type de produit inconnu.")
        if not fields.get("carbohydrates_g"):
            raise BudgetError("Indique les glucides par portion.")
        record = NutritionProduct(
            name=name, kind=category,
            carbohydrates_g=fields["carbohydrates_g"], **common,
        )
    else:
        raise BudgetError("Choisis un élément existant.")
    db.add(record)
    db.flush()
    return str(record.id)
