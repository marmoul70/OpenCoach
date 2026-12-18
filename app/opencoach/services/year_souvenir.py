"""Souvenir de l'année : envoi par e-mail le 31 décembre, ou à la demande.

Porté par la tâche planifiée qui tourne toutes les 15 minutes
(``commands/sync_coros.py``). Envoi le 31 décembre à partir de 18 h (heure de
Paris) ; si la VM ou le serveur d'e-mails ne répond pas ce soir-là, de
nouveaux essais ont lieu le lendemain entre 9 h et 21 h. Une seule fois par
année et par compte (``users.year_souvenir_sent``). Coupé avec le type de
notification ``year_souvenir``.
"""

from __future__ import annotations

from datetime import date, datetime, timezone
from uuid import UUID
from zoneinfo import ZoneInfo

from sqlalchemy import or_, select, update
from sqlalchemy.orm import Session

from opencoach.coaching.year_souvenir import Souvenir, build_souvenir

ATHLETE_TIMEZONE = ZoneInfo("Europe/Paris")
SOUVENIR_KIND = "year_souvenir"
SOUVENIR_URL = "/season"


class NothingToShowError(RuntimeError):
    """Aucune sortie à pied cette année-là."""


def souvenir_year(local_now: datetime) -> int | None:
    """Année à envoyer à cet instant ; None hors de la fenêtre d'envoi."""

    if (local_now.month, local_now.day) == (12, 31) and local_now.hour >= 18:
        return local_now.year
    if (local_now.month, local_now.day) == (1, 1) and 9 <= local_now.hour < 21:
        return local_now.year - 1
    return None


def load_souvenir(db: Session, *, athlete_profile_id: UUID, year: int, today: date) -> Souvenir:
    from opencoach.database.models import AthleteProfile
    from opencoach.services.season_review import altitude_profiles, build_review_for

    review = build_review_for(db, athlete_profile_id=athlete_profile_id, year=year, today=today)
    if review.totals.count == 0:
        raise NothingToShowError(f"Aucune sortie à pied enregistrée en {year}.")
    profiles = altitude_profiles(db, athlete_profile_id, review.records[:1])
    profile = db.get(AthleteProfile, athlete_profile_id)
    return build_souvenir(
        review,
        first_name=(profile.first_name or "") if profile else "",
        longest_profile=next(iter(profiles.values()), None),
    )


def send_souvenir(db: Session, *, athlete_profile_id: UUID, recipient: str, year: int, today: date) -> None:
    """Prépare et envoie l'e-mail ; l'erreur d'envoi remonte telle quelle."""

    from opencoach.email_service import send_email
    from opencoach.services.mail_settings import load_smtp_config

    config = load_smtp_config(db)
    souvenir = load_souvenir(db, athlete_profile_id=athlete_profile_id, year=year, today=today)
    # Libère la base avant l'échange avec le serveur d'e-mails.
    db.commit()
    send_email(
        config,
        recipient_email=recipient,
        subject=souvenir.subject,
        body=souvenir.text,
        html=souvenir.html,
        images=souvenir.images,
    )


def _claim(db: Session, user_id: UUID, year: int) -> bool:
    """Réserve l'envoi avant de l'essayer : jamais deux e-mails pour la même année."""

    from opencoach.database.models import User

    claimed = db.execute(
        update(User)
        .where(User.id == user_id, or_(User.year_souvenir_sent.is_(None), User.year_souvenir_sent < year))
        .values(year_souvenir_sent=year)
    ).rowcount
    db.commit()
    return bool(claimed)


def _release(db: Session, user_id: UUID, previous: int | None) -> None:
    from opencoach.database.models import User

    db.rollback()
    db.execute(update(User).where(User.id == user_id).values(year_souvenir_sent=previous))
    db.commit()


def send_year_souvenirs(db: Session, *, now: datetime | None = None) -> int:
    """Envoie les souvenirs dus ; renvoie le nombre de comptes servis."""

    from opencoach.database.models import AthleteProfile, User
    from opencoach.email_service import describe_mail_error
    from opencoach.services.mail_settings import MailNotConfiguredError
    from opencoach.services.notification_preferences import notification_enabled
    from opencoach.services.push_notification import PushNotificationService

    local_now = (now or datetime.now(timezone.utc)).astimezone(ATHLETE_TIMEZONE)
    year = souvenir_year(local_now)
    if year is None:
        return 0
    accounts = db.execute(
        select(User.id, User.email, User.year_souvenir_sent, AthleteProfile.id)
        .join(AthleteProfile, AthleteProfile.user_id == User.id)
        .where(User.active.is_(True), or_(User.year_souvenir_sent.is_(None), User.year_souvenir_sent < year))
    ).all()
    sent = 0
    for user_id, email, previous, profile_id in accounts:
        if not notification_enabled(db, user_id, SOUVENIR_KIND) or not _claim(db, user_id, year):
            continue
        body = "Tes kilomètres, ton dénivelé et tes temps forts t'attendent dans ta boîte mail et dans OpenCoach."
        try:
            send_souvenir(db, athlete_profile_id=profile_id, recipient=email, year=year, today=date(year, 12, 31))
        except NothingToShowError:
            continue
        except MailNotConfiguredError:
            body = "Tes kilomètres, ton dénivelé et tes temps forts t'attendent dans OpenCoach."
        except Exception as exc:  # noqa: BLE001  (un compte en échec n'arrête pas les autres)
            _release(db, user_id, previous)
            print(
                "[AVERTISSEMENT] Souvenir de l'année non envoyé, nouvel essai prévu : "
                f"{describe_mail_error(exc)} ({type(exc).__name__})"
            )
            continue
        sent += 1
        try:
            PushNotificationService(db).send_training_reminder(
                user_id=user_id, title=f"Ton année {year}", body=body, url=SOUVENIR_URL, kind=SOUVENIR_KIND,
            )
            db.commit()
        except Exception as exc:  # noqa: BLE001  (l'e-mail est parti : pas de nouvel essai)
            db.rollback()
            print(f"[AVERTISSEMENT] Notification du souvenir de l'année impossible : {exc}")
    return sent


def send_year_souvenirs_safely(db: Session) -> None:
    """Variante pour la tâche planifiée : une erreur n'arrête pas la synchro."""

    try:
        sent = send_year_souvenirs(db)
        if sent:
            print(f"[INFO] Souvenir de l'année envoyé ({sent}).")
    except Exception as exc:  # noqa: BLE001
        rollback = getattr(db, "rollback", None)
        if rollback is not None:
            rollback()
        print(f"[AVERTISSEMENT] Souvenir de l'année impossible : {exc}")
