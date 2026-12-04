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
cd frontend && npm ci && npm run lint && npm test && npm run build   # tests : Vitest + jsdom (*.test.tsx)
./scripts/deploy-frontend.sh                # déploiement atomique (frontend seul)
sudo ./scripts/bootstrap/upgrade.sh --pull  # mise à niveau complète de la VM (sauvegarde, migrations, services)

# Contrôles CI locaux
bash ./scripts/maintenance/shellcheck.sh
./scripts/maintenance/check-version-consistency.sh
```

## Règles de travail
- GitHub (`marmoul70/OpenCoach`) est la sauvegarde de référence : travailler sur une branche, committer souvent, pousser, ouvrir une PR vers `main`.
- Avant chaque commit : `pytest -q` vert et `ruff check` sans nouvelle erreur ; `npm run lint`, `npm test` et `npm run build` si le frontend change.
- Une tâche ciblée par session. Ne pas reformater massivement des fichiers non concernés.
- Migrations : **ne jamais supprimer ni modifier une migration existante** (y compris les anciennes `ai_*`). Ajouter une nouvelle migration.
- Version : `VERSION` doit rester cohérent avec `frontend/package.json` (script check-version-consistency).
- Ne jamais committer `.env`, bases SQLite ou sauvegardes.
- Langue : code et commentaires en français, comme l'existant.

## Chantiers en cours (audit du 2026-12-02)
1. ✅ Sécurité (PR #54, #55) : `users.is_admin` (premier compte = admin), inscription réservée à l'admin après la première installation,
   sauvegardes réservées à l'admin, `.env` restauré seulement à la première installation, `CF-Connecting-IP` réécrit par nginx,
   sessions révocables (`users.session_version`, `POST /api/auth/logout-all`, changement de PIN), cookie `Secure` derrière le tunnel,
   en-têtes de sécurité nginx. ✅ CSP en `<meta>` injectée au build (`frontend/vite-plugins/csp.ts`), testée sur toutes les pages PC/mobile.
2. ✅ Nettoyage IA : modules `strategist_*`, `fake_strategist`, `strategy_parser`, `strategy_schema` et `coaching/profile_data_proposals.py`
   supprimés ; `sessions/coach_port.py` → `generator_port.py` (`SessionGeneratorPort`, `SessionGenerationRequest`),
   `fake_coach.py` → `fake_generator.py` ; migration `f3c9d7e2b514` supprime les tables `ai_*` ; variables `OPENCOACH_AI_*` retirées du `.env`.
3. ✅ Hygiène : test déplacé hors de `sql_training_session.py`, version FastAPI lue dans `VERSION`, `scripts/deploy_frontend.sh` supprimé,
   roadmap réécrite, docs historiques signalées. **ruff : 0 alerte, vérifié en CI** — garder `ruff check app tests` propre.
4. ✅ Frontend : 14 gros fichiers découpés (PR #59), puis les composants à logique concentrée refactorés en **hook + sous-composants**
   (PR #61 et suivante) : `BackupSection` (`useBackups`), `IntervalsSection` (`useIntervalsConnection`), `NotificationsSection`
   (`useNotifications`), `ActivityPage` (`useActivityPage`), `AthleteEquipmentSection` (`useEquipmentEditor`). JSX déplacé à l'identique,
   DOM vérifié identique avant/après dans le navigateur. La modale `FeelingDetails`, devenue inaccessible (le widget ouvre la page Ressenti),
   a été supprimée. Tests frontend : Vitest + Testing Library (`npm test`, en CI), un fichier `*.test.tsx` à côté de chaque composant refactoré.
   Node 20 sur la VM : Vitest tourne mais n'affiche pas le détail des échecs (`Map.groupBy`) ; la CI est en Node 22.

## État de la VM (audit du 2026-12-03)
Dépôt : `main` = `origin/main` (c9b83701), aucun commit non poussé ; seul `CLAUDE.md` n'était pas suivi.
Branche `fix/mobile-sidepanel-ios` jamais fusionnée : ses 4 correctifs iOS sont repris dans la PR #52 (`fix/ios-safe-areas`) ; supprimer la branche après fusion.

Constats VM :
5. Systemd : 1 service + 5 timers actifs, derniers runs en succès. ✅ `health-refresh` et `training-reminder` (installées hors dépôt)
   sont maintenant versionnées dans `systemd/` et gérées par `install-services.sh`.
6. Base : `data/opencoach.db` à jour (`alembic current` = head `d4f7a9c2e610`). Fichiers DB en 644 (mettre 600) ; dernières sauvegardes
   dans `data/backups/` datées du 2026-11-22. ✅ Nouveau `opencoach-backup.timer` (03:30, rétention 7 j, UMask 0077) — à installer ;
   reste à copier les archives hors de la VM.
7. ✅ `.env` (600) : les 7 variables `OPENCOACH_AI_*` ont été retirées.
8. nginx : identique au dépôt, écoute `0.0.0.0:80` (accès direct LAN possible en contournant Cloudflare, ce qui rend `CF-Connecting-IP` falsifiable),
   aucun `add_header` de sécurité, `X-Forwarded-Proto $scheme` = toujours `http` derrière le tunnel `cloudflared` → impacte le cookie `Secure`.
9. ✅ Déploiement : frontend redéployé (`0.8.5-c9b8370`). Tunnel `cloudflared` réparé le 2026-12-03 (token manquant, service en boucle).
10. Tests/lint : `pytest -q` 2854 OK ; `npm run lint` et `npm run build` OK. ✅ ruff 0.17.6 ajouté aux dépendances `[dev]` avec `[tool.ruff]`
    (règles E4/E7/E9/F) : 0 alerte, ruff exécuté en CI.
    ✅ Tests en doublon : 8 doublons identiques supprimés, 4 variantes masquées renommées et réactivées.
