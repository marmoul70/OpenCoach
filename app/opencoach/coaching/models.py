from dataclasses import dataclass
from typing import Literal


CoachAction = Literal[
    "keep",
    "caution",
    "rest",
]


@dataclass(frozen=True)
class CoachDecision:
    """Conseil du jour : garder la séance, alerter, ou jour sans séance."""

    action: CoachAction

    reason: str
