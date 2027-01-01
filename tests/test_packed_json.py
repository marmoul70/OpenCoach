"""Courbes des sorties : écrites compressées, l'ancien texte reste lisible."""

import importlib

from alembic.migration import MigrationContext
from alembic.operations import Operations
from sqlalchemy import Column, Integer, MetaData, Table, create_engine, insert, select, text

from opencoach.database.packed_json import PackedJSON, pack, unpack

VALUES = [48.123456, None, 0, 152, 3.5] * 400


def _table(url="sqlite+pysqlite:///:memory:"):
    engine = create_engine(url)
    metadata = MetaData()
    table = Table("activity_streams", metadata, Column("id", Integer, primary_key=True), Column("data", PackedJSON))
    metadata.create_all(engine)
    return engine, table


def test_ecriture_compressee_et_ancien_texte_lisible():
    assert unpack(pack(VALUES)) == VALUES
    engine, table = _table()
    with engine.begin() as db:
        db.execute(insert(table).values(id=1, data=VALUES))
        db.execute(text("insert into activity_streams values (2, :data)"), {"data": str(VALUES).replace("None", "null")})
        db.execute(text("insert into activity_streams values (3, null)"))
        kind, size = db.execute(text("select typeof(data), length(data) from activity_streams where id = 1")).one()
        assert kind == "blob" and size < len(str(VALUES)) / 4
        assert db.execute(select(table.c.data).order_by(table.c.id)).scalars().all() == [VALUES, VALUES, None]


def test_la_conversion_garde_les_donnees_dans_les_deux_sens(tmp_path):
    migration = importlib.import_module(
        "opencoach.database.migrations.versions.c1e3a5d7f9b2_pack_activity_streams"
    )
    engine, table = _table(f"sqlite:///{tmp_path}/essai.db")
    with engine.begin() as db:
        for number in range(1, 121):
            db.execute(
                text("insert into activity_streams values (:id, :data)"),
                {"id": number, "data": str(VALUES + [number]).replace("None", "null")},
            )

    def run(change):
        with engine.connect() as db:
            context = MigrationContext.configure(db)
            with Operations.context(context), context.begin_transaction():
                change()

    for change, kind in ((migration.upgrade, "blob"), (migration.downgrade, "text"), (migration.upgrade, "blob")):
        run(change)
        with engine.connect() as db:
            assert db.execute(text("select distinct typeof(data) from activity_streams")).scalars().all() == [kind]
            rows = db.execute(select(table.c.data).order_by(table.c.id)).scalars().all()
        assert rows == [VALUES + [number] for number in range(1, 121)]
