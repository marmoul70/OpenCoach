"""Briefing du jour : la décision du coach expliquée avec les chiffres.

Récupération (VFC, FC repos, sommeil comparés à la norme de
l'athlète), ressenti déclaré, puis consigne concrète pour chaque
séance du jour.

Règles déterministes, aucun appel à un modèle de langage.
"""

from __future__ import annotations

from opencoach.coaching.decision import FEELING_KEPT_MARK

from dataclasses import dataclass


@dataclass(frozen=True, slots=True)
class BriefingSignal:
    metric: str
    level: str
    current: float | None
    reference: float | None


@dataclass(frozen=True, slots=True)
class BriefingSession:
    title: str
    type: str
    status: str
    duration_minutes: int
    heart_rate_zone: str | None
    action: str
    reason: str


@dataclass(frozen=True, slots=True)
class BriefingCheckIn:
    energy_rating: int
    pain_rating: int
    illness: bool


_EASY_TYPES = frozenset(
    {"recovery", "aerobic_easy", "long_endurance", "aerobic_endurance", "pre_race_activation"}
)
_STRENGTH_TYPES = frozenset({"strength_lower_body", "strength_core"})
_IGNORED_TYPES = frozenset({"rest", "supplementary"})


@dataclass(frozen=True, slots=True)
class BriefingCorosRecovery:
    """Récupération du moment estimée par la montre (COROS ou autre)."""

    percent: int
    full_recovery_hours: float | None = None
    # « COROS », ou « de ta montre » pour un appareil lu par Intervals.
    source: str = "COROS"


def build_daily_briefing(
    *,
    signals: tuple[BriefingSignal, ...],
    data_age_days: int,
    sessions: tuple[BriefingSession, ...],
    checkin: BriefingCheckIn | None,
    coros_recovery: BriefingCorosRecovery | None = None,
    recovery_minimum: float = 70.0,
) -> tuple[str, ...]:
    absorbed = _load_absorbed(signals, coros_recovery, checkin, recovery_minimum)
    lines = [
        _recovery_line(signals, data_age_days, absorbed=absorbed),
        _coros_recovery_line(coros_recovery),
        _checkin_line(checkin),
    ]
    caution = _needs_caution(signals, checkin, absorbed=absorbed)
    planned = [s for s in sessions if s.type not in _IGNORED_TYPES]
    if not planned:
        lines.append(
            "Pas de séance prévue aujourd'hui : profite du repos, "
            "une marche ou de la mobilité suffisent."
        )
    for session in planned:
        lines.append(_session_line(session, caution, feels_good=_feels_good(checkin)))
    return tuple(line for line in lines if line)


# ----------------------------------------------------------------------
# Récupération
# ----------------------------------------------------------------------


def _load_absorbed(
    signals: tuple[BriefingSignal, ...],
    coros_recovery: BriefingCorosRecovery | None,
    checkin: BriefingCheckIn | None,
    recovery_minimum: float,
) -> bool:
    """Seule la charge est en alerte, et le corps dit qu'il l'encaisse.

    Une forme (CTL − ATL) très négative est voulue en bloc de travail ; tant
    que la nuit (VFC, FC de repos, sommeil), la montre et le ressenti vont
    bien, ce n'est pas de la « fatigue accumulée » à surveiller.
    """

    alerts = {s.metric for s in signals if s.level in {"warning", "critical"}}
    if alerts != {"training_load"}:
        return False
    if coros_recovery is not None and coros_recovery.percent < recovery_minimum:
        return False
    if checkin is not None and not _feels_good(checkin):
        return False
    return coros_recovery is not None or checkin is not None


def _recovery_line(
    signals: tuple[BriefingSignal, ...],
    data_age_days: int,
    *,
    absorbed: bool = False,
) -> str | None:
    by_metric = {signal.metric: signal for signal in signals}
    parts = []
    hrv = by_metric.get("hrv")
    if hrv and hrv.current is not None:
        # La VFC est jugée sur 7 jours : une nuit basse dans une semaine
        # normale ne doit pas sembler contredire le verdict.
        lone_low_night = (
            hrv.reference
            and hrv.level not in {"warning", "critical"}
            and hrv.current < 0.9 * hrv.reference
        )
        if lone_low_night:
            parts.append(
                f"VFC {round(hrv.current)} ms cette nuit (ta norme "
                f"{round(hrv.reference)}, moyenne de la semaine dans la norme)"
            )
        else:
            parts.append(
                f"VFC {round(hrv.current)} ms"
                + (f" (ta norme {round(hrv.reference)})" if hrv.reference else "")
            )
    resting = by_metric.get("resting_hr")
    if resting and resting.current is not None:
        parts.append(
            f"FC repos {round(resting.current)}"
            + (f" (norme {round(resting.reference)})" if resting.reference else "")
        )
    sleep = by_metric.get("sleep_duration")
    if sleep and sleep.current is not None:
        parts.append(f"sommeil {_format_hours(sleep.current)}")
    if not parts:
        return None

    alerts = [
        _ALERT_LABELS[signal.metric]
        for signal in signals
        if signal.level in {"warning", "critical"} and signal.metric in _ALERT_LABELS
    ]
    if absorbed:
        verdict = (
            "récupération dans ta norme. La charge des derniers jours est élevée, c'est voulu, "
            "et ton corps l'encaisse bien"
        )
    elif alerts:
        verdict = "à surveiller : " + ", ".join(alerts)
    else:
        verdict = "tout est dans ta norme"
    prefix = "Récupération (nuit précédente)" if data_age_days >= 1 else "Récupération"
    return f"{prefix} : {', '.join(parts)} — {verdict}."


def _coros_recovery_line(recovery: BriefingCorosRecovery | None) -> str | None:
    if recovery is None:
        return None
    line = f"Récupération {recovery.source} : {recovery.percent} %"
    hours = recovery.full_recovery_hours
    if hours:
        line += f", pleine récupération dans {_format_recovery_hours(hours)}"
    if recovery.percent < 50:
        line += " — garde les intensités sous contrôle"
    return line + "."


def _format_recovery_hours(hours: float) -> str:
    if hours >= 48:
        return f"{round(hours / 24)} jours"
    return f"{round(hours)} h"


_ALERT_LABELS = {
    "hrv": "VFC basse",
    "resting_hr": "FC repos élevée",
    "sleep_duration": "sommeil court",
    "sleep_score": "sommeil de mauvaise qualité",
    "training_load": "fatigue accumulée",
    "coros_recovery": "récupération COROS incomplète",
}


def _format_hours(seconds: float) -> str:
    total_minutes = round(seconds / 60)
    hours, minutes = divmod(total_minutes, 60)
    return f"{hours} h {minutes:02d}" if minutes else f"{hours} h"


# ----------------------------------------------------------------------
# Ressenti
# ----------------------------------------------------------------------


def _checkin_line(checkin: BriefingCheckIn | None) -> str | None:
    if checkin is None:
        return None
    if checkin.illness:
        return "Ressenti : maladie déclarée, le repos passe avant tout."
    # Mêmes mots que la page Ressenti (4 = « Bien », jamais « fatigue »).
    energy = {5: "plein d'énergie", 4: "bonne énergie", 3: "énergie correcte", 2: "fatigue"}.get(
        checkin.energy_rating, "à plat"
    )
    pain = {5: "aucune gêne", 4: "bien", 3: "gêne moyenne", 2: "gêne"}.get(
        checkin.pain_rating, "forte gêne"
    )
    return f"Ressenti du jour : {energy}, {pain}."


def _feels_good(checkin: BriefingCheckIn | None) -> bool:
    return (
        checkin is not None
        and not checkin.illness
        and checkin.energy_rating >= 4
        and checkin.pain_rating >= 4
    )


def _needs_caution(
    signals: tuple[BriefingSignal, ...],
    checkin: BriefingCheckIn | None,
    *,
    absorbed: bool = False,
) -> bool:
    if not absorbed and any(signal.level in {"warning", "critical"} for signal in signals):
        return True
    # Une note de 4 sur 5 veut dire « Bien » : pas de mise en garde pour ça.
    return checkin is not None and (
        checkin.illness or checkin.energy_rating <= 3 or checkin.pain_rating <= 3
    )


# ----------------------------------------------------------------------
# Séances
# ----------------------------------------------------------------------


def _session_line(session: BriefingSession, caution: bool, *, feels_good: bool = False) -> str:
    label = f"{session.title} ({_format_duration(session.duration_minutes)})"
    if session.status == "completed":
        return (
            f"{session.title} : faite, bravo. Recharge maintenant : "
            "hydratation, un vrai repas et une bonne nuit."
        )
    if session.status == "skipped":
        return f"{session.title} : marquée non réalisée, pas de rattrapage à faire."

    if session.action == "caution":
        if feels_good:
            # Les mesures et le ressenti ne disent pas la même chose : on
            # le dit, sans faire croire à l'athlète qu'il est épuisé.
            return (
                f"{session.reason} Tu te sens bien : garde {label} en restant "
                "à l'écoute ; si les sensations ne suivent pas, inverse-la avec "
                "une séance plus facile ou annule-la."
            )
        return (
            f"{session.reason} Garde {label} seulement si tu te sens bien ; "
            "sinon, inverse-la avec une séance plus facile ou annule-la."
        )

    advice = _intensity_hint(session)
    if session.action == "keep" and FEELING_KEPT_MARK in (session.reason or ""):
        # Le coach garde la séance grâce au ressenti : il l'a déjà dit.
        return f"{session.reason} Pour {label} : {advice}."
    start = "Feu vert prudent pour" if caution else "Feu vert pour"
    if caution:
        advice += " ; si tu n'es pas en forme, inverse-la avec une plus facile ou annule-la"
    return f"{start} {label} : {advice}."


def _intensity_hint(session: BriefingSession) -> str:
    zone = _short_zone(session.heart_rate_zone)
    if session.type in _STRENGTH_TYPES:
        return "mouvements contrôlés, la qualité avant la charge"
    if session.type in _EASY_TYPES:
        hint = f"reste en {zone}" if zone else "reste en aisance respiratoire"
        if session.type == "long_endurance":
            hint += ", pars lentement et mange dès la première heure"
        return hint
    if zone:
        return f"échauffe-toi bien puis vise {zone} sur les blocs"
    return "échauffe-toi bien avant les blocs d'intensité"


def _short_zone(zone: str | None) -> str | None:
    if not zone:
        return None
    # « Z2: 132–149 bpm » → « Z2 (132–149 bpm) »
    name, _, values = zone.partition(":")
    values = values.strip()
    return f"{name.strip()} ({values})" if values else name.strip()


def _format_duration(minutes: int) -> str:
    hours, rest = divmod(int(minutes), 60)
    if hours == 0:
        return f"{rest} min"
    return f"{hours} h {rest:02d}" if rest else f"{hours} h"
