"""Détail d'une séance ou d'une sortie ouverte, pour CoachIA, calculé sans IA.

Ce que l'athlète voit sur la page doit aussi être connu de CoachIA : tours de la
montre, relecture étape par étape face au programme, débrief du coach, séance
prévue reliée à la sortie. Chaque partie est indépendante : une donnée absente
ou en erreur est omise, sans empêcher la discussion.
"""

from __future__ import annotations

import logging
from collections.abc import Callable
from uuid import UUID

from sqlalchemy import select
from sqlalchemy.orm import Session

from opencoach.database.models import SessionExecutionAnalysis, TrainingSession

logger = logging.getLogger(__name__)

# Une séance longue peut avoir beaucoup de tours : les premiers suffisent à juger.
MAX_LAPS = 30
_TEXT_CHARS = 700


def _duration(seconds: float | None) -> str:
    if not seconds:
        return "?"
    total = round(seconds)
    hours, rest = divmod(total, 3600)
    minutes, secs = divmod(rest, 60)
    return f"{hours} h {minutes:02d}" if hours else f"{minutes} min {secs:02d}"


def _pace(speed_mps: float | None) -> str | None:
    if not speed_mps or speed_mps <= 0.3:
        return None
    seconds = round(1000 / speed_mps)
    return f"{seconds // 60}:{seconds % 60:02d} /km"


def _safe(part: Callable[[], list[str]]) -> list[str]:
    try:
        return part()
    except Exception:  # noqa: BLE001 - une rubrique en échec ne bloque pas la discussion.
        logger.warning("CoachIA : détail de page omis", exc_info=True)
        return []


def lap_lines(db: Session, athlete_profile_id: UUID, activity_id: UUID) -> list[str]:
    """Tours enregistrés par la montre : durée, distance, allure, FC moyenne et max."""

    from opencoach.database.repositories.sql_activity_detail import SqlActivityDetailRepository

    detail = SqlActivityDetailRepository(db).get_activity_detail(athlete_profile_id, activity_id)
    if detail is None or not detail.intervals:
        return []
    lines = [f"Tours de la montre ({len(detail.intervals)}) :"]
    for number, lap in enumerate(detail.intervals[:MAX_LAPS], start=1):
        seconds = lap.moving_time_seconds or lap.elapsed_time_seconds or (lap.end_time_seconds - lap.start_time_seconds)
        figures = [_duration(seconds)]
        if lap.distance_m:
            figures.append(f"{lap.distance_m / 1000:.2f} km".replace(".", ","))
        pace = _pace(lap.average_speed_mps)
        if pace:
            figures.append(pace)
        if lap.average_heart_rate:
            heart = f"FC moy {lap.average_heart_rate:.0f}"
            if lap.max_heart_rate:
                heart += f", max {lap.max_heart_rate:.0f}"
            figures.append(heart)
        if lap.elevation_gain_m:
            figures.append(f"D+ {lap.elevation_gain_m:.0f} m")
        # « Tour 3 » ou « Lap 3 » répéterait le numéro : seul un vrai nom est gardé.
        named = lap.label and not lap.label.strip().lower().startswith(("tour", "lap"))
        label = f" ({lap.label})" if named else ""
        lines.append(f"- Tour {number}{label} : {' · '.join(figures)}")
    if len(detail.intervals) > MAX_LAPS:
        lines.append(f"- … {len(detail.intervals) - MAX_LAPS} autres tours.")
    return lines


def step_lines(db: Session, athlete_profile_id: UUID, session: TrainingSession) -> list[str]:
    """Relecture étape par étape (la même que la carte de la page)."""

    from opencoach.api.session_steps import session_steps

    review = session_steps(session.id, athlete_profile_id, db).get("review")
    if not review:
        return []
    lines = ["Étape par étape, face au programme :"]
    if review.get("summary"):
        lines.append(str(review["summary"]))
    for row in review.get("rows") or []:
        parts = [str(row.get("label") or row.get("kind") or "Étape")]
        if row.get("planned"):
            target = f" ({row['planned_target']})" if row.get("planned_target") else ""
            parts.append(f"prévu {row['planned']}{target}")
        if row.get("done"):
            parts.append(f"fait {row['done']}")
        if row.get("pace"):
            parts.append(str(row["pace"]))
        if row.get("heart_rate"):
            parts.append(f"FC {row['heart_rate']}")
        if row.get("verdict"):
            parts.append(f"verdict : {row['verdict']}")
        if row.get("note"):
            parts.append(str(row["note"]))
        lines.append("- " + " · ".join(parts))
    for note in review.get("notes") or []:
        lines.append(f"- {note}")
    return lines


def debrief_lines(db: Session, athlete_profile_id: UUID, session_id: UUID) -> list[str]:
    """Débrief enregistré à la validation : mot du coach, puis texte détaillé."""

    analysis = db.scalars(
        select(SessionExecutionAnalysis)
        .where(SessionExecutionAnalysis.athlete_profile_id == athlete_profile_id)
        .where(SessionExecutionAnalysis.training_session_id == session_id)
    ).first()
    if analysis is None:
        return []
    lines = ["Débrief d'OpenCoach :"]
    coach = (analysis.insights or {}).get("coach") or {}
    for key in ("headline", "summary"):
        if coach.get(key):
            lines.append(str(coach[key]))
    for point in coach.get("points") or []:
        text = point.get("text") if isinstance(point, dict) else point
        if text:
            lines.append(f"- {text}")
    for key in ("form", "race"):
        value = coach.get(key)
        text = value.get("text") if isinstance(value, dict) else value
        if text:
            lines.append(str(text))
    if coach.get("next_step"):
        lines.append(f"Pour la suite : {coach['next_step']}")
    if analysis.debriefing:
        lines.append(f"Détail : {analysis.debriefing[:_TEXT_CHARS]}")
    return lines if len(lines) > 1 else []


def session_extra(db: Session, athlete_profile_id: UUID, session: TrainingSession) -> list[str]:
    """Séance ouverte : débrief, étapes et tours de la sortie associée."""

    lines: list[str] = []
    if session.activity_id is None:
        return lines
    lines += _safe(lambda: debrief_lines(db, athlete_profile_id, session.id))
    lines += _safe(lambda: step_lines(db, athlete_profile_id, session))
    lines += _safe(lambda: lap_lines(db, athlete_profile_id, session.activity_id))
    return lines


def activity_extra(db: Session, athlete_profile_id: UUID, activity_id: UUID) -> list[str]:
    """Sortie ouverte : séance prévue associée (consigne, débrief, étapes) et tours."""

    session = db.scalars(
        select(TrainingSession)
        .where(TrainingSession.athlete_profile_id == athlete_profile_id)
        .where(TrainingSession.activity_id == activity_id)
    ).first()
    lines: list[str] = []
    if session is not None:
        lines.append(f"Séance prévue associée : {session.title} ({session.duration_minutes or '?'} min).")
        if session.description:
            lines.append(f"Consigne :\n{session.description[:_TEXT_CHARS * 2]}")
        lines += _safe(lambda: debrief_lines(db, athlete_profile_id, session.id))
        lines += _safe(lambda: step_lines(db, athlete_profile_id, session))
    else:
        lines.append("Aucune séance du plan n'est associée à cette sortie.")
    lines += _safe(lambda: lap_lines(db, athlete_profile_id, activity_id))
    return lines
