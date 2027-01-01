from datetime import date, datetime, timezone
from uuid import UUID, uuid4

from sqlalchemy import Date, DateTime, Float, ForeignKey, Integer, JSON, String
from sqlalchemy.orm import Mapped, mapped_column, relationship

from opencoach.database.base import Base

from typing import TYPE_CHECKING

if TYPE_CHECKING:
    from opencoach.database.models.activity import Activity
    from opencoach.database.models.athlete_constraint import AthleteConstraint
    from opencoach.database.models.physiological_measurement import (
        PhysiologicalMeasurement,
    )
    from opencoach.database.models.training_session import TrainingSession
    from opencoach.database.models.user import User
    from opencoach.database.models.bike import Bike
    from opencoach.database.models.shoe import Shoe
    from opencoach.database.models.watch import Watch
    from opencoach.database.models.wellness import WellnessDaily
    from opencoach.database.models.integration_connection import (
        IntegrationConnection,
    )
    from opencoach.database.models.daily_context import (
        DailyContext,
    )
    from opencoach.database.models.race import Race
    from opencoach.database.models.weekly_training_plan import (
        WeeklyTrainingPlan,
    )

class AthleteProfile(Base):
    """Profil sportif associé à un compte utilisateur."""

    __tablename__ = "athlete_profiles"

    id: Mapped[UUID] = mapped_column(
        primary_key=True,
        default=uuid4,
    )

    user_id: Mapped[UUID] = mapped_column(
        ForeignKey("users.id", ondelete="CASCADE"),
        unique=True,
        nullable=False,
        index=True,
    )

    # Identité
    first_name: Mapped[str] = mapped_column(
        String(100),
        default="",
        nullable=False,
    )

    last_name: Mapped[str] = mapped_column(
        String(100),
        default="",
        nullable=False,
    )

    birth_date: Mapped[date | None] = mapped_column(
        Date,
        nullable=True,
    )

    gender: Mapped[str] = mapped_column(
        String(30),
        default="unspecified",
        nullable=False,
    )

    avatar_url: Mapped[str | None] = mapped_column(
        String(500),
        nullable=True,
    )

    # Physique
    height_cm: Mapped[float | None] = mapped_column(
        Float,
        nullable=True,
    )

    weight_kg: Mapped[float | None] = mapped_column(
        Float,
        nullable=True,
    )

    # Physiologie
    max_heart_rate: Mapped[int | None] = mapped_column(
        Integer,
        nullable=True,
    )

    resting_heart_rate: Mapped[int | None] = mapped_column(
        Integer,
        nullable=True,
    )

    vma: Mapped[float | None] = mapped_column(
        Float,
        nullable=True,
    )

    threshold_heart_rate_1: Mapped[int | None] = mapped_column(
        Integer,
        nullable=True,
    )

    threshold_heart_rate_2: Mapped[int | None] = mapped_column(
        Integer,
        nullable=True,
    )


    heart_rate_zones: Mapped[dict[str, dict[str, int]]] = mapped_column(
        JSON,
        default=dict,
        nullable=False,
    )

    # Entraînement
    weekly_sessions: Mapped[int | None] = mapped_column(
        Integer,
        nullable=True,
    )

    weekly_duration_minutes: Mapped[int | None] = mapped_column(
        Integer,
        nullable=True,
    )

    weekly_distance_km: Mapped[float | None] = mapped_column(
        Float,
        nullable=True,
    )

    available_days: Mapped[list[int]] = mapped_column(
        JSON,
        default=list,
        nullable=False,
    )

    fatigue_threshold: Mapped[float | None] = mapped_column(
        Float,
        nullable=True,
    )

    experience: Mapped[str] = mapped_column(
        String(30),
        default="beginner",
        nullable=False,
    )

    # Rythme des semaines allégées et alerte de fatigue (planning/athlete/level.py).
    # ``fatigue_threshold`` n'est plus lu.
    fatigue_tolerance: Mapped[str] = mapped_column(
        String(20),
        default="normal",
        server_default="normal",
        nullable=False,
    )

    # Jour du dernier choix : le coach attend avant de proposer autre chose.
    experience_set_on: Mapped[date | None] = mapped_column(Date, nullable=True)
    fatigue_tolerance_set_on: Mapped[date | None] = mapped_column(Date, nullable=True)


    # Disciplines sportives pratiquées
    #
    # Ces préférences permettent au moteur de coaching
    # d'adapter les séances, tests et recommandations
    # aux pratiques réelles de l'athlète.
    #
    # Exemples :
    # - road_running
    # - trail_running
    #
    # Plusieurs disciplines peuvent être sélectionnées.
    sport_disciplines: Mapped[list[str]] = mapped_column(
        JSON,
        default=list,
        nullable=False,
    )

    # Localisation
    location_name: Mapped[str | None] = mapped_column(
        String(255),
        nullable=True,
    )

    latitude: Mapped[float | None] = mapped_column(
        Float,
        nullable=True,
    )

    longitude: Mapped[float | None] = mapped_column(
        Float,
        nullable=True,
    )

    # Tailles habituelles (pointure, haut, bas…), pour commander ou s'inscrire.
    sizes: Mapped[dict | None] = mapped_column(JSON, nullable=True)

    # Matériel de renforcement à disposition (clés de `exercises/catalog.EQUIPMENT`), pour les séances générées.
    strength_equipment: Mapped[list | None] = mapped_column(JSON, nullable=True)

    # Domicile (facultatif) : petite maison sur les cartes, départ possible d'un parcours.
    home_address: Mapped[str | None] = mapped_column(
        String(255),
        nullable=True,
    )

    home_latitude: Mapped[float | None] = mapped_column(
        Float,
        nullable=True,
    )

    home_longitude: Mapped[float | None] = mapped_column(
        Float,
        nullable=True,
    )

    # Pass Prévention Santé (FFA) : numéro, date de délivrance, alertes déjà
    # envoyées (clés de ``planning/pps.py``, remises à zéro à chaque nouveau PPS).
    pps_number: Mapped[str | None] = mapped_column(
        String(40),
        nullable=True,
    )

    pps_issued_on: Mapped[date | None] = mapped_column(
        Date,
        nullable=True,
    )

    pps_alerts_sent: Mapped[list[str] | None] = mapped_column(
        JSON,
        nullable=True,
    )

    # Objectif sans course (planning/training_goal.py) : vaut à partir de
    # training_goal_started_on, l'objectif d'avant reste lu jusque-là.
    training_goal: Mapped[str | None] = mapped_column(
        String(20),
        nullable=True,
    )

    training_goal_previous: Mapped[str | None] = mapped_column(
        String(20),
        nullable=True,
    )

    training_goal_started_on: Mapped[date | None] = mapped_column(
        Date,
        nullable=True,
    )

    # Nutrition
    carbohydrates_per_hour: Mapped[float | None] = mapped_column(
        Float,
        nullable=True,
    )

    fluids_per_hour: Mapped[float | None] = mapped_column(
        Float,
        nullable=True,
    )

    sodium_per_hour: Mapped[float | None] = mapped_column(
        Float,
        nullable=True,
    )

    created_at: Mapped[datetime] = mapped_column(
        DateTime,
        default=lambda: datetime.now(timezone.utc),
        nullable=False,
    )

    updated_at: Mapped[datetime] = mapped_column(
        DateTime,
        default=lambda: datetime.now(timezone.utc),
        onupdate=lambda: datetime.now(timezone.utc),
        nullable=False,
    )

    wellness_days: Mapped[list["WellnessDaily"]] = relationship(
        back_populates="athlete_profile",
        cascade="all, delete-orphan",
    )

    daily_contexts: Mapped[
        list["DailyContext"]
    ] = relationship(
        back_populates="athlete_profile",
        cascade="all, delete-orphan",
    )
    
    constraints: Mapped[
        list["AthleteConstraint"]
    ] = relationship(
        back_populates="athlete_profile",
        cascade="all, delete-orphan",
    )

    activities: Mapped[list["Activity"]] = relationship(
        back_populates="athlete_profile",
        cascade="all, delete-orphan",
    )

    shoes: Mapped[list["Shoe"]] = relationship(
        back_populates="athlete_profile",
        cascade="all, delete-orphan",
    )

    bikes: Mapped[list["Bike"]] = relationship(
        back_populates="athlete_profile",
        cascade="all, delete-orphan",
    )

    watches: Mapped[list["Watch"]] = relationship(
        back_populates="athlete_profile",
        cascade="all, delete-orphan",
    )

    user: Mapped["User"] = relationship(
        back_populates="athlete_profile",
    )

    integration_connections: Mapped[
        list["IntegrationConnection"]
    ] = relationship(
        back_populates="athlete_profile",
        cascade="all, delete-orphan",
    )

    training_sessions: Mapped[
        list["TrainingSession"]
    ] = relationship(
        back_populates="athlete_profile",
        cascade="all, delete-orphan",
    )

    weekly_training_plans: Mapped[
        list["WeeklyTrainingPlan"]
    ] = relationship(
        back_populates="athlete_profile",
        cascade="all, delete-orphan",
    )

    races: Mapped[
        list["Race"]
    ] = relationship(
        back_populates="athlete_profile",
        cascade="all, delete-orphan",
    )

    physiological_measurements: Mapped[
        list["PhysiologicalMeasurement"]
    ] = relationship(
        back_populates="athlete_profile",
        cascade="all, delete-orphan",
    )
