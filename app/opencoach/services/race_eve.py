"""Veille de course : une notification le soir d'avant, qui ouvre la check-list.

Type ``race_eve`` (« Veille de course »), porté par la tâche des 15 minutes, de 18 h à
21 h (Paris), pour chaque course prévue le lendemain (pas un non-départ ni une course
déjà courue). Une seule fois par course (``races.eve_notified_on``). Le message donne
l'heure de départ et du dîner ; la check-list (dossard, papiers, matériel, ravitos,
repas) est sur la page de la course (``?panel=eve``).
"""

from __future__ import annotations

from datetime import datetime, time, timedelta, timezone

from sqlalchemy import select
from sqlalchemy.orm import Session

from opencoach.planning.race_meals import RaceMealsInput, build_race_meals
from opencoach.services.pps import ATHLETE_TIMEZONE

RACE_EVE_KIND = "race_eve"
_WINDOW_START = time(18, 0)
_WINDOW_END = time(21, 0)
DEFAULT_START = time(8, 0)


def clock(moment: time) -> str:
    return f"{moment.hour} h {moment.minute:02d}" if moment.minute else f"{moment.hour} h"


def eve_message(race, *, weight_kg: float | None) -> tuple[str, str]:
    start = race.start_time or DEFAULT_START
    title = f"Demain : {race.name}"
    parts = [f"Départ à {clock(start)}{'' if race.start_time else ' (heure supposée)'}."]
    try:
        menu = build_race_meals(RaceMealsInput(
            race_date=race.date, start_time=race.start_time, weight_kg=weight_kg,
            duration_minutes=race.target_time_minutes,
        ))
        eve = race.date - timedelta(days=1)
        # Le dîner de la veille : le repas du soir (18 h–21 h) de ce jour-là.
        evening = [meal for day in menu.days if day.date == eve for meal in day.meals if 18 <= meal.at.hour < 21]
        dinner = evening[-1] if evening else None
        if dinner is not None:
            parts.append(f"Dîner vers {clock(dinner.at.time())}.")
    except Exception:  # noqa: BLE001 - le menu n'est qu'un plus dans le message
        pass
    parts.append("Ce soir : dossard, matériel et ravitos — ta check-list t'attend.")
    return title, " ".join(parts)


def send_race_eve_notifications(db: Session, *, now: datetime | None = None) -> int:
    from opencoach.database.models import AthleteProfile, Race
    from opencoach.services.notification_preferences import notification_enabled
    from opencoach.services.push_notification import PushNotificationService

    current = now or datetime.now(timezone.utc)
    local_now = current.astimezone(ATHLETE_TIMEZONE)
    if not _WINDOW_START <= local_now.time() < _WINDOW_END:
        return 0
    tomorrow = local_now.date() + timedelta(days=1)
    rows = db.execute(
        select(Race, AthleteProfile.user_id, AthleteProfile.weight_kg)
        .join(AthleteProfile, AthleteProfile.id == Race.athlete_profile_id)
        .where(Race.date == tomorrow, Race.status == "planned", Race.eve_notified_on.is_(None), AthleteProfile.user_id.is_not(None))
    ).all()
    sent = 0
    for race, user_id, weight in rows:
        race.eve_notified_on = local_now.date()
        db.commit()
        if not notification_enabled(db, user_id, RACE_EVE_KIND):
            continue
        title, body = eve_message(race, weight_kg=weight)
        PushNotificationService(db).send_training_reminder(
            user_id=user_id, title=title, body=body, url=f"/races/{race.id}?panel=eve", kind=RACE_EVE_KIND,
        )
        db.commit()
        sent += 1
    return sent


def send_race_eve_notifications_safely(db: Session) -> None:
    try:
        sent = send_race_eve_notifications(db)
        if sent:
            print(f"[INFO] Veilles de course annoncées ({sent}).")
    except Exception as exc:  # noqa: BLE001
        rollback = getattr(db, "rollback", None)
        if rollback is not None:
            rollback()
        print(f"[AVERTISSEMENT] Veille de course impossible à annoncer : {exc}")
