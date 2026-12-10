"""Vignettes de la liste des activités, gardées en mémoire.

Calculer une vignette demande de lire et décoder les flux GPS et
cardiaques complets de la sortie (plusieurs milliers de points) : pour
la période « Tout », cela représente des dizaines de mégaoctets à chaque
ouverture de la page. Une vignette ne change que si ses flux changent :
on la garde donc en mémoire avec une empreinte de ses flux (identifiant
et taille de chaque flux), lue sans charger les données. Seules les
sorties nouvelles ou modifiées sont recalculées.
"""

from __future__ import annotations

from collections import OrderedDict
from datetime import datetime
from threading import Lock
from uuid import UUID

from sqlalchemy import func, select
from sqlalchemy.orm import Session

PREVIEW_STREAMS = ("latitude", "longitude", "heartrate")
_MAX_ENTRIES = 5000

Fingerprint = tuple[tuple[str, str, int], ...]

_cache: OrderedDict[str, tuple[Fingerprint, dict | None]] = OrderedDict()
_lock = Lock()


def clear_preview_cache() -> None:
    with _lock:
        _cache.clear()


def activity_previews(
    db: Session,
    athlete_profile_id: UUID,
    *,
    started_after: datetime | None = None,
) -> dict[str, dict]:
    from opencoach.database.models import Activity as ActivityModel
    from opencoach.database.models import ActivityStream as ActivityStreamModel
    from opencoach.training.activity_preview import build_activity_preview

    conditions = [
        ActivityModel.athlete_profile_id == athlete_profile_id,
        ActivityStreamModel.stream_type.in_(PREVIEW_STREAMS),
    ]
    if started_after is not None:
        conditions.append(ActivityModel.start_at >= started_after)

    # Empreinte des flux, sans lire leur contenu.
    fingerprints: dict[str, list[tuple[str, str, int]]] = {}
    for activity_id, stream_id, stream_type, size in db.execute(
        select(
            ActivityStreamModel.activity_id,
            ActivityStreamModel.id,
            ActivityStreamModel.stream_type,
            func.length(ActivityStreamModel.data),
        )
        .join(ActivityModel, ActivityModel.id == ActivityStreamModel.activity_id)
        .where(*conditions)
    ):
        fingerprints.setdefault(str(activity_id), []).append(
            (stream_type, str(stream_id), int(size or 0))
        )

    previews: dict[str, dict] = {}
    stale: dict[str, Fingerprint] = {}
    with _lock:
        for activity_id, parts in fingerprints.items():
            fingerprint = tuple(sorted(parts))
            cached = _cache.get(activity_id)
            if cached is not None and cached[0] == fingerprint:
                _cache.move_to_end(activity_id)
                if cached[1] is not None:
                    previews[activity_id] = cached[1]
            else:
                stale[activity_id] = fingerprint

    if stale:
        streams: dict[str, dict[str, list]] = {}
        for activity_id, stream_type, data in db.execute(
            select(
                ActivityStreamModel.activity_id,
                ActivityStreamModel.stream_type,
                ActivityStreamModel.data,
            ).where(
                ActivityStreamModel.activity_id.in_([UUID(key) for key in stale]),
                ActivityStreamModel.stream_type.in_(PREVIEW_STREAMS),
            )
        ):
            streams.setdefault(str(activity_id), {})[stream_type] = (
                data if isinstance(data, list) else []
            )
        with _lock:
            for activity_id, fingerprint in stale.items():
                preview = build_activity_preview(streams.get(activity_id, {}))
                _cache[activity_id] = (fingerprint, preview)
                _cache.move_to_end(activity_id)
                if preview is not None:
                    previews[activity_id] = preview
            while len(_cache) > _MAX_ENTRIES:
                _cache.popitem(last=False)

    return previews
