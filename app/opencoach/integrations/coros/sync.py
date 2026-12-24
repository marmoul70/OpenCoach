from __future__ import annotations

import json
import logging
import math
from calendar import monthrange
from datetime import date, datetime, timedelta, timezone
from typing import Any, Callable
from uuid import UUID

from sqlalchemy import select
from sqlalchemy.orm import Session

from opencoach.database.models import CorosDailyData
from opencoach.database.repositories import SqlWellnessRepository
from opencoach.integrations.coros.activity_mapper import ATHLETE_TIMEZONE, upsert_coros_activity
from opencoach.integrations.coros.client import CorosMcpClient
from opencoach.integrations.coros.recovery_heart_rate import (
    RECOVERY_DETAIL_TOOL,
    RECOVERY_KEY,
    parse_recovery_heart_rate,
)
from opencoach.integrations.coros.required_tools import report_missing_tools
from opencoach.integrations.coros.wellness_mapper import (
    map_coros_health_check_time_series,
    map_coros_hrv_time_series,
    map_coros_stress_time_series,
    map_coros_wellness_report,
)

logger = logging.getLogger(__name__)


DATE_KEYS = ("date", "day", "metricDate", "startDate", "wakeDate", "recordDate")
CATEGORY_TO_TOOL = {
    "daily_health": "queryDailyHealthData",
    "sleep": "querySleepOverview",
    "hrv": "querySleepHrv",
    "stress_timeseries": "queryStressTimeSeries",
    "health_check": "queryHealthCheckTimeSeries",
    "training_load": "queryEvoLab",
}
# Paramètres fixes ajoutés à l'appel d'une catégorie.
CATEGORY_EXTRA_ARGUMENTS = {
    "training_load": {"section": "trainingLoad"},
}
# Depuis le 2026-12-17, COROS ne fournit plus queryAvgHeartRate,
# queryRestingHeartRate, queryStressLevel ni queryTrainingLoadAssessment :
# FC du jour, FC de repos et stress moyen viennent du résumé quotidien
# (daily_health), la charge de queryEvoLab section=trainingLoad. Les
# catégories heart_rate, resting_heart_rate et stress restent lues dans les
# relevés déjà enregistrés.

def months_ago(day: date, months: int) -> date:
    if months < 0:
        raise ValueError("Le nombre de mois ne peut pas être négatif.")
    month_index = day.year * 12 + day.month - 1 - months
    year, month_zero_based = divmod(month_index, 12)
    month = month_zero_based + 1
    return day.replace(year=year, month=month, day=min(day.day, monthrange(year, month)[1]))


def _jsonable(value: Any) -> Any:
    if isinstance(value, (str, int, float, bool)) or value is None:
        return value
    if isinstance(value, (date, datetime)):
        return value.isoformat()
    if isinstance(value, dict):
        return {str(k): _jsonable(v) for k, v in value.items()}
    if isinstance(value, (list, tuple)):
        return [_jsonable(v) for v in value]
    return str(value)


def _decode_text_payload(raw: str) -> Any:
    """Décode un JSON MCP éventuellement entouré de texte ou de fences."""
    candidate = raw.strip()
    if candidate.startswith("```"):
        candidate = candidate.split("\n", 1)[-1]
        if candidate.endswith("```"):
            candidate = candidate[:-3].strip()
    try:
        return json.loads(candidate)
    except (TypeError, ValueError):
        pass

    # Certains serveurs MCP préfixent le JSON d'un court texte explicatif.
    # On ne conserve que le premier objet/tableau JSON complet et valide.
    for index, char in enumerate(candidate):
        if char not in "[{":
            continue
        try:
            return json.JSONDecoder().raw_decode(candidate[index:])[0]
        except ValueError:
            continue
    return {"text": raw}


def _decode_tool_result(result: dict[str, Any]) -> Any:
    structured = result.get("structuredContent")
    if structured is not None:
        return _jsonable(structured)
    content = result.get("content")
    if isinstance(content, list):
        decoded = []
        for item in content:
            if isinstance(item, dict) and isinstance(item.get("text"), str):
                decoded.append(_decode_text_payload(item["text"]))
            else:
                decoded.append(_jsonable(item))
        if len(decoded) == 1:
            return decoded[0]
        return decoded
    return _jsonable(result)



def _parse_coros_sport_records_text(raw: str) -> list[dict[str, Any]]:
    """Convertit le rapport texte de querySportRecords en activités normalisées."""
    import re

    records: list[dict[str, Any]] = []
    blocks = re.split(r"(?m)^\s*\d+\.\s+", raw.strip())
    for block in blocks[1:]:
        lines = block.strip().splitlines()
        if not lines:
            continue
        title = re.match(r"(.+?)\s+[—-]\s+(\d{4}-\d{2}-\d{2})$", lines[0].strip())
        if not title:
            continue
        record: dict[str, Any] = {"name": title.group(1).strip(), "date": title.group(2)}

        def capture(pattern: str) -> re.Match[str] | None:
            return re.search(pattern, block, re.IGNORECASE)

        fields = {
            "labelId": r"\bLabelId\s*:\s*(\d+)",
            "sportType": r"\bSportType\s*:\s*(\d+)",
            "startTimestamp": r"\bstartTimestamp\s*=\s*(\d+)",
            "endTimestamp": r"\bendTimestamp\s*=\s*(\d+)",
            "avgHr": r"\bAvg HR\s*:\s*(\d+)\s*bpm",
            "maxHr": r"\bMax HR\s*:\s*(\d+)\s*bpm",
            "calories": r"\bCalories\s*:\s*(\d+)\s*kcal",
        }
        for key, pattern in fields.items():
            match = capture(pattern)
            if match:
                record[key] = int(match.group(1))

        duration = capture(r"\bDuration\s*:\s*(\d+):(\d{2})(?::(\d{2}))?")
        if duration:
            parts = [int(part) for part in duration.groups() if part is not None]
            if len(parts) == 3:
                record["workoutTime"] = parts[0] * 3600 + parts[1] * 60 + parts[2]
            else:
                record["workoutTime"] = parts[0] * 60 + parts[1]

        distance = capture(r"\bDistance\s*:\s*([\d.]+)\s*km")
        if distance:
            record["distanceMeters"] = float(distance.group(1)) * 1000
        else:
            distance = capture(r"\bDistance\s*:\s*([\d.]+)\s*m(?:\s|$)")
            if distance:
                record["distanceMeters"] = float(distance.group(1))

        pace = capture(r"\bAverage Pace\s*:\s*(\d+):(\d{2})\s*/km")
        if pace:
            pace_seconds = int(pace.group(1)) * 60 + int(pace.group(2))
            record["averagePaceSecondsPerKm"] = pace_seconds
            if pace_seconds > 0:
                record["average_speed_mps"] = 1000 / pace_seconds

        speed = capture(r"\bAverage Speed\s*:\s*([\d.]+)\s*km/h")
        if speed:
            record["average_speed_mps"] = float(speed.group(1)) / 3.6

        location = capture(r"\bLocation\s*:\s*([^\r\n]+)")
        if location:
            record["location"] = location.group(1).strip()

        coordinates = capture(r"\bStart Coordinates\s*:\s*([-+\d.]+)\s*,\s*([-+\d.]+)")
        if coordinates:
            record["startLatitude"] = float(coordinates.group(1))
            record["startLongitude"] = float(coordinates.group(2))

        if record.get("labelId") and record.get("startTimestamp") and record.get("sportType") is not None:
            records.append(record)
    return records


def _find_rows(value: Any) -> list[dict[str, Any]]:
    if isinstance(value, str):
        decoded = _decode_text_payload(value)
        if isinstance(decoded, dict) and set(decoded) == {"text"}:
            return _parse_coros_sport_records_text(value)
        return _find_rows(decoded)
    if isinstance(value, list):
        rows = [item for item in value if isinstance(item, dict)]
        if rows:
            return rows
        for item in value:
            found = _find_rows(item)
            if found:
                return found
    if isinstance(value, dict):
        if isinstance(value.get("text"), str) and set(value) == {"text"}:
            return _parse_coros_sport_records_text(value["text"])
        for key in ("records", "list", "data", "items", "days", "dailyData", "sleepList", "result"):
            child = value.get(key)
            if isinstance(child, (dict, list, str)):
                found = _find_rows(child)
                if found:
                    return found
        if any(key in value for key in DATE_KEYS) or any(
            key in value for key in ("labelId", "label_id", "startTimestamp")
        ):
            return [value]
    return []


def _row_date(row: dict[str, Any], fallback: date) -> date:
    for key in DATE_KEYS:
        value = row.get(key)
        if isinstance(value, str):
            candidate = value.strip()
            for fmt in ("%Y%m%d", "%Y-%m-%d", "%Y-%m-%dT%H:%M:%S", "%Y-%m-%dT%H:%M:%S.%f"):
                try:
                    return datetime.strptime(candidate[:26], fmt).date()
                except ValueError:
                    continue
        if isinstance(value, (int, float)) and value > 10_000_000:
            try:
                return datetime.fromtimestamp(value / (1000 if value > 10_000_000_000 else 1), timezone.utc).date()
            except (OverflowError, OSError, ValueError):
                pass
    return fallback


def _upsert_snapshot(db: Session, profile_id: UUID, metric_date: date, category: str, payload: Any) -> None:
    row = db.scalar(select(CorosDailyData).where(
        CorosDailyData.athlete_profile_id == profile_id,
        CorosDailyData.metric_date == metric_date,
        CorosDailyData.category == category,
    ))
    normalized = payload if isinstance(payload, dict) else {"data": payload}
    if row is None:
        row = CorosDailyData(
            athlete_profile_id=profile_id,
            metric_date=metric_date,
            category=category,
            payload=normalized,
        )
        db.add(row)
    else:
        row.payload = normalized
        row.imported_at = datetime.now(timezone.utc)


# Résumé texte d'une sortie (charge, dénivelé, ressenti…). COROS a renommé
# l'outil le 2026-12-17 : « getActivityDetail » est devenu
# « queryActivitySummary » (« queryActivityDetail » ne donne plus que
# l'appareil, la météo et la FC de récupération). L'ancien nom reste
# accepté pour un serveur qui ne serait pas encore passé au nouveau.
ACTIVITY_SUMMARY_TOOLS = ("queryActivitySummary", "getActivityDetail")


def _activity_summary_tool(tool_definitions: dict[str, Any]) -> str | None:
    return next((name for name in ACTIVITY_SUMMARY_TOOLS if name in tool_definitions), None)


def _stored_activity(
    db: Session, profile_id: UUID, metric_date: date, label_id: object
) -> dict[str, Any] | None:
    """Activité déjà gardée dans le relevé du jour, s'il y en a une."""

    if label_id is None:
        return None
    row = db.scalar(select(CorosDailyData).where(
        CorosDailyData.athlete_profile_id == profile_id,
        CorosDailyData.metric_date == metric_date,
        CorosDailyData.category == "activities",
    ))
    payload = row.payload if row is not None and isinstance(row.payload, dict) else {}
    items = payload.get("activities") if isinstance(payload.get("activities"), list) else [payload]
    return next(
        (
            item for item in items
            if isinstance(item, dict)
            and str(item.get("labelId") or item.get("label_id")) == str(label_id)
        ),
        None,
    )


def _upsert_activity_snapshot(
    db: Session,
    profile_id: UUID,
    metric_date: date,
    payload: dict[str, Any],
) -> None:
    """Conserve toutes les activités d'une journée dans un snapshot unique."""
    row = db.scalar(select(CorosDailyData).where(
        CorosDailyData.athlete_profile_id == profile_id,
        CorosDailyData.metric_date == metric_date,
        CorosDailyData.category == "activities",
    ))
    normalized = dict(payload)
    stored_payload = row.payload if row is not None and isinstance(row.payload, dict) else {}

    # Les anciennes versions stockaient une seule activité directement dans
    # payload. La convertir à la volée évite toute migration et préserve l'historique.
    stored_activities = stored_payload.get("activities")
    if isinstance(stored_activities, list):
        activities = [item for item in stored_activities if isinstance(item, dict)]
    elif stored_payload:
        activities = [stored_payload]
    else:
        activities = []

    activity_id = normalized.get("labelId") or normalized.get("label_id")
    existing_index = next(
        (
            index
            for index, item in enumerate(activities)
            if activity_id is not None
            and str(item.get("labelId") or item.get("label_id")) == str(activity_id)
        ),
        None,
    )
    if existing_index is None:
        activities.append(normalized)
    else:
        activities[existing_index] = normalized

    if row is None:
        row = CorosDailyData(
            athlete_profile_id=profile_id,
            metric_date=metric_date,
            category="activities",
            payload={"activities": activities},
        )
        db.add(row)
        # SessionLocal utilise autoflush=False : sans flush explicite, une
        # seconde activité du même jour ne voit pas ce snapshot encore pending
        # et tente d'insérer une deuxième ligne avec la même clé unique.
        db.flush()
    else:
        row.payload = {"activities": activities}
        row.imported_at = datetime.now(timezone.utc)



def _build_tool_arguments(
    tool: dict[str, Any],
    available_values: dict[str, Any],
) -> dict[str, Any] | None:
    """Construit les arguments à partir du schéma MCP réellement annoncé."""
    schema = tool.get("inputSchema")
    if not isinstance(schema, dict):
        return None
    properties = schema.get("properties")
    if not isinstance(properties, dict):
        return None
    def normalize_key(value: object) -> str:
        return "".join(char for char in str(value).casefold() if char.isalnum())

    normalized_values = {normalize_key(key): value for key, value in available_values.items()}
    required = schema.get("required", [])
    if not isinstance(required, list):
        return None
    arguments: dict[str, Any] = {}
    for property_name, definition in properties.items():
        if not isinstance(definition, dict):
            continue
        value = normalized_values.get(normalize_key(property_name))
        if value is None:
            if property_name in required:
                return None
            continue
        expected_type = definition.get("type")
        if isinstance(expected_type, list):
            expected_type = next(
                (item for item in expected_type if item != "null"), None
            )
        try:
            if expected_type == "string":
                value = str(value)
            elif expected_type == "integer":
                if isinstance(value, bool):
                    return None
                if isinstance(value, float) and not value.is_integer():
                    return None
                value = int(value)
            elif expected_type == "number":
                if isinstance(value, bool):
                    return None
                value = float(value)
                if not math.isfinite(value):
                    return None
            elif expected_type == "boolean":
                if isinstance(value, bool):
                    pass
                elif value in (0, 1):
                    value = bool(value)
                elif isinstance(value, str) and value.strip().casefold() in {"true", "false"}:
                    value = value.strip().casefold() == "true"
                else:
                    return None
        except (TypeError, ValueError, OverflowError):
            return None
        arguments[property_name] = value
    if any(key not in arguments for key in required):
        return None
    return arguments



def rebuild_coros_activities_from_snapshots(
    db: Session,
    profile_id: UUID,
) -> int:
    """Réapplique le mapper aux activités COROS déjà archivées localement.

    Cette passe idempotente remet notamment à niveau start_at_local pour les
    activités importées avant la normalisation du fuseau horaire. Elle ne
    contacte pas COROS et ne modifie aucune activité d'un autre fournisseur.
    """
    snapshots = db.scalars(
        select(CorosDailyData).where(
            CorosDailyData.athlete_profile_id == profile_id,
            CorosDailyData.category == "activities",
        )
    ).all()
    normalized = 0
    for snapshot in snapshots:
        payload = snapshot.payload if isinstance(snapshot.payload, dict) else {}
        stored = payload.get("activities")
        records = (
            [item for item in stored if isinstance(item, dict)]
            if isinstance(stored, list)
            else ([payload] if payload else [])
        )
        for record in records:
            if upsert_coros_activity(db, profile_id, record):
                normalized += 1
    return normalized


class CorosImportService:
    """Import incrémental, idempotent et reprenable des données COROS."""

    def __init__(self, client: CorosMcpClient, db: Session, profile_id: UUID, *, progress_callback: Callable[[str, str | None], None] | None = None):
        self.client = client
        self.db = db
        self.profile_id = profile_id
        self.progress_callback = progress_callback

    def _checkpoint(self, category: str, next_date: date | None) -> None:
        if self.progress_callback:
            self.progress_callback(category, next_date.isoformat() if next_date else None)

    def import_history(
        self,
        categories: dict[str, bool],
        *,
        months: int = 6,
        today: date | None = None,
        start_date: date | None = None,
        checkpoint: dict[str, str] | None = None,
    ) -> dict[str, Any]:
        # Jour de Paris : entre minuit et 1 h, la date UTC est encore celle de la veille.
        end = today or datetime.now(ATHLETE_TIMEZONE).date()
        start = start_date or months_ago(end, months)
        if start > end:
            raise ValueError("La date de début de l'import COROS dépasse la date de fin.")
        tool_definitions = {
            item.get("name"): item
            for item in self.client.list_tools()
            if item.get("name")
        }
        tools = set(tool_definitions)
        # Un outil renommé par COROS ne doit plus passer inaperçu.
        report_missing_tools(tools)
        imported: dict[str, int] = {}
        skipped: list[str] = []

        saved = checkpoint or {}
        if categories.get("activities", True) and "activities" not in saved.get("_completed", "").split(","):
            if "querySportRecords" not in tools:
                skipped.append("activities:outil_non_disponible")
            else:
                imported["activities"] = self._import_activities(start, end, tool_definitions, categories, saved.get("activities"))

        for category, enabled in categories.items():
            if not enabled or category in {"activities", "activity_details", "fit_files"}:
                continue
            tool_name = CATEGORY_TO_TOOL.get(category)
            if not tool_name:
                continue
            if tool_name not in tools:
                skipped.append(f"{category}:outil_non_disponible")
                continue
            if category in saved.get("_completed", "").split(","):
                continue
            imported[category] = self._import_daily_category(category, tool_name, start, end, saved.get(category))

        normalized_activities = 0
        if categories.get("activities", True):
            normalized_activities = rebuild_coros_activities_from_snapshots(
                self.db,
                self.profile_id,
            )

        self.db.commit()
        return {
            "start_date": start.isoformat(),
            "end_date": end.isoformat(),
            "imported_snapshots": imported,
            "normalized_activities": normalized_activities,
            "skipped": skipped,
        }

    def _call_and_store(self, tool_name: str, arguments: dict[str, Any], category: str, fallback: date) -> int:
        raw = _decode_tool_result(self.client.call_tool(tool_name, arguments))
        if raw is None or raw == [] or raw == {}:
            return 0
        rows = _find_rows(raw)
        if not rows:
            rows = [{"data": raw}]
        count = 0
        for item in rows:
            metric_date = _row_date(item, fallback)
            _upsert_snapshot(self.db, self.profile_id, metric_date, category, item)

            series_parsers = {
                "hrv": ("hrv_timeseries", map_coros_hrv_time_series),
                "stress_timeseries": ("stress_points", map_coros_stress_time_series),
                "health_check": (
                    "health_check_points",
                    map_coros_health_check_time_series,
                ),
            }
            series_definition = series_parsers.get(category)
            if series_definition is not None:
                snapshot_category, parser = series_definition
                samples = parser(item)
                if samples:
                    samples_by_date: dict[date, list[Any]] = {}
                    for sample in samples:
                        sample_date = sample.source_date or sample.measured_at.date()
                        samples_by_date.setdefault(sample_date, []).append(sample)

                    for sample_date, dated_samples in samples_by_date.items():
                        _upsert_snapshot(
                            self.db,
                            self.profile_id,
                            sample_date,
                            snapshot_category,
                            {
                                "source_category": category,
                                "samples": [
                                    {
                                        "metric": sample.metric,
                                        "measured_at": sample.measured_at.isoformat(),
                                        "source_date": str(sample.source_date) if sample.source_date else None,
                                        "value": sample.value,
                                        "unit": sample.unit,
                                        "source_timezone": sample.source_timezone,
                                        "status": sample.status,
                                        "confidence": sample.confidence,
                                        "score": sample.score,
                                        "metadata": sample.metadata,
                                    }
                                    for sample in dated_samples
                                ],
                            },
                        )

            if category in {
                "daily_health",
                "sleep",
                "hrv",
                "heart_rate",
                "resting_heart_rate",
                "stress",
                "stress_timeseries",
                "health_check",
                "training_load",
            }:
                wellness_days = map_coros_wellness_report(category, item, metric_date)
                wellness_repository = SqlWellnessRepository(self.db)
                for mapped in wellness_days:
                    existing = wellness_repository.get_by_date(
                        self.profile_id, mapped.date, provider="coros"
                    )
                    if existing is not None:
                        # Fusion non destructive : plusieurs catégories alimentent une journée.
                        for field in (
                            "fitness_ctl", "fatigue_atl", "ramp_rate", "resting_hr",
                            "avg_hr", "min_hr", "max_hr",
                            "hrv", "hrv_baseline", "stress_avg",
                            "sleep_seconds", "sleep_score", "sleep_quality",
                            "sleep_deep_seconds", "sleep_light_seconds",
                            "sleep_rem_seconds", "sleep_awake_seconds",
                            "avg_sleeping_hr", "min_sleeping_hr", "max_sleeping_hr",
                            "spo2", "steps", "provider_updated_at",
                        ):
                            if getattr(mapped, field) is None:
                                setattr(mapped, field, getattr(existing, field))

                    has_metrics = any(
                        getattr(mapped, field) is not None
                        for field in (
                            "fitness_ctl", "fatigue_atl", "ramp_rate", "resting_hr",
                            "avg_hr", "min_hr", "max_hr",
                            "hrv", "hrv_baseline", "stress_avg",
                            "sleep_seconds", "sleep_score", "sleep_quality",
                            "sleep_deep_seconds", "sleep_light_seconds",
                            "sleep_rem_seconds", "sleep_awake_seconds",
                            "avg_sleeping_hr", "min_sleeping_hr", "max_sleeping_hr",
                            "spo2", "steps",
                        )
                    )
                    if has_metrics:
                        wellness_repository.save_wellness_day(self.profile_id, mapped)
            count += 1
        return count

    def _import_daily_category(self, category: str, tool_name: str, start: date, end: date, resume_date: str | None = None) -> int:
        count = 0
        if category in {"daily_health", "resting_heart_rate", "stress", "training_load"}:
            # Ces endpoints exposent une fenêtre glissante récente uniquement.
            arguments = {"days": 7, **CATEGORY_EXTRA_ARGUMENTS.get(category, {})}
            count = self._call_and_store(tool_name, arguments, category, end)
            self.db.commit()
            self._checkpoint(category, None)
            return count

        cursor = max(start, date.fromisoformat(resume_date)) if resume_date else start
        while cursor <= end:
            window_end = min(cursor + timedelta(days=6), end)
            args = {"startDate": cursor.strftime("%Y%m%d"), "endDate": window_end.strftime("%Y%m%d")}
            if category in {"stress_timeseries", "health_check"}:
                args["days"] = (window_end - cursor).days + 1
            count += self._call_and_store(tool_name, args, category, cursor)
            cursor = window_end + timedelta(days=1)
            self.db.commit()
            self._checkpoint(category, cursor if cursor <= end else None)
        return count

    def _recovery_heart_rate(
        self,
        tool_definitions: dict[str, Any],
        record: dict[str, Any],
        metric_date: date,
    ) -> dict[str, Any] | None:
        """FC de récupération, demandée une seule fois par sortie (None : pas d'outil)."""

        label_id = record.get("labelId") or record.get("label_id")
        stored = _stored_activity(self.db, self.profile_id, metric_date, label_id)
        if stored is not None and isinstance(stored.get(RECOVERY_KEY), dict):
            return stored[RECOVERY_KEY]
        tool = tool_definitions.get(RECOVERY_DETAIL_TOOL)
        if tool is None:
            return None
        arguments = _build_tool_arguments(
            tool,
            {"labelId": label_id, "sportType": record.get("sportType") or record.get("sport_type")},
        )
        if arguments is None:
            return None
        try:
            raw = self.client.call_tool(RECOVERY_DETAIL_TOOL, arguments)
        except Exception:  # noqa: BLE001 - un relevé manquant ne bloque pas la synchro
            logger.warning("FC de récupération COROS indisponible pour une sortie.")
            return None
        return parse_recovery_heart_rate(_decode_tool_result(raw))

    def _import_activities(self, start: date, end: date, tool_definitions: dict[str, dict[str, Any]], categories: dict[str, bool], resume_date: str | None = None) -> int:
        count = 0
        cursor = max(start, date.fromisoformat(resume_date)) if resume_date else start
        while cursor <= end:
            window_end = min(cursor + timedelta(days=6), end)
            available_values = {
                "startDate": cursor.strftime("%Y%m%d"),
                "endDate": window_end.strftime("%Y%m%d"),
                "limit": 100,
            }
            query_tool = tool_definitions.get("querySportRecords", {})
            arguments = _build_tool_arguments(query_tool, available_values)
            # Compatibilité avec les anciens serveurs MCP qui n'exposent pas
            # inputSchema dans tools/list. Si le schéma est présent, il reste
            # toujours la source de vérité pour les noms et types de paramètres.
            if arguments is None and not isinstance(query_tool.get("inputSchema"), dict):
                arguments = available_values
            if arguments is None:
                raise ValueError(
                    "Le schéma MCP querySportRecords ne permet pas de construire les paramètres."
                )
            raw = _decode_tool_result(
                self.client.call_tool("querySportRecords", arguments)
            )
            records = _find_rows(raw)
            for record in records:
                metric_date = _row_date(record, cursor)
                payload = dict(record)
                summary_tool = _activity_summary_tool(tool_definitions)
                if categories.get("activity_details") and summary_tool is not None:
                    detail_arguments = _build_tool_arguments(
                        tool_definitions[summary_tool],
                        {
                            "labelId": record.get("labelId") or record.get("label_id"),
                            "sportType": record.get("sportType") or record.get("sport_type"),
                        },
                    )
                    if detail_arguments is not None:
                        detail = _decode_tool_result(
                            self.client.call_tool(summary_tool, detail_arguments)
                        )
                        payload["activity_detail"] = detail
                if categories.get("activity_details"):
                    payload[RECOVERY_KEY] = self._recovery_heart_rate(
                        tool_definitions, record, metric_date
                    )
                    if payload[RECOVERY_KEY] is None:
                        del payload[RECOVERY_KEY]
                if not upsert_coros_activity(self.db, self.profile_id, payload):
                    continue
                _upsert_activity_snapshot(self.db, self.profile_id, metric_date, payload)
                count += 1
            cursor = window_end + timedelta(days=1)
            self.db.commit()
            self._checkpoint("activities", cursor if cursor <= end else None)
        # Aucun résultat activité : conserver le checkpoint initial pour
        # retenter toute la fenêtre au prochain lancement.
        if count == 0:
            self._checkpoint("activities", start)
        return count

WELLNESS_REBUILD_CATEGORIES = (
    "daily_health",
    "sleep",
    "hrv",
    "heart_rate",
    "resting_heart_rate",
    "stress",
    "training_load",
)

WELLNESS_REBUILD_FIELDS = (
    "fitness_ctl",
    "fatigue_atl",
    "ramp_rate",
    "resting_hr",
    "avg_hr",
    "min_hr",
    "max_hr",
    "hrv",
    "hrv_baseline",
    "stress_avg",
    "sleep_seconds",
    "sleep_score",
    "sleep_quality",
    "sleep_deep_seconds",
    "sleep_light_seconds",
    "sleep_rem_seconds",
    "sleep_awake_seconds",
    "avg_sleeping_hr",
    "min_sleeping_hr",
    "max_sleeping_hr",
    "spo2",
    "steps",
    "provider_updated_at",
)

# provider_updated_at seul ne constitue pas une mesure Wellness exploitable.
WELLNESS_REBUILD_METRIC_FIELDS = tuple(
    field for field in WELLNESS_REBUILD_FIELDS
    if field != "provider_updated_at"
)


def rebuild_wellness_from_snapshots(
    db: Session,
    profile_id: UUID,
    start_date: date,
    end_date: date,
    *,
    dry_run: bool = True,
) -> dict[str, int | bool]:
    """Reconstruit Wellness COROS depuis les snapshots locaux, sans appel MCP.

    Les dates internes des rapports peuvent différer de CorosDailyData.metric_date
    et un snapshot peut contenir plusieurs jours. Tous les snapshots des catégories
    quotidiennes sont donc parcourus, puis les journées mappées sont filtrées.

    Les valeurs COROS déjà non nulles dans wellness_daily sont prioritaires :
    la reconstruction ne fait que créer des journées ou compléter les champs vides.
    Les autres fournisseurs (notamment Intervals) ne sont jamais lus ni modifiés.

    En mode dry_run (par défaut), aucune écriture ni validation SQL n'est effectuée.
    Les compteurs created/updated indiquent alors les opérations qui seraient faites.
    """
    if start_date > end_date:
        raise ValueError("start_date doit être antérieure ou égale à end_date.")

    snapshots = db.scalars(
        select(CorosDailyData)
        .where(
            CorosDailyData.athlete_profile_id == profile_id,
            CorosDailyData.category.in_(WELLNESS_REBUILD_CATEGORIES),
        )
        .order_by(
            CorosDailyData.imported_at.asc(),
            CorosDailyData.metric_date.asc(),
            CorosDailyData.category.asc(),
        )
    ).all()

    mapped_by_date: dict[date, Any] = {}
    for snapshot in snapshots:
        mapped_days = map_coros_wellness_report(
            snapshot.category,
            snapshot.payload,
            snapshot.metric_date,
        )
        for mapped in mapped_days:
            if not start_date <= mapped.date <= end_date:
                continue
            if not any(
                getattr(mapped, field) is not None
                for field in WELLNESS_REBUILD_METRIC_FIELDS
            ):
                continue

            aggregated = mapped_by_date.get(mapped.date)
            if aggregated is None:
                mapped_by_date[mapped.date] = mapped
                continue

            # Les snapshots les plus récemment importés sont parcourus en dernier.
            # Une valeur absente ne remplace jamais une mesure déjà récupérée.
            for field in WELLNESS_REBUILD_FIELDS:
                value = getattr(mapped, field)
                if value is not None:
                    setattr(aggregated, field, value)

    repository = SqlWellnessRepository(db)
    existing_days = repository.list_range(
        profile_id,
        start_date,
        end_date,
        provider="coros",
    )
    existing_by_date = {item.date: item for item in existing_days}

    created = 0
    updated = 0
    skipped = 0

    for wellness_date in sorted(mapped_by_date):
        mapped = mapped_by_date[wellness_date]
        if not any(
            getattr(mapped, field) is not None
            for field in WELLNESS_REBUILD_METRIC_FIELDS
        ):
            continue

        existing = existing_by_date.get(wellness_date)
        if existing is None:
            created += 1
            if not dry_run:
                repository.save_wellness_day(profile_id, mapped)
            continue

        changed = False
        for field in WELLNESS_REBUILD_FIELDS:
            existing_value = getattr(existing, field)
            if existing_value is not None:
                # Ne jamais remplacer une valeur COROS déjà persistée.
                setattr(mapped, field, existing_value)
            elif getattr(mapped, field) is not None:
                changed = True

        if changed:
            updated += 1
            if not dry_run:
                repository.save_wellness_day(profile_id, mapped)
        else:
            skipped += 1

    return {
        "snapshots_scanned": len(snapshots),
        "mapped_days": len(mapped_by_date),
        "created": created,
        "updated": updated,
        "skipped": skipped,
        "dry_run": dry_run,
    }

