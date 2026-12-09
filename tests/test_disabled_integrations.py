"""Une intégration désactivée par l'athlète ne déclenche plus rien.

Les timers restent globaux, mais chaque tâche (synchro COROS, synchro
Intervals.icu, collecte santé, garde-fou) ignore les connexions coupées :
aucune synchro, aucune alerte, aucun briefing pour elles.
"""

from datetime import datetime, timezone

from sqlalchemy import create_engine
from sqlalchemy.orm import sessionmaker

from opencoach.commands.refresh_daily_health import list_health_targets
from opencoach.commands.sync_coros import (
    list_activity_sync_targets,
    list_coros_health_targets,
    list_due_targets,
)
from opencoach.commands.sync_intervals import list_intervals_sync_targets
from opencoach.database.base import Base
from opencoach.database.models import AthleteProfile, IntegrationConnection, User
from opencoach.services.sync_watchdog import list_coros_sync_health


def _session():
    engine = create_engine("sqlite:///:memory:")
    Base.metadata.create_all(engine)
    return sessionmaker(bind=engine, expire_on_commit=False)()


def _athlete(db, name: str, *, coros: bool, intervals: bool):
    profile = AthleteProfile(user=User(email=f"{name}@example.test", username=name, active=True))
    db.add(profile)
    db.flush()
    for provider, enabled in (("coros", coros), ("intervals", intervals)):
        db.add(IntegrationConnection(
            athlete_profile_id=profile.id,
            provider=provider,
            enabled=enabled,
            config={"athlete_id": name, "initial_sync_completed": True},
            encrypted_secret=b"chiffre",
            last_synced_at=datetime(2026, 12, 1, tzinfo=timezone.utc),
        ))
    db.commit()
    return profile


def test_disabled_integrations_are_skipped_by_every_scheduled_task():
    db = _session()
    off = _athlete(db, "coupe", coros=False, intervals=False)
    coros_only = _athlete(db, "montre", coros=True, intervals=False)
    now = datetime(2026, 12, 9, 10, tzinfo=timezone.utc)

    assert off.id not in {target.athlete_profile_id for target in list_due_targets(db, now=now)}
    assert off.id not in {profile_id for _, profile_id in list_coros_health_targets(db)}
    assert off.id not in set(list_activity_sync_targets(db, exclude=set()))
    assert off.id not in {item.athlete_profile_id for item in list_coros_sync_health(db, now=now)}
    assert list_intervals_sync_targets(db) == []

    targets = {target.athlete_profile_id: target.providers for target in list_health_targets(db)}
    assert off.id not in targets
    assert targets[coros_only.id] == frozenset({"coros"})
