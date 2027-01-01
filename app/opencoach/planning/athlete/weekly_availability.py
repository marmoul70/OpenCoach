from dataclasses import dataclass
from datetime import date, timedelta

from opencoach.models import (
    AthleteConstraint,
    AthleteProfile,
)

from opencoach.planning.athlete.availability import (
    DayAvailability,
    resolve_day_availability,
)


@dataclass(frozen=True)
class WeeklyAvailability:
    """Disponibilité effective de l'athlète sur une semaine."""

    start_date: date
    end_date: date
    days: tuple[DayAvailability, ...]

    def get_day(
        self,
        target_date: date,
    ) -> DayAvailability | None:
        """Retourne la disponibilité d'une date de la semaine."""

        return next(
            (
                day
                for day in self.days
                if day.date == target_date
            ),
            None,
        )

def build_weekly_availability(
    *,
    athlete: AthleteProfile,
    week_start: date,
    constraints: tuple[AthleteConstraint, ...] = (),
) -> WeeklyAvailability:
    """Construit les disponibilités effectives de sept jours."""

    days = tuple(
        resolve_day_availability(
            athlete=athlete,
            target_date=(
                week_start
                + timedelta(days=offset)
            ),
            constraints=constraints,
        )
        for offset in range(7)
    )

    return WeeklyAvailability(
        start_date=week_start,
        end_date=(
            week_start
            + timedelta(days=6)
        ),
        days=days,
    )
