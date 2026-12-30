from contextlib import asynccontextmanager
from pathlib import Path

from fastapi import FastAPI
from starlette.exceptions import HTTPException as StarletteHTTPException

from opencoach.api.jobs import router as jobs_router
from opencoach.api.budget import router as budget_router
from opencoach.api.session_route import router as session_route_router
from opencoach.api.session_shoe import router as session_shoe_router
from opencoach.api.session_gear import router as session_gear_router
from opencoach.api.session_intervals import router as session_intervals_router
from opencoach.api.session_reopen import router as session_reopen_router
from opencoach.api.session_delete import router as session_delete_router
from opencoach.api.session_steps import router as session_steps_router
from opencoach.api.weather_pace import router as weather_pace_router
from opencoach.api.invitations import admin_router as invitations_admin_router
from opencoach.api.invitations import router as invitations_router
from opencoach.api.admin_monitoring import router as admin_monitoring_router
from opencoach.api.search import router as search_router
from opencoach.api.coach_ai import router as coach_ai_router
from opencoach.api.reminders import router as reminders_router
from opencoach.api.admin_overview import router as admin_overview_router
from opencoach.api.exercise_catalog import router as exercise_catalog_router
from opencoach.api.strength_generator import router as strength_generator_router
from opencoach.api.feedback import admin_router as feedback_admin_router, router as feedback_router
from opencoach.api.form_projection import router as form_projection_router
from opencoach.api.absences import router as absences_router
from opencoach.api.field_tests import router as field_tests_router
from opencoach.api.auth import router as auth_router
from opencoach.api.push import router as push_router
from opencoach.api.notifications import router as notifications_router
from opencoach.authentication.middleware import AuthenticationMiddleware

from opencoach.api.backups import router as backups_router
from opencoach.api.tasks import router as tasks_router
from opencoach.api.intervals import router as intervals_router
from opencoach.api.coros import router as coros_router
from opencoach.api.health import router as health_router
from opencoach.api.profile import router as profile_router
from opencoach.api.activities import router as activities_router
from opencoach.api.wellness import router as wellness_router
from opencoach.api.training_sessions import router as training_sessions_router
from opencoach.api.readiness import router as readiness_router
from opencoach.api.daily_context import router as daily_context_router
from opencoach.api.coach import router as coach_router
from opencoach.api.training_stats import router as training_stats_router
from opencoach.api.races import router as races_router
from opencoach.api.race_courses import router as race_courses_router
from opencoach.api.race_debrief import router as race_debrief_router
from opencoach.api.race_weather import router as race_weather_router
from opencoach.api.race_calendar import router as race_calendar_router
from opencoach.api.race_editions import router as race_editions_router
from opencoach.api.race_meals import router as race_meals_router
from opencoach.api.session_library import router as session_library_router
from opencoach.api.equipment_gear import router as equipment_gear_router
from opencoach.api.nutrition_products import router as nutrition_products_router
from opencoach.api.map_preferences import router as map_preferences_router
from opencoach.api.pps import router as pps_router
from opencoach.api.training_goal import router as training_goal_router
from opencoach.api.documents import router as documents_router
from opencoach.api.maps import router as maps_router
from opencoach.api.planned_routes import router as planned_routes_router
from opencoach.api.slope_finder import router as slope_finder_router
from opencoach.api.route_shares import router as route_shares_router
from opencoach.api.session_change import router as session_change_router
from opencoach.api.session_swap import router as session_swap_router
from opencoach.api.season_review import router as season_review_router
from opencoach.api.coaching.return_to_training import router as return_to_training_router
from opencoach.api.admin_accounts import router as admin_accounts_router
from opencoach.api.admin_mail import router as admin_mail_router
from opencoach.api.account_self import router as account_self_router
from opencoach.api.legal import router as legal_router
from opencoach.api.admin_tunnel import router as admin_tunnel_router
from opencoach.api.admin_health import router as admin_health_router
from opencoach.api.problem_middleware import (
    ProblemLogMiddleware,
    http_exception_with_cause,
)
from opencoach.api.rate_limit_middleware import RateLimitMiddleware
from opencoach.api.problems import router as problems_router
from opencoach.api.coaching.generation import router as coach_generation_router
from opencoach.api.coaching.constraints import router as coach_constraints_router
from opencoach.api.coaching.volume import router as coach_volume_router
from opencoach.api.coaching.guided_routines import router as coach_guided_routines_router
from opencoach.api.coaching.mobility import router as coach_mobility_router
from opencoach.api.coaching.progress import router as coach_progress_router
from opencoach.api.coaching.weekly_review import router as coach_weekly_review_router
from opencoach.api.coaching.outlook import router as coach_outlook_router
from opencoach.api.coaching.programme import router as coach_programme_router
from opencoach.api.coaching.daily_checkin import router as coach_daily_checkin_router
from opencoach.api.coaching.physiological_tests import (
    router as coach_physiological_tests_router,
)
from opencoach.services.problem_log import install_log_handler


def _application_version() -> str:
    """Version de l'application, lue dans le fichier VERSION du dépôt."""

    version_file = Path(__file__).resolve().parents[3] / "VERSION"

    try:
        return version_file.read_text(encoding="utf-8").strip() or "inconnue"
    except OSError:
        return "inconnue"


@asynccontextmanager
async def _lifespan(_app: FastAPI):
    from opencoach.services.cache_warmup import start_cache_warmup

    start_cache_warmup()
    yield


def create_app() -> FastAPI:
    app = FastAPI(
        title="OpenCoach API",
        version=_application_version(),
        lifespan=_lifespan,
    )
    # Ajouté avant l'authentification, donc exécuté après : il connaît le compte.
    app.add_middleware(RateLimitMiddleware)
    app.add_middleware(AuthenticationMiddleware)
    # Ajouté en dernier, donc exécuté en premier : il voit tous les échecs.
    app.add_middleware(ProblemLogMiddleware)
    app.add_exception_handler(StarletteHTTPException, http_exception_with_cause)
    install_log_handler()

    app.include_router(health_router)
    app.include_router(auth_router)
    app.include_router(account_self_router)
    app.include_router(legal_router)
    app.include_router(push_router)
    app.include_router(notifications_router)
    app.include_router(backups_router)
    app.include_router(tasks_router)
    app.include_router(profile_router)
    app.include_router(intervals_router)
    app.include_router(coros_router)
    app.include_router(activities_router)
    app.include_router(wellness_router)
    app.include_router(daily_context_router)
    app.include_router(training_sessions_router)
    app.include_router(races_router)
    app.include_router(race_courses_router)
    app.include_router(race_debrief_router)
    app.include_router(race_weather_router)
    app.include_router(race_editions_router)
    app.include_router(race_meals_router)
    app.include_router(session_library_router)
    app.include_router(equipment_gear_router)
    app.include_router(nutrition_products_router)
    app.include_router(admin_mail_router)
    app.include_router(admin_tunnel_router)
    app.include_router(admin_health_router)
    app.include_router(problems_router)
    app.include_router(route_shares_router)
    app.include_router(planned_routes_router)
    app.include_router(slope_finder_router)
    app.include_router(map_preferences_router)
    app.include_router(pps_router)
    app.include_router(training_goal_router)
    app.include_router(documents_router)
    app.include_router(maps_router)
    app.include_router(session_change_router)
    app.include_router(session_swap_router)
    app.include_router(season_review_router)
    app.include_router(race_calendar_router)
    app.include_router(budget_router)
    app.include_router(return_to_training_router)
    app.include_router(admin_accounts_router)
    app.include_router(training_stats_router)
    app.include_router(readiness_router)
    app.include_router(coach_router)
    app.include_router(coach_generation_router)
    app.include_router(coach_constraints_router)
    app.include_router(coach_volume_router)
    app.include_router(coach_progress_router)
    app.include_router(coach_weekly_review_router)
    app.include_router(coach_mobility_router)
    app.include_router(coach_guided_routines_router)
    app.include_router(coach_outlook_router)
    app.include_router(coach_programme_router)
    app.include_router(coach_daily_checkin_router)
    app.include_router(coach_physiological_tests_router)
    app.include_router(session_route_router)
    app.include_router(session_shoe_router)
    app.include_router(session_gear_router)
    app.include_router(session_intervals_router)
    app.include_router(session_reopen_router)
    app.include_router(session_delete_router)
    app.include_router(session_steps_router)
    app.include_router(weather_pace_router)
    app.include_router(invitations_router)
    app.include_router(invitations_admin_router)
    app.include_router(admin_monitoring_router)
    app.include_router(search_router)
    app.include_router(coach_ai_router)
    app.include_router(reminders_router)
    app.include_router(feedback_router)
    app.include_router(feedback_admin_router)
    app.include_router(admin_overview_router)
    app.include_router(exercise_catalog_router)
    app.include_router(strength_generator_router)
    app.include_router(form_projection_router)
    app.include_router(absences_router)
    app.include_router(field_tests_router)
    app.include_router(jobs_router)

    return app


app = create_app()
