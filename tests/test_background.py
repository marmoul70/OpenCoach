"""Tâches de fond : suivi par le compte qui les lance, échec expliqué, fichier à télécharger."""

from __future__ import annotations

from pathlib import Path
from uuid import uuid4

from fastapi import FastAPI
from fastapi.testclient import TestClient

from opencoach.api import jobs as jobs_api
from opencoach.authentication.dependencies import get_current_user_id
from opencoach.services import background


def _client(user_id):
    app = FastAPI()
    app.include_router(jobs_api.router)
    app.dependency_overrides[get_current_user_id] = lambda: user_id
    return TestClient(app)


def test_tache_suivie_seulement_par_son_compte(tmp_path: Path):
    owner, other = uuid4(), uuid4()
    archive = tmp_path / "export.zip"
    archive.write_bytes(b"PK")

    def work(job):
        job.file, job.filename, job.media_type = archive, "mes-donnees.zip", "application/zip"
        return {"size": 2}

    job = background.start("account_export", owner, work)
    mine = _client(owner)
    state = mine.get(f"/api/jobs/{job.id}").json()
    assert state["status"] == "done" and state["has_file"] is True and state["result"] == {"size": 2}
    download = mine.get(f"/api/jobs/{job.id}/file")
    assert download.status_code == 200 and download.content == b"PK"
    assert "mes-donnees.zip" in download.headers["content-disposition"]

    stranger = _client(other)
    assert stranger.get(f"/api/jobs/{job.id}").status_code == 404
    assert stranger.get(f"/api/jobs/{job.id}/file").status_code == 404


def test_echec_explique_ou_message_simple():
    owner = uuid4()

    def explained(_job):
        raise background.JobError("Le NAS ne répond pas.")

    def crash(_job):
        raise RuntimeError("détail technique")

    assert background.start("backup_export", owner, explained).message == "Le NAS ne répond pas."
    failed = background.start("backup", owner, crash)
    assert failed.status == "error" and failed.message == background.GENERIC_ERROR


def test_meme_tache_en_cours_non_relancee(monkeypatch):
    monkeypatch.setattr(background, "INLINE", False)
    calls = []
    monkeypatch.setattr(background, "_submit", lambda fn: calls.append(fn))
    owner = uuid4()
    first = background.start("backup", owner, lambda job: None)
    second = background.start("backup", owner, lambda job: None)
    assert first is second and len(calls) == 1


def test_run_later_n_arrete_rien():
    called = []

    def boom():
        called.append(True)
        raise RuntimeError("panne")

    background.run_later(boom)  # l'échec part dans le journal, rien ne remonte
    assert called == [True]
