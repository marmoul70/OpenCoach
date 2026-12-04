from __future__ import annotations

from sqlalchemy import create_engine
from sqlalchemy.orm import Session

from opencoach.api.coaching.dependencies import (
    build_weekly_debrief_application_service,
)
from opencoach.coaching.weekly_debrief_application import (
    WeeklyDebriefApplicationService,
)
from opencoach.coaching.weekly_debrief_sql_runtime import (
    SqlWeeklyDebriefRuntime,
)


def test_build_weekly_debrief_application_service() -> None:
    engine = create_engine(
        "sqlite:///:memory:"
    )

    with Session(engine) as database:
        service = (
            build_weekly_debrief_application_service(
                database
            )
        )

    assert isinstance(
        service,
        WeeklyDebriefApplicationService,
    )

    assert isinstance(
        service._runtime,
        SqlWeeklyDebriefRuntime,
    )

    assert service._planning_context_resolver is None

    assert callable(
        service._planning_context_factory
    )



def test_weekly_debrief_composition_exposes_profile_scoped_factory() -> None:
    """La composition batch doit pouvoir être construite par profil."""
    from inspect import signature

    parameters = signature(
        build_weekly_debrief_application_service
    ).parameters

    assert "planning_context_factory" in parameters


def test_weekly_debrief_planning_context_has_no_unresolved_fastapi_dependency() -> None:
    """Hors requête HTTP, aucun ``Depends`` ne doit rester dans le contexte.

    Régression : ``recent_load_service`` restait l'objet ``Depends`` par
    défaut, et chaque débrief du dimanche échouait sans planifier la
    semaine suivante.
    """
    from fastapi.params import Depends
    from sqlalchemy.orm import sessionmaker

    from opencoach.database.base import Base
    from opencoach.database.models import AthleteProfile, User

    engine = create_engine("sqlite:///:memory:")
    Base.metadata.create_all(engine)
    database = sessionmaker(bind=engine, expire_on_commit=False)()
    profile = AthleteProfile(
        user=User(email="local@opencoach.local"),
        first_name="Test",
        last_name="Athlete",
    )
    database.add(profile)
    database.commit()

    service = build_weekly_debrief_application_service(database)
    resolver = service._planning_context_factory(profile.id)
    planning_context_service = (
        resolver._context_builder.planning_context_service
    )

    unresolved = [
        name
        for name, value in vars(planning_context_service).items()
        if isinstance(value, Depends)
    ]
    assert unresolved == []
    database.close()
