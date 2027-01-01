"""Une période lue une fois donne le même résultat que des lectures jour par jour."""

from datetime import date, datetime, timedelta
from types import SimpleNamespace
from uuid import uuid4

from opencoach.training.period_reads import PeriodActivities, PeriodSessions, over_period

OWNER = uuid4()
START, END = date(2027, 1, 1), date(2027, 1, 7)


class Repository:
    def __init__(self):
        self.calls = 0
        self.activities = [
            SimpleNamespace(start_at=datetime(2027, 1, day, 23, 30), start_at_local=local)
            for day, local in ((7, None), (4, datetime(2027, 1, 5, 0, 30)), (1, None))
        ]
        self.sessions = [SimpleNamespace(date=START + timedelta(days=offset)) for offset in range(7)]

    def list_activities_between(self, athlete_profile_id, start, end):
        self.calls += 1
        return [a for a in self.activities if start <= (a.start_at_local or a.start_at).date() <= end]

    def list_sessions_between(self, athlete_profile_id, start, end):
        self.calls += 1
        return [s for s in self.sessions if start <= s.date <= end]


def test_une_seule_lecture_pour_toute_la_periode():
    repository, direct = Repository(), Repository()
    activities = PeriodActivities(repository, OWNER, START, END)
    sessions = PeriodSessions(repository, OWNER, START, END)
    for offset in range(7):
        day = START + timedelta(days=offset)
        assert len(activities.list_activities_between(OWNER, day, day)) == len(direct.list_activities_between(OWNER, day, day))
        assert [s.date for s in sessions.list_sessions_between(OWNER, day, day)] == [day]
    assert repository.calls == 2


def test_hors_periode_ou_autre_athlete_relit_la_base():
    repository = Repository()
    activities = PeriodActivities(repository, OWNER, START, END)
    activities.list_activities_between(OWNER, START - timedelta(days=1), END)
    activities.list_activities_between(uuid4(), START, END)
    assert repository.calls == 2 and activities._items is None


def test_un_service_sans_lecture_groupee_reste_tel_quel():
    service = object()
    assert over_period(service, OWNER, START, END) is service
