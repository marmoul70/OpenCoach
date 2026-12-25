"""Course rejouée : écart par terrain et arrêts aux ravitos."""

from datetime import date

from opencoach.planning.race_course import CourseSection
from opencoach.planning.race_debrief import RaceDebriefInput, build_race_debrief


def _section(index, kind, start, end, minutes):
    return CourseSection(index, kind, start, end, end - start, 0, 0, None, None, None, minutes, None, "")


def _streams(stop_at_km: float | None = None, stop_seconds: int = 0):
    """Un relevé tous les 100 m à 6 min/km (36 s), plus un arrêt sur place."""

    distances, times = [0.0], [0.0]
    for _ in range(100):  # 10 km
        if stop_at_km is not None and abs(distances[-1] / 1000 - stop_at_km) < 0.01:
            for _ in range(stop_seconds // 10):
                distances.append(distances[-1])
                times.append(times[-1] + 10)
        distances.append(distances[-1] + 100)
        times.append(times[-1] + 36)
    return tuple(distances), tuple(times)


def _input(**changes):
    distances, times = _streams(stop_at_km=5.0, stop_seconds=240)
    values = dict(
        race_date=date(2027, 5, 1), priority="primary", target_minutes=62, estimate_min_minutes=None,
        estimate_max_minutes=None, moving_minutes=60, elapsed_minutes=64, distance_km=10, elevation_gain_m=200,
        planned_sections=(
            _section(1, "climb", 0, 4, 22.0),
            _section(2, "descent", 4, 7, 16.0),
            _section(3, "flat", 7, 10, 20.0),
        ),
        course_distance_km=10.0, stream_distance_m=distances, stream_time_s=times,
        aid_stations=(("Ravito du col", 5.0), ("Ravito du lac", 8.0)),
    )
    values.update(changes)
    return RaceDebriefInput(**values)


def test_ecart_par_terrain():
    debrief = build_race_debrief(_input())
    terrain = {item.kind: item for item in debrief.terrain}
    assert terrain["climb"].planned_minutes == 22.0 and terrain["climb"].delta_minutes == 2.0
    # La descente compte l'arrêt du km 5 : 18 min + 4 min.
    assert terrain["descent"].actual_minutes == 22.0 and terrain["descent"].delta_minutes == 6.0
    assert terrain["flat"].delta_minutes == -2.0


def test_arrets_aux_ravitos_et_point_fort():
    debrief = build_race_debrief(_input())
    assert [(stop.name, stop.minutes) for stop in debrief.aid_stops] == [("Ravito du col", 4.0)]
    assert any(item.startswith("Arrêts aux ravitos : 4 min au total, dont 4 min au plus long (Ravito du col).") for item in debrief.highlights)


def test_sans_ravito_ou_trace_trop_differente():
    assert build_race_debrief(_input(aid_stations=())).aid_stops == ()
    assert build_race_debrief(_input(course_distance_km=14.0)).aid_stops == ()
    short = build_race_debrief(_input(stream_distance_m=_streams(5.0, 20)[0], stream_time_s=_streams(5.0, 20)[1]))
    assert short.aid_stops == ()
