from __future__ import annotations

import json
import subprocess
from dataclasses import dataclass
from datetime import datetime

from fastapi import APIRouter, Depends

from opencoach.authentication.dependencies import require_admin


# Page Administration : les tâches planifiées de la machine ne sont
# montrées qu'à l'administrateur de l'instance.
router = APIRouter(
    prefix="/api/system",
    tags=["system"],
    dependencies=[Depends(require_admin)],
)


@dataclass(frozen=True)
class UnitProperties:
    values: dict[str, str]

    def get(
        self,
        key: str,
        default: str = "",
    ) -> str:
        return self.values.get(
            key,
            default,
        )


@router.get(
    "/tasks",
)
def get_automated_tasks() -> dict[str, object]:
    """
    Retourne les timers systemd appartenant à OpenCoach.

    Cette route est strictement en lecture seule.
    Seules les unités `opencoach-*.timer` sont exposées.
    """

    timer_names = _list_opencoach_timers()

    tasks = [
        _build_task(
            timer_name
        )
        for timer_name in timer_names
    ]

    return {
        "tasks": tasks,
        "count": len(tasks),
    }


def _list_opencoach_timers() -> list[str]:
    output = _run_systemctl(
        "list-unit-files",
        "--type=timer",
        "--no-legend",
        "--no-pager",
        "--plain",
        # Le motif évite de parcourir toutes les unités du système (~0,4 s).
        "opencoach-*.timer",
    )

    timers: list[str] = []

    for line in output.splitlines():
        columns = line.split()

        if not columns:
            continue

        unit = columns[0]

        if (
            unit.startswith(
                "opencoach-"
            )
            and unit.endswith(
                ".timer"
            )
        ):
            timers.append(
                unit
            )

    return sorted(
        timers
    )


def _build_task(
    timer_name: str,
) -> dict[str, object]:
    timer = _show_unit(
        timer_name,
        (
            "Id",
            "Description",
            "ActiveState",
            "SubState",
            "UnitFileState",
            "NextElapseUSecRealtime",
            "LastTriggerUSec",
            "Triggers",
        ),
    )

    service_name = (
        timer.get(
            "Triggers"
        )
        or timer_name.removesuffix(
            ".timer"
        )
        + ".service"
    )

    service = _show_unit(
        service_name,
        (
            "Id",
            "Description",
            "ActiveState",
            "SubState",
            "Result",
            "ExecMainCode",
            "ExecMainStatus",
        ),
        tolerate_missing=True,
    )

    timer_active = (
        timer.get(
            "ActiveState"
        )
        == "active"
    )

    unit_file_state = timer.get(
        "UnitFileState"
    )

    enabled = (
        unit_file_state
        in {
            "enabled",
            "enabled-runtime",
            "static",
        }
    )

    result = (
        service.get(
            "Result"
        )
        or None
    )

    last_run = _normalize_timestamp(
        timer.get(
            "LastTriggerUSec"
        )
    )

    # Vide pour une tâche réglée « toutes les N minutes ».
    next_run = _normalize_timestamp(
        timer.get(
            "NextElapseUSecRealtime"
        )
    ) or _next_run_from_list(
        timer_name
    )

    status = _calculate_status(
        active=timer_active,
        enabled=enabled,
        result=result,
        last_run=last_run,
    )

    return {
        "unit": timer_name,
        "service": service_name,
        "label": _task_label(
            timer_name,
            timer.get(
                "Description"
            ),
        ),
        "description": (
            timer.get(
                "Description"
            )
            or None
        ),
        "active": timer_active,
        "enabled": enabled,
        "unit_file_state":
            unit_file_state
            or None,
        "status": status,
        "last_result": result,
        "last_run": last_run,
        "next_run": next_run,
        "service_active_state": (
            service.get(
                "ActiveState"
            )
            or None
        ),
        "service_sub_state": (
            service.get(
                "SubState"
            )
            or None
        ),
        "exec_status": _optional_int(
            service.get(
                "ExecMainStatus"
            )
        ),
    }


def _next_run_from_list(
    timer_name: str,
) -> str | None:
    """Prochain passage donné par ``systemctl list-timers``."""

    try:
        rows = json.loads(
            _run_systemctl(
                "list-timers",
                timer_name,
                "--output=json",
                "--no-pager",
            )
        )
        microseconds = rows[0]["next"]
    except (RuntimeError, ValueError, LookupError, TypeError):
        return None

    if not microseconds:
        return None

    # Même écriture que systemd : « Sat 2026-12-12 21:22:04 CET ».
    return (
        datetime.fromtimestamp(microseconds / 1_000_000)
        .astimezone()
        .strftime("%a %Y-%m-%d %H:%M:%S %Z")
    )


def _calculate_status(
    *,
    active: bool,
    enabled: bool,
    result: str | None,
    last_run: str | None,
) -> str:
    if (
        result
        and result
        not in {
            "success",
        }
    ):
        return "error"

    if (
        not active
        or not enabled
    ):
        return "inactive"

    if last_run is None:
        return "pending"

    return "ok"


def _task_label(
    unit: str,
    description: str,
) -> str:
    labels = {
        "opencoach-coros-sync.timer":
            "Synchronisation COROS",

        "opencoach-intervals-sync.timer":
            "Synchronisation Intervals.icu",

        "opencoach-backup.timer":
            "Sauvegarde de la nuit",

        "opencoach-health-refresh.timer":
            "Données santé et briefing du matin",

        "opencoach-weekly-debrief.timer":
            "Débrief et programme du dimanche",

        "opencoach-training-reminder.timer":
            "Rappel de la séance du lendemain",
    }

    if unit in labels:
        return labels[
            unit
        ]

    if description:
        normalized = description.strip()

        if normalized:
            return normalized

    value = (
        unit
        .removeprefix(
            "opencoach-"
        )
        .removesuffix(
            ".timer"
        )
        .replace(
            "-",
            " ",
        )
    )

    return value.capitalize()


def _show_unit(
    unit: str,
    properties: tuple[str, ...],
    *,
    tolerate_missing: bool = False,
) -> UnitProperties:
    arguments = [
        "show",
        unit,
        "--no-pager",
    ]

    for property_name in properties:
        arguments.extend(
            [
                "--property",
                property_name,
            ]
        )

    try:
        output = _run_systemctl(
            *arguments
        )
    except RuntimeError:
        if tolerate_missing:
            return UnitProperties(
                {}
            )

        raise

    values: dict[str, str] = {}

    for line in output.splitlines():
        key, separator, value = (
            line.partition(
                "="
            )
        )

        if separator:
            values[
                key
            ] = value

    return UnitProperties(
        values
    )


def _run_systemctl(
    *arguments: str,
) -> str:
    try:
        result = subprocess.run(
            [
                "systemctl",
                *arguments,
            ],
            check=True,
            capture_output=True,
            text=True,
            timeout=5,
        )
    except (
        OSError,
        subprocess.SubprocessError,
    ) as exc:
        raise RuntimeError(
            "Impossible d'interroger systemd."
        ) from exc

    return result.stdout


def _normalize_timestamp(
    value: str,
) -> str | None:
    normalized = value.strip()

    if (
        not normalized
        or normalized
        in {
            "n/a",
            "-",
        }
    ):
        return None

    return normalized


def _optional_int(
    value: str,
) -> int | None:
    normalized = value.strip()

    if not normalized:
        return None

    try:
        return int(
            normalized
        )
    except ValueError:
        return None
