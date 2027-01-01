"""Matériel reconnu d'après la fiche publique d'un code-barres (règles pures).

Les bases publiques donnent un titre de vendeur (« HOKA Speedgoat 6 Men's Trail
Running Shoes Grey Size 8.5 ») : on en tire le type, la marque, le modèle, la
catégorie et la taille quand elle est sûre. L'athlète relit toujours avant d'ajouter.
"""

from __future__ import annotations

import re
import unicodedata
from dataclasses import dataclass


@dataclass(frozen=True, slots=True)
class ProductGuess:
    """``type`` : shoe, bike, watch, gear, ou ``None`` quand la fiche ne permet pas de le dire."""

    type: str | None
    brand: str | None
    name: str
    category: str | None
    size: str | None


def _plain(text: str) -> str:
    text = unicodedata.normalize("NFD", text.replace("’", "'")).lower()
    return "".join(char for char in text if not unicodedata.combining(char))


# Catégorie du catalogue (`gear_catalog`) → mots qui la trahissent ; la première trouvée gagne.
_GEAR_WORDS: tuple[tuple[str, str], ...] = (
    ("headlamp", r"head ?lamps?|headlights?|lampes? frontales?|frontale"),
    ("poles", r"(trekking|hiking|running|trail) poles?|batons?|poles"),
    ("flasks", r"(soft )?flasks?|flasques?|water bottles?|bidons?|hydration bladder|reservoir|poche a eau|canteens?"),
    ("hydration_vest", r"hydration (vest|pack)|running vest|race vest|gilet|sac (a dos|d'hydratation|de trail)|backpack|vest"),
    ("waterproof_pants", r"(waterproof|rain) (over)?(pants|trousers)|surpantalon"),
    ("waterproof_jacket", r"(waterproof|rain) jacket|rain ?coat|veste (impermeable|de pluie)|gore-?tex jacket"),
    ("warm_layer", r"fleece|polaire|down jacket|doudoune|mid ?layer|hoodie"),
    ("jacket", r"jacket|wind ?breaker|veste|coupe-?vent"),
    ("gloves_hat", r"gloves?|mittens?|gants?|moufles?|beanie|bonnet"),
    ("cap_sunglasses", r"sunglasses|lunettes|running cap|casquette|visor|cap"),
    ("socks", r"socks?|chaussettes?"),
    ("tights", r"tights|leggings?|collants?"),
    ("shorts", r"shorts?|cuissards?|bib shorts?"),
    ("underwear", r"(sports )?bra|brassiere|boxers?|underwear"),
    ("tshirt", r"t-?shirts?|tee|singlet|jersey|maillot|tank top|debardeur"),
    ("gaiters", r"gaiters?|guetres?"),
    ("microspikes", r"micro ?spikes|crampons?|chaines antiderapantes"),
    ("survival_blanket", r"(survival|emergency|space) blanket|couverture de survie"),
    ("first_aid", r"first[- ]aid|trousse de secours"),
    ("whistle", r"whistle|sifflet"),
    ("race_belt", r"race belt|porte-?dossard"),
    ("cup", r"(collapsible|folding|soft) cup|gobelet"),
    ("strength_band", r"resistance bands?|elastiques?|loop bands?"),
    ("kettlebell", r"kettlebells?"),
    ("dumbbell", r"dumbbells?|halteres?"),
    ("pullup_bar", r"pull-?up bar|barre de traction"),
    ("exercise_mat", r"(yoga|exercise|fitness) mat|tapis (de sol|de yoga)"),
)
_SHOE = re.compile(r"\b(shoes?|sneakers?|chaussures?|baskets?|trainers)\b")
_NOT_SHOE = re.compile(r"\b(laces?|lacets?|insoles?|semelles?|shoe (bag|cleaner|covers?))\b")
# Familles de trail dont le titre oublie souvent de le dire.
_TRAIL = re.compile(
    r"\b(trail|speedgoat|challenger|mafate|tecton|speedcross|sense ride|ultra glide|genesis|peregrine|"
    r"lone peak|cascadia|hierro|trabuco|xodus|bushido|akasha|ultra raptor|wildhorse|pegasus trail)\b"
)
_WATCH = re.compile(r"\b(smart ?watch(es)?|watch(es)?|montres?|forerunner|fenix|vertix|apex pro|pace pro)\b")
_NOT_WATCH = re.compile(r"\b(straps?|bands?|bracelets?|charger|chargeur|cables?|screen protector|protection)\b")
_BIKE = re.compile(r"\b(bicycles?|(road|gravel|mountain|electric) bikes?|velos? (de route|gravel|electrique)|vtt)\b")
_NOT_BIKE = re.compile(r"\b(lights?|lumiere|helmet|casque|pump|pompe|radar|lock|antivol|tires?|pneus?|bag|sacoche|trainer)\b")

# Ce qui suit le nom du modèle dans un titre de vendeur.
_AFTER_MODEL = re.compile(
    r"\s*(,|;|\||:|\(|\[| - | – |\bsize\b|\btaille\b|\bpointure\b|\b(EU|US|UK)\s?\d|"
    r"\b(trail |road |cross )?(running )?(shoes?|sneakers?|trainers)\b|\brunning\b|\bgps\b|\bsmart ?watch\b|\bwatch\b|"
    r"\bhead ?lamp\b|\b(trekking|hiking|running) poles?\b)",
    re.IGNORECASE,
)
_GENDER = re.compile(
    r"\b(wo)?men['’]?s?['’]?\b|\b(unisex|homme|femme|mixte|adult|mens|womens)\b|^\s*(chaussures?|shoes?|baskets?|montre)\b( de (trail|running|course))?",
    re.IGNORECASE,
)


def _type_and_category(text: str) -> tuple[str | None, str | None]:
    if _SHOE.search(text) and not _NOT_SHOE.search(text):
        return "shoe", "trail" if _TRAIL.search(text) else "road"
    if _BIKE.search(text) and not _NOT_BIKE.search(text):
        if "gravel" in text:
            return "bike", "gravel"
        return "bike", "mtb" if re.search(r"\b(mountain|vtt)\b", text) else "road"
    for category, words in _GEAR_WORDS:
        if re.search(rf"\b(?:{words})\b", text):
            return "gear", category
    if _WATCH.search(text) and not _NOT_WATCH.search(text):
        return "watch", None
    return None, None


def _model(title: str, brand: str | None, *, shorten: bool) -> str:
    text = re.sub(r"\s+", " ", title).strip()
    if brand:
        text = re.sub(rf"(?<!\w){re.escape(brand)}(?!\w)", " ", text, flags=re.IGNORECASE)
    text = re.sub(r"\s+", " ", _GENDER.sub(" ", text)).strip(" -,:–")
    # Objet non reconnu : le titre entier aide l'athlète à choisir le type.
    cut = _AFTER_MODEL.search(text) if shorten else None
    short = text[: cut.start()].strip(" -,:–") if cut else text
    # Un titre qui commence par « Running… » ne laisse rien : on garde le titre entier, l'athlète raccourcit.
    return (short if len(short) >= 2 else text or title.strip())[:120]


def _size(kind: str | None, size: str, title: str) -> str | None:
    """Taille seulement quand son système est sûr : « 8.5 » seul peut être US, UK ou enfant."""

    size = size.strip()
    if kind == "shoe":
        explicit = re.search(r"\b(EU|US|UK)\s?(\d{1,2}(?:[.,]\d)?)\b|\b(\d{1,2}(?:[.,]\d)?)\s?(EU|US|UK)\b", f"{size} {title}", re.IGNORECASE)
        if explicit:
            system = (explicit[1] or explicit[4]).upper()
            number = (explicit[2] or explicit[3]).replace(".", ",")
            return number if system == "EU" else f"{system} {number}"
        number = re.match(r"(\d{1,2}(?:\.\d)?)\b", size)
        if number and 34 <= float(number[1]) <= 52:
            return number[1].replace(".", ",")
        # Largeur à l'américaine (« 8.5 Medium (D) »).
        if number and re.search(r"\((?:2?A|B|D|2?E|4E)\)|\b(medium|wide|narrow)\b", size, re.IGNORECASE):
            return f"US {number[1].replace('.', ',')}"
        return None
    if kind == "gear" and re.fullmatch(r"(?:XXS|XS|S|M|L|XL|XXL|3XL)(?:/(?:S|M|L|XL))?", size, re.IGNORECASE):
        return size.upper()
    return None


def guess_product(*, title: str, brand: str | None = None, category: str = "", size: str = "") -> ProductGuess | None:
    """Champs du formulaire d'après une fiche publique ; ``None`` sans titre."""

    title = re.sub(r"\s+", " ", title or "").strip()
    if not title:
        return None
    brand = (brand or "").split(",")[0].strip()[:80] or None
    # Le titre d'abord ; la catégorie de la base (parfois fausse) seulement s'il ne dit rien.
    kind, kind_category = _type_and_category(_plain(title))
    if kind is None:
        kind, kind_category = _type_and_category(_plain(category.replace("-", " ")))
        if kind == "shoe" and _TRAIL.search(_plain(title)):
            kind_category = "trail"
    return ProductGuess(
        type=kind, brand=brand, name=_model(title, brand, shorten=kind is not None), category=kind_category, size=_size(kind, size or "", title),
    )
