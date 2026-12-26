"""Course enregistrée sur un profil incomplet : le message dit quoi régler."""

from datetime import date, timedelta
from uuid import uuid4

from opencoach.api.races import refresh_current_week_for_race
from opencoach.coaching.generation import WeeklyPlanningContextError
from opencoach.models.race import Race


class _NoDays:
    def refresh(self, **_kwargs):
        raise WeeklyPlanningContextError(
            "Choisis tes jours d'entraînement dans ton profil sportif "
            "(« Semaine type ») : sans eux, le coach ne peut pas placer tes séances."
        )


def test_le_message_dit_quoi_regler():
    race = Race(
        id=uuid4(),
        date=date.today() + timedelta(days=5),
        name="Course A",
        location="",
        race_type="road",
        priority="primary",
        distance_km=10.0,
    )
    message = refresh_current_week_for_race(
        race=race, athlete_profile_id=uuid4(), planning_service=_NoDays()
    )
    assert message is not None
    assert "bien enregistrée" in message
    assert "Semaine type" in message
    assert "Créer mon programme" in message
