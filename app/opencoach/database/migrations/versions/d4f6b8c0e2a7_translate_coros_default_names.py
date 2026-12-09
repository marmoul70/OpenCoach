"""noms par défaut COROS en anglais (« Outdoor Run »…) → libellés français

Sorties COROS déjà enregistrées et séances complémentaires créées à partir
de leur nom. La synchro traduit désormais ces noms
(``integrations.coros.activity_mapper.DEFAULT_NAME_TRANSLATIONS``) ; seuls
les noms exactement égaux à un nom par défaut sont changés.

Revision ID: d4f6b8c0e2a7
Revises: c7e9a1b3d582
Create Date: 2026-12-09
"""

from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa


revision: str = "d4f6b8c0e2a7"
down_revision: Union[str, Sequence[str], None] = "c7e9a1b3d582"
branch_labels = None
depends_on = None

TRANSLATIONS = (
    ('Outdoor Run', 'Course extérieure'),
    ('Indoor Run', 'Course sur tapis'),
    ('Treadmill', 'Course sur tapis'),
    ('Trail Run', 'Trail'),
    ('Track Run', 'Piste'),
    ('Hike', 'Randonnée'),
    ('Walk', 'Marche'),
    ('Road Bike', 'Vélo'),
    ('Bike', 'Vélo'),
    ('Indoor Cycling', "Vélo d'intérieur"),
    ('Indoor Bike', "Vélo d'intérieur"),
    ('Gravel Bike', 'Gravel'),
    ('Mountain Bike', 'VTT'),
    ('Pool Swim', 'Natation piscine'),
    ('Open Water', 'Eau libre'),
    ('Gym Cardio', 'Cardio en salle'),
    ('Strength', 'Renforcement musculaire'),
    ('Flatwater', 'Eau calme'),
    ('Soccer', 'Football'),
    ('Hybrid Fitness', 'Entraînement hybride'),
)


def upgrade() -> None:
    connection = op.get_bind()
    for english, french in TRANSLATIONS:
        parameters = {"french": french, "english": english}
        connection.execute(
            sa.text(
                "UPDATE activities SET name = :french "
                "WHERE provider = 'coros' AND name = :english"
            ),
            parameters,
        )
        connection.execute(
            sa.text(
                "UPDATE training_sessions SET title = :french "
                "WHERE type = 'supplementary' AND title = :english"
            ),
            parameters,
        )


def downgrade() -> None:
    # Plusieurs noms anglais donnent le même libellé : pas de retour fiable.
    pass
