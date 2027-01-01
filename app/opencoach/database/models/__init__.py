from opencoach.database.models.activity import Activity
from .activity_equipment_assignment import ActivityEquipmentAssignment
from .activity_detail import ActivityDetail, ActivityInterval, ActivityStream
from opencoach.database.models.athlete_profile import AthleteProfile
from opencoach.database.models.bike import Bike
from opencoach.database.models.shoe import Shoe
from opencoach.database.models.user import User
from opencoach.database.models.watch import Watch
from opencoach.database.models.wellness import WellnessDaily
from opencoach.database.models.coros_daily_data import CorosDailyData
from opencoach.database.models.coros_sync_lock import CorosSyncLock
from opencoach.database.models.integration_connection import IntegrationConnection
from opencoach.database.models.training_session import TrainingSession
from opencoach.database.models.weekly_training_plan import WeeklyTrainingPlan
from opencoach.database.models.daily_context import DailyContext
from opencoach.database.models.race import Race
from .race_course import RaceCourse
from .race_debrief import RaceDebriefRecord
from .calendar_feed import CalendarFeed
from .session_preference import SessionPreference
from .mobility_log import MobilityLog
from .athlete_gear import AthleteGear
from .budget_entry import BudgetEntry
from .pps_certificate import PpsCertificate
from .athlete_document import AthleteDocument, AthleteDocumentFile
from .purchase_proof import EquipmentBarcode, PurchaseProof
from .backup_export_settings import BackupExportSettings
from .mail_settings import MailSettings
from .problem_report import ProblemReport
from .activity_durability import ActivityDurability
from .planned_route import PlannedRoute
from .route_share import RouteShare
from .nutrition_consumption import NutritionConsumption
from .nutrition_product import NutritionProduct
from .return_to_training import ReturnToTrainingProgress
from .athlete_constraint import AthleteConstraint
from .physiological_measurement import PhysiologicalMeasurement
from .notification import Notification
from .coach_ai import CoachAIConversation, CoachAIMemory, CoachAIMessage, CoachAISettings
from .invitation import Invitation, InvitationRequest
from .monitoring_settings import MonitoringSettings
from .legal_settings import LegalSettings
from .reminder import Reminder
from .strength_session import SavedStrengthSession, StrengthFeeling, StrengthLog
from .feedback_message import FeedbackMessage

__all__ = [
    "Invitation",
    "InvitationRequest",
    "MonitoringSettings",
    "LegalSettings",
    "Reminder",
    "SavedStrengthSession",
    "StrengthFeeling",
    "StrengthLog",
    "FeedbackMessage",
    "CalendarFeed",
    "RouteShare",
    "CoachAISettings",
    "CoachAIConversation",
    "CoachAIMemory",
    "CoachAIMessage",
    "SessionPreference",
    "MobilityLog",
    "AthleteGear",
    "BudgetEntry",
    "PpsCertificate",
    "AthleteDocument",
    "AthleteDocumentFile",
    "EquipmentBarcode",
    "PurchaseProof",
    "BackupExportSettings",
    "MailSettings",
    "ProblemReport",
    "ActivityDurability",
    "PlannedRoute",
    "NutritionConsumption",
    "NutritionProduct",
    "DailyAdaptationProposal",
    "DailyCheckIn",
    "PhysiologicalTestProposal",
    "PushSubscription",
    "SessionExecutionAnalysis",
    "WeeklyDebriefRecord",
    "Activity",
    "ActivityEquipmentAssignment",
    "ActivityDetail",
    "ActivityInterval",
    "ActivityStream",
    "AthleteProfile",
    "Bike",
    "Shoe",
    "User",
    "Watch",
    "WellnessDaily",
    "IntegrationConnection",
    "CorosDailyData",
    "CorosSyncLock",
    "TrainingSession",
    "WeeklyTrainingPlan",
    "DailyContext",
    "Race",
    "RaceCourse",
    "RaceDebriefRecord",
    "ReturnToTrainingProgress",
    "AthleteConstraint",
    "PhysiologicalMeasurement",
    "Notification",
]

from .daily_checkin import DailyCheckIn
from .daily_adaptation import DailyAdaptationProposal
from .physiological_test_proposal import PhysiologicalTestProposal
from .session_execution_analysis import SessionExecutionAnalysis
from .push_subscription import PushSubscription
from .weekly_debrief import WeeklyDebriefRecord
