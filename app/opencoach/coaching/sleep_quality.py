"""Une remarque sur la nuit, d'après ses phases (règles pures, sans IA).

Seulement ce que la durée et le score ne disent pas : une nuit hachée
(beaucoup d'éveil) ou très peu de sommeil profond. Simple information :
la note de forme ne change pas, la séance non plus.
"""

from __future__ import annotations

from typing import Any

# Éveil cumulé au milieu de la nuit, hors endormissement et réveil.
CHOPPY_AWAKE_MINUTES = 45
# Le sommeil profond fait d'ordinaire 13 à 23 % du sommeil d'un adulte.
LOW_DEEP_SHARE = 0.10
# En dessous, la nuit est surtout courte : la durée le dit déjà.
MIN_ASLEEP_MINUTES = 300


def night_remark(main: dict[str, Any] | None) -> str | None:
    if not main:
        return None
    stages = main.get("stages") or []
    middle = stages[1:-1] if len(stages) > 2 else []
    awake = sum(int(item.get("minutes") or 0) for item in middle if item.get("stage") == "awake")
    asleep = int(main.get("asleep_minutes") or 0)
    deep = int((main.get("totals") or {}).get("deep") or 0)
    if awake >= CHOPPY_AWAKE_MINUTES:
        return (
            f"Nuit hachée : {awake} min éveillé au milieu de la nuit. "
            "Si ça se répète, essaie de te coucher à heure fixe et sans écran."
        )
    if asleep >= MIN_ASLEEP_MINUTES and deep < asleep * LOW_DEEP_SHARE:
        return (
            f"Peu de sommeil profond cette nuit ({deep} min) : c'est lui qui répare les muscles. "
            "Évite l'alcool et un gros repas tardif ce soir."
        )
    return None
