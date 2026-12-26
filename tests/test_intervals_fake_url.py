from opencoach.integrations.intervals.client import INTERVALS_BASE_URL, intervals_base_url


def test_seul_le_compte_fictif_va_au_faux_intervals(monkeypatch):
    monkeypatch.setenv("OPENCOACH_FAKE_INTERVALS_URL", "http://127.0.0.1:18555/api/v1/")
    assert intervals_base_url("i000000") == "http://127.0.0.1:18555/api/v1"
    assert intervals_base_url("i123456") == INTERVALS_BASE_URL


def test_une_adresse_hors_de_la_machine_est_ignoree(monkeypatch):
    monkeypatch.setenv("OPENCOACH_FAKE_INTERVALS_URL", "https://exemple.test/api/v1")
    assert intervals_base_url("i000000") == INTERVALS_BASE_URL
    monkeypatch.delenv("OPENCOACH_FAKE_INTERVALS_URL")
    assert intervals_base_url("i000000") == INTERVALS_BASE_URL
