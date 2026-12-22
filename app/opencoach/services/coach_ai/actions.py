"""Actions que CoachIA peut proposer, toujours confirmées par l'athlète.

CoachIA ne choisit jamais une date ni une séance lui-même : OpenCoach calcule
d'abord, avec ses propres règles, les choix permis pour chaque séance des
prochains jours (déplacer, inverser ou annuler : ``session_change`` en mode
« plan » ; changer la séance : ``session_swap`` ; associer ou retirer un parcours
déjà enregistré, pour une course dehors), ou le ressenti du jour (deux notes de
1 à 5, malade, pas dispo). Chaque choix reçoit un code ;
CoachIA ne peut que citer un code de cette liste. Le serveur écarte tout code
inconnu, et l'athlète applique ou refuse chaque carte. L'application repasse
par les routes habituelles, qui recalculent tout avant d'écrire.

Rappels datés : seule exception au catalogue fermé, puisque la date et le titre
viennent de ce que l'athlète a dit. CoachIA écrit ``[[rappel:…]]`` ; le serveur
vérifie le format, un moment à venir et le numéro d'un rappel existant, puis la
page des rappels revérifie tout à l'application.
"""

from __future__ import annotations

import hashlib
import logging
import re
from collections.abc import Callable, Sequence
from dataclasses import asdict, dataclass, field
from datetime import date, datetime, time, timedelta

from opencoach.models import TrainingSession
from opencoach.services.session_swap import main_summary

logger = logging.getLogger(__name__)

HORIZON_DAYS = 6
MAX_SESSIONS = 7
MAX_CHANGES_PER_SESSION = 4
MAX_SWAPS_PER_SESSION = 3
MAX_PROPOSALS_PER_ANSWER = 3
MAX_ROUTES = 8
MAX_REMINDERS = 10
REMINDER_TITLE_MAX = 120

# Séances où un parcours a un sens (même règle que la page d'une séance).
OUTDOOR_RUNS = frozenset({"Run", "TrailRun", "Trail", "Course extérieure"})

_CHECKIN_CODE = re.compile(r"R([1-5])([1-5])(M?)(I?)")
_ROUTE_CODE = re.compile(r"P(\d{1,2})-(\d{1,2})")
_UNROUTE_CODE = re.compile(r"X(\d{1,2})")

# Écrit par CoachIA, seul sur sa ligne : [[action:D1-2]].
MARKER = re.compile(r"\[\[\s*action\s*:\s*([A-Za-z0-9-]{1,12})\s*\]\]")
# Rappel : [[rappel:nouveau|2027-02-07|09:00|Titre]], [[rappel:2|…]] ou [[rappel:2|supprimer]].
REMINDER_MARKER = re.compile(r"\[\[\s*rappel\s*:\s*([^\[\]\n]{1,200})\]\]")
_ANY_MARKER = re.compile(f"{MARKER.pattern}|{REMINDER_MARKER.pattern}")
_TIME = re.compile(r"(\d{1,2})\s*[:hH]\s*(\d{2})?")

_DAYS = ("lundi", "mardi", "mercredi", "jeudi", "vendredi", "samedi", "dimanche")
_MONTHS = ("janv.", "févr.", "mars", "avr.", "mai", "juin", "juil.", "août", "sept.", "oct.", "nov.", "déc.")

PROMPT_RULES = """Tu ne modifies rien toi-même. Tu peux seulement proposer à l'athlète une à trois actions de la liste ci-dessous, et aucune autre :
- uniquement si l'athlète le demande, ou si sa forme justifie clairement de changer une séance ;
- écris le code de l'action seul sur sa ligne, exactement comme dans la liste, par exemple [[action:D1-1]] ;
- l'athlète verra une carte avec « Appliquer » ou « Non merci » : ne dis jamais que c'est fait, et n'invente ni code, ni date, ni séance, ni parcours (la date d'un rappel est celle que l'athlète t'a donnée) ;
- si rien dans la liste ne convient, dis-le simplement."""


def short_day(day: date) -> str:
    return f"{_DAYS[day.weekday()]} {day.day} {_MONTHS[day.month - 1]}"


@dataclass(frozen=True, slots=True)
class Proposal:
    """Une action précise, calculée par OpenCoach, que l'athlète peut appliquer."""

    id: str
    # "move", "exchange", "cancel", "swap", "route", "unroute", "checkin",
    # "reminder_new", "reminder_edit", "reminder_delete" ou "memory"
    kind: str
    label: str
    session_id: str = ""  # vide pour le ressenti du jour
    session_title: str = ""
    session_date: str = ""
    target_date: str | None = None
    swap_key: str | None = None
    warnings: tuple[str, ...] = ()
    route_id: str | None = None
    route_name: str | None = None
    # Ressenti : notes de 1 à 5 ; malade / pas dispo à True, ou None pour garder ce qui est noté.
    energy: int | None = None
    wellness: int | None = None
    illness: bool | None = None
    unavailable: bool | None = None
    # Rappel : identifiant du rappel modifié ou supprimé, puis les valeurs voulues.
    reminder_id: str | None = None
    reminder_title: str | None = None
    remind_on: str | None = None
    remind_at: str | None = None
    # Mémoire : la note proposée, à enregistrer si l'athlète la valide.
    memory_text: str | None = None

    def to_dict(self) -> dict:
        data = asdict(self)
        data["warnings"] = list(self.warnings)
        return data


@dataclass(frozen=True, slots=True)
class RouteChoice:
    """Parcours enregistré dans Navigation."""

    id: str
    name: str
    distance_km: float
    elevation_gain_m: float | None = None

    def describe(self) -> str:
        text = f"{self.distance_km:.1f} km".replace(".", ",")
        if self.elevation_gain_m:
            text += f", {round(self.elevation_gain_m)} m D+"
        return text


@dataclass(frozen=True, slots=True)
class ReminderChoice:
    """Rappel à venir de l'athlète."""

    id: str
    title: str
    remind_on: date
    remind_at: time


def reminder_moment(day: date, at: time, today: date) -> str:
    text = short_day(day)
    if day.year != today.year:
        text += f" {day.year}"
    return f"{text} à {at.strftime('%H:%M')}"


def _reminder_time(text: str) -> time | None:
    match = _TIME.fullmatch(text.strip())
    if match is None:
        return None
    hour, minute = int(match.group(1)), int(match.group(2) or 0)
    if hour > 23 or minute > 59:
        return None
    return time(hour, minute)


def _reminder_title(text: str) -> str | None:
    title = " ".join(text.split()).strip(" «»\"'")
    return title if 0 < len(title) <= REMINDER_TITLE_MAX else None


def _common(session: TrainingSession) -> dict:
    return {"session_id": str(session.id), "session_title": session.title, "session_date": session.date.isoformat()}


def checkin_label(energy: int, wellness: int, illness: bool, unavailable: bool) -> str:
    label = f"Noter ton ressenti du jour : énergie {energy}/5, bien-être {wellness}/5"
    if illness:
        label += ", malade"
    if unavailable:
        label += ", pas dispo"
    return label


@dataclass(slots=True)
class ActionCatalog:
    proposals: dict[str, Proposal] = field(default_factory=dict)
    lines: list[str] = field(default_factory=list)
    routes: list[RouteChoice] = field(default_factory=list)
    # Séances (numéro du catalogue) qui peuvent avoir un parcours, avec celui déjà associé.
    route_sessions: dict[int, tuple[TrainingSession, str | None]] = field(default_factory=dict)
    checkin_allowed: bool = False
    # Rappels : ceux à venir (numérotés à partir de 1) et l'heure de Paris du moment.
    reminders: list[ReminderChoice] = field(default_factory=list)
    reminders_allowed: bool = False
    now: datetime | None = None

    @property
    def has_actions(self) -> bool:
        return bool(self.proposals or self.route_sessions or self.checkin_allowed or self.reminders_allowed)

    def resolve_reminder(self, content: str) -> Proposal | None:
        """Proposition d'un rappel écrit par CoachIA, ou None si le format, la date ou le numéro ne va pas."""

        if not self.reminders_allowed or self.now is None:
            return None
        parts = [part.strip() for part in content.split("|")]
        ref = parts[0].lower()
        current = None
        if ref != "nouveau":
            if not ref.isdigit() or not 1 <= int(ref) <= len(self.reminders):
                return None
            current = self.reminders[int(ref) - 1]
        today = self.now.date()
        if current is not None and len(parts) == 2 and parts[1].lower() == "supprimer":
            return Proposal(
                id=f"Z{ref}", kind="reminder_delete",
                label=f"Supprimer le rappel « {current.title} » ({reminder_moment(current.remind_on, current.remind_at, today)})",
                reminder_id=current.id, reminder_title=current.title,
            )
        if len(parts) != 4:
            return None
        try:
            day = date.fromisoformat(parts[1])
        except ValueError:
            return None
        at = _reminder_time(parts[2])
        title = _reminder_title(parts[3])
        if at is None or title is None or datetime.combine(day, at) <= self.now.replace(tzinfo=None):
            return None
        moment = reminder_moment(day, at, today)
        values = {"reminder_title": title, "remind_on": day.isoformat(), "remind_at": at.strftime("%H:%M")}
        digest = hashlib.sha1(f"{title}|{day}|{at}".encode()).hexdigest()[:6]
        if current is None:
            return Proposal(id=f"N{digest}", kind="reminder_new", label=f"Créer le rappel « {title} » le {moment}", **values)
        if (title, day, at) == (current.title, current.remind_on, current.remind_at):
            return None
        label = f"Changer le rappel « {current.title} »"
        label += f" : « {title} » le {moment}" if title != current.title else f" : le {moment}"
        return Proposal(id=f"E{ref}{digest}", kind="reminder_edit", label=label, reminder_id=current.id, **values)

    def resolve(self, code: str) -> Proposal | None:
        """Proposition d'un code, ou None s'il ne correspond à aucun choix permis."""

        if code in self.proposals:
            return self.proposals[code]
        if self.checkin_allowed and (match := _CHECKIN_CODE.fullmatch(code)):
            energy, wellness = int(match.group(1)), int(match.group(2))
            illness, unavailable = bool(match.group(3)), bool(match.group(4))
            return Proposal(
                id=code, kind="checkin", label=checkin_label(energy, wellness, illness, unavailable),
                energy=energy, wellness=wellness, illness=illness or None, unavailable=unavailable or None,
            )
        if match := _ROUTE_CODE.fullmatch(code):
            found = self.route_sessions.get(int(match.group(1)))
            number = int(match.group(2))
            if found is None or not 1 <= number <= len(self.routes):
                return None
            session, current = found
            route = self.routes[number - 1]
            if current == route.id:
                return None
            return Proposal(
                id=code, kind="route", label=f"Lui associer le parcours « {route.name} » ({route.describe()})",
                route_id=route.id, route_name=route.name, **_common(session),
            )
        if match := _UNROUTE_CODE.fullmatch(code):
            found = self.route_sessions.get(int(match.group(1)))
            if found is None or found[1] is None:
                return None
            return Proposal(id=code, kind="unroute", label="Retirer son parcours", **_common(found[0]))
        return None


def _session_heading(index: int, session: TrainingSession) -> str:
    duration = f" ({session.duration_minutes} min)" if session.duration_minutes else ""
    return f"Séance {index} — {short_day(session.date)} : {session.title}{duration}"


def _change_label(option) -> str:
    if option.kind == "exchange" and option.other is not None:
        return f"L'inverser avec « {option.other.title} » du {short_day(option.other.date)}"
    label = f"La déplacer au {short_day(option.date)}"
    if option.planned:
        label += " (avec " + ", ".join(f"« {item.title} »" for item in option.planned) + " déjà prévue ce jour-là)"
    return label


def _details(option) -> str:
    notes = []
    if option.score is not None:
        notes.append(f"placement {option.score} %")
    if option.recommended:
        notes.append("conseillé")
    text = f" ({', '.join(notes)})" if notes else ""
    if option.warnings:
        text += " — attention : " + " ; ".join(option.warnings)
    return text


def build_catalog(
    sessions: Sequence[TrainingSession],
    *,
    change_options: Callable[[TrainingSession], Sequence],
    swap_options: Callable[[TrainingSession], Sequence],
    routes: Sequence[RouteChoice] = (),
    current_routes: dict[str, str] | None = None,
    checkin: object | None = None,
    checkin_allowed: bool = False,
    reminders: Sequence[ReminderChoice] = (),
    now: datetime | None = None,
) -> ActionCatalog:
    """Choix permis pour chaque séance prévue, le ressenti du jour et les rappels, numérotés pour CoachIA.

    Les rappels ne sont proposés que si ``now`` (heure de Paris) est donné.
    """

    catalog = ActionCatalog(
        lines=["# Actions possibles"], routes=list(routes)[:MAX_ROUTES], checkin_allowed=checkin_allowed,
        reminders=list(reminders)[:MAX_REMINDERS], reminders_allowed=now is not None, now=now,
    )
    names = {route.id: route.name for route in catalog.routes}
    current_routes = current_routes or {}
    for index, session in enumerate(sessions[:MAX_SESSIONS], start=1):
        entries: list[tuple[Proposal, str]] = []
        common = _common(session)
        try:
            changes = list(change_options(session))
        except Exception:  # séance non modifiable (faite, passée…) : pas de proposition
            changes = []
        ranked = sorted(changes, key=lambda option: (not option.recommended, -(option.score or 0), option.date))
        for number, option in enumerate(ranked[:MAX_CHANGES_PER_SESSION], start=1):
            proposal = Proposal(
                id=f"D{index}-{number}",
                kind=option.kind,
                label=_change_label(option),
                target_date=option.date.isoformat(),
                warnings=tuple(option.warnings),
                **common,
            )
            entries.append((proposal, _details(option)))
        if changes:
            entries.append((Proposal(id=f"A{index}", kind="cancel", label="L'annuler", **common), ""))
        try:
            swaps = list(swap_options(session))
        except Exception:  # séance sans autre forme possible
            swaps = []
        for number, option in enumerate(swaps[:MAX_SWAPS_PER_SESSION], start=1):
            candidate = option.session
            duration = f" ({candidate.duration_minutes} min)" if candidate.duration_minutes else ""
            # Deux variantes portent souvent le même titre : le corps de la séance les distingue.
            summary = " ".join(main_summary(candidate).split())
            if len(summary) > 90:
                summary = summary[:89].rstrip() + "…"
            proposal = Proposal(
                id=f"S{index}-{number}",
                kind="swap",
                label=f"La remplacer par « {candidate.title} »{duration}" + (f" : {summary}" if summary else ""),
                swap_key=option.key,
                **common,
            )
            entries.append((proposal, ""))
        route_line = None
        if session.sport_type in OUTDOOR_RUNS:
            current = current_routes.get(str(session.id))
            if catalog.routes or current:
                catalog.route_sessions[index] = (session, current)
                route_line = (
                    f"  Parcours associé : « {names.get(current, 'un parcours')} » ([[action:X{index}]] pour le retirer)"
                    if current else "  Aucun parcours associé"
                )
        if not entries and route_line is None:
            continue
        catalog.lines.append(_session_heading(index, session))
        for proposal, details in entries:
            catalog.proposals[proposal.id] = proposal
            catalog.lines.append(f"  [[action:{proposal.id}]] {proposal.label}{details}")
        if route_line:
            catalog.lines.append(route_line)
    if catalog.route_sessions and catalog.routes:
        catalog.lines.append(
            "Parcours enregistrés (pour en associer un à une séance de course dehors : [[action:P<numéro de séance>-<numéro de parcours>]],"
            " par exemple [[action:P1-2]] ; seulement des parcours de cette liste) :"
        )
        catalog.lines.extend(
            f"  Parcours {number} : « {route.name} » — {route.describe()}" for number, route in enumerate(catalog.routes, start=1)
        )
    if checkin_allowed:
        if checkin is None:
            state = "pas encore noté aujourd'hui"
        else:
            state = "déjà noté aujourd'hui : " + checkin_label(
                checkin.energy_rating, checkin.pain_wellness_rating, checkin.illness, checkin.unavailable
            ).split(" : ", 1)[1]
        catalog.lines.extend([
            f"Ressenti du jour ({state}) : [[action:R<énergie><bien-être>]], deux notes de 1 (au plus mal) à 5 (au mieux) ;"
            " ajoute M si l'athlète est malade, I s'il n'est pas disponible pour s'entraîner aujourd'hui (exemple : [[action:R24M]]).",
            "  Seulement avec ce que l'athlète t'a dit lui-même de son état du jour : s'il manque une note, demande-la au lieu de la deviner."
            " Les zones de douleur se notent dans la page Ressenti.",
        ])
    if catalog.reminders_allowed:
        today = catalog.now.date()
        catalog.lines.append(
            "Rappels datés de l'athlète (une notification au jour et à l'heure dits) :"
            if catalog.reminders else "Rappels datés : aucun rappel à venir."
        )
        catalog.lines.extend(
            f"  Rappel {number} : « {item.title} » — {reminder_moment(item.remind_on, item.remind_at, today)}"
            for number, item in enumerate(catalog.reminders, start=1)
        )
        catalog.lines.extend([
            "  Créer : [[rappel:nouveau|AAAA-MM-JJ|HH:MM|titre court]] ; modifier : [[rappel:<numéro>|AAAA-MM-JJ|HH:MM|titre]]"
            " (recopie ce qui ne change pas) ; supprimer : [[rappel:<numéro>|supprimer]].",
            "  Seulement si l'athlète le demande, avec la date qu'il a donnée (heure de Paris, 09:00 s'il n'en dit pas) :"
            " si la date manque ou n'est pas claire, demande-la. Un rappel est toujours dans le futur.",
        ])
    return catalog


def upcoming_sessions(sessions: Sequence[TrainingSession], today: date) -> list[TrainingSession]:
    last = today + timedelta(days=HORIZON_DAYS)
    kept = [session for session in sessions if session.status == "planned" and today <= session.date <= last]
    return sorted(kept, key=lambda session: (session.date, session.title))[:MAX_SESSIONS]


def extract_proposals(text: str, catalog: ActionCatalog | None) -> tuple[str, list[Proposal]]:
    """Retire les codes du texte et garde les propositions connues, sans doublon."""

    found: list[Proposal] = []
    for match in _ANY_MARKER.finditer(text):
        code, reminder = match.group(1), match.group(2)
        if catalog is None:
            continue
        proposal = catalog.resolve(code) if code is not None else catalog.resolve_reminder(reminder)
        if proposal is None:
            logger.info("CoachIA : action inconnue ou invalide écartée (%s)", (code or "rappel")[:12])
            continue
        if all(item.id != proposal.id for item in found) and len(found) < MAX_PROPOSALS_PER_ANSWER:
            found.append(proposal)
    cleaned = _ANY_MARKER.sub("", text)
    cleaned = re.sub(r"[ \t]+\n", "\n", cleaned)
    cleaned = re.sub(r"\n{3,}", "\n\n", cleaned).strip()
    return cleaned, found


def history_note(proposals: list[dict]) -> str:
    """Rappel des cartes déjà montrées, pour que CoachIA sache ce qu'il a proposé."""

    states = {"applied": "appliquée", "declined": "refusée"}
    lines = []
    for item in proposals:
        state = states.get(item.get("state") or "", "pas encore choisie")
        target = f" pour « {item['session_title']} »" if item.get("session_title") else ""
        lines.append(f"(Proposition « {item.get('label')} »{target} : {state}.)")
    return "\n".join(lines)
