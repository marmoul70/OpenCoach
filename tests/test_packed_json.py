"""Courbes des sorties : lues en texte comme compressées."""

from sqlalchemy import Column, Integer, MetaData, Table, create_engine, insert, select, text

from opencoach.database import packed_json
from opencoach.database.packed_json import PackedJSON, pack, unpack

VALUES = [48.123456, None, 0, 152, 3.5] * 400


def _table():
    engine = create_engine("sqlite+pysqlite:///:memory:")
    metadata = MetaData()
    table = Table("streams", metadata, Column("id", Integer, primary_key=True), Column("data", PackedJSON))
    metadata.create_all(engine)
    return engine, table


def test_les_deux_formes_se_lisent():
    assert unpack(pack(VALUES)) == VALUES
    engine, table = _table()
    with engine.begin() as db:
        db.execute(insert(table).values(id=1, data=VALUES))
        db.execute(text("insert into streams values (2, :data)"), {"data": pack(VALUES)})
        db.execute(text("insert into streams values (3, null)"))
        assert db.execute(select(table.c.data).order_by(table.c.id)).scalars().all() == [VALUES, VALUES, None]


def test_ecriture_compressee(monkeypatch):
    monkeypatch.setattr(packed_json, "WRITE_PACKED", True)
    engine, table = _table()
    with engine.begin() as db:
        db.execute(insert(table).values(id=1, data=VALUES))
        kind, size = db.execute(text("select typeof(data), length(data) from streams")).one()
        assert kind == "blob" and size < len(str(VALUES)) / 4
        assert db.execute(select(table.c.data)).scalar_one() == VALUES
