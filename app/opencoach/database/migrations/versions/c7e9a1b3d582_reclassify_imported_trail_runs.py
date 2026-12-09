"""sorties importées : courses nommées trail ou très vallonnées → « Trail »

L'export Strava classe le trail en « Course extérieure ». Même règle que
``services.fit_import.refine_trail_sport`` : nom contenant « trail », ou
au moins 25 m de D+ par km sur 2 km et plus. Seules les sorties
importées depuis un fichier (fournisseur ``fit``) sont concernées ; leur
appareil « Strava » (fichier réécrit par Strava) est aussi effacé.

Revision ID: c7e9a1b3d582
Revises: b6d8f0a2c364
Create Date: 2026-12-09
"""

from typing import Sequence, Union

from alembic import op


revision: str = "c7e9a1b3d582"
down_revision: Union[str, Sequence[str], None] = "b6d8f0a2c364"
branch_labels = None
depends_on = None


def upgrade() -> None:
    op.execute(
        """
        UPDATE activities
        SET sport_type = 'Trail'
        WHERE provider = 'fit'
          AND sport_type IN ('Course extérieure', 'Run')
          AND (
            lower(name) LIKE '%trail%'
            OR (
              distance_m >= 2000
              AND elevation_gain_m IS NOT NULL
              AND elevation_gain_m * 1000.0 / distance_m >= 25
            )
          )
        """
    )
    # Strava réécrit les fichiers FIT : « Strava » n'est pas la montre.
    op.execute(
        "UPDATE activities SET device_name = NULL "
        "WHERE provider = 'fit' AND device_name = 'Strava'"
    )


def downgrade() -> None:
    # Reclassement de données : l'ancien type n'est pas conservé.
    pass
