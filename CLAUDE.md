# OpenCoach — instructions pour Claude Code

Coach d'entraînement personnel (course/trail), auto-hébergé sur une VM Debian (Proxmox).
**Coach 100 % Python, déterministe : le moteur ne fait jamais appel à une IA.** Seule exception, voulue par l'athlète (2026-12-19) : CoachIA (point 105), discussion **facultative** installée avec `--ia`, avec le compte IA de chaque athlète, qui explique et propose mais ne décide rien et ne touche jamais au code ni à la structure d'OpenCoach. Sans `--ia`, aucun appel à un modèle de langage.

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
python -m opencoach.commands.export_openapi && (cd frontend && npm run api:types)   # dès qu'une route change : schéma + types de l'écran
./scripts/deploy-frontend.sh                # déploiement atomique (frontend seul)
./scripts/deploy-backend.sh                 # met origin/main en production (version figée, migration essayée sur copie, retour auto)
./scripts/rollback-backend.sh               # revient à la version précédente du serveur (--list pour les voir)
sudo ./scripts/bootstrap/upgrade.sh --pull  # mise à niveau complète de la VM (sauvegarde, migrations, services)
sudo ./scripts/bootstrap/upgrade.sh --ia    # + CoachIA (Claude Code, bibliothèque Anthropic) ; sans --ia : aucune IA

# Contrôle visuel (serveur vide, athlète fictif, 29 pages × 360 / 390 sombre / 1280 px, captures dans visual-report/)
bash tests/visual/run.sh   # VISUAL_PAGES=coach,meteo : ces pages seulement ; en local : LD_LIBRARY_PATH des pwlibs + PLAYWRIGHT_CHROMIUM (voir mémoire captures-navigateur)

# Contrôles CI locaux
bash ./scripts/maintenance/shellcheck.sh
./scripts/maintenance/check-version-consistency.sh
```

## Règles de travail
- Fin de chantier : ajouter son point numéroté dans `docs/HISTORIQUE.md` ; n'ajouter ici qu'une **règle durable**, en une ligne.
- GitHub (`marmoul70/OpenCoach`) est la sauvegarde de référence : travailler sur une branche, committer souvent, pousser, ouvrir une PR vers `main`.
- Avant chaque commit : `pytest -q` vert et `ruff check` sans nouvelle erreur ; `npm run lint`, `npm test` et `npm run build` si le frontend change.
- Une tâche ciblée par session. Ne pas reformater massivement des fichiers non concernés.
- Migrations : **ne jamais supprimer ni modifier une migration existante** (y compris les anciennes `ai_*`). Ajouter une nouvelle migration.
- Version : **l'augmenter à chaque modification livrée** (demande de l'athlète, 2026-12-15), dans la même PR :
  `./scripts/maintenance/set-version.sh X.Y.Z` (met à jour `VERSION`, `pyproject.toml`, `frontend/package.json` et son verrou). Correction ou
  retouche = dernier chiffre ; nouvelle fonction = chiffre du milieu. Puis redémarrer le backend, qui lit `VERSION`.
- « Quoi de neuf » : toute livraison visible par l'athlète ajoute une entrée en tête de `frontend/src/modules/whatsNew/releases.ts`
  (version, date, titre, deux lignes au plus, au « tu », sans détail technique ni administration).
- Ne jamais committer `.env`, bases SQLite ou sauvegardes.
- **Carte foncée en tête** (demande de l'athlète, 2026-12-31) : sur chaque page de contenu, la carte la plus importante est foncée (jeton
  `--oc-nav-bg`, `oc-night-glow`, `ring-1 ring-white/5`, textes `--oc-night-text-*`, comme `Card tone="night"`). Une seule par page. Exceptions :
  menus de rubriques (Réglages, Documentation, Administration hors Vue d'ensemble), éditeur de parcours et Rappels (retiré à la
  demande de l'athlète : une simple liste).
- **Rien ne fait attendre l'écran** (demande de l'athlète, 2026-12-29) : tout ce qui peut bloquer l'interface passe en tâche de fond dans le moteur
  (`services/background.py`) : e-mail, notification envoyée pendant une requête, export, sauvegarde, copie, fichier à préparer, calcul de plus
  d'une seconde. `run_later` pour lancer et oublier, `start` pour une tâche que l'écran suit (`GET /api/jobs/{id}`, fichier par
  `/api/jobs/{id}/file`, `core/jobs/` côté écran avec un message qui reste pendant l'attente) ; un import lu dans une route `async def`
  passe par `run_in_threadpool`. Seuls restent directs les essais dont l'athlète attend le verdict (e-mail de test, test COROS).
- Langue : code et commentaires en français, comme l'existant.
- Interface : **pas de contenu qui se déplie dans la page (dropdown, accordéon, « voir plus »)**. Le détail s'ouvre dans un panneau latéral
  (`DetailRow` = ligne à toucher + panneau, `PagePanel` = panneau seul, `components/ui/DetailPanel.tsx`), formulaires d'ajout et de modification
  compris (demande de l'athlète, 2026-12-13). `SidePanel` (`placement="auto"` par défaut) : **sur téléphone, tout panneau monte du bas, sans exception**
  (CoachIA et recherche compris, `tall` = pleine hauteur), panneau latéral sur PC seulement (demandes de l'athlète, 2026-12-30) ; ne jamais
  forcer `right` ; `bottom` = menu « Plus ». Restent dans la page : « Voir plus » du fil des sorties (suite de la liste), champs `<select>` natifs, et le menu d'actions
  « Options » (`components/ui/ActionMenu.tsx`, demande de l'athlète du 2026-12-15) : des actions seulement, jamais de contenu ; et les groupes
  du menu latéral PC (`components/navigation/AppNavigation.tsx`, demande de l'athlète du 2026-12-27) : Préparer, Suivre et Gérer s'ouvrent au clic,
  un seul à la fois (celui de la page en cours ouvert d'office), bulle de ses pages au clic quand le menu est replié : de la navigation, jamais de contenu.

## Règles durables par domaine
Le détail de chaque chantier (fichiers, choix, raisons) est dans `docs/HISTORIQUE.md`, points numérotés 1 à 314 et suivants. **Avant de toucher à un domaine, y chercher son point**
(`grep -n "mot" docs/HISTORIQUE.md`). Les numéros entre parenthèses y renvoient.

### Coach et moteur
- Le programme ne propose **jamais** de séance allégée, adaptée ou remplacée : garder, inverser avec une plus facile, annuler, déplacer si indisponible. Rien n'est appliqué sans l'athlète (30, 31).
- Deux séances dures par semaine au plus (seuil 2, VMA, côtes, descentes) ; le seuil 1 n'est pas dur (125). Trail : toujours une séance en courant, toute la gamme d'intensités (48, 125). Débutant : une seule dure (312). 50 ans et plus : 72 h entre deux dures (259).
- Endurance facile en un seul bloc, sans échauffement (49). Échauffement ≥ 20 min, retour au calme ≥ 10 min (62). Allures de travail à ±5 s/km, guidées à l'allure sur la montre (57). Jamais deux fois la même durée de répétition dans la semaine (57).
- Volume du profil = moyenne, jamais un plafond (48). Plafonds : sortie ≤ +15 % de la plus longue des 30 jours (256), semaine ≤ 1,3 × la moyenne de 4 semaines (127). Semaine commencée = garde son type ; refaite à partir de demain (133).
- Toutes les courses ont leur préparation (47) ; `api/coach_trajectory_parts.py` applique les mêmes règles que le programme : modifier les deux ensemble. Point faible : change la nature des séances, jamais leur nombre (313).
- Séance en plus : une seule règle, `training/extra_session.py` et `core/training/extraSession.ts` (305) ; `split_week_work` compte la semaine (55). Jamais d'association automatique d'une sortie à une séance (6).
- Une séance à garder quand la semaine est refaite porte un repère dans sa prescription (`athlete_move`, `athlete_swap`, `warmup_extended`, `cancelled_by_absence`).
- Un test de terrain, une VMA, un niveau ou un seuil se **proposent** ; validés, ils valent pour les séances suivantes (164, 208, 312).
- Changement voulu du moteur : relire l'écart des saisons de référence, puis `OPENCOACH_UPDATE_GOLDEN=1 pytest -q tests/test_golden_seasons.py` (198). « La méthode du coach » (`help/content/method.ts`) suit dans la même PR (205).
- Débriefs et bilans : les anciens ne sont jamais recalculés ; changer le calcul du bilan de course = augmenter `DEBRIEF_VERSION` (83). FC douteuse écartée par `training/heart_rate_quality.py` (297).
- Nouvel exercice = fiche du catalogue + fiche d'exécution + souffle + règle de `muscleMap.ts` + dessin vérifié à l'œil (64, 229, 307, 309).
- Hors charge et hors programme : souplesse, gammes, respiration, proprioception, musculation et HIIT à la carte (63, 65, 141, 145, 150).

### COROS, Intervals.icu et autres services
- COROS renomme ses outils sans prévenir : tout `call_tool` figure dans `REQUIRED_TOOLS` (69, 116). Il ne sait ni déplacer ni supprimer une séance planifiée (246). Pas de rattrapage de l'historique des détails (11).
- Le coach lit la montre par `services/device_status.py`, jamais une table d'un fournisseur ; les échelles de charge de COROS et d'Intervals ne se mélangent pas (136). Envois la veille à 20 h (104, 175).
- Les doublons entre fournisseurs restent en base, filtrés à la lecture (15, 16) : ne pas les supprimer.
- BRouter de la VM d'abord, service public en secours, un calcul à la fois (40, 41). Une route qui appelle un service extérieur a sa règle dans `services/rate_limits.py` (200).
- CoachIA ne cite que des codes calculés par le serveur ; l'athlète applique (108, 110, 112). Jamais d'appel au vrai Claude en test.

### Données, sécurité, comptes
- Toute lecture ou écriture filtrée par athlète ; `tests/test_data_isolation.py` appelle toutes les routes : ranger un nouveau paramètre dans `PARAM_TABLES` ou `PARAM_SKIPPED` (199).
- Table liée à un compte sans clé étrangère : l'ajouter à `delete_account` (201). Changer le fond des textes légaux = augmenter `TERMS_VERSION` (202).
- Secrets et documents chiffrés par `SecretCipher`, jamais renvoyés (114, 153). Ne pas assouplir la CSP (58). Dépôt public : données neutres seulement, aucun nom, lieu ni course réels (156).
- Courbes des sorties (`activity_streams.data`) : lues par SQLAlchemy seulement, jamais en SQL (`json_each`), elles sont compressées (315, 316).
- Une date se lit à l'heure de Paris, les heures en base sont en UTC (161). Migrations additives : un retour arrière ne touche que le code (194).
- Une route `async def` ne fait que lire le corps, le reste passe par `run_in_threadpool` (274). Un calcul répété jour par jour passe par `over_period` (308). Cache en mémoire = `clear_…_cache` dans `conftest.py`.
- Essais sur copie de base : poser `OPENCOACH_DATABASE_URL` **et** `OPENCOACH_HOME`, vérifier `engine.url` (30, 197) ; ne jamais y appliquer une carte de CoachIA ni envoyer à COROS (108).

### Interface
- Textes au « tu », ≥ 13 px ; champs ≥ 16 px sur mobile, sinon Safari zoome (32). Cobalt pour les actions ; aucun vert sauf la zone 1 et `--oc-check` (19, 269). Indicateur hors de sa plage : orange par `indicatorTone.ts`, jamais rouge (271).
- Briques à réutiliser : `ui/Card.tsx` (280), `WorkoutHero` + `StepList` pour décrire une séance (283), `chipClass`, `Switch` (285), `segmentClass` (288), `ErrorText` (287), squelettes de `Skeletons.tsx` (291), `MuscleBody` (294), `SyncBadge` (170), `BackLink`, `roundTool`, `.oc-page-shell` et `oc-page-title` (306), `NightWatermark` + `oc-night-glow` pour la carte foncée (287, 311).
- Donnée lue sur le serveur et affichée : `useRemembered` (314). Mêmes mots, zones et couleurs de séance partout : `sessionTypeLabel.ts`, `today/zones.ts` (151).
- Nouvelle route : réponse décrite (`BaseModel` ou `TypedDict`, jamais `-> dict`) (317). Appel de l'API typé par `ApiResponse` ou `fromServer` (298). Action qui change un compteur : `thenRefreshBadges` (241) ; une pastille de sous-menu remonte sur l'avatar (251).
- Grille dont un texte est tronqué : fixer la colonne en `minmax(0,1fr)` (101). Carte Leaflet avec boutons : conteneur `isolate` (169).
- Nouvelle page : groupe du menu (73), rubrique de la Documentation (45), `PAGES` de `tests/visual/pages.mjs` (299).

### Livraison et VM
- `./scripts/deploy-backend.sh` puis `./scripts/deploy-frontend.sh` (194). Les tâches planifiées tournent sur la version figée. Nouveau script exécutable : `git update-index --chmod=+x`.
- Nouvelle dépendance de la VM : par les scripts d'installation (44). oxlint figé en 1.78.0 (24). Alertes B023 de ruff : faux positifs connus (192).
- **Arrêter tout serveur d'essai, navigateur et test dès la vérification finie** (demande de l'athlète, 2027-01-01) et vérifier qu'il n'en reste pas.

### Déjà refusé par l'athlète (ne pas reproposer)
Connexion Suunto directe, zones de chasse, tuiles d'état dans les Réglages, affectation des chaussures à l'historique Strava, saisie manuelle du ravitaillement (sauf les prises facultatives),
carte foncée sur Rappels, grande liste de matériel dans une séance, seconde séance de renfo fixe, débrief de renfo.
