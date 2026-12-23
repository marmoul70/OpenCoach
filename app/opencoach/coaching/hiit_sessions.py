"""Séances HIIT à la carte : circuits courts et intenses, au poids du corps.

Formats repris de ce qui se fait pour les coureurs : 40/20 (40 s d'effort,
20 s de récupération), Tabata (20/10 sur huit intervalles), EMOM (un bloc
de répétitions à chaque minute, le reste de la minute pour souffler),
pliométrie trail (chevilles et appuis), et une version sans saut.

Comme la musculation : facultatives, lancées depuis la bibliothèque avec
l'écran guidé (tours enchaînés, chrono qui repart seul). Elles ne comptent
ni dans la charge ni dans le programme, rien n'est enregistré et le coach ne
les propose jamais. Intenses : jamais la veille d'une grosse séance.
"""

from __future__ import annotations

from dataclasses import dataclass


@dataclass(frozen=True, slots=True)
class HiitMove:
    name: str
    # Consigne propre au format (EMOM : répétitions à faire dans la minute).
    note: str | None = None


@dataclass(frozen=True, slots=True)
class HiitSession:
    key: str
    name: str
    format: str
    focus: str
    work_seconds: int
    rest_seconds: int
    rounds: int
    moves: tuple[HiitMove, ...]
    # Pause entre deux tours (0 : on enchaîne).
    round_rest_seconds: int = 0
    # Effort tenu de chaque côté (le temps est par côté).
    sided: bool = False

    @property
    def minutes(self) -> int:
        """Durée du circuit, sans l'échauffement."""

        per_move = self.work_seconds * (2 if self.sided else 1) + self.rest_seconds
        seconds = per_move * len(self.moves) * self.rounds + self.round_rest_seconds * (self.rounds - 1)
        return max(1, round(seconds / 60))

    @property
    def reps(self) -> str:
        return f"{self.work_seconds} s par côté" if self.sided else f"{self.work_seconds} s"


HIIT_SESSIONS: tuple[HiitSession, ...] = (
    HiitSession(
        "runner_40_20", "HIIT 40/20 coureur", "40/20",
        "Jambes, gainage et cardio : quatre exercices, trois tours. Le classique des coureurs.",
        40, 20, 3,
        (HiitMove("Squats sautés"), HiitMove("Mountain climbers"), HiitMove("Fente avant"), HiitMove("Burpees")),
        round_rest_seconds=60,
    ),
    HiitSession(
        "tabata_legs", "Tabata jambes", "Tabata 20/10",
        "Huit fois 20 s à fond, 10 s de pause : quatre minutes qui piquent.",
        20, 10, 4,
        (HiitMove("Squat jacks"), HiitMove("Patineur")),
    ),
    HiitSession(
        "tabata_cardio", "Tabata cardio", "Tabata 20/10",
        "Le même format, plus aérien : bras et jambes, le cœur monte vite.",
        20, 10, 4,
        (HiitMove("Jumping jacks"), HiitMove("Mountain climbers")),
    ),
    HiitSession(
        "trail_plyo", "Pliométrie trail", "30/30",
        "Chevilles, appuis et réactivité pour les terrains variés : des sauts courts, de qualité.",
        30, 30, 3,
        (HiitMove("Pogo jumps"), HiitMove("Patineur"), HiitMove("Squats sautés"), HiitMove("Montées de genoux")),
        round_rest_seconds=60,
    ),
    HiitSession(
        "no_jump", "HIIT sans saut", "40/20",
        "Pour ménager les articulations ou les voisins : le cœur monte, sans un seul saut.",
        40, 20, 3,
        (
            HiitMove("Squat au poids du corps"),
            HiitMove("Mountain climbers"),
            HiitMove("Fentes arrière"),
            HiitMove("Gainage avec toucher d'épaule"),
            HiitMove("Pont fessier"),
        ),
        round_rest_seconds=60,
    ),
    HiitSession(
        "emom_12", "EMOM 12 min", "EMOM",
        "Chaque minute, une série à faire vite ; le reste de la minute, tu souffles. Plus tu vas vite, plus tu récupères.",
        60, 0, 4,
        (
            HiitMove("Burpees", "8 burpees, puis récupère jusqu'à la fin de la minute."),
            HiitMove("Squat au poids du corps", "15 squats, puis récupère jusqu'à la fin de la minute."),
            HiitMove("Pompes", "10 pompes (sur les genoux si besoin), puis récupère jusqu'à la fin de la minute."),
        ),
    ),
)
