"""Affiche le journal des problèmes dans le terminal (lecture seule).

    python -m opencoach.commands.show_problems          # à traiter
    python -m opencoach.commands.show_problems --all    # avec les traités
"""

from __future__ import annotations

import argparse
from collections.abc import Sequence

from sqlalchemy import select

from opencoach.database.models import ProblemReport
from opencoach.database.session import SessionLocal


def main(argv: Sequence[str] | None = None) -> int:
    parser = argparse.ArgumentParser(description="Journal des problèmes OpenCoach")
    parser.add_argument("--all", action="store_true", help="inclure les problèmes traités")
    parser.add_argument("--short", action="store_true", help="sans le détail")
    args = parser.parse_args(argv)

    query = select(ProblemReport).order_by(ProblemReport.last_seen_at.desc())
    if not args.all:
        query = query.where(ProblemReport.resolved_at.is_(None))
    with SessionLocal() as session:
        rows = list(session.scalars(query))
    for row in rows:
        state = "traité" if row.resolved_at else "à traiter"
        print(f"[{row.level} · {row.source} · {state}] {row.title}")
        print(
            f"  {row.location or '—'} · {row.occurrences} fois · "
            f"du {row.first_seen_at:%d/%m/%Y %H:%M} au {row.last_seen_at:%d/%m/%Y %H:%M} UTC"
            f" · version {row.version or '?'}"
        )
        if row.detail and not args.short:
            print("\n".join(f"    {line}" for line in row.detail.splitlines()))
        print()
    print(f"{len(rows)} problème(s).")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
