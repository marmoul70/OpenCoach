# OpenCoach — instructions pour Claude Code

Coach d'entraînement personnel (course/trail), auto-hébergé sur une VM Debian (Proxmox).
**Coach 100 % Python, déterministe : aucune IA/LLM.** Ne jamais réintroduire d'appel à un modèle de langage.

## Stack
- Backend : Python 3.13, FastAPI, SQLAlchemy 2, Alembic, SQLite. Code dans `app/opencoach/`.
- Frontend : React 19 + TypeScript + Vite + Tailwind 4, dans `frontend/`. Lint : oxlint.
- Données : COROS (OAuth + MCP), Intervals.icu, Open-Meteo.
- Services : systemd (`systemd/`) — backend uvicorn + timers de synchro COROS, Intervals, débrief hebdo.
- Reverse proxy : nginx (`nginx/opencoach.conf`), exposé via Cloudflare.

## Architecture backend (`app/opencoach/`)
- `api/` routes FastAPI (une par domaine) → `services/`, `coaching/`, `planning/` → domaine (`models/`, `training/`, `physiology/`…)
- `database/models/` modèles SQLAlchemy, `database/repositories/` accès aux données (toujours filtrer par `athlete_profile_id`)
- `database/migrations/` Alembic
- `authentication/` cookie de session HMAC + PIN (scrypt), middleware `AuthenticationMiddleware`
- `backup/` sauvegarde/restauration ZIP, `integrations/` COROS, Intervals, Open-Meteo
- `security.py` chiffrement Fernet des secrets (clé `OPENCOACH_SECRET_KEY`)

## Commandes
```bash
# Backend
python -m pip install -e ".[dev]"
pytest -q                                  # suite complète (~350 fichiers)
pytest -q tests/test_xxx.py -k nom          # cibler
ruff check app tests
alembic upgrade head                        # migrations
./scripts/dev/start-backend.sh

# Frontend
cd frontend && npm ci && npm run lint && npm run build
./scripts/deploy-frontend.sh                # déploiement atomique

# Contrôles CI locaux
bash ./scripts/maintenance/shellcheck.sh
./scripts/maintenance/check-version-consistency.sh
```

## Règles de travail
- GitHub (`marmoul70/OpenCoach`) est la sauvegarde de référence : travailler sur une branche, committer souvent, pousser, ouvrir une PR vers `main`.
- Avant chaque commit : `pytest -q` vert et `ruff check` sans nouvelle erreur ; `npm run build` si le frontend change.
- Une tâche ciblée par session. Ne pas reformater massivement des fichiers non concernés.
- Migrations : **ne jamais supprimer ni modifier une migration existante** (y compris les anciennes `ai_*`). Ajouter une nouvelle migration.
- Version : `VERSION` doit rester cohérent avec `frontend/package.json` (script check-version-consistency).
- Ne jamais committer `.env`, bases SQLite ou sauvegardes.
- Langue : code et commentaires en français, comme l'existant.

## Chantiers en cours (audit du 2026-12-02)
1. Sécurité : inscription ouverte, sauvegardes/restauration sans rôle admin (et restauration du `.env`), verrouillage PIN par IP falsifiable via `CF-Connecting-IP`, sessions non révocables, cookie non `Secure` derrière Cloudflare, en-têtes nginx.
2. Nettoyage IA : supprimer `planning/season/strategist_*`, `fake_strategist.py`, `strategy_parser.py` et leurs exports ; renommer `sessions/coach_port.py` / `fake_coach.py` ; nouvelle migration qui supprime les tables `ai_coach_preferences` et `ai_data_proposals`.
3. Hygiène : fonction de test collée dans `database/repositories/sql_training_session.py`, imports inutilisés, `version` FastAPI à aligner, doublon `scripts/deploy_frontend.sh`, docs obsolètes (roadmap Suunto/Telegram).
4. Frontend : aucun test, composants de 2 500 à 4 000 lignes à découper.

## État de la VM (audit du 2026-12-03)
Dépôt : `main` = `origin/main` (c9b83701), aucun commit non poussé ; seul `CLAUDE.md` n'était pas suivi.
Branche locale `fix/mobile-sidepanel-ios` identique à l'origine mais pas fusionnée dans `main` (12 commits) : fusionner ou supprimer.

Constats VM :
5. Systemd : 1 service + 5 timers actifs, derniers runs en succès. Les unités installées = templates du dépôt (placeholders remplacés),
   mais `opencoach-health-refresh.{service,timer}` et `opencoach-training-reminder.{service,timer}` sont installées **sans être dans `systemd/`**.
6. Base : `data/opencoach.db` à jour (`alembic current` = head `d4f7a9c2e610`). Fichiers DB en 644 (mettre 600) ; dernières sauvegardes
   dans `data/backups/` datées du 2026-11-22 → aucune sauvegarde automatique (ni timer ni cron).
7. `.env` (600) : contient encore 7 variables `OPENCOACH_AI_*` (`AI_ENABLED=true`, provider ollama) absentes de `infra/.env.example` → à retirer avec le nettoyage IA.
8. nginx : identique au dépôt, écoute `0.0.0.0:80` (accès direct LAN possible en contournant Cloudflare, ce qui rend `CF-Connecting-IP` falsifiable),
   aucun `add_header` de sécurité, `X-Forwarded-Proto $scheme` = toujours `http` derrière le tunnel `cloudflared` → impacte le cookie `Secure`.
9. Déploiement : frontend servi = release `0.8.5-5333057`, en retard de 2 commits sur `main` (`BackupSection.tsx`, `backupApi.ts`) → redéployer.
10. Tests/lint : `pytest -q` 2850 OK ; `npm run lint` et `npm run build` OK. **ruff absent du venv et des dépendances `[dev]`, aucune config `[tool.ruff]`**
    (ruff 0.17 : 1506 alertes, dont 74 F401, 14 F821, 17 F811). F811 dans les tests = **~12 tests en doublon masqués, jamais exécutés**
    (`test_constraint_recovery_impact.py`, `test_profile_api.py`, `test_weekly_stimulus_demand.py`, `test_session_duration_allocator.py`).
    F821 réels : `date` non importé dans `coaching/daily_session_rescheduling_application.py` (annotation seulement), fonction de test dans `sql_training_session.py`.
