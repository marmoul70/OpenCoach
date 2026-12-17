"""Réserve de connexions : une rafale de requêtes ne doit jamais figer le serveur."""

from opencoach.database.session import create_database_engine


def test_file_database_never_waits_for_a_connection(tmp_path):
    engine = create_database_engine(f"sqlite:///{tmp_path / 'essai.db'}")
    # Plus que l'ancien plafond (15) : la 16e attendait 30 secondes.
    connections = [engine.connect() for _ in range(40)]
    try:
        assert engine.pool.checkedout() == 40
    finally:
        for connection in connections:
            connection.close()
        engine.dispose()


def test_memory_database_still_opens():
    engine = create_database_engine("sqlite:///:memory:")
    with engine.connect() as connection:
        assert connection.exec_driver_sql("select 1").scalar() == 1
