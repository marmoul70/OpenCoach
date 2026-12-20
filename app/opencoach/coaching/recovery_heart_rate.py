"""FC de récupération : la baisse de FC dans les deux minutes après l'arrêt.

Plus le cœur redescend vite, mieux l'organisme récupère. Une baisse nettement
plus faible que d'habitude sur plusieurs sorties peut signaler de la fatigue ;
une baisse plus forte, une bonne forme. Une sortie isolée ne dit rien : la
baisse dépend aussi de l'effort juste avant l'arrêt et de ce qu'on fait ensuite
(marcher, s'arrêter net).

Règles pures et déterministes.
"""

from __future__ import annotations

from dataclasses import dataclass
from datetime import date, timedelta
from statistics import median

RECENT_DAYS = 10
USUAL_DAYS = 90
MIN_RECENT = 3
MIN_USUAL = 6
# Écart de la médiane récente à l'habitude à partir duquel on en parle.
MEANINGFUL_BPM = 6
# Un arrêt à FC trop basse ne permet pas de mesurer une baisse.
MIN_START_BPM = 110


@dataclass(frozen=True, slots=True)
class RecoveryReading:
    day: date
    start_bpm: int
    two_min_bpm: int
    one_min_bpm: int | None = None

    @property
    def drop_bpm(self) -> int:
        return self.start_bpm - self.two_min_bpm


@dataclass(frozen=True, slots=True)
class RecoverySummary:
    recent_drop: float
    usual_drop: float
    # « slower » (redescend moins vite), « faster » ou « usual ».
    trend: str
    message: str


def usable(readings: list[RecoveryReading]) -> list[RecoveryReading]:
    return [
        reading
        for reading in readings
        if reading.start_bpm >= MIN_START_BPM and reading.drop_bpm >= 0
    ]


def summarize_recovery(
    readings: list[RecoveryReading], *, today: date
) -> RecoverySummary | None:
    """Compare les dernières sorties à l'habitude ; None s'il y a trop peu de relevés."""

    kept = usable(readings)
    recent_start = today - timedelta(days=RECENT_DAYS)
    usual_start = today - timedelta(days=USUAL_DAYS)
    recent = [reading.drop_bpm for reading in kept if recent_start < reading.day <= today]
    usual = [reading.drop_bpm for reading in kept if usual_start < reading.day <= recent_start]
    if len(recent) < MIN_RECENT or len(usual) < MIN_USUAL:
        return None
    recent_drop = float(median(recent))
    usual_drop = float(median(usual))
    gap = recent_drop - usual_drop
    if gap <= -MEANINGFUL_BPM:
        return RecoverySummary(
            recent_drop,
            usual_drop,
            "slower",
            (
                f"Ton cœur redescend moins vite après l'effort ces derniers jours "
                f"({round(recent_drop)} bpm en 2 min, contre {round(usual_drop)} d'habitude) : "
                "signe possible de fatigue. Soigne ton sommeil et garde les sorties faciles vraiment faciles."
            ),
        )
    if gap >= MEANINGFUL_BPM:
        return RecoverySummary(
            recent_drop,
            usual_drop,
            "faster",
            (
                f"Ton cœur redescend plus vite après l'effort ces derniers jours "
                f"({round(recent_drop)} bpm en 2 min, contre {round(usual_drop)} d'habitude) : "
                "bon signe de récupération."
            ),
        )
    return RecoverySummary(
        recent_drop,
        usual_drop,
        "usual",
        f"Ton cœur redescend comme d'habitude après l'effort ({round(recent_drop)} bpm en 2 min).",
    )
