"""Compare le calendrier de la montre au plan, pour chaque compte relié à COROS.

Lecture seule : rien n'est envoyé à COROS ni à l'athlète. Sert aux audits :
  python -m opencoach.commands.check_watch_calendar
"""

from __future__ import annotations

from sqlalchemy import select

from opencoach.database.models import IntegrationConnection
from opencoach.database.session import SessionLocal
from opencoach.environment import load_environment
from opencoach.services.watch_calendar_check import check_watch_calendar


def main() -> int:
    load_environment()
    with SessionLocal() as db:
        profile_ids = db.scalars(select(IntegrationConnection.athlete_profile_id).where(
            IntegrationConnection.provider == "coros",
            IntegrationConnection.enabled.is_(True),
        )).all()
        if not profile_ids:
            print("Aucun compte relié à COROS.")
        for profile_id in profile_ids:
            try:
                gaps = check_watch_calendar(db, profile_id)
            except Exception as exc:  # noqa: BLE001 - un compte n'empêche pas les autres
                print(f"{profile_id} : calendrier illisible ({type(exc).__name__}).")
                continue
            if gaps is None:
                print(f"{profile_id} : connexion COROS à réautoriser.")
            elif not gaps:
                print(f"{profile_id} : ta montre et le plan sont d'accord.")
            else:
                print(f"{profile_id} : {len(gaps)} écart(s)")
                for gap in gaps:
                    print(f"  - [{gap.kind}] {gap.text}")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
