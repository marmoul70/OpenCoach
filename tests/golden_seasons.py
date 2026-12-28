"""Saisons de référence du coach : outils partagés par ``test_golden_seasons.py``.

Un athlète fictif (base en mémoire, aucune donnée réelle), un historique régulier,
puis, chaque dimanche soir, la semaine suivante est générée comme le fait la clôture
du dimanche et réalisée telle quelle (une sortie par séance, la course le jour J).
Le résultat, semaine par semaine, est comparé à ``tests/golden/<nom>.txt``.

L'heure est figée : ``date.today()`` et ``datetime.now()`` des modules d'OpenCoach
rendent le dimanche soir de la semaine simulée.
"""

from __future__ import annotations

import datetime as _dt
import sys
from dataclasses import dataclass, field
from pathlib import Path
from uuid import UUID

from sqlalchemy import create_engine, select
from sqlalchemy.orm import Session, sessionmaker
from sqlalchemy.pool import StaticPool

import opencoach.database.models  # noqa: F401
from opencoach.database.base import Base
from opencoach.database.models import Activity, AthleteProfile, Race, TrainingSession, User

GOLDEN_DIR = Path(__file__).parent / "golden"
WEEKDAYS = ("Lu", "Ma", "Me", "Je", "Ve", "Sa", "Di")


class _Clock:
    today = _dt.date(2027, 1, 3)


class FrozenDate(_dt.date):
    @classmethod
    def today(cls):
        return _Clock.today


class FrozenDateTime(_dt.datetime):
    @classmethod
    def now(cls, tz=None):
        # Dimanche 20 h (Paris, hiver) : moment de la clôture de la semaine.
        moment = _dt.datetime.combine(_Clock.today, _dt.time(19, 0), tzinfo=_dt.timezone.utc)
        return moment.astimezone(tz) if tz else moment.replace(tzinfo=None)

    @classmethod
    def utcnow(cls):
        return cls.now(_dt.timezone.utc).replace(tzinfo=None)

    @classmethod
    def today(cls):
        return cls.now()


def freeze_time(monkeypatch, day: _dt.date) -> None:
    _Clock.today = day
    for name, module in list(sys.modules.items()):
        if not name.startswith("opencoach") or module is None:
            continue
        if getattr(module, "date", None) is _dt.date:
            monkeypatch.setattr(module, "date", FrozenDate)
        if getattr(module, "datetime", None) is _dt.datetime:
            monkeypatch.setattr(module, "datetime", FrozenDateTime)


@dataclass
class RaceSpec:
    day: _dt.date
    priority: str
    distance_km: float
    elevation_gain_m: float
    race_type: str = "trail"
    race_role: str | None = None
    # Jour où la course est inscrite (par défaut : avant l'historique). Jamais la vraie date du jour.
    added_on: _dt.date | None = None


@dataclass
class SeasonSpec:
    name: str
    first_monday: _dt.date
    last_monday: _dt.date
    profile: dict
    races: list[RaceSpec]
    # (jour de la semaine, minutes, sport, D+) répétés chaque semaine de l'historique.
    history: list[tuple[int, int, str, int]]
    history_weeks: int = 10
    long_run_growth: int = 5
    extra: dict = field(default_factory=dict)


class _Ids:
    def __init__(self) -> None:
        self.next = 0

    def __call__(self) -> UUID:
        self.next += 1
        return UUID(int=self.next)


def _activity(uid, profile_id, key, day, minutes, sport, gain, load_per_minute, name="Sortie", distance_km=None):
    return Activity(
        id=uid(), athlete_profile_id=profile_id, provider="coros", provider_activity_id=key, name=name, sport_type=sport,
        start_at=_dt.datetime.combine(day, _dt.time(8)), start_at_local=_dt.datetime.combine(day, _dt.time(9)),
        moving_time_seconds=minutes * 60, elapsed_time_seconds=minutes * 60,
        distance_m=(distance_km if distance_km is not None else minutes / 6) * 1000, elevation_gain_m=gain,
        training_load=round(minutes * load_per_minute, 1), average_heart_rate=142,
    )


def simulate(spec: SeasonSpec, monkeypatch) -> str:
    from opencoach.commands.generate_training_plan import build_weekly_planning_services_for_user

    engine = create_engine("sqlite://", connect_args={"check_same_thread": False}, poolclass=StaticPool)
    Base.metadata.create_all(engine)
    db: Session = sessionmaker(bind=engine)()
    uid = _Ids()
    user = User(id=uid(), email="athlete@example.test", username="athlete", active=True, is_admin=True)
    db.add(user)
    db.flush()
    profile = AthleteProfile(id=uid(), user_id=user.id, first_name="Camille", last_name="Martin", **spec.profile)
    db.add(profile)
    start = spec.first_monday - _dt.timedelta(days=7 * spec.history_weeks)
    for index, race in enumerate(spec.races):
        db.add(Race(
            created_at=_dt.datetime.combine(race.added_on or start, _dt.time(12, 0)),
            id=uid(), athlete_profile_id=profile.id, date=race.day, name=f"Course {'AB'[index]}", race_type=race.race_type,
            priority=race.priority, distance_km=race.distance_km, elevation_gain_m=race.elevation_gain_m, status="planned",
            race_role=race.race_role,
        ))
    for week in range(spec.history_weeks):
        for weekday, minutes, sport, gain in spec.history:
            day = start + _dt.timedelta(days=7 * week + weekday)
            if weekday == 6:
                minutes += spec.long_run_growth * week
            db.add(_activity(uid, profile.id, f"h{week}-{weekday}", day, minutes, sport, gain, 1.9))
    db.commit()

    lines = [f"# Saison de référence « {spec.name} » : regénérer avec OPENCOACH_UPDATE_GOLDEN=1"]
    monday = spec.first_monday
    while monday <= spec.last_monday:
        freeze_time(monkeypatch, monday - _dt.timedelta(days=1))
        builder, generator = build_weekly_planning_services_for_user(db=db, user_id=user.id)
        prepared = builder.build(athlete_profile_id=profile.id, planning_date=monday, trajectory_start_date=monday)
        result = generator.execute(
            athlete_profile_id=profile.id, planning_input=prepared.planning_input, physiological_reference_date=monday,
            sport_disciplines=prepared.sport_disciplines, reconcile_from_date=monday, additional_context=("simulation",),
        )
        week = result.generation.generated_week
        sunday = monday + _dt.timedelta(days=6)
        sessions = db.scalars(
            select(TrainingSession)
            .where(TrainingSession.athlete_profile_id == profile.id, TrainingSession.date >= monday, TrainingSession.date <= sunday)
            .order_by(TrainingSession.date, TrainingSession.type, TrainingSession.title)
        ).all()
        parts, total = [], 0
        for session in sessions:
            if session.status != "planned" or session.type == "rest":
                continue
            strength = session.type.startswith("strength")
            gain = f" D+{int(session.elevation_gain_m)}" if session.elevation_gain_m else ""
            parts.append(f"{WEEKDAYS[session.date.weekday()]} {session.title} {session.duration_minutes}′{gain}")
            total += session.duration_minutes
            activity = _activity(
                uid, profile.id, f"s{session.id}", session.date, session.duration_minutes,
                "Renforcement musculaire" if strength else "Trail", session.elevation_gain_m or 0, 0.6 if strength else 2.0,
                name=session.title,
            )
            db.add(activity)
            db.flush()
            session.status, session.activity_id = "completed", activity.id
        for race in db.scalars(select(Race).where(Race.athlete_profile_id == profile.id, Race.date >= monday, Race.date <= sunday)):
            minutes = int(race.distance_km * 8 + race.elevation_gain_m / 10)
            activity = _activity(uid, profile.id, f"r{race.id}", race.date, minutes, "Trail", race.elevation_gain_m, 2.4,
                                 name=race.name, distance_km=race.distance_km)
            db.add(activity)
            db.flush()
            race.status, race.activity_id = "completed", activity.id
            parts.append(f"{WEEKDAYS[race.date.weekday()]} {race.name} ({race.priority})")
        db.commit()
        lines.append(f"{monday} {week.phase.value:<8} {total:>4}′ | " + " · ".join(parts))
        monday += _dt.timedelta(days=7)
    db.close()
    engine.dispose()
    return "\n".join(lines) + "\n"
