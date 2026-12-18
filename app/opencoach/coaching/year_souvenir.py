"""Souvenir de l'année envoyé par e-mail : le contenu, écran après écran.

Fonctions pures : à partir du bilan de l'année, elles rendent l'objet, le
texte simple, la page HTML et ses images. La mise en page est en tableaux, la
seule que toutes les messageries affichent. Règles déterministes, aucun appel
à un modèle de langage.
"""

from __future__ import annotations

import re
from dataclasses import dataclass
from datetime import date
from html import escape as _escape

from opencoach.coaching.monthly_summary import MONTH_NAMES
from opencoach.coaching.relief_image import relief_png
from opencoach.coaching.season_review import SeasonReview, format_hours, format_number

_MONT_BLANC_M = 4806
_EIFFEL_M = 330
_MAX_RACES = 8
_GRID_COLUMNS = 13

_NIGHT = "#141a2b"
_PALE = "#a9bcff"
_SOFT = "#c3cce4"
_FONT = "-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Helvetica,Arial,sans-serif"
# Semaine sans sortie, puis de la plus légère à la plus grosse.
_LEVELS = ("#2b3040", "#2f4179", "#4460b4", "#5b83ff", "#a9bcff")


@dataclass(frozen=True, slots=True)
class Souvenir:
    subject: str
    text: str
    html: str
    # Nom (repris dans la page par ``cid:``) → image PNG.
    images: dict[str, bytes]


@dataclass(frozen=True, slots=True)
class _Slide:
    kicker: str
    number: str
    unit: str
    text: str
    # Bloc HTML sous le texte, déjà sûr.
    extra: str = ""
    lines: tuple[str, ...] = ()


def escape(text: str) -> str:
    """Texte sûr, avec les espaces insécables du français (un nombre ne se coupe pas)."""

    return re.sub(r"(?<=\d) (?=\d|km|m\b|h\b|%|fois|semaines)|(?<=«) | (?=[»:?!])", "\u00a0", _escape(text))


def climb_comparison(elevation_gain_m: float) -> str:
    """Le dénivelé de l'année, ramené à un sommet que tout le monde connaît."""

    for height, name in ((_MONT_BLANC_M, "le mont Blanc depuis la mer"), (_EIFFEL_M, "la tour Eiffel")):
        times = elevation_gain_m / height
        if times >= 1:
            count = f"{times:.1f}".replace(".", ",").removesuffix(",0") if times < 10 else format_number(times)
            return f"C'est {count} fois {name}."
    return ""


def _day(day: date) -> str:
    return f"{'1er' if day.day == 1 else day.day} {MONTH_NAMES[day.month - 1]}"


def _of(month: str) -> str:
    return f"d'{month}" if month[0] in "ao" else f"de {month}"


def _period(start: date, end: date, year: int) -> str:
    first = MONTH_NAMES[max(start, date(year, 1, 1)).month - 1]
    last = MONTH_NAMES[end.month - 1]
    return f"en {first}" if first == last else f"{_of(first)} à {last}"


def weekly_relief(review: SeasonReview) -> list[float]:
    """Kilomètres par semaine, adoucis par leurs voisines (comme dans l'application)."""

    values = [week.distance_km for week in review.weeks if week.distance_km is not None]
    return [
        ((values[index - 1] if index else value) + 2 * value + (values[index + 1] if index + 1 < len(values) else value)) / 4
        for index, value in enumerate(values)
    ]


def _flags(review: SeasonReview) -> tuple[float, ...]:
    days = [race.day for race in review.races] or [record.day for record in review.records]
    shares: list[float] = []
    for day in sorted(days):
        share = (day - date(review.year, 1, 1)).days / 365
        if len(shares) < 6 and all(abs(share - other) > 0.03 for other in shares):
            shares.append(share)
    return tuple(shares)


def _image(name: str, alt: str) -> str:
    return (
        f'<img src="cid:{name}" width="480" alt="{escape(alt)}" '
        'style="display:block;width:100%;height:auto;border:0;border-radius:0 0 20px 20px">'
    )


def _grid(review: SeasonReview) -> str:
    values = [week.distance_km for week in review.weeks]
    active = sorted(value for value in values if value)
    usual = active[len(active) // 2] if active else 1.0
    cells = []
    for value in values:
        if value is None:
            color = "#1d2438"
        else:
            ratio = value / usual
            level = 0 if value <= 0 else 1 if ratio < 0.6 else 2 if ratio < 1 else 3 if ratio < 1.5 else 4
            color = _LEVELS[level]
        cells.append(f'<td width="7%" height="22" bgcolor="{color}" style="border-radius:5px;font-size:0;line-height:0">&nbsp;</td>')
    rows = "".join(
        f"<tr>{''.join(cells[start:start + _GRID_COLUMNS])}</tr>" for start in range(0, len(cells), _GRID_COLUMNS)
    )
    return f'<table role="presentation" width="100%" cellpadding="0" cellspacing="4" style="margin-top:18px">{rows}</table>'


def _rows(items: list[tuple[str, str, str]]) -> str:
    """Lignes « nom, précision, valeur »."""

    return (
        '<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="margin-top:14px">'
        + "".join(
            '<tr><td style="padding:11px 12px 11px 0;border-top:1px solid #2b3450;font-size:16px;line-height:1.35;'
            f'color:#ffffff"><b>{escape(name)}</b>'
            + (f'<br><span style="font-size:14px;color:{_SOFT}">{escape(detail)}</span>' if detail else "")
            + '</td><td align="right" style="padding:11px 0;border-top:1px solid #2b3450;font-size:16px;'
            f'font-weight:700;color:#ffffff;white-space:nowrap">{escape(value)}</td></tr>'
            for name, detail, value in items
        )
        + "</table>"
    )


def _distance_text(review: SeasonReview) -> str:
    parts = []
    if review.previous and review.previous.distance_km > 0:
        change = round((review.totals.distance_km / review.previous.distance_km - 1) * 100)
        when = " à la même date" if review.in_progress else ""
        parts.append(
            f"Autant qu'en {review.year - 1}{when}." if change == 0
            else f"{abs(change)} % de {'plus' if change > 0 else 'moins'} qu'en {review.year - 1}{when}."
        )
    best = max(review.months, key=lambda month: month.distance_km)
    parts.append(f"Ton plus gros mois : {best.label}, avec {format_number(best.distance_km)} km.")
    return " ".join(parts)


def _race_slide(review: SeasonReview) -> _Slide:
    count = len(review.races)
    items = []
    for race in sorted(review.races, key=lambda item: item.day)[-_MAX_RACES:]:
        detail = [_day(race.day)]
        if race.distance_km:
            detail.append(f"{format_number(race.distance_km)} km")
        if race.elevation_gain_m:
            detail.append(f"{format_number(race.elevation_gain_m)} m D+")
        result = "DNF" if race.status == "abandoned" else format_hours(race.time_minutes) if race.time_minutes else ""
        items.append((race.name, " · ".join(detail), result))
    return _Slide(
        "Un dossard sur le dos",
        str(count),
        "courses" if count > 1 else "course",
        "Tous ces départs, c'est toi.",
        _rows(items),
        tuple(" — ".join(part for part in item if part) for item in items),
    )


def _sport_slide(review: SeasonReview) -> _Slide | None:
    total = sum(sport.minutes for sport in review.sports)
    if total < 60:
        return None
    items = [
        (sport.label, "", f"{format_number(sport.minutes / 60)} h" if sport.minutes >= 60 else f"{round(sport.minutes)} min")
        for sport in review.sports
    ]
    return _Slide(
        "Tous sports confondus", format_number(total / 60), "heures", "Du temps pris pour toi.", _rows(items),
        tuple(f"{name} : {value}" for name, _, value in items),
    )


def build_souvenir(
    review: SeasonReview,
    *,
    first_name: str = "",
    longest_profile: list[float] | None = None,
) -> Souvenir:
    """E-mail complet d'une année avec au moins une sortie."""

    totals, year = review.totals, review.year
    images = {
        "relief": relief_png(
            weekly_relief(review),
            until=len([week for week in review.weeks if week.distance_km is not None]) / max(1, len(review.weeks)),
            flags=_flags(review),
        )
    }
    slides = [_Slide(
        "Tu as couru", format_number(totals.distance_km), "km", _distance_text(review),
        _image("relief", "Tes kilomètres, semaine par semaine"),
    )]
    if totals.elevation_gain_m >= 100:
        slides.append(_Slide(
            "Tu as grimpé", format_number(totals.elevation_gain_m), "m", climb_comparison(totals.elevation_gain_m)
        ))
    streak = review.longest_streak_weeks
    if streak > 1 and review.streak_start and review.streak_end:
        slides.append(_Slide(
            "Sans t'arrêter", str(streak), "semaines",
            f"d'affilée avec au moins une sortie, {_period(review.streak_start, review.streak_end, year)}.",
            _grid(review),
        ))
    if review.records:
        longest = review.records[0]
        value, _, unit = longest.value.rpartition(" ")
        extra = ""
        if longest_profile and len(longest_profile) > 1:
            images["profil"] = relief_png(longest_profile, height=240, minimum_span=40.0)
            extra = _image("profil", "Profil d'altitude de la sortie")
        slides.append(_Slide("Ta plus longue sortie", value, unit, f"{longest.name}, le {_day(longest.day)}.", extra))
    last = _race_slide(review) if review.races else _sport_slide(review)
    if last is not None:
        slides.append(last)

    greeting = f"Salut {first_name.strip()}," if first_name.strip() else "Salut,"
    intro = (
        f"Voici ton année {year}, telle que tu l'as courue." if not review.in_progress
        else f"Voici ton année {year}, à ce jour."
    )
    ending = "" if review.in_progress else f"Bonne année {year + 1}, et à très vite sur les sentiers."
    return Souvenir(
        subject=f"Ton année {year} : {format_number(totals.distance_km)} km",
        text=_text(review, slides, greeting, intro, ending),
        html=_html(review, slides, greeting, intro, ending),
        images=images,
    )


def _text(review: SeasonReview, slides: list[_Slide], greeting: str, intro: str, ending: str) -> str:
    blocks = [greeting, intro]
    for slide in slides:
        blocks.append("\n".join([f"{slide.kicker} : {slide.number} {slide.unit}", slide.text, *(f"- {line}" for line in slide.lines)]).strip())
    blocks.append("\n".join([
        f"Et en {review.year + 1} ?", review.coach_word, *(f"- {item.title} : {item.text}" for item in review.advice)
    ]))
    if ending:
        blocks.append(ending)
    blocks.append("Tout ton bilan est dans OpenCoach, page « Bilan de l'année ».\n\nOpenCoach\n")
    return "\n\n".join(blocks)


def _card(inner: str, image: str = "") -> str:
    return (
        '<tr><td style="padding:0 0 14px">'
        f'<table role="presentation" width="100%" cellpadding="0" cellspacing="0" bgcolor="{_NIGHT}" '
        f'style="background:{_NIGHT};border-radius:20px"><tr><td style="padding:26px 24px {"10px" if image else "26px"};color:#ffffff">'
        f"{inner}</td></tr>" + (f'<tr><td style="font-size:0;line-height:0">{image}</td></tr>' if image else "") + "</table></td></tr>"
    )


def _html(review: SeasonReview, slides: list[_Slide], greeting: str, intro: str, ending: str) -> str:
    cards = []
    for slide in slides:
        is_image = slide.extra.startswith("<img")
        # Un grand nombre doit tenir sur une ligne d'un petit téléphone.
        size = 72 if len(slide.number) <= 5 else 56
        cards.append(_card(
            f'<div style="font-size:16px;font-weight:700;color:{_PALE}">{escape(slide.kicker)}</div>'
            f'<div style="padding:6px 0 0;font-size:{size}px;line-height:1.05;font-weight:800;letter-spacing:-3px;white-space:nowrap">'
            f'{escape(slide.number)}<span style="font-size:26px;letter-spacing:-0.5px;color:{_PALE}">&nbsp;{escape(slide.unit)}</span></div>'
            + (f'<div style="padding:10px 0 0;font-size:17px;line-height:1.45">{escape(slide.text)}</div>' if slide.text else "")
            + ("" if is_image else slide.extra),
            slide.extra if is_image else "",
        ))
    advice = "".join(
        f'<div style="padding:14px 0 0;font-size:16px;line-height:1.45"><b>{escape(item.title)}</b><br>'
        f'<span style="color:{_SOFT}">{escape(item.text)}</span></div>'
        for item in review.advice
    )
    cards.append(_card(
        f'<div style="font-size:16px;font-weight:700;color:{_PALE}">Et en {review.year + 1} ?</div>'
        f'<div style="padding:8px 0 0;font-size:20px;line-height:1.35;font-weight:700">{escape(review.coach_word)}</div>{advice}'
    ))
    closing = f'<div style="padding:0 0 10px;font-size:18px;font-weight:700;color:#101216">{escape(ending)}</div>' if ending else ""
    return (
        '<!DOCTYPE html><html lang="fr"><head><meta charset="utf-8">'
        '<meta name="viewport" content="width=device-width,initial-scale=1">'
        '<meta name="color-scheme" content="light"><meta name="supported-color-schemes" content="light">'
        f"<title>Ton année {review.year}</title></head>"
        f'<body style="margin:0;padding:0;background:#eef1f6;font-family:{_FONT}">'
        '<table role="presentation" width="100%" cellpadding="0" cellspacing="0" bgcolor="#eef1f6"><tr><td align="center" style="padding:26px 14px">'
        f'<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:480px;font-family:{_FONT}">'
        '<tr><td style="padding:0 6px 20px;color:#101216">'
        '<div style="font-size:15px;font-weight:700;color:#2b59ff">OpenCoach</div>'
        f'<div style="padding:8px 0 0;font-size:32px;line-height:1.1;font-weight:800;letter-spacing:-1px">Ton année {review.year}</div>'
        f'<div style="padding:10px 0 0;font-size:16px;line-height:1.5">{escape(greeting)}<br>{escape(intro)}</div></td></tr>'
        + "".join(cards)
        + f'<tr><td style="padding:8px 6px 0">{closing}<div style="font-size:14px;line-height:1.5;color:#565d6b">'
        "Tout ton bilan est dans OpenCoach, page «\u00a0Bilan de l'année\u00a0»."
        "</div></td></tr></table></td></tr></table></body></html>"
    )
