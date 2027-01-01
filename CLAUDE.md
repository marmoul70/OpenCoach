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
bash tests/visual/run.sh   # en local : LD_LIBRARY_PATH des pwlibs + PLAYWRIGHT_CHROMIUM (voir mémoire captures-navigateur)

# Contrôles CI locaux
bash ./scripts/maintenance/shellcheck.sh
./scripts/maintenance/check-version-consistency.sh
```

## Règles de travail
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
   Node 22 (utilisateur, `~/.local/bin`) comme la CI ; Node 20 système encore présent pour `sudo upgrade.sh`.
5. ✅ Coach (PR #68 à #73) : préparation de toutes les courses (`planning/readiness/`, `weekly/race_week.py`) ; volume déclaré
   indicatif, dépassement validé ou semaine réduite (`coaching/volume_check.py`, `api/coaching/volume.py`, migration `a7d3e9b1c452`) ;
   rotation trail (`weekly/trail_rotation.py`) ; variantes de séances et exercices de renforcement (`prescription/intervals.py`,
   `prescription/strength.py`) ; la fiche de séance (`coaching/session_guidance.py`) reprend les blocs prescrits ; les séances
   de côte et de descente partent vers COROS sans cible d'intensité. Le renforcement reste refusé par COROS MCP.
6. ✅ Conseils et suivi (PR #75 à #86) : « Pour toi » (`coaching/personal_advice*.py`), plan de course (`planning/race_plan.py`),
   seuil FC proposé, « Le mot du coach » (`coaching/week_outlook.py`) ; chaussures modifiables et affectation automatique des
   nouvelles sorties (`equipment/auto_assignment.py`, migration `b8e2f4a6c913`) ; échelle de charge par athlète
   (`training/load_scale.py`) ; briefing du jour (`coaching/daily_briefing.py`) ; rappels d'association de sortie
   (`coaching/activity_link_reminder.py`, jamais d'association automatique : l'athlète garde la main) et de check-in
   (`coaching/checkin_reminder.py`) ; encart « À régler » (`GET /api/coach/pending-sessions`) ; garde-fous de synchro COROS
   (`services/sync_watchdog.py`, état anti-doublon dans `data/notifications/system-alerts.json`, isolé en test par `conftest.py`).
7. Données COROS complètes : détail des sorties lu dans le fichier FIT (`integrations/coros/fit_detail.py`, dépendance `fitdecode` ;
   flux FC, allure, cadence, puissance, altitude, GPS, allure ajustée), téléchargé pendant les synchros pour les sorties des
   3 derniers jours seulement (`services/coros_activity_details.py`, pas de rattrapage de l'historique, choix de l'athlète) ;
   récupération, VO2max, seuil et prédictions (`services/coros_fitness_status.py`, carte « Forme COROS », briefing).
   Page d'une sortie `/activities/<fournisseur>/<id>` (`modules/activities/ActivityDetailPage/`) : chiffres, courbe, zones,
   tours, analyse du coach et conseils (`coaching/activity_analysis.py`), séance associée (débrief + consignes données),
   carte Leaflet + fonds OpenStreetMap (CSP `img-src` : tile.openstreetmap.org), météo de la sortie
   (`weather/activity_weather.py`, `GET /api/activities/{id}/weather`), matériel (`PUT /api/activities/{id}/shoe`).
   Courbes synchronisées FC/allure (+ allure ajustée)/altitude/cadence/puissance avec curseur commun repéré sur la carte
   (`modules/activities/ActivityCharts/`) ; montées/descentes et meilleurs efforts (`training/activity_segments.py`,
   un clic surligne le tronçon) ; ressenti noté sur la montre (« Perceived Effort » du résumé COROS, ou `feel` Intervals)
   affiché en bonhomme et lu par l'analyse du coach (`coaching/athlete_feel.py`).
8. ✅ Refonte « OpenCoach Allure » (PR #94, version 1.0.0) : 4 onglets (`app/routes.ts`, `components/navigation/`),
   écrans Aujourd'hui (`modules/today/`), Activités (fil + vignettes `GET /api/activities/previews`), Plan (`training/plan/`),
   Courses, Forme (`health/FormeParts.tsx`), Coach (`coach/CoachPage/`). Règles : jetons de `design-system/tokens.css`,
   cobalt pour les actions et « réussi » (**aucun vert**), texte ≥ 13 px, en-têtes `oc-page-*`, chargement = barre fine
   (`components/feedback/OpenCoachLoadingScreen.tsx`). Ancien tableau de bord et système de widgets supprimés.
9. ✅ Évolutions de décembre (PR #101 à #108) : sélecteur de ville Météo (`weather/cityStorage.ts`, géocodage Open-Meteo,
   CSP `connect-src`) ; parcours GPX des courses (`planning/race_course.py`, table `race_courses`, migration `c5e1a7d3f294`,
   `GET/PUT/DELETE /api/races/{id}/course`) ; bilan après course (`planning/race_debrief.py`, `GET /api/races/{id}/debrief`) ;
   progression multi-mois dans Forme (`services/training_trends.py`, `GET /api/training-stats/trends`, une source par mesure :
   les échelles CTL COROS et Intervals diffèrent ; jetons `--oc-chart-1/2`) ; reprise après blessure ou maladie
   (`coaching/return_to_training_plan.py`, `services/return_to_training.py`, `/api/coach/return-to-training`, table
   `return_to_training_progress`, migration `d2b8f6a1c473` ; les réponses de l'athlète alimentent le feu vert RETURN_TO_TRAINING
   via `WeeklyPlanningContextBuilder.return_progress_provider`) ; briefing du matin (`coaching/morning_briefing.py`,
   `services/morning_briefing.py`, envoyé par `refresh_daily_health` 8 h–10 h, remplace le rappel de check-in) ; mode hors
   ligne (`public/sw.js` cache `opencoach-data-v1`, effacé à chaque connexion/déconnexion, `modules/pwa/OfflineBanner.tsx`) ;
   Réglages → Comptes (`api/admin_accounts.py`, `settings/AccountsSection.tsx`).
10. ✅ Évolutions du 9 décembre (PR #110 à #120) : tronçons du parcours en panneau latéral ; arrêt blessure/maladie déclaré
   seulement depuis le check-in (`ReturnToTraining/StopSuggestion.tsx`, la carte de reprise ne sert qu'au suivi) ; renforcement
   léger (RPE 3–4) en reprise (`prescription/physiological.py`) ; temps de passage calés sur l'allure réelle en relief
   (`training/climb_profile.py`, flux FIT, dès 3 sorties) ; séances de côte/descente calées sur la prochaine course
   (`planning/course_terrain.py`, `services/course_terrain.py` : trace GPX, sinon relief estimé d'après km et D+) ;
   météo du jour J dès J-16 (`weather/race_weather.py`, `GET /api/races/{id}/weather`) ; fiche de course imprimable
   (`RaceDetails/RaceSheet.tsx`, CSS print dans `index.css`) ; bilan du mois en notification du 1er au 3
   (`coaching/monthly_summary.py`, `services/monthly_summary.py`) ; agenda iCalendar des courses seulement
   (`planning/race_calendar.py`, `api/race_calendar.py`, table `calendar_feeds`, migration `e4a9c2f7b158`, préfixe public
   `/api/calendar/feed/` dans `AuthenticationMiddleware.PUBLIC_PREFIXES`, Réglages → Agenda des courses).
   Usure des chaussures : déjà couverte (`shoes.max_distance_km`, Matériel, « Pour toi »), ne pas la refaire.
11. ✅ Heure de départ des courses (PR #122, `races.start_time`, migration `f1b3d5c7a926`) : météo du jour J, heures de passage
   de la fiche, créneau horaire dans l'agenda (rappel veille 18 h) ; sans heure, départ supposé à 8 h. Détail d'une sortie COROS
   récupérable à la demande (PR #123, `POST /api/activities/{id}/detail/fetch`, `MissingDetailNotice.tsx`) : l'automatique reste
   limité aux 3 derniers jours, jamais de rattrapage global.
   Eau des ravitos majorée pour la chaleur prévue dès J-16 (PR #125, `race_day_heat` dans `api/race_courses.py`, prévisions
   en cache 1 h dans `weather/race_weather.py`) ; édition précédente d'une course (PR #126, `planning/race_editions.py`,
   `GET /api/races/{id}/previous-edition`) ; sortie longue : pentes de la prochaine course et répétition générale la semaine
   du pic (PR #127, `long_run_guidance`, `TrainingWeekEnvelope.long_run_rehearsal`). Alerte de charge : NON faite, doublon
   du briefing du matin (« fatigue accumulée ») et de « Pour toi » (ATL − CTL ≥ 15).
12. ✅ Corrections du 9 décembre (PR #129 à #135) : fiche de course en PDF sans dépendance (`core/pdf/simplePdf.ts`, partage iOS,
   `window.print()` ignoré en PWA) ; comptes modifiables et supprimables (`services/account_deletion.py`, parcours générique des FK,
   `components/ui/ConfirmDialog.tsx`) ; GPX dès la création de la course ; ville choisie dans Réglages → Localisation, coordonnées
   déduites (toujours utiles au backend : briefing, météo des courses et sorties) ; alertes météo regroupées en une seule
   notification par jour (`weather/alerts.ts` `weatherAlertDigest`) ; panneau du profil = notifications non lues seulement ;
   un interrupteur par type de notification, pour tout le compte (`users.notification_preferences`, migration `a3c5e7f9b142`,
   `services/notification_preferences.py`, `GET/PUT /api/notifications/preferences`, `kind=` dans `send_training_reminder`),
   les anciens réglages par appareil ne filtrent plus ; **push iPhone** : Apple refuse (403 BadJwtToken) un contact VAPID
   sur un domaine local (`admin@opencoach.local`), repli dans `effective_vapid_subject` ; une intégration désactivée est
   ignorée par toutes les tâches planifiées (`tests/test_disabled_integrations.py`) ; import d'une sortie depuis un fichier
   FIT (export Strava : `integrations/fit_file.py`, `services/fit_import.py`, `POST /api/activities/import-fit`, fournisseur
   `fit`, doublon à ±10 min réutilisé), aussi depuis la fiche de course. Bilan de saison : reporté par l'athlète.
13. ✅ Bibliothèque de séances (PR #137 à #139) : badge de l'icône = notifications non lues (`modules/pwa/appBadge.ts`) ;
   bouton de notification de test (`POST /api/push/test`) ; variantes tournantes ajoutées (seuil 2, VMA, côtes, descentes,
   sorties longues dans `prescription/intervals.py` et `generators/deterministic.py`) ; seuil 1 (SV1) = stimulus
   `AEROBIC_ENDURANCE`, une semaine ISO impaire sur deux un footing devient « Endurance active (seuil 1) »
   (`weekly/variety_rotation.py` `apply_sv1_rotation`) ; week-end choc pour un long trail (≥ 40 km ou ≥ 2 000 m D+),
   2 et 4 semaines avant la semaine du pic (`apply_weekend_shock`, `WeeklySessionIntentSlot.weekend_shock_day`) ;
   renforcement « tronc » en alternance tronc / haut du corps / corps entier (`strength.core_session_focus`), 5 exercices
   au plus ; page catalogue `/library` générée depuis le moteur (`planning/sessions/library.py`, `GET /api/coach/library`).
14. ✅ Évolutions du 9 décembre (PR #140 à #146) : fiche d'exécution des 59 exercices (`prescription/exercise_guide.py`,
   sous chaque exercice de la fiche de séance, icône d'œil dans la bibliothèque) ; « Changer la séance » (`services/session_swap.py`,
   `GET/POST /api/training-sessions/{id}/swap-options|swap`) : autres formes puis séances voisines jamais plus dures, choix marqué
   `prescription.athlete_swap` et conservé à la régénération (`planning/sessions/athlete_swap.py`) ; favoris / à éviter
   (table `session_preferences`, migration `b6d8f0a2c364`, `planning/sessions/variant_preferences.py` posé par ContextVar pendant
   la génération, `GET/PUT /api/coach/library/preferences`) ; import en lot (Réglages → Strava : archive Strava, ZIP quelconques, .fit ; le navigateur lit
   les ZIP, `core/zip/zipReader.ts`, et envoie les sorties une par une à `/api/activities/import-fit` ; GPX/TCX dans
   `integrations/track_file.py`) ; bilan de saison (`coaching/season_review.py`, `GET /api/season-review`, page `/season`) ;
   copie des sauvegardes vers un dossier externe (`backup/export.py`, `OPENCOACH_BACKUP_EXPORT_DIR`, en attente du NAS).
15. ✅ Historique Strava importé (PR #148 à #150) : carte « Niveau de course à pied » (`training/running_pace_zones.py`, zones
   calées sur l'allure seuil COROS, qui ne transmet pas les sous-niveaux) ; doublons inter-fournisseurs filtrés à la lecture
   (`database/repositories/activity_dedup.py`, appliqué dans `SqlActivityRepository.list_activities*`, priorité COROS >
   Intervals > fichier, rien supprimé en base) ; trail reconnu à l'import (`fit_import.refine_trail_sport` : nom « trail » ou
   ≥ 25 m D+/km) ; sport modifiable (`PUT /api/activities/{id}/sport`, `SportPicker.tsx`) ; noms COROS par défaut traduits
   (`activity_mapper.DEFAULT_NAME_TRANSLATIONS`) ; migrations de données `c7e9a1b3d582` et `d4f6b8c0e2a7` ; page Activités
   chargée par période (7 j par défaut, `?since=` sur `/api/activities` et `/previews`, paquets de 50) ; progression Forme
   sur 2 ans / tout (`?all=true`) ; montées-descentes et tours repliés.
16. ✅ Interface du 9 décembre (PR #151 à #155) : carte « Forme du jour » en jauge + 4 indicateurs (`today/readinessTiles.ts`) ;
   score de sommeil en % ; ressenti en cœurs (énergie) et étoiles (bien-être). Page Ressenti refaite : statut partagé
   (`core/checkin/status.ts`, aussi utilisé par Forme), boutons de décision juste sous le statut, interrupteurs maladie /
   disponibilité, « Tes 7 derniers jours » (`GET /api/coach/check-in/history`). Enchaînements inchangés : zones de douleur,
   `StopSuggestion`, `CoachActionCard` → `DailyDecisionModal`. Les 42 doublons Intervals/COROS restent en base
   (filtrés à la lecture ; ils portent le `feel` Intervals et des détails FIT) : ne pas les supprimer.
   « Ressenti et charge » dans Forme (PR #156) : `coaching/feeling_load.py` (remarque déterministe : énergie/bien-être en
   baisse ≥ 0,8 point sur 5 jours, charge 7 j ≥ +20 % vs 3 semaines d'avant), `GET /api/training-stats/feeling-load`,
   `DailyTrainingLoadService.calculate_range` (2 requêtes pour toute la période), `health/FeelingLoad/` (barres de charge +
   cases de notes alignées jour par jour, pas de double axe).
   « Ta préparation » dans la fiche d'une course à venir (PR #157, `RaceDetails/RacePreparationSection.tsx`) : semaines de
   `/api/coach/trajectory` dont la course préparée est celle-ci, sortie longue visée, J-x ; la trajectoire expose
   `long_run_rehearsal` (semaine du pic) et `weekend_shock` (`api/coach._weekend_shock_week`, mêmes règles que
   `apply_weekend_shock`). Les prédictions COROS ne sont gardées que depuis le 2026-12-08 (`fitness_assessment`) :
   courbe des prédictions à faire quand l'historique sera suffisant.
17. ✅ Page Matériel (PR #158, `/equipment`, `modules/equipment/`) : chaussures, vélos, montres sortis du profil sportif
   (même enregistrement via le profil) + « Autre matériel » (table `athlete_gear`, migration `e8a0c2d4f6b1`, catalogue
   `equipment/gear_catalog.py`, `api/equipment_gear.py` : `GET/POST/PUT/DELETE /api/equipment/gear`). Matériel conseillé
   par course (`planning/race_gear.py`, `GET /api/races/{id}/gear`, `RaceGearSection.tsx`) : règles fixes (trail, durée,
   nuit d'après lever/coucher du soleil approximatifs, froid/pluie/chaleur prévus dès J-16, saison sinon), coché si possédé,
   « souvent obligatoire » + renvoi au règlement. Affectation des chaussures à l'historique Strava : abandonnée (choix de l'athlète).
18. ✅ Tes passages (PR #159) : sur la page d'une sortie, classement sur chaque montée/descente et sur la boucle entière
   parmi tes autres sorties au même endroit (`training/route_passages.py` : départ/arrivée à 30 m, même sens, distance
   −20/+25 % ; boucle = départ, arrivée, 25/50/75 % à 150 m et distance ±7 %), `services/route_passages.py` (emprise GPS
   de chaque sortie calculée en SQL `json_each`, gardée en mémoire par athlète ; marche et course séparées ; doublons
   inter-fournisseurs écartés), `GET /api/activities/{id}/passages`, `ActivityDetailPage/Passages.tsx` (chargé après la page).
   **Node 22** installé sans sudo dans `~/.local/opt` (liens dans `~/.local/bin`, prioritaire dans le PATH) : Vitest affiche
   le détail des échecs. `sudo upgrade.sh` construit encore avec le Node 20 du système (sans gêne).
19. ✅ Seuils (PR #160) : la carte « Seuil lactique à mettre à jour » ne s'affiche plus quand les zones sont déjà calées
   (Z4 comparée à 99 % du seuil, plus au seuil lui-même : elle revenait sans fin) ; seuil 1 (SV1) estimé s'il est vide
   (`physiology/aerobic_threshold.py` : haut de la zone 2, sinon 89 % du seuil lactique ; `services/aerobic_threshold.py`,
   appelé après chaque relevé COROS, mesure historisée `source="estimated"`, jamais d'écrasement d'une valeur présente) —
   aucune source (COROS, Intervals) ne fournit SV1. Zone 1 en vert (`--oc-zone-1: #3fae6a`, seule exception à « aucun vert »,
   demandée par l'athlète) ; barres et courbes neutres sur `--oc-neutral-mark`.
20. ✅ Ravitaillement et fiche de course (PR #161) : produits de course de l'athlète (table `nutrition_products`, migration
   `f0b2d4e6a8c3`, `api/nutrition_products.py` `GET/POST/PUT/DELETE /api/nutrition/products`, Profil sportif → « Mes produits
   de course ») ; quantités par course (`planning/race_nutrition.py` : poudre selon les ravitos du GPX — toutes les flasques,
   une par ravito, un ravito sur deux… —, compote toutes les 2 h, barre toutes les 3 h, gels pour le reste, caféinés en
   seconde moitié, bilan glucides/sodium et sodium manquant), reprises dans la rubrique Alimentation du plan ; les conseils
   des ravitos utilisent les glucides du gel de l'athlète (`PaceContext.gel_carbs_g`). Météo habituelle avant J-16
   (`weather/race_climate.py`, archive Open-Meteo, même période ± 7 j sur 5 ans, cache 24 h, `climate_lines` dans
   `GET /api/races/{id}/weather`). Fiche de course et PDF : météo (prévue ou habituelle) et matériel conseillé à cocher
   (`sheetWeather`, `sheetGear` dans `raceSheetPdf.ts`), à la place de la liste générique du plan.
21. ✅ Navigation et pages (PR #162) : page d'une course `/races/<id>` (`modules/races/raceRoute.ts`, `openRacePage`,
   panneau latéral supprimé ; `RaceDetails` sur deux colonnes en PC — parcours, préparation, plan / heure, fiche, météo,
   matériel, résultat — et une colonne réordonnée en mobile via `contents` + `order-*`) ; le prochain objectif
   d'Aujourd'hui ouvre sa page ; `navigate` d'`App.tsx` émet `popstate` pour que les sous-pages suivent l'adresse.
   Page Nutrition `/nutrition` (`modules/nutrition/NutritionPage.tsx` : objectifs par heure, produits, quantités de la
   prochaine course), sortie du profil sportif, dans les raccourcis. Menu latéral PC refait (PR #162, #163) : bandeau
   nuit sur toute la hauteur (jetons `--oc-nav-*`, pas d'effet carte), rubriques Principal / Raccourcis (pas de rubrique
   Compte : la carte du profil en bas y mène), élément actif en pastille claire ; la zone du titre plie/déplie le menu
   en icônes (`opencoach.sidebar.collapsed`, `data-sidebar` sur `<html>`, décalage `--oc-sidebar-offset` dans `index.css`).
   Carte du profil en bas du menu réduite à « Profil » (avatar + badge des non lues) ; menu replié : bulle avec le nom au
   survol (position fixe calculée, la liste défile). Fiche de course dans un panneau latéral (`.oc-sheet-panel`, règles
   d'impression ajustées) ; « Tes passages » (classement sous chaque montée/descente et « Même boucle ») ouvre la
   liste des passages dans un `SidePanel` titré par le tronçon (PR #165, la carte des montées est restée telle quelle) ; bibliothèque : choix de famille par sigles dans un `SidePanel`
   (`library/FamilySelect.tsx`, EF, SV1, SV2, VMA, D+, D−, SL…) et fiche d'exercice « À faire / À éviter » en `SidePanel`
   (prévue pour accueillir des images). Cartes Leaflet isolées (`.leaflet-container { isolation: isolate }`) pour rester
   sous les panneaux. Météo habituelle aussi dans la carte météo de la page d'une course.
22. ✅ Filigranes (PR #167) : la carte principale de chaque page porte un dessin en cobalt pâle, effacé vers le texte
   (`components/ui/CardWatermark.tsx`, tracés lisses dans `cardWatermarkPaths.ts`, règles `.oc-watermarked` /
   `.oc-watermark` dans `index.css`, masqué à l'impression). Strates de relief pour Courses (liste et page, vrai profil
   GPX via `races/useRaceProfile.ts`), chiffres clés d'une sortie (altitude de la sortie), Matériel et Bilan de saison ;
   ondes pour Aujourd'hui et Plan (régulières), Forme et Météo (vives), Coach, Nutrition et Ressenti (calmes).
   Maquettes : planche « OpenCoach — filigranes des cartes » (artefact, version 2 retenue : strates + ondes).
23. ✅ Rappel du ressenti à midi (PR #168) : type de notification `checkin_noon` (« Ressenti oublié à midi », interrupteur
   dans Réglages → Notifications, activé par défaut), `services/noon_checkin_reminder.py` : entre 12 h et 13 h (Paris),
   une fois par jour, si aucun check-in du jour. Porté par la tâche COROS des 15 min (`sync_coros._run_watchdog`), pas de
   nouveau timer systemd. Le rappel du matin (`checkin`, conditionnel) reste à part.
24. ✅ Audit du 2026-12-10 (PR #169) : vignettes de la liste des activités gardées en mémoire
   (`services/activity_previews.py`, empreinte = id + taille de chaque flux lue sans charger les données ; période « Tout »
   3,1 s → 0,05 s ; cache vidé à chaque test par `conftest.py`) ; faille npm `source-map-js` corrigée, dépendances
   frontend mises à jour dans leurs plages ; **oxlint figé en 1.78.0** (les versions récentes plantent en « Illegal
   instruction » sur le processeur de la VM). `data/backups` en 700. Ménage du 2026-12-13, à la
   demande de l'athlète : 3 copies `avant-*.db` gardées (à purger à la main), 7 séances de novembre jamais faites supprimées.
25. ✅ Page Administration (PR #170) : `/admin` (`modules/admin/AdminPage.tsx`) regroupe Comptes, Tâches et Sauvegardes,
   retirés des Réglages ; lien « Administration » sous « Réglages » dans le panneau du profil, pour l'admin seulement
   (`AppNavigation` prop `isAdmin`, lu par `App.tsx` via `fetchAccount`) ; un autre compte voit « Réservé à
   l'administrateur ». `GET /api/system/tasks` réservé à l'admin (`require_admin`) comme comptes et sauvegardes ;
   les alertes d'échec de sauvegarde ouvrent `/admin`.
26. ✅ Administration, suite (PR #171) : notifications propres à l'instance (`NotificationKind.admin_only`, aujourd'hui
   `backup_errors`) proposées et envoyées aux seuls admins ; droit administrateur donné ou retiré depuis Comptes
   (`PUT /api/admin/accounts/{id}/admin`, jamais sur soi-même : il reste toujours un admin) ; serveur d'e-mails en base
   (table `mail_settings`, une ligne, migration `a1c3e5f7b9d2`, `services/mail_settings.py`, `GET/PUT /api/admin/mail`,
   `POST /api/admin/mail/test`, `modules/admin/MailSection.tsx`) : mot de passe chiffré, jamais renvoyé, redemandé si le
   serveur ou l'identifiant change ; les variables `SMTP_*` ne sont lues que si la table est vide.
27. ✅ Page d'une séance (PR #172) : `/training/<id>` (`modules/training/sessionRoute.ts`, `openSessionPage`, `TrainingPage.tsx`,
   `SessionPage/`) remplace les panneaux latéraux du Plan, du Coach et des Activités (`TrainingDetails.tsx` et `SidePanelSection`
   supprimés). Deux colonnes comme une course : débrief, courbes, entraînement prévu / prévu et réalisé, actions, sortie
   associée, météo, ressenti, matériel ; séance précédente/suivante. Anciens liens `?session=` toujours acceptés.
28. ✅ Débrief de séance (PR #173), pour les validations à partir du 2026-12-12 (les anciens débriefs ne sont **pas** recalculés,
   choix de l'athlète) : séance facile (`CEILING_SESSION_TYPES` dans `session_execution/intensity.py`) jugée sur le temps passé
   sous le haut de la zone FC (`time_under_heart_rate_ceiling`, ≥ 80 %), courir plus doucement n'est pas une faute ; verdict
   adouci d'un cran si relief (≥ 15 m D+/km) ou chaleur (≥ 24 °C). `coaching/session_debrief.py` (règles pures) ajoute contexte,
   comparaison (sorties de même sport, durée, relief et FC sur 90 jours, allure équivalente à plat ; répétitions de même format)
   et « Et maintenant » lié à la prochaine séance ; `services/session_debrief.py` rassemble les données (météo lue avant toute
   écriture). Stocké dans `session_execution_analyses.insights` (JSON, migration `b2d4f6a8c0e3`, NULL pour les anciens).
29. ✅ Page Budget (PR #174, `/budget`, `modules/budget/`) : une seule table de dépenses `budget_entries` (migration
   `c4e6a8b0d2f5`, `kind` + `ref_id` sans clé étrangère : plusieurs achats par élément, la dépense survit à la suppression de
   l'élément), `services/budget.py`, `api/budget.py` (`GET /api/budget`, `POST/PUT/DELETE /api/budget/entries`, `new_item` crée
   l'élément au bon endroit ; une course se choisit dans la liste). Année = date d'achat, sinon date de la course. Panneau
   `BudgetPanel` monté une fois dans `App.tsx` (`openBudgetPanel`), étiquette `PriceTag` sur chaque chaussure, vélo, montre,
   matériel, produit et course ; état partagé `core/budget/budgetStore.ts`. Catégories d'habillement ajoutées au catalogue
   (`CLOTHING_CATEGORIES`, liste reprise dans `BudgetPanel.tsx`). Péremption des produits (`expires_on` par achat, « Je n'en ai
   plus » = `finished`) : encart sur Budget et Nutrition, notification `nutrition_expiry` à 30 jours puis une fois périmé
   (`services/nutrition_expiry.py`, portée par la tâche COROS des 15 min, 9 h–20 h, un seul message groupé).
30. ✅ Ressenti : changer la séance (PR #175). Plus **aucune** proposition d'adaptation ni de réduction (choix de l'athlète ; modules
   `daily_session_*`, `daily_adaptation_application`, `daily_week_replanning` supprimés) : on déplace, on inverse avec une séance plus
   légère, on annule, ou on garde. Règles pures `coaching/session_change.py` (jours possibles, défauts signalés, un conseillé ; semaine
   suivante proposée seulement si déjà planifiée ; pas d'inversion si indisponible), `services/session_change.py`,
   `GET /api/training-sessions/{id}/change-options`, `POST .../change`. Une séance déjà envoyée à COROS est recréée au nouveau jour
   (COROS ne sait pas déplacer : point 246) ; échec COROS = plan changé quand même, message à l'athlète ; une annulation reste à retirer à la
   main dans COROS. Date choisie marquée `prescription.athlete_move`, conservée à la régénération, comme une séance annulée. Déclarer
   ou prolonger un arrêt annule aussi les séances déjà envoyées à COROS. Page : tout se passe dans `feeling/FeelingPanel.tsx`
   (zone de gêne, motif, `SessionChanger`, pause du plan), ouvert tout seul si malade, gêne ≤ 3 ou indisponible.
   **Tests sur copie de base** : l'environnement ne survit pas d'une commande à l'autre ; vérifier `engine.url` avant tout serveur d'essai.
31. ✅ Conseil du jour simplifié (choix de l'athlète) : le coach ne propose plus **jamais** de séance allégée, adaptée ou remplacée.
   `coaching/decision.py` ne rend que `keep`, `caution` (score < `coach_decision.readiness.keep_min`, ou surcharge répétée) ou `rest`
   (pas de séance) ; facteurs de réduction retirés de `thresholds.toml` et de `/api/coach/today`. Même règle dans le briefing,
   « Pour toi » et la carte « Cette semaine ». Pas en forme : **inverser avec une plus facile ou annuler** ; « déplacer » n'est proposé
   que si l'athlète est indisponible (`coaching/session_change.py`) ; malade ou douleur forte : annuler est conseillé
   (`cancel_recommended`). Alerte avec le même panneau sur Aujourd'hui et Coach : `modules/feeling/SessionAlert.tsx`.
   Le dosage du plan (récupération, affûtage, reprise, semaine suivante du débrief hebdo) reste inchangé.
32. ✅ Corrections mobiles (revue de toutes les pages en 360/390/1280 px, clair et sombre) : champs de saisie à 16 px sur écran
   tactile (`index.css`), sinon Safari iOS zoome et la barre d'onglets fixe défile avec la page — **ne jamais passer un champ sous
   16 px sur mobile** ; `modules/pwa/viewportGuard.ts` recale l'écran après la fermeture du clavier ; page bloquée sous un panneau
   ouvert (`html:has([aria-modal="true"])`) ; champs date et heure contenus dans leur carte sur iOS. La règle globale
   `button, input… { font: inherit }` (hors calque) est supprimée : les classes Tailwind de taille et de graisse s'appliquent de nouveau
   directement sur les boutons. `.oc-tap` agrandit la zone tactile d'un petit lien. Textes au « tu » partout.
33. ✅ Journal des problèmes (Administration → Journal) : table `problem_reports` (migration `d6f8b0c2e4a7`, problèmes regroupés,
   60 jours et 500 lignes au plus, rouverts s'ils reviennent), `services/problem_log.py` (secrets, e-mails et valeurs masqués,
   écriture dans un fil à part), alimentée par `api/problem_middleware.py` (exceptions, 5xx, actions refusées 4xx ; jamais 401, 403
   ni 404 en lecture), les journaux Python `opencoach.*` (avertissement et plus), les tâches planifiées (`run_logged_task` : leurs
   lignes `[ERREUR]` / `[AVERTISSEMENT]`) et le navigateur (`core/problems/reporter.ts`, `ErrorBoundary`,
   `POST /api/problems/browser`). **Pour traiter avec l'athlète : `python -m opencoach.commands.show_problems`** (lecture seule,
   `.env` chargé). En test, `conftest.py` coupe l'écriture. Forme : le bouton lance la vraie synchro COROS (il ne faisait que relire
   la page). Séance annulée barrée sur Aujourd'hui et Coach comme dans le Plan.
34. ✅ Réglages et Administration partagent `design-system/components/SectionHub.tsx` : menu groupé à gauche en PC ; sur mobile, liste de
   toutes les rubriques puis rubrique en plein écran avec bouton et geste retour (plus de pastilles à faire glisser). Rubrique dans
   l'adresse : `/settings?section=coros`, `/admin?section=journal`.
35. ✅ Page d'une séance : « Déplacer, inverser ou annuler » ouvre le même panneau que le Ressenti (`SessionChanger`, `mode="plan"`),
   séances envoyées à COROS comprises. `mode=plan` (`build_plan_options`) : jours libres et inversions sans condition de forme, dans la
   semaine de la séance, défauts signalés pour les deux séances, séance manquée de la semaine replaçable ; `mode=day` inchangé (point 31).
   Ancien déplacement supprimé (`manual_session_move*`, `/move-options`, `/move`) ; poids d'une séance dans `coaching/session_load.py`.
   Journal : nouvelles erreurs notifiées aux admins (`services/problem_alerts.py`, type `journal_errors`, colonne `notified_at`,
   migration `e8a0d2f4c6b9`), à la fin de chaque tâche planifiée, 8 h–21 h, un message groupé par heure au plus, sans doubler les
   alertes de synchro et de sauvegarde. Tâches nommées en français (`api/tasks._task_label`), prochain passage toujours affiché.
36. ✅ Même panneau : pourcentage de placement par jour (`_score_day` dans `coaching/session_change.py`, barème de l'ancien déplacement,
   demandé par l'athlète : **ne pas le retirer**) et badge du type de séance déjà prévu (`core/training/sessionTypeLabel.ts`). Un jour
   déjà pris peut servir à ajouter la séance (renforcement le jour d'un footing, jamais celui d'une grosse séance) ou à inverser les deux
   (`kind` dans `POST .../change`). Côtes, descentes et spécifique course comptent comme grosses séances (`session_load.py`).
37. ✅ Renforcement guidé (`modules/training/GuidedStrength/`, bouton « Lancer la séance guidée » sur la page d'une séance) : plein écran,
   séries, chrono des exercices tenus (côté par côté), récupération de 75 s (+15 s), bips, écran gardé allumé, reprise sous 6 h
   (`localStorage`, oubliée si les exercices changent). Exercices relus dans la description enregistrée
   (`strength.parse_strength_exercises`, champ `exercises` de `/guidance`, vide si la séance n'est pas détaillée). À la fin :
   « Marquer comme faite » (terminée sans sortie) ou fermer et associer la sortie de la montre ; jamais validable avant son jour.
38. ✅ Endurance en sortie longue : `training/durability.py` (hausse du rapport FC / vitesse en 2e moitié, pentes corrigées par l'altitude,
   10 min d'échauffement exclues, None si le résultat n'est pas fiable : fractionné, montagne, capteur, découpages en désaccord ;
   `METHOD_VERSION` à augmenter si le calcul change). C'est aussi **la seule** dérive cardiaque affichée (page d'une sortie, débrief).
   Mesures gardées dans `activity_durability` (migration `f2b4d6a8c0e1`, sorties ≥ 1 h 15, `services/endurance.py`), température
   Open-Meteo complétée par la tâche COROS des 15 min. Règles `coaching/endurance.py` (≥ 24 °C mis à part, 3 sorties minimum) reprises
   par la carte de Forme (`health/Endurance/`, `GET /api/training-stats/endurance`), l'analyse d'une sortie, le débrief, « Pour toi »
   et le mot du coach. L'athlète ne veut pas de saisie à la main (suivi du ravitaillement refusé).
39. ✅ Page Navigation (`/navigation`, `/navigation/new`, `/navigation/<id>`, `modules/navigation/`) : dessiner, ouvrir, modifier et exporter
   un GPX sur carte Leaflet (fonds Sentiers OpenHikingMap par défaut, Relief OpenTopoMap, Plan IGN, Photo IGN, OpenStreetMap : `core/map/mapLayers.ts`, CSP `img-src`). Un parcours
   (table `planned_routes`, migration `a4c6e8b0d2f3`) = points (`anchors`) + un tronçon figé entre deux points (`legs`) : déplacer un point
   ne recalcule que ses voisins, un GPX importé est découpé tous les ~400 m ou plus (`planning/planned_route.py`). Tronçons par les
   chemins via BRouter (point 41) ou en ligne droite (altitude IGN),
   appelés par le serveur (`integrations/route_planner.py`, seules les coordonnées partent). `api/planned_routes.py` (`/api/routes`,
   `/leg`, `/import`, `/{id}/gpx`). Un parcours peut remplacer le GPX d'une course. Partage de fichier commun : `core/files/shareFile.ts`.
   Envoi direct à COROS depuis la version 1.4.0 (point 69).
40. ✅ Boucles proposées (`/navigation/suggest`, `RouteSuggestions.tsx`, bouton « Proposer un parcours » sur la page d'une séance de course) :
   départ (adresse via la Géoplateforme IGN, `/api/routes/places`, ou point touché sur la carte, `StartPicker.tsx`), distance et D+ choisis ou repris d'une séance des 14 prochains jours
   (`services/route_suggestions.py` : distance = durée × allure en km-effort des 120 derniers jours − D+/100 ; D+ habituel si la séance n'en
   fixe pas). Recherche déterministe `planning/route_suggestion.py` : boucles à vol d'oiseau notées sur une grille d'altitudes IGN
   (41 × 41 en un appel ; Open-Meteo en secours seulement : chaque point compte dans le quota horaire partagé avec la météo), puis
   les vrais chemins : 20 à 150 calculs sur la VM ; sur brouter.de (secours), 11 au plus, **un à la fois et espacés** : il ralentit puis
   répond 403 en cas de rafale, ne jamais paralléliser ni contourner. Écart accepté ±10/15/20 % au choix de l'athlète (15 par défaut, 50 m mini sur le D+) : arrêt dès trois boucles
   dans l'écart. Tourne dans un fil à part, en mémoire (`POST/GET /api/routes/suggestions`), l'écran suit l'avancement.
41. ✅ BRouter sur la VM, sans sudo : `scripts/maintenance/install-brouter.sh` (rejouable ; Java Temurin, BRouter 1.7.10, cartes de France,
   ~935 Mo dans `~/.local/opt/brouter`), service utilisateur `opencoach-brouter` (`systemd/user/`, 127.0.0.1:17777) et cartes rafraîchies
   le 5 de chaque mois (`opencoach-brouter-maps.timer`). `integrations/route_planner.py` essaie la VM, puis brouter.de si elle ne répond
   pas ou si la zone est hors des cartes ; une recherche de boucles reste sur un seul service (`LoopRouter`). Le service survit à la
   fermeture des sessions grâce à `sudo loginctl enable-linger marmoul` (fait le 2026-12-13, à refaire sur une nouvelle VM).
42. ✅ Terrain au choix (`surface` : `trail` « Route et chemins », `road` « Route uniquement ») pour les boucles et dans l'éditeur (tronçon de
   mode `road`). Réglage BRouter maison `scripts/maintenance/brouter/opencoach-route.brf` (bitume, petites rues, sens uniques ignorés),
   copié par `install-brouter.sh` ; secours public = `fastbike`. Route : boucle refusée au-delà de 15 % non revêtus. « % de chemins » =
   part non revêtue (`RoutedTrack.unpaved_m`), pas le type de voie : un quai goudronné n'est pas un chemin.
43. ✅ Cartes : fond par défaut du compte (Réglages → Cartes, `users.map_preferences`, migration `b6d8f0a2c4e7`, `api/map_preferences.py`),
   appliqué à toutes les cartes (Navigation, sorties, courses) par `core/map/` (`mapPreferences.ts`, `useBaseLayer.ts`) ; un choix fait
   sur une carte de Navigation ne vaut que jusqu'à la fermeture de l'application. Calque « Balisage » (GR et circuits, Waymarked Trails :
   usage modéré et mention obligatoire), Navigation seulement.
44. ✅ Installation complète : `bootstrap/install-user-tools.sh` (appelé par `install.sh` et `upgrade.sh`) pose BRouter, Java, les cartes et
   `enable-linger`, plus Node 22 avec `--dev` (`maintenance/install-node.sh`) ; jamais bloquant, `--without-routing` pour s'en passer.
   `cloudflared` s'installe aussi sans sudo (point 115), son jeton se colle dans Administration → Accès internet. Toute nouvelle dépendance de la VM doit passer par ces scripts.
45. ✅ Documentation dans l'application (`/help`, `modules/help/`, bouton « Documentation » dans les raccourcis et le panneau du profil) : une
   rubrique par page sur `SectionHub`, textes dans `content/*.ts` (à quoi ça sert, ce que tu vois, comment faire, réglages, bon à savoir), rubriques
   d'administration pour les admins seulement. **À mettre à jour dans la même PR dès qu'une page, un bouton ou un réglage change** ; une nouvelle `Page`
   sans rubrique fait échouer la compilation de `HelpPage.test.tsx`.
46. ✅ Moteur du coach vérifié par simulation de saison complète, puis corrigé : le programme ne repart plus de zéro chaque dimanche
   (`coaching/training_cycle.py`, `services/training_cycle.py` : semaines de charge comptées, semaine allégée toutes les 3 à 4 semaines,
   phases comptées depuis `preparation_anchor_date`) ; charge prévue = somme des séances à l'échelle de la montre, jamais la cible théorique ;
   surcharge seulement si la semaine dépasse le prévu **et** l'habitude ; séances manquées = même niveau sans progression, semaine insuffisante
   = −10 %, sortie équivalente non associée comptée (sans association automatique) ; séance clé jamais le lundi après la sortie longue ;
   semaine avant course allégée, récupération deux semaines après toute course, objectif principal compris ; aucune séance pendant un arrêt
   ou une indisponibilité (`blocked_training_dates`), reprise depuis le jour de fin. Semaine vide : programme créé quand même
   (`coaching/programme.py`), arrêté après 4 semaines de programme sans activité. Carte « Créer mon programme » dans le Plan
   (`api/coaching/programme.py`, `GET/POST /api/coach/programme`, `CreateProgrammeCard.tsx`). Dimanche : clôture à 22 h au plus tard,
   séance du lundi envoyée à COROS avec la notification. La page du coach affiche la sortie longue réellement programmée.
47. ✅ Toutes les courses ont leur préparation, pas seulement l'objectif principal (demande de l'athlète) : `planning/readiness/race_phase.py`
   avance la phase des séances pour la prochaine course de préparation (longue, ≥ 2 h 30 : développement dès 7 semaines avant, spécifique dès 4,
   affûtage la dernière semaine ; courte : 4 et 2), jamais en arrière, et pas si les sorties longues récentes sont trop courtes (retour de
   blessure). Charge et récupération restent celles de la saison. Sortie longue : +10 % (10 à 20 min) depuis la plus longue récente
   (`long_run_capacity_minutes`, effort isolé borné à +15 %), objectif annoncé = celui qui est atteignable. Affûtage : footing ≤ 60 min, rappel de
   seuil ≤ 45 min, jamais le lundi. `api/coach.py` (trajectoire) applique les mêmes règles que le programme : modifier les deux ensemble.
48. ✅ Volume du profil = **moyenne, jamais un maximum** (choix de l'athlète) : plus aucune validation de dépassement, le coach fait progresser
   et annonce seulement une grosse semaine. C'est l'athlète qui dit « Pas le temps de tout faire ? » (`WeeklyVolumeBanner.tsx`, toute semaine en
   cours ou à venir) : `POST /api/coach/weeks/{lundi}/volume` avec `decision` `reduced` + `available_minutes` (temps total, séances faites
   comprises) ou `full` pour tout remettre. On retire des séances plutôt que de les écourter (`_keep_most_useful_slots` : sortie longue, une
   qualité, renforcement, footing, 2e qualité en dernier). Trail : en développement et spécifique, **toujours un seuil en courant** sur terrain
   roulant quand il y a deux séances de qualité, l'autre en relief (`trail_rotation.py`, demande de l'athlète : ne pas tout remplacer par des
   côtes) ; sorties longues avec blocs au seuil 1 en courant.
49. ✅ Endurance facile (EF, demande de l'athlète) : **un seul bloc, jamais d'échauffement ni de retour au calme**, quelle que soit la durée choisie par
   le coach (pas de durée fixe). Allure 67–73 % de la VMA et cible FC du bas de la zone 1 au haut de la zone 2 (`from_zone_1` dans
   `prescription/physiological.py`) : la montre n'alerte pas si on court plus doucement. `GENTLE_RUN_POLICY` (60–70 %, Z2) reste celle des
   échauffements, des récupérations et des footings de reprise après arrêt.
50. ✅ Séances fractionnées complètes partout : la fiche d'une séance affiche le déroulé (`SessionGuidanceStep.intervals`, `interval_rounds`,
   `work_total` ; `_with_interval_rows` dans `coaching/session_guidance.py`, `IntervalRows` dans `SessionGuidancePanel.tsx`). COROS : les repos
   entre paliers (pyramide, fartlek) manquaient, ils sont envoyés ; descentes techniques et activation d'avant-course envoyées sans cible ;
   consignes de plus de 1 000 caractères raccourcies sans perdre la structure (`_compact_course_description`), les sorties longues étaient
   refusées. Le circuit chaise-côte part en un groupe de trois étapes, la chaise en « récupération »
   sans cible expliquée au début des consignes (`_build_circuit_group`, forme validée par l'athlète dans le gestionnaire COROS). Allures : seuil 82–87 % de la VMA, seuil 1 72–78 % (bornes, resserrées au point 57), toujours en blocs dès 19 min.
   La durée prévue d'une pyramide ou d'un fartlek compte ses repos (`_sequence_seconds`). Garde-fou : `tests/test_interval_sessions_complete.py` vérifie chaque forme du catalogue.
51. ✅ Séances de qualité progressives (demande de l'athlète) : le volume dépend des séances du même type **réellement faites** sur 10 semaines
   (`recent_session_counts`, posé dans `VariantPreferences.recent_sessions`), jamais du calendrier. Répétitions du minimum au maximum en 3 séances
   (`_progressive`) ; circuit chaise-côte 8 × 45 s, 10 × 45 s, 8 × 1 min, 10 × 1 min, 12 × 1 min au plus (`_WALL_SIT_PROGRESSION`).
   Veille d'une grosse sortie longue (≥ 2 h ou ≥ 600 m D+) toujours facile : `_protect_long_run_eve` (`trajectory/service.py`) échange, déplace
   ou remplace la séance dure, sans la mettre le lendemain d'une sortie longue.
52. ✅ Relecture complète du moteur (2026-12-13), éprouvé par des saisons au hasard (profils, courses, oublis, actions en cours de semaine) ; un test
   par bug dans `tests/test_engine_review.py`. Semaine perdue après une séance clé manquée en développement (charge plafonnée sous son minimum :
   `load_min`/`load_max` suivent la cible) ; objectif principal couru un lundi ; **veilles de l'objectif principal protégées comme les autres** (trois derniers
   jours, `build_primary_race_protection_dates`) ; course à moins de 14 jours, de préparation comprise = semaine en cours refaite (`api/races.py`), une erreur
   de planning ne fait plus échouer l'enregistrement ; courses qui suivent l'objectif de moins de 14 jours prises en compte ; programme recréé à la fin
   d'un arrêt de plus de quatre semaines (`returning_from_stop`) ; pas de doublon quand la semaine est refaite autour d'une séance déplacée ; qualité
   ≤ 90 min, renforcement ≥ 15 min ; plus de footing ajouté le jour d'une grosse séance ; la cause d'un échec du dimanche part dans le journal.
53. ✅ « Tes repas avant la course » (demande de l'athlète : plats réels et simples, jamais d'ingrédients rares ni de recettes compliquées) :
   `planning/race_meals.py` (règles pures), `GET /api/races/{id}/meals`, `RaceDetails/RaceMealsSection.tsx` sur la page d'une course et dans
   Nutrition. Heures calées sur le départ (13 h : pâtes à 9 h, fruit à midi ; matin : petit-déjeuner 3 h avant ; nuit : dîner de la veille), portions de
   féculents selon le poids, avant-veille seulement si la course dure au moins 1 h 30. La carte ouvre le menu dans un `SidePanel`.
54. ✅ Version 1.1.0 : plus rien ne se déplie dans la page. Passés en panneau latéral : « Conseils & contexte » d'une séance, « Changer la séance »,
   consignes du coach sur une sortie, toutes les montées et tous les tours, tableau de progression (Forme), détail technique du Journal, sorties
   ignorées à l'import, familles de la bibliothèque, « Pas le temps de tout faire ? », modification d'une paire, ajout et modification des produits
   et du matériel, comptes (modifier, nouveau PIN), prolongation d'un arrêt. Mode d'ajout d'une séance : trois choix toujours visibles.
55. ✅ Séances en plus (demande de l'athlète) : `split_week_work` (`coaching/weekly_debrief_facts.py`) est **la seule** règle qui sépare programme et
   séances en plus, pour le bilan du dimanche et pour `GET /api/coach/weeks/{lundi}/progress` (`api/coaching/progress.py`, `plan/useWeekProgress.ts`,
   Plan et Aujourd'hui). Affichage « 3/5 · + 1 en plus », temps réel des sorties (et non la durée prévue). Une séance marquée faite sans sortie compte à sa
   durée prévue, une seule fois si la montre l'a aussi enregistrée. Séance manquée remplacée = ni manquée ni reproche. Bilan de saison : programme seul.
56. ✅ « Trouver le parcours » (à côté d'« Importer un GPX », course sans tracé) : `RaceDetails/FindCoursePanel.tsx` ouvre des recherches web déjà remplies
   (`courseSearch.ts`) ; **pas de téléchargement automatique** (comptes et règles des sites). Tracé importé comparé à la course (10 % de distance, 25 % de D+),
   rappel de vérifier le tracé officiel dans les 30 derniers jours.
57. ✅ Allures de travail précises (demande de l'athlète, comme Runna ou VDOT) : ±5 s/km (1,5 % pour les allures lentes) autour d'un centre
   (`vma_center` dans `prescription/physiological.py` : seuil 1 75 % de la VMA, seuil 84,5 %, VMA et vitesse selon la longueur de la fraction) ; les allures
   faciles, longues et d'échauffement restent larges. Sur la montre, **étapes de travail guidées à l'allure** pour seuil 1, tempo, seuil, VMA et vitesse
   (`_PACE_GUIDED_SESSION_TYPES`, demande de l'athlète du 2026-12-15 : la FC est trop pénible à tenir), FC en repère dans les consignes (`_work_pace_note`) ;
   échauffement, récupérations, retour au calme et sorties faciles restent à la FC. Verdict des chronos avec 4 % de marge de mesure (`structure._CHRONO_TOLERANCE_PERCENT`). Deux séances d'une même semaine n'ont
   **jamais la même durée de répétition**, même de types différents (demande de l'athlète) : autre forme, sinon répétitions plus courtes
   (`VariantPreferences.week_formats`, `_with_another_duration`) ; vaut aussi pour « Changer la séance » et une semaine refaite (`planned_work_seconds`).
58. ✅ Journal du 2026-12-14 : app restée ouverte pendant une mise à jour = rechargement automatique, une fois par minute au plus (`ErrorBoundary`,
   `isOutdatedPage`) ; script anti-robots ajouté par Cloudflare, bloqué par la CSP sans effet, plus signalé (**ne pas assouplir la CSP**) ;
   la réponse COROS n'est journalisée que si elle est illisible.
59. ✅ Débrief répétition par répétition (séances à allure imposée : seuil 1, seuil, VMA, vitesse ; nouvelles validations seulement) :
   `session_execution/lap_alignment.py` retrouve la suite travail / repos dans les tours de la montre (un tour par étape ; sert aussi à
   `detect_repetitions`, qui prenait un échauffement de 10 min pour une répétition), `coaching/repetition_paces.py` compare chaque allure à la cible (à plat
   si le relief compte, chaleur ≥ 24 °C tolérée) et donne un seul conseil. La FC sert de contrôle : une allure hors cible avec une FC juste
   n'abaisse pas le verdict. Stocké dans `insights.repetitions`, affiché par `TrainingDetails/RepetitionPaces.tsx`. Sans tours : rien d'affiché.
60. ✅ Allures qui suivent la forme : `coaching/pace_suggestion.py` propose une VMA quand l'allure au seuil relevée chaque jour par COROS s'écarte d'au moins
   5 s/km du programme, toujours dans le même sens, pendant trois semaines (relevés depuis le 2026-12-08 : rien avant fin décembre). **Jamais
   automatique** : carte sur Aujourd'hui et le profil (`profile/PaceSuggestionCard.tsx`, `GET /api/profile/pace-suggestion`, `POST .../apply`), mesure
   historisée (`source="device"`). Une VMA mesurée ou validée depuis prime sur les relevés d'avant. Vaut pour les prochaines séances créées.
61. ✅ Ralentissement en fin de course : `training/pace_fade.py` mesure, sur les sorties d'au moins 2 h 30 de l'année (3 minimum, médiane), l'allure à plat
   équivalente de la 2e moitié face à la 1re (pentes pesées par le profil personnel) ; rapporté à la racine de la durée, borné de 5 à 30 %, il remplace
   le 10 % fixe dans `build_course_plan` dès 2 h 30 de course (`ClimbProfile.fade`, `slowdown_percent` dans la réponse). Le temps total ne change pas,
   seuls les passages bougent. Une sortie reçue de deux fournisseurs ne compte qu'une fois dans le profil.
62. ✅ Échauffement **20 min minimum**, retour au calme **10 min minimum** (demande de l'athlète) : `planning/sessions/duration/warmup.py` est la seule
   source. La séance s'allonge plutôt que de rogner le travail (`with_room_for_warmup` avant la répartition des durées, `minimum_session_minutes` dans
   « Changer la séance ») ; jour trop court (< 45 min) = footing facile. Veille de course 40 min. Non concernés : EF et récupération (une traite,
   point 49), renforcement. Séances déjà créées inchangées.
63. ✅ Souplesse (demande de l'athlète) : quatre séances d'étirements guidées, facultatives (`coaching/mobility.py` : contenu et règles pures,
   `services/mobility.py`, `GET /api/coach/mobility`, `POST .../done`, table `mobility_logs`, migration `c8e0a2d4f6b9`, `modules/mobility/`). Deux propositions
   par semaine au plus, jours sans séance d'abord puis footing facile ; jamais un jour de grosse séance, à un jour d'une course, pendant un arrêt ni si une
   douleur est signalée ; lendemain de sortie longue = « Détente ». **Hors charge, hors programme, hors COROS** : ignorée, elle n'est ni manquée ni reportée.
   Lignes dans le Plan et sur Aujourd'hui, famille « Souplesse » de la bibliothèque (favori / à éviter). Même écran que le renforcement guidé avec un autre
   rythme (`GuidedPace.flowing` : 10 s pour changer de position, chrono relancé seul).
64. ✅ Dessins des exercices (style validé par l'athlète : simple, léger, zone qui travaille en orange, flèches) : `modules/exercises/`, SVG calculé sans
   image. `figure.ts` = personnage articulé à membres de longueur fixe (genoux et coudes calculés), `drawings.ts` = une pose (tenue) ou plusieurs (aller-retour
   animé) par exercice, clé = **nom exact du moteur**. Affichés en séance guidée, dans le panneau Souplesse et « Comment faire ». Sans dessin : texte seul
   (Pallof press, illisible de profil). `tests/test_exercise_drawings.py` échoue si un exercice ajouté ou renommé n'a pas de dessin ; toute pose nouvelle se
   vérifie à l'œil, et doit correspondre au texte de `exercise_guide.py`.
65. ✅ Gammes et respiration (demande de l'athlète, version 1.3.0) : trois séries de gammes d'échauffement guidées (`coaching/drills.py` :
   classiques, trail, courtes ; 20 s de retour en marchant ; `drills_for` choisit selon le type de séance, trail si le sport le dit), bouton
   « Gammes de fin d'échauffement » sur la page des séances rapides (`drills` dans `/guidance`), même écran que la souplesse (`RoutineKind` dans
   `modules/mobility/routineKind.ts`), rien d'enregistré. Respiration (`coaching/breathing.py`) : consigne de souffle de chaque exercice de
   renforcement, souplesse et gamme (`breath`), conseil de souffle dans la fiche des séances de course, quatre exercices guidés (cercle qui
   gonfle et se vide, `modules/routines/BreathingGuide.tsx`) et repères en courant ; `GET /api/coach/drills`, `GET /api/coach/breathing` ;
   familles « Gammes » et « Respiration » de la bibliothèque. Dessins des gammes dans `drawings.ts` (« Bonds alternés » reprend celui du renforcement).
66. ✅ Audit du frontend (2026-12-15, version 1.3.1 ; toutes les pages en 360/1280 px clair et 390 px sombre, script de contrôle des débordements,
   textes < 13 px, champs < 16 px et zones tactiles) : aucun débordement ni texte trop petit. Corrigés : textes du coach en français
   (virgule décimale, « VFC » et « ta norme » au lieu de « HRV » et « baseline », pluriels sans « (s) » : `readiness/scoring.py`,
   `weekly_debrief.py`, `weekly_assessment.py`) ; « VFC » partout dans l'interface ; charges entières dans la carte « Cette semaine » du Coach ;
   exercices de renforcement de la fiche d'une séance en liste (dessin, dose, comment faire, à éviter : `training/exerciseText.ts`,
   `ExerciseSteps.tsx`, relus dans le texte de la consigne) au lieu d'un pavé ; zones tactiles agrandies (carte d'une sortie, meilleurs
   efforts, déconnexion) ; nom du profil plus coupé ; zone FC de la séance du jour « Z4 · 163–170 bpm ».

67. ✅ Actions d'une séance dans un menu « Options » (demande de l'athlète, version 1.3.2) : `components/ui/ActionMenu.tsx` (groupes séparés,
   icône + phrase par action, posé au-dessus de la page par un portail, ouvert vers le haut ou la page remonte s'il manque de place, Échap
   et flèches). `TrainingSessionActions` (`layout="card"` sur téléphone : carte « Ta séance » ; `layout="header"` sur PC : « Réalisée » +
   « Options » en haut à droite de la carte de la séance, choix C de la maquette) ; `core/layout/useIsDesktop.ts` (partagé avec `SectionHub`).
   Groupes : Suivi (Réalisée, Non réalisée), Organiser (Déplacer/inverser/annuler, Changer la séance), Montre et parcours (COROS, Proposer un
   parcours). `SessionSwapButton` → `SessionSwapPanel` (panneau ouvert par le menu) ; `CorosWorkoutAction` ouvert par `ref.open()` avec
   `hideButton`, libellé et état dans `corosAction.ts`. Séance sans prescription (ajoutée à la main) : entrée COROS grisée qui dit pourquoi
   (1.3.3, choix de l'athlète), texte d'une entrée grisée gardé lisible (pas d'opacité).

68. ✅ COROS a changé son serveur MCP le 2026-12-17 (version 1.3.4) : `queryRecoveryStatus`, `queryFitnessAssessmentOverview` et
   `queryTrainingLoadAssessment` regroupés dans `queryEvoLab` (`section` = `recovery`, `overview`, `trainingLoad`) ; `queryAvgHeartRate`,
   `queryRestingHeartRate` et `queryStressLevel` supprimés : FC du jour, FC de repos (« Resting HR (current) ») et stress moyen (« Average
   Stress ») lus dans le résumé `queryDailyHealthData` (`wellness_mapper.py`, anciens formats toujours acceptés). `CATEGORY_TO_TOOL` +
   `CATEGORY_EXTRA_ARGUMENTS` dans `integrations/coros/sync.py`, `EVOLAB_TOOL` dans `services/coros_fitness_status.py`. Si le journal montre
   « Unknown tool », comparer `CorosMcpClient.list_tools()` aux noms utilisés.

69. ✅ Suite COROS (version 1.4.0) : alerte quand un outil COROS disparaît (`integrations/coros/required_tools.py`, `REQUIRED_TOOLS` comparé à
   `list_tools()` à chaque synchro, erreur dans le journal donc notifiée aux admins ; `tests/test_coros_fitness_history.py` échoue si un
   `call_tool("…")` n'y figure pas). Historique de forme relevé **une fois** par compte (`services/coros_fitness_history.py`, drapeau
   `config["coros_evolab_history"]`, appelé après les bilans) : `queryEvoLab` overview sur 366 jours, lu par `parse_evolab_history` ; jours de
   bilan ajoutés dans `fitness_assessment` (`source="evolab_history"`, sans prédictions : COROS n'en garde pas l'historique), charge ajoutée
   avant les relevés existants (relevé `training_load` au même texte + journées sans CTL). Jamais d'écrasement. Ce ne sont que des mesures de
   forme : l'historique des sorties n'est toujours pas rattrapé.
   Envoi d'un parcours dans « Parcours » de l'application COROS (`uploadRouteFile`, `services/coros_routes.py`, toujours à pied) :
   `POST /api/routes/{id}/coros` (éditeur de Navigation) et `POST /api/races/{id}/course/coros` (parcours d'une course), bouton partagé
   `components/ui/SendToCorosButton.tsx` caché sans COROS ; COROS refuse un doublon (message : supprimer l'ancien dans l'appli). Lien parcours ↔ séance :
   ajouté en 1.35.0 à la demande de l'athlète (point 104).

70. ✅ Graphiques, jauges et widgets (version 1.5.0, maquette « OpenCoach — graphiques, jauges et widgets » validée par l'athlète) :
   briques communes `components/charts/` (`paths.ts` : courbe monotone `smoothPath` sans dépassement, `areaPath`, `segments` pour les
   séries à trous, `roundedBar`, `arcPath`, `usualRange` ; `RingGauge` 270° ou 360°, cercles pour l'anneau complet ; `NormBar`).
   Forme du jour en anneau, chaque mesure sur une barre de norme (plages = seuils de `thresholds.toml`, `readinessTiles.normScale`) ;
   tendances lissées sur une seule couleur, plage habituelle (quartiles) en fond, pastille d'écart à la moyenne ; Forme COROS en anneau ;
   `TrendChart` lissé avec aire, bulle sombre, `highlightLast` + `average` (volume) ; zones FC en segments arrondis. Widgets
   (`modules/widgets/`) : anneaux de la semaine (temps / séances), compte à rebours sur fond nuit avec frise des phases jusqu'à la course
   (`racePhases.ts`, affûtages des courses de préparation fondus dans la phase), meilleur créneau du jour (`bestSlot.ts`, météo heure par
   heure déjà chargée), usure des chaussures (800 km par défaut, orange dès 85 %), régularité sur 16 semaines (`training/regularity.py`,
   paliers relatifs à la médiane, semaine régulière = 3 jours actifs, `GET /api/training-stats/regularity`) et meilleurs temps de l'année
   (`services/best_efforts.py`, flux temps + distance, empreinte en mémoire comme les vignettes, < 2:40 /km écarté,
   `GET /api/training-stats/best-efforts`).

71. ✅ Page Matériel en tableau (version 1.6.0) : chaussures, vélos, montres (profil) et autre matériel réunis dans un seul inventaire
   (`modules/equipment/inventory.ts` : lignes communes, recherche sans accents, filtre par type, tri par type / nom / usure, rangé caché par
   défaut ; `useInventory.ts` : enregistrement direct par `updateAthleteProfile` ou `gearApi`, une seule paire préférée par catégorie). Résumé
   en tête (`InventorySummary.tsx` : en service, à surveiller, km des chaussures, dépense lue dans Budget), tableau en PC et lignes compactes sur
   téléphone (`InventoryTable.tsx`, actions dans `ActionMenu` `compact`), ajout et modification dans un `PagePanel` (`ItemForm.tsx`). Pastille
   = initiales de la marque + icône du type (`BrandBadge.tsx`) : **pas de vrais logos** (marques déposées, et la CSP bloque les images
   extérieures). L'ancien éditeur `AthleteEquipmentSection` et `GearSection` sont supprimés.

72. ✅ Stock de nutrition (demande de l'athlète, version 1.7.0, migration `d0f2b4c6e8a1`) : un achat compté (`budget_entries.servings` /
   `servings_left`) est un lot ; racheter = nouvel achat sur la même fiche (`RestockForm`, boîte et dernier prix proposés, produit rangé remis
   en service), le budget garde tout. Règles dans `services/nutrition_stock.py` : une prise vide le lot qui périme en premier, lot vide =
   `finished`, « Corriger le stock » ne touche jamais aux dépenses, stock `None` = jamais compté. Emballage : `pack_servings`, ou poids du sachet
   / poids d'une dose pour une poudre (`servings_per_pack`). Prises en séance (table `nutrition_consumptions`, `GET/PUT /api/nutrition/consumption`
   avec `session_id` ou `activity_id`, même prise si associées ; `allocations` rend les portions en cas de correction) : carte `FuelCard` sous le
   débrief et sur la page d'une sortie — saisie **facultative**, demandée par l'athlète (exception à « pas de saisie à la main »).
   Code-barres : `BarcodeScanner` (caméra, photo, chiffres), lu sur l'appareil par `@zxing/library` chargé à la demande
   (`barcodeDecoder.ts`) ; code inconnu = associer à un produit ou fiche préremplie par Open Food Facts (`integrations/open_food_facts.py`,
   seul le code part). Caméra en direct : `Permissions-Policy camera=(self)` dans nginx (à installer avec sudo), sinon repli sur la photo.
   Doublons : `POST /api/nutrition/products/{id}/merge`. Frontend : `modules/nutrition/stock/` (remplace `NutritionProductsSection`).

73. ✅ Menus, icônes et logo (version 1.8.0, maquette « OpenCoach — menus, icônes et logo », logo B choisi par l'athlète) : logo « Sommet »
   (`components/brand/Logo.tsx`, même tracé que `public/favicon.svg`, d'où sont tirés tous les PNG : modifier les deux ensemble, puis augmenter
   la version des caches de `sw.js`). Pages rangées en trois groupes Préparer / Suivre / Gérer, communs au PC et au mobile
   (`components/navigation/menu.ts` : toute nouvelle page s'y ajoute avec son aplat) ; icônes deux tons (`DuoIcon.tsx`) ; pastilles J-x et produits
   à vérifier (`useMenuBadges.ts`) ; « Plus » ouvre un volet du bas (`SidePanel` `placement="bottom"`), sous la barre d'onglets qui reste visible.
   Base : réserve de connexions SQLite sans plafond (`_sqlite_pool_args`), une rafale de plus de 15 requêtes figeait tout le serveur 30 s.

74. ✅ Messages de l'application (version 1.9.0, maquette « OpenCoach — messages à l'écran », carte nuit choisie par l'athlète) :
   `components/ui/ToastProvider.tsx`, en haut de l'écran (en haut à droite sur PC). Confirmation : 5 s ; erreur et chargement (`type: 'loading'`) :
   restent jusqu'à leur fermeture ; trois au plus, jamais deux fois le même ; fermeture par la croix ou en poussant vers le haut. « Réessayer »
   (`actionLabel` + `onAction`) sur l'envoi d'une séance à COROS (repasse par la fenêtre de confirmation, contre les doublons), d'un parcours et sur
   la synchro de Forme. Les notifications push restent dessinées par le téléphone.

75. ✅ Page Plan refaite (version 1.10.0, maquette « OpenCoach — page Plan » validée par l'athlète) : `TrainingWeek.tsx` ne fait que la mise en page,
   données dans `plan/usePlanWeek.ts`. Téléphone : la semaine en une carte (`WeekStrip`, un jour touché ouvre `DayPanel`), séance du jour en grand
   (`TodayCard`, menu `TrainingSessionActions` `layout="menu"`), « À venir », « Plus tôt cette semaine » (un repos passé n'est pas listé) ; seconde vue
   « Jusqu'à la course » (`RaceRoad.tsx`, `raceRoadWeeks.ts` : semaines de la trajectoire jusqu'à la prochaine course, touchables). PC dès 1 200 px
   (`useMinWidth`) : séance du jour et course en haut, sept colonnes dessous (`PlanDays.tsx`) ; entre 1 024 et 1 200 px, mise en page du téléphone.
   Profil d'une séance (`sessionShape.ts`, `SessionProfile.tsx`) : répétitions et récupérations lues dans `prescription.work_structure`.
   Phases en bleus et gris (`PHASE_COLORS`), jamais les couleurs des zones. Ont disparu : la charge en %, `PlanDayList`, `WeekLoadStrip`, `RaceReadinessLine`.

76. ✅ « Entraînement prévu » refait (version 1.11.0, maquette « OpenCoach — entraînement prévu » validée par l'athlète) :
   `training/PlannedWorkout/` remplace `SessionGuidancePanel` et `ExerciseSteps`. Dessin de la séance avec temps de passage (`profileTimes`, fin
   progressive et blocs d'une sortie longue relus dans la consigne : `longRunSegments`), une ligne par étape avec **un seul repère**, celui de la montre
   (`guide` ; types guidés à l'allure ou au ressenti dans `planning/sessions/watch_guidance.py`, source unique partagée avec l'envoi COROS) ; autres
   repères, déroulé et conseils dans le panneau de l'étape (`StepPanel`), exercices de renforcement en liste (`ExerciseList`). Règles pures dans
   `coaching/session_brief.py` (`brief` de `/guidance`, séances à faire seulement) : une consigne à retenir, remplacée par la forme du jour si malade,
   douleur ou fatigue (`PersonalAdvice.alert`) ; cases « Avant de partir » (eau et prises, chaussures, météo, terrain) ; prises d'une sortie longue
   tirées des produits en stock, deux produits au plus, caféine gardée pour la course. « Comprendre la séance » (`SessionContext`) garde **tous** les
   conseils : colonne de droite en PC, bas de section sur téléphone. La fin progressive est une étape à l'écran seulement : COROS et Intervals
   reçoivent toujours un effort continu (`split_long_run_finish` appelé par l'API, pas par `build_session_guidance`).

77. ✅ Durées du débrief écrites comme on les dit (version 1.11.1) : `training/session_execution/readable.py` (« 5 min », « 1 min 33 », « 2 h 07 »,
   virgule décimale), à utiliser pour tout nouveau texte du débrief. Les anciens débriefs sont réécrits à la lecture (`rewrite_stored_text`), jamais recalculés.

78. ✅ Sortie → parcours (version 1.12.0) : petite pastille « GPX » en haut de la page d'une sortie, à côté des flèches (`ActivityDetailPage/ExportGpxButton.tsx`, seulement si
   elle a une trace GPS) la range dans Navigation → « Mes parcours » (`POST /api/activities/{id}/route`, une seule fois : `planned_routes.activity_id`,
   migration `e1a3c5d7f9b2`) et donne le fichier complet (`GET /api/activities/{id}/gpx` : heure, altitude, FC, cadence, puissance au format Garmin).
   Nettoyage dans `planning/activity_track.py` : trous, positions aberrantes, tremblement à l'arrêt. D+ du parcours recalculé sur la trace, donc sous
   celui de la montre (COROS n'enregistre l'altitude qu'au mètre).

79. ✅ « Ressenti du jour » de Forme refait (version 1.13.0, maquette A « Visage du jour » validée par l'athlète) : `health/CheckInCard.tsx`, visage
   `components/ui/MoodFace.tsx` (bouche selon la moyenne des deux notes), `core/checkin/mood.ts` (orange et jamais souriant si une note ≤ 2 ou maladie ;
   comparaison au reste de la semaine dès trois jours notés), 7 derniers jours en petits visages. Même mise en page et même hauteur
   que « Forme du jour », à côté (demande de l'athlète, 1.13.1).

80. ✅ En-tête d'Activités refait (version 1.14.0, maquette A « Le volume en barres » validée par l'athlète) : `ActivityPage/PeriodCard.tsx` (kilomètres en
   grand, ou temps si aucune distance ; écart avec la période d'avant de même longueur ; barres touchables par jour, semaine, mois ou année), règles pures
   dans `ActivityPage/period.ts`. « 7 j » = sept jours entiers, aujourd'hui compris. La page charge la période et celle d'avant. Sports en pastilles, filtrés
   **par famille** (`sportFamily`), plus par libellé de fournisseur. Téléphone : la loupe change la ligne du titre en champ (`SearchBar`, carte masquée
   pendant la recherche, « Chercher partout » ; 1.14.1, un volet du bas passait sous le clavier de l'iPhone : **pas de champ dans un volet du bas**) ; PC : une ligne, et
   sorties sur deux colonnes dès 1 280 px.

81. ✅ Courses refaites (version 1.15.0, maquette A « Tableau de bord » validée par l'athlète) : carte nuit `RaceHero.tsx` partagée (liste et page, vrai
   profil GPX `RaceRelief`, textes dans `raceHeroText.ts`). Page d'une course : six tuiles « Le jour J » (`RaceDetails/RaceTiles.tsx`, textes purs dans
   `raceTiles.ts`, données chargées une fois par `useRaceDay.ts`), chacune ouvre son détail en panneau : **aucun conseil retiré, seulement rangé** ;
   « Ton temps » (`RaceTimeCard`), « Ta préparation » en barres (`preparationBars`), parcours avec la carte en tête. `/plan` donne `first_hour_max_bpm`
   et `fuel`. Menu « ⋯ » : Modifier (`RaceForm` avec `race`, heure de départ comprise), Tarif, Supprimer. Résultat et sortie associée à partir du
   jour de la course seulement, après les tuiles. Liste : prochaine course en grand, « Ta saison » (`season.ts`, `SeasonCard`), « Ensuite », passées
   (« À compléter » sans résultat). `fetchRaceCourse` partage les lectures simultanées du même parcours. Supprimés : `RaceHeader`, `RacePlanSection`,
   `RaceStartTime`, `RaceTimeline`.

82. ✅ Ajout et résultat d'une course (version 1.16.0) : bouton « Ajouter » discret ; `RaceForm.tsx` réécrit (aperçu qui se remplit, objectif en heures et minutes,
   champs communs `races/formStyles.tsx`). Résultat en un seul panneau `RaceDetails/RaceOutcomePanel.tsx` (règles pures `raceOutcome.ts`) : Terminée, Abandon (DNF),
   Pas de départ (DNS) ; statut, sortie du jour et chiffres partent en **un seul** `PUT /api/races/{id}`. Ouvert par la carte « Alors, cette course ? » dès le jour de la
   course, « Modifier » du résultat, ou « ⋯ » → « Résultat » (DNS seulement avant ce jour-là). Une sortie n'est cochée d'office que si elle est la seule à pied d'au
   moins 70 % de la distance. Sorties du jour sans doublon entre fournisseurs. Un non-départ refait la semaine (`_start_changed`) et ne compte plus dans le
   programme (ni jour de course, ni récupération). Supprimés : `RaceActivitySection`, `RaceResultForm`, `RaceActualResultPanel`, `parts.tsx`.

83. ✅ Course courue = page d'une séance faite (version 1.17.0, demande de l'athlète) : `RaceDetails/FinishedRace.tsx` (terminée ou abandonnée) avec bilan, carte,
   courbes, zones, tours, montées, « Résultat » prévu / réalisé (`CompletedRace`), « Ta sortie » (`RaceActivityCard`), ressenti, météo, prises, matériel ; composants
   partagés avec la page d'une sortie, qui renvoie vers sa course (`race` dans `/api/activities/{id}/detail`, `LinkedRaceCard`). Bilan **gardé en base** (table `race_debriefs`,
   migration `f3b5d7e9a1c4`) : refait seulement si le résultat, la sortie, son détail ou le parcours change (`_signature` dans `api/race_debrief.py`) ou si `DEBRIEF_VERSION`
   augmente ; la prochaine course est toujours relue. Il existe aussi pour un DNF (pas d'objectif jugé, tronçons parcourus seulement) et reprend la lecture de la sortie
   (`activity_notes`, textes de course via `is_race` dans `activity_analysis.py`). Les chiffres de la sortie sont recopiés sur la course (`_keep_activity_figures`). Détail
   de la montre absent : demandé tout seul à COROS pour cette sortie (`MissingDetailNotice auto`).

84. ✅ Le coach se sert de l'historique (version 1.18.0, demande de l'athlète) : `planning/race_estimate.py` (règles pures) est **la seule** source du temps
   estimé d'une course : moyenne des trois meilleurs efforts comparables des 12 derniers mois (au moins la moitié de la longueur en km-effort, relief
   proche, exposants calés sur de vrais trails), la VMA ne complétant que s'il y en a moins de trois. Les sorties tranquilles ne ralentissent pas l'estimation ; haut de
   fourchette relevé tant que la plus longue sortie des 10 dernières semaines est courte. Données lues par `services/effort_history.py` (sans doublon, jamais la
   course elle-même). Utilisé aussi par la préparation des courses sans objectif de temps (`RaceReadinessGoal.expected_minutes` ; le temps cible passe toujours
   en premier), le relief des séances, l'agenda, et la distance prévue des sorties longues (vitesse médiane des 4 derniers mois,
   `VariantPreferences.long_run_speed_kmh`). Course de préparation : le temps à viser est l'objectif s'il est plus tranquille que l'estimation. Panneau
   « Ton temps » : sorties retenues (`reference_efforts`), une touche ouvre la sortie. Changer le calcul = augmenter `DEBRIEF_VERSION`.

85. ✅ « Bilan de l'année » (version 1.19.0, maquette A validée par l'athlète ; ancien « Bilan de saison », toujours `/season`) : règles pures dans
   `coaching/season_review.py`, données dans `services/season_review.py`. Une année en cours se compare à la précédente **à la même date**. Page découpée dans
   `modules/season/` (`YearHero` relief des kilomètres et drapeaux, `YearCompare`, `YearMonths`, `YearCards`, calculs dans `seasonMath.ts`) ; image à partager
   dessinée sur l'appareil (`shareImage.ts`). Bouton « C'était une course » sur la page d'une sortie à pied (`ActivityDetailPage/MarkRaceButton.tsx`) : crée la course
   terminée ou abandonnée et lui associe la sortie ; une course déjà inscrite ce jour-là est proposée d'abord. Jamais automatique.

86. ✅ Souvenir de l'année par e-mail (version 1.20.0, demande de l'athlète : le diaporama B en souvenir) : `coaching/year_souvenir.py` (règles pures : objet,
   texte simple, page HTML en tableaux, écrans kilomètres, dénivelé ramené au mont Blanc, série de semaines, plus longue sortie, courses ou heures, mot du coach),
   images PNG dessinées sans dépendance (`coaching/relief_image.py` : le SVG est retiré par les messageries), jointes par `cid:` (`send_email` accepte `html` et
   `images`). `services/year_souvenir.py` : le 31 décembre dès 18 h, essais le 1er janvier 9 h–21 h, **une fois par an et par compte** (`users.year_souvenir_sent`,
   migration `a5c7e9b1d3f6`, réservé avant l'envoi, rendu si l'envoi échoue), puis notification ; type `year_souvenir`, porté par la tâche COROS des 15 min.
   Enveloppe sur la carte du bilan : `POST /api/season-review/email` envoie l'année affichée tout de suite.

87. ✅ Page Matériel refaite (version 1.21.0, maquette A « Rangé par usage » validée par l'athlète, avec **seulement les deux paires préférées en haut** : il a
   quatre paires) : carte nuit `ShoeHero.tsx` (`heroShoes`, préférées en service, les plus usées d'abord), carte « Prochaine course » (`RaceReadyCard.tsx`, règles pures
   `raceReady.ts` : matériel conseillé déjà possédé, ce qui manque, souvent obligatoire d'abord), puis une carte par usage (`UsageGroup.tsx` ; `Usage` et `gearUsage`
   dans `inventory.ts` d'après la catégorie du catalogue : Chaussures, Porter, Emporter, Montres, Vélos, Autre), deux colonnes équilibrées en PC (`balanceColumns`).
   Icône par catégorie (`ItemIcon.tsx`) à la place des initiales ; rangé et dépense en bas (`InventoryFooter.tsx`, rangé dans un panneau, dépense → Budget) ; étiquette de
   prix dans le panneau de l'objet. Supprimés : `InventoryTable`, `InventorySummary`, `BrandBadge`, le tri.

88. ✅ Page Nutrition refaite (version 1.22.0, maquette A « La course d'abord » validée par l'athlète) : carte nuit `nutrition/RaceFuelHero.tsx` (bilan
   glucides / eau / sodium face aux objectifs, **frise des prises** heure par heure, gels en haut et compotes ou barres dessous, traits des flasques,
   « À emporter » gel de secours compris, « Le détail du plan » en `SidePanel` : aucun texte du plan retiré). Heures calculées par le serveur :
   `Intake`, `schedule`, `drink_minutes` dans `planning/race_nutrition.py` (`_spread`), exposés par `fuel` de `GET /api/races/{id}/plan`
   (`_fuel_detail`) ; `product_id` relie quantités et produits. Repères par heure (`GoalsCard.tsx`, modifiés dans un panneau, valeurs par défaut du
   coach rappelées) et repas en frise (`RaceMealsSection`, `lastMeals`) à droite en PC, après le stock sur téléphone. Stock en cartes avec barre face
   au besoin de la course (`fuelPlan.ts` : `needsByProduct`, `needNote` ; périmé = ne compte pas). `AthleteNutritionSection` supprimé.

89. ✅ Page Budget refaite (version 1.23.0, maquette A « L'année en courbe » validée par l'athlète) : carte nuit `budget/YearHero.tsx` (dépensé, par mois,
   écart avec l'année d'avant **à la même date** pour l'année en cours, courbe cumulée mois par mois avec l'année d'avant en pointillé, choix de l'année),
   `CategoryShare.tsx` (barre découpée en teintes de cobalt, `categoryLook.ts`), `Purchases.tsx` (achats de l'année rangés par mois, filtres par catégorie
   et « Sans tarif »), `SideCards.tsx` (inscriptions des courses à venir, prix du kilomètre des chaussures). Règles pures dans `budgetMath.ts` (une ligne
   par achat, course datée à son jour sans date d'achat). Calculs côté navigateur à partir de `GET /api/budget`, serveur inchangé.

90. ✅ Page « Analyse du coach » refaite (version 1.24.0, maquette A « La décision d'abord » validée par l'athlète) : carte nuit `coach/CoachPage/CoachHero.tsx`
   (décision, séance du jour et autres séances, forme du jour en anneau, mesures de la veille dites en une phrase au lieu du bandeau orange),
   `SignalsCard.tsx` (une tuile par mesure, valeur et norme dans `signals.ts`, explication en `SidePanel`), `WeekCard.tsx` (séances du programme, sept
   jours, temps fait / prévu via `useWeekProgress`, consigne du coach : **plus de charge « cible » théorique affichée**), `LastWeekCard.tsx` (score, chiffres,
   ce qui a marché / à corriger, suite décidée). Pièces devenues inutiles supprimées (`presentation.ts`, `ScoreRing`, `ReasonRow`…).

91. ✅ Page Météo retouchée (version 1.25.0, demande de l'athlète : « améliorer un peu ») : carte nuit `weather/WeatherPage/WeatherHero.tsx` (temps actuel, avis
   pour courir dehors repris de `getTrainingWeatherAssessment`, meilleur créneau calculé par `widgets/bestSlot.ts` sur la séance du jour, comme sur Aujourd'hui),
   à la place de la carte du temps et de `TrainingWeatherInsight` (supprimé : il affichait « 23:00 → 23:00 »). Créneau au sec : seulement les heures à venir, fin =
   heure suivante (`formatBestWeatherWindow`). Prochaines heures en tuiles qui défilent, en-têtes de cartes `SectionHead`, plus de vert ni de bleu ciel (cobalt).
   1.25.1 (demande de l'athlète) : course du soleil **par-dessus** les barres de pluie (`SunCurve.tsx`, ne capte pas le toucher), tuiles Lever / Coucher retirées
   des conditions ; prochaines heures sur toute la largeur, pluie et conditions côte à côte en PC.
   1.25.2 : graphique redessiné (`RainSunChart` dans `SunCurve.tsx`, règles dans `sunPath.ts`) : nuit teintée, jour en fondu chaud, arc lissé,
   soleil lumineux à sa place, trait de l'heure actuelle, lever et coucher posés à leur heure sous l'axe.

92. ✅ Page d'une sortie refaite (version 1.26.0, maquette A « Le résumé d'abord » validée par l'athlète) : carte nuit `ActivityDetailPage/ActivityHero.tsx`
   (date, nom, sport, montre, « C'était une course » en `tone="night"`, quatre chiffres en grand et les autres sur une ligne : `heroFigures.ts`, relief en fond ;
   sur téléphone, le verdict du coach ouvre l'analyse en panneau, sur PC elle est en tête de la colonne de droite). Courbes : FC et allure en couleur, le
   reste en gris, pastilles pour choisir les courbes (`opencoach.activity.hiddenLanes`). Tuiles (`ActivityTiles.tsx`, résumés purs dans `tiles.ts`) :
   tours, meilleurs efforts, montées, même boucle, bilan de la montre ; un tronçon choisi ferme le panneau et se surligne (`HighlightBar`). « Autour de la
   sortie » (`AroundCard.tsx`) : ressenti, météo (`useActivityWeather`, `ActivityWeatherView`), chaussures, prises. Carte plus basse, sans son profil
   d'altitude ici (`showProfile`). Les passages s'ouvrent en `PagePanel` (au-dessus d'un autre panneau). Cartes partagées avec la course courue et la
   page d'une séance gardées (prop `bare` pour les panneaux).

93. ✅ Profil sportif refait (version 1.27.0, maquette A « Tes repères d'abord » validée par l'athlète) : `profile/Profile.tsx` réécrit. Carte nuit
   (VMA en grand, quatre allures de travail déduites par `profile/sport/paces.ts` avec les pourcentages du moteur : endurance 67–73 %, seuil 1 75 %,
   seuil 84,5 %, VMA ; FC max, FC repos, niveau), zones cardiaques en barre avec SV1 et SV2 posés dessus, semaine type (jours en pastilles), corps.
   Chaque « Modifier » ouvre un formulaire en `PagePanel` (`sport/ProfilePanels.tsx`, virgule décimale acceptée, temps de la semaine en heures,
   libellés dans `sport/labels.ts`). Suggestions VMA et seuil inchangées, en tête. Supprimés : `AthleteTrainingSection`, `Profile/parts`,
   `ProfileCard`, `HeartRateZone`, `Profile/utils`, `sections/format`, `MetricTooltip` ; `sections/shared` reste (Nutrition).

94. ✅ Profil perso refait (version 1.28.0, maquette A « La carte d'identité » validée par l'athlète) : `profile/PersonalProfile.tsx` réécrit. Carte nuit
   (photo `personal/Avatar.tsx`, nom, âge, « suivi depuis » = plus ancienne date entre le compte, `created_at` de `/api/auth/account`, et la première sortie ;
   prochain anniversaire ; sorties, km et courses courues depuis le début, `GET /api/training-stats/totals`, sans doublon entre fournisseurs), Toi, Ton compte
   (**identifiant de connexion en lecture seule**, demandé par l'athlète, aussi rappelé dans le panneau du PIN), Sécurité (PIN, déconnecter partout via
   `ConfirmDialog`), raccourcis. Formulaires en `PagePanel` (`personal/PersonalPanels.tsx`), `profile/PanelForm.tsx` partagé avec le profil sportif ;
   règles pures dans `personal/identity.ts`. Supprimés : `auth/AccountIdentityCard`, `auth/AccountSecurityCard`.
   Notification « Joyeux anniversaire » (`services/birthday.py`, type `birthday`, activé par défaut) : le jour même dès 9 h (Paris), une fois, si la date de
   naissance est renseignée ; 29 février fêté le 28 hors année bissextile ; portée par la tâche COROS des 15 min.

95. ✅ Réglages : tuiles d'état essayées en 1.29.0 puis **retirées à la demande de l'athlète** (1.29.2 : pas cohérent avec Documentation et
   Administration) ; la page reste sur `SectionHub`, comme Administration et Documentation. Seule la rubrique Apparence est restée (groupe Général,
   `AppearanceSection.tsx`, `settings/theme.ts`) : thème clair / sombre / automatique, état tenu par `App.tsx` (props `theme`, `onThemeChange`).
96. ✅ Journal du 2026-12-18 (version 1.29.1) : carte lancée d'un geste puis retirée (changement de page, carte recréée) = plantage Safari
   « e.classList » dans le glissement d'inertie de Leaflet (`panBy` à l'image suivante). `core/map/leafletGuard.ts` (chargé par `useBaseLayer`, donc par
   toutes les cartes) fait ignorer `panBy` à une carte retirée. Ne pas retirer : Leaflet 1.9 ne le gère pas.
   1.143.3 (journal du 2026-12-29, « evaluating 'e._leaflet_pos' ») : même garde sur `_onZoomTransitionEnd`, appelé 250 ms après un zoom
   animé par un minuteur que `remove()` n'annule pas (carte quittée juste après un zoom).

97. ✅ Badges du jour dans le menu (version 1.30.0, demande de l'athlète) : Plan « Auj. » si une séance reste à faire aujourd'hui (repos, faites et annulées
   écartées), Activités = sorties arrivées depuis la dernière visite de la page (`opencoach.activities.seenAt` sur l'appareil, posé à la première ouverture :
   pas de badge pour l'historique), Météo en orange si vigilance (orange ou rouge, pas `info`) aujourd'hui pas encore finie. Règles pures
   `navigation/liveBadges.ts`, chargement `useLiveBadges.ts` (au retour sur l'app, toutes les 10 min, séance du jour à chaque changement de page,
   météo Open-Meteo gardée 30 min), réunis par `useMenuBadges(activePage)`. Onglets du téléphone : pastille sur l'icône (`TabBadge`, point seul au-delà de
   deux signes), point orange sur « Plus » si une alerte est rangée dans le volet.

98. ✅ Page Ressenti refaite (version 1.31.0, maquette A « Le visage du jour » validée par l'athlète) : `feeling/FeelingWidgets.tsx` fait la mise en page
   (téléphone : visage, séance, signalements, semaine ; PC : deux colonnes via `contents` + `order-*`). Carte nuit `FeelingDay/FeelingHero.tsx` (`MoodFace`,
   mot du jour, `weekComparison`, notes 1 à 5 touchées directement), `SessionToday.tsx` (avis `checkInCoachNote`, « La garder » seulement si une décision est
   attendue, « Inverser ou annuler » ouvre `FeelingPanel`), `SignalCard.tsx` (gêne → panneau ; malade et « Pas dispo » en interrupteurs), `WeekFaces.tsx`
   (visages des 7 jours). Textes purs dans `feelingText.ts` (libellés neutres : « À plat », « Plein d'énergie », « Forte gêne » ; `moodTitle`, `weekNote`).
   Enchaînements inchangés (seuils du panneau, zones de douleur, pause du plan). Supprimés : `EnergyWidget`, `PainWidget`, `StateToggle`, `RatingButtons`,
   `FeelingCard`, `ratingStyles`, `CheckInSummary`.

99. ✅ Ressenti harmonisé (version 1.32.0, demande de l'athlète) : énergie en rose et bien-être en cobalt partout, couleurs communes dans
   `core/checkin/colors.ts` (`CHECKIN_TINTS`, cobalt éclairci `wellnessNight` sur carte nuit), utilisées par Forme (`health/CheckInCard.tsx`) et la page Ressenti.
   Badge orange « À noter » sur Ressenti tant que le ressenti du jour n'est pas rempli (`checkinBadge`, `useLiveBadges` : relu au changement de page, au
   retour sur l'app et dès l'enregistrement, `saveDailyCheckIn` émet `CHECKIN_SAVED_EVENT`).

100. ✅ Partager un parcours (version 1.33.0, demande de l'athlète) : bouton « Partager le parcours » dans l'éditeur de Navigation, panneau
   `navigation/share/RouteSharePanel.tsx`. Image PNG 1080 × 1350 dessinée sur l'appareil (`drawShareCard.ts` : tuiles du fond choisi, tracé, distance,
   D+ / D− s'il y en a, profil, météo prévue au départ à l'heure choisie, 7 jours au plus ; règles pures dans `shareCard.ts`). Lien public (table
   `route_shares`, migration `b7d9f1a3c5e8`, `services/route_shares.py`, `api/route_shares.py` : `GET/PUT/DELETE /api/routes/{id}/share`, page
   `GET /api/share/routes/{jeton}` avec aperçu Open Graph, `/card.png`, `/gpx` ; préfixe dans `PUBLIC_PREFIXES`, jeton haché et chiffré comme l'agenda,
   un lien par parcours, gardé quand l'image change, retirable). Envoi : **le lien seul** (1.33.1, demande de l'athlète : en SMS l'image partait sans le lien, donc sans bouton GPX), par le menu de partage de l'appareil, WhatsApp, e-mail, et SMS /
   Messenger sur téléphone seulement (`pointer: coarse`), copier le lien, image, GPX. Page publique sans script (`planning/route_share_page.py`).

101. ✅ Audit du 2026-12-19 (version 1.33.2) : 27 pages contrôlées en 360 px clair, 390 px sombre et 1280 px (débordements comparés à la largeur
   réelle de l'écran, `clientWidth` : sur téléphone, un élément trop large élargit `innerWidth` et se cache). Corrigé : liste « Mes parcours » qui
   débordait (grille sans `grid-cols-[minmax(0,1fr)]` : **toujours fixer la colonne d'une grille dont un texte est tronqué**), zones tactiles
   (lien du Coach, pastille du sport). Code mort retiré : `components/ui/Card`, `core/readiness`, index et `MetricCard` du design-system,
   `CoachBriefing`, `readinessNote`, `profile/sections/shared` (son seul champ encore utilisé devient `nutrition/NumberField.tsx`), et une
   vingtaine de fonctions jamais appelées.

102. ✅ Notifications et Bibliothèque refaites (version 1.34.0, maquette A des deux pages validée par l'athlète). Notifications
   (`notifications/NotificationsPage.tsx`, règles pures `notificationGroups.ts`) : carte nuit « À lire » (ou « Tout est lu »), filtres Toutes / Non lues /
   Coach / Entraînement / Système, messages rangés par jour (Aujourd'hui, Hier, Cette semaine, puis par mois) sur deux lignes ; un message touché
   s'ouvre en entier (`PagePanel` sur téléphone, colonne de droite sur PC), est marqué lu, et son bouton mène à son adresse (`destinationLabel`).
   « Tout effacer » passe par `ConfirmDialog`. Bibliothèque (`library/LibraryPage.tsx`) : une famille à la fois en tuiles (sigles et titres courts dans
   `libraryText.ts`, recherche sans accents dans toutes les familles), séances en lignes avec un petit dessin lu dans l'exemple (`sessionSketch.ts` :
   répétitions, récupérations, paliers d'une pyramide ; icône pour renfo, souplesse, gammes, respiration), détail et exercices dans un `PagePanel`.
   `FamilySelect` supprimé.

103. ✅ Audit du serveur (version 1.34.1, 2026-12-19) : toutes les routes de lecture chronométrées sur copie de base (presque toutes < 20 ms).
   Le filtre des doublons entre fournisseurs (`activity_dedup.py`) comparait chaque sortie à toutes les autres : liste triée + dichotomie,
   résultat identique (vérifié sur 3 000 listes au hasard), activités et totaux 80 → 25 ms. Profil personnel en relief gardé en mémoire
   (`services/climb_profile.py`, empreinte sorties + taille des flux, `clear_climb_profile_cache` dans `conftest.py`) : parcours d'une course
   290 → 22 ms, « Changer la séance » 340 → 36 ms (préférences lues une fois par requête). Conseil du jour : récupération COROS seule
   (`coros_recovery_status`), sans les zones d'allure. Tâches : `systemctl list-unit-files 'opencoach-*.timer'` (0,4 s → 9 ms). Caches
   préparés au démarrage dans un fil à part (`services/cache_warmup.py`, lancé par le `lifespan` d'`api/app.py`, jamais en test) : plus de
   premier affichage de 3 s après une mise à jour. Code mort retiré (~2 400 lignes avec leurs tests) : `analysis`, `main.py`,
   `profile_data_evidence`, `recommendation_safety`, `proposal_validator`, `prescription/continuous`, `weekly/volume_trajectory` et six
   fonctions jamais appelées. Les `except Exception` des tâches planifiées sont voulus (un compte en erreur ne bloque pas les autres).

104. ✅ Parcours associé à une séance (version 1.35.0, demande de l'athlète du 2026-12-19, qui revient sur le refus du 2026-12-13) :
   `training_sessions.planned_route_id` (sans clé étrangère, survit aux semaines refaites : `save_session` met la ligne à jour) et
   `planned_routes.coros_sent_hash` (empreinte du GPX déjà dans COROS), migration `c9e1f3a5b7d0`. `services/session_route.py`
   (associer, retirer, `forget_route` à la suppression du parcours, `send_session_route`), `api/session_route.py`
   (`GET/PUT/DELETE /api/training-sessions/{id}/route`, tracé allégé à 1 500 points). **Envoi automatique la veille** : le rappel de 20 h
   (et la clôture du dimanche, même fonction `_sync_session_to_coros`) range le parcours dans COROS après la séance, même si la séance
   a été refusée ; jamais deux fois le même tracé (doublon COROS = noté comme envoyé, sans erreur). Écran : carte « Parcours » sur la page
   d'une séance de course dehors (`training/SessionRoute/` : `TrackMap`, profil d'altitude, Changer / Retirer / Ouvrir dans Navigation),
   panneau `RouteChooser` (mes parcours, importer un GPX, proposer une boucle, dessiner), « Options » → « Associer un parcours ».
   Un parcours créé depuis la séance (`?for=<séance>` dans Navigation) s'y associe au premier enregistrement.

105. ✅ CoachIA, étape 1 : le serveur (version 1.36.0, demande de l'athlète du 2026-12-19). Facultatif : tout répond 404 sauf
   `GET /api/coach-ai/status` tant que `OPENCOACH_IA_ENABLED` n'est pas posé (installation `--ia`, étape 4). Chaque utilisateur branche **son**
   compte (table `coach_ai_settings`, migration `d2a4c6e8f0b1`, secret chiffré jamais renvoyé, `services/coach_ai/settings.py`) : abonnement Claude
   (jeton de `claude setup-token`, `integrations/coach_ai/claude_code.py` : `claude -p` sans outil, sans réglage local ni MCP, rien d'enregistré,
   dossier temporaire vide par appel, 180 s au plus) ou clé API (`anthropic_api.py`, bibliothèque `anthropic` chargée seulement si installée, repli
   serveur `fallbacks`). Situation de l'athlète résumée sans IA (`services/coach_ai/context.py`, une rubrique en échec est omise) + page ouverte
   (séance, sortie, course). Conversations par athlète (`coach_ai_conversations`, `coach_ai_messages`, donc dans les sauvegardes), 20 derniers messages
   envoyés, réponses d'erreur écartées de la mémoire ; `POST /api/coach-ai/chat` répond en flux SSE (`X-Accel-Buffering: no` : rien à changer dans
   nginx), deux réponses à la fois au plus (`services/coach_ai/chat.py`). Tests avec un faux Claude seulement (`tests/test_coach_ai.py`) : **jamais
   d'appel au vrai Claude en test**. Prochaines étapes : bouton flottant et panneau de discussion, Réglages → CoachIA (2) ; propositions d'actions
   confirmées par l'athlète, limitées à ses données d'entraînement (3) ; `--ia` dans les scripts d'installation (4).

106. ✅ CoachIA, étape 2 : l'interface (version 1.37.0). Bouton flottant en bas à gauche de toutes les pages (`modules/coachIa/CoachIaLauncher.tsx`,
   monté une fois dans `App.tsx`, au-dessus de la barre d'onglets sur téléphone, décalé du menu sur PC), **caché si le serveur n'a pas `--ia`** ; état partagé
   `useCoachIaStatus.ts` (relu à l'événement `COACH_IA_CHANGED`). Discussion dans un `SidePanel` (`CoachIaPanel.tsx`) : réponse au fil de l'eau lue par `fetch`
   (`sse.ts`, `coachIaApi.ts`, EventSource ne sait pas envoyer de POST), bouton d'arrêt, suggestions selon la page, page ouverte envoyée (`pageContext.ts` :
   séance, course, sortie par fournisseur + identifiant), ligne du quota de l'abonnement, « Mes conversations » dans un second panneau, clavier de l'iPhone
   suivi par `visualViewport` (`useKeyboardInset.ts`, 1.40.3 : panneau posé sur la zone visible, prop `fitTo` de `SidePanel`, fond prolongé sous le clavier ; une marge
   en bas ne suffit pas, Safari fait défiler la zone visible). Mise en forme des réponses en éléments React, **jamais de HTML brut** (`markdown.tsx`, `markdownBlocks.ts`).
   Sans compte branché, le panneau invite à Réglages → CoachIA (`settings/CoachIaSection.tsx`, rubrique visible seulement avec `--ia`) : mode abonnement ou clé API,
   jeton en champ mot de passe jamais réaffiché, modèle, Tester, Débrancher, « Effacer mes conversations ». Ne jamais nommer un composant `CoachAIChat`
   (garde-fou de `tests/test_architecture_ai_independence.py`). Activé sur la VM le 2026-12-20 (`OPENCOACH_IA_ENABLED=1` dans `.env`, à remplacer par `--ia` à l'étape 4).

107. ✅ Brancher son abonnement Claude sans terminal (version 1.38.0, demande de l'athlète) : Réglages → CoachIA → « Me connecter à Claude ».
   Le serveur lance `claude setup-token` dans un pseudo-terminal (`integrations/coach_ai/subscription_login.py` : dossier temporaire vide, terminal de
   2 000 colonnes, `BROWSER=/bin/false`), lit le lien de connexion, l'athlète se connecte à Claude dans son navigateur et recopie le code
   (`settings/CoachIaLogin.tsx`) ; le jeton lu dans la sortie est enregistré chiffré, **jamais renvoyé** (`POST /api/coach-ai/subscription/login`,
   `.../login/finish`, `DELETE .../login`). Un parcours par compte, en mémoire (un seul processus uvicorn), arrêté au bout de 10 minutes ou après
   un code refusé. Dépend de ce qu'affiche Claude Code : si une mise à jour le casse, « Ou colle un jeton d'abonnement » reste en secours.
   Testé avec un faux `claude` qui imite l'affichage réel (liens OSC 8, curseur à la place des espaces) et sa saisie en mode brut : **le code puis Entrée
   séparément** (1.40.1 : envoyés ensemble, Claude Code les prend pour un collage, garde Entrée dans le texte et attend sans fin).
   Champs du code, du jeton et de la clé API protégés du remplissage automatique (1.40.2, `settings/noAutofill.ts` : lecture seule jusqu'au premier
   toucher, attributs des gestionnaires de mots de passe) ; un e-mail ou un texte avec espaces n'est jamais envoyé, ni par l'écran ni par le serveur.

108. ✅ CoachIA, étape 3 : propositions d'actions (version 1.39.0). CoachIA ne choisit **jamais** une date ni une séance : `services/coach_ai/actions.py`
   calcule pour chaque séance prévue des 7 prochains jours les choix déjà permis par OpenCoach (`SessionChangeService.options(…, "plan")` : 4 meilleurs
   déplacements ou inversions + annuler ; `SessionSwapService.options` : 3 autres formes) et les numérote (`D1-2`, `A1`, `S1-3`). CoachIA ne peut que citer
   un code (`[[action:D1-2]]`) ; le serveur retire les codes du texte, écarte tout code inconnu (3 cartes au plus) et garde les cartes dans
   `coach_ai_messages.meta["proposals"]` (événement `done` : `content` nettoyé + `proposals`). L'athlète applique ou refuse chaque carte
   (`coachIa/ProposalCard.tsx`) : « Appliquer » passe par les routes habituelles (`POST /api/training-sessions/{id}/change` en mode `plan`, `/swap`),
   qui recalculent tout avant d'écrire, puis émet `TRAINING_SESSION_UPDATED_EVENT` ; le choix est noté (`PUT /api/coach-ai/messages/{id}/proposals/{code}`)
   et rappelé à CoachIA dans la suite de la conversation (`history_note`). Coupé par l'interrupteur « Propositions d'actions » (`actions_enabled`), il
   explique seulement le menu « Options ». **Tests sur copie de base : ne jamais appliquer une carte** (un déplacement renvoie la séance à la vraie montre COROS).

109. ✅ CoachIA, étape 4 : option `--ia` des scripts (version 1.40.0). `install.sh`, `upgrade.sh` et `install-user-tools.sh` acceptent `--ia`, qui lance
   `scripts/maintenance/install-coach-ia.sh` avec le compte du projet (sans sudo, rejouable, jamais bloquant) : Claude Code par l'installateur officiel dans
   `~/.local/bin` (ou `claude update` s'il existe), extra Python `ia` (`anthropic>=2.23,<3`, versions verrouillées dans `requirements/constraints.txt`,
   régénéré par `update-python-dependencies.sh`), `OPENCOACH_IA_ENABLED=1` dans `.env` ; puis `install-user-tools.sh` redémarre le serveur.
   `install-coach-ia.sh --disable` coupe CoachIA (conversations gardées). Sans `--ia`, rien n'est installé ni modifié : une mise à jour sans `--ia` garde
   l'état actuel. Tests : `tests/test-install-user-tools.sh` (appels, redémarrage, échec non bloquant, `.env` sans doublon). VM : bibliothèque installée
   le 2026-12-20 (mode clé API disponible), Claude Code déjà présent.

110. ✅ CoachIA, nouvelles actions (version 1.41.0, demande de l'athlète) : en plus des séances, CoachIA peut proposer d'**associer un parcours** déjà
   enregistré dans Navigation à une séance de course dehors des 7 prochains jours (`P<séance>-<parcours>`, 8 parcours les plus récents, `OUTDOOR_RUNS` comme
   la page d'une séance) ou de **le retirer** (`X<séance>`), et de **noter le ressenti du jour** (`R<énergie><bien-être>`, notes 1 à 5, `M` malade, `I` pas dispo),
   seulement d'après ce que l'athlète a dit. Codes validés par `ActionCatalog.resolve` (parcours inconnu, séance en salle, parcours déjà associé, note hors
   bornes : écartés). « Appliquer » passe par `PUT/DELETE /api/training-sessions/{id}/route` et `POST /api/coach/check-in` ; le ressenti garde les zones de
   douleur et la note écrite déjà enregistrées (`applyCheckIn` dans `coachIaApi.ts`).

111. ✅ Rappels datés (version 1.42.0, demande de l'athlète : « l'ouverture des inscriptions de la course, je veux un rappel pour ne pas oublier ») :
   table `reminders` (migration `e5b7d9f1a3c6`, `race_id` sans clé étrangère), `services/reminders.py` (moment à venir obligatoire, un rappel déplacé
   repart, envoi **une seule fois** : `sent_at` posé avant l'envoi), `api/reminders.py` (`GET/POST /api/reminders`, `PUT/DELETE /api/reminders/{id}`).
   Notification type `reminders` (« Mes rappels »), portée par la tâche COROS des 15 min (`send_due_reminders_safely`), ouvre la course si le rappel en a une.
   Page `/reminders` (`modules/reminders/`, groupe Gérer du menu), formulaire en `PagePanel` ; « ⋯ » → « Rappel » sur la page d'une course à venir
   (`openNewReminder`, `?new=1&title=…&race=…`).

112. ✅ CoachIA et les rappels (version 1.43.0, demande de l'athlète) : CoachIA peut proposer de **créer, modifier ou supprimer un rappel**.
   Seule exception au catalogue fermé (la date et le titre viennent de ce que l'athlète a dit) : `[[rappel:nouveau|AAAA-MM-JJ|HH:MM|titre]]`,
   `[[rappel:<numéro>|…]]`, `[[rappel:<numéro>|supprimer]]`, lus par `ActionCatalog.resolve_reminder` (format, moment à venir à l'heure de Paris,
   numéro d'un rappel à venir de la liste `ReminderChoice`, titre ≤ 120 caractères, modification sans changement écartée). « Appliquer » passe par
   `/api/reminders` (une modification garde la note et la course), puis `REMINDERS_CHANGED_EVENT` recharge la page des rappels.

113. ✅ Détail d'une vieille sortie COROS (version 1.43.1) : COROS ne donne plus le fichier FIT des sorties de plus de trois mois environ (réponse
   « did not return a FIT file URL », vérifiée le 2026-12-20 : début octobre oui, début septembre non). Statut `unavailable` (`NO_FIT_FILE` dans
   `services/coros_activity_details.py`) au lieu de « limite du jour atteinte ». Le fichier exporté de la montre complète la sortie existante :
   `POST /api/activities/{id}/detail/upload` (`fit_import.attach_detail_from_file`, même heure à ±10 min et distance à ±15 %, sinon refus), bouton
   « Importer le fichier » de `MissingDetailNotice` (tous fournisseurs) ; l'import général (`/import-fit`) complète aussi une sortie déjà là sans détail.

114. ✅ Copie des sauvegardes vers le NAS réglée dans l'interface (version 1.44.0, demande de l'athlète : NAS ZimaOS) : Administration → Sauvegardes →
   « Copie vers le NAS » (`BackupSection/ExportPanel.tsx`). Partage réseau SMB écrit directement par OpenCoach (bibliothèque `smbprotocol`, `SmbTarget` dans
   `backup/export.py` : sans montage ni sudo, sous-dossier créé, fichier temporaire puis renommage, erreurs dites simplement sans le mot de passe) ou dossier
   monté sur la VM (`FolderTarget`). Réglage en base (table `backup_export_settings`, une ligne, migration `f6c8a0e2b4d7`,
   `services/backup_export_settings.py`) : mot de passe chiffré, jamais renvoyé, gardé seulement pour la même adresse et le même identifiant ;
   `OPENCOACH_BACKUP_EXPORT_DIR` ne sert que sans réglage. `PUT /api/backups/export/settings`, `POST /api/backups/export/test` (écrit puis efface
   `.opencoach-test`, sans rien enregistrer), `POST /api/backups/export` (copie maintenant). Rétention : seules les archives `opencoach-*.zip` sont effacées.
   Tests avec un faux `smbclient` seulement. 1.45.2 : textes génériques à tout NAS (encart « D'abord, sur ton NAS » :
   partage SMB activé, utilisateur avec mot de passe ; l'accès invité est refusé, connexion signée exigée) ; adresse et partage acceptés même collés
   (`_host_of`, `_share_of` : le partage = dernier dossier du chemin).

115. ✅ Accès internet réglé dans l'interface (version 1.45.0, demande de l'athlète : plus besoin de console) : Administration → Accès internet
   (`modules/admin/TunnelSection.tsx`, textes `tunnelText.ts`). cloudflared installé sans sudo par `scripts/maintenance/install-cloudflared.sh` (version
   épinglée et empreinte vérifiée, `~/.local/opt/cloudflared`, appelé par `install-user-tools.sh`, jamais bloquant), service utilisateur
   `opencoach-tunnel` (`systemd/user/`, ne démarre qu'avec un jeton, mesures sur 127.0.0.1:20251 : **hors de 20241-20245**, plage par défaut de
   cloudflared prise par l'ancien tunnel). `services/tunnel.py` : jeton lu même collé avec la commande de Cloudflare, **essayé par un connecteur
   temporaire (port 20252, 30 s) et gardé seulement s'il se connecte** (un jeton faux ne coupe jamais l'accès), écrit en 600 dans
   `~/.config/opencoach/tunnel-token`, jamais renvoyé ; `systemctl --user` piloté avec `XDG_RUNTIME_DIR` posé (le backend ne l'a pas).
   `GET /api/admin/tunnel`, `PUT .../token`, `POST .../restart`, `POST .../stop` (admin). L'ancien service système `cloudflared` peut tourner à côté ;
   une fois le nouveau connecté, la page donne `sudo systemctl disable --now cloudflared`. Tests avec un faux système seulement.
   Encart « Chez Cloudflare » (`CloudflareGuide.tsx`, 1.45.1) : prérequis, créer le tunnel, copier la commande sans la lancer, relier un
   sous-domaine à `localhost:80` ; avant le formulaire tant que le tunnel n'est pas connecté, après sinon.

116. ✅ Audit du coach (version 1.45.3, 2026-12-20, demande de l'athlète : « il me dit que je suis fatigué alors que j'ai déjà fait ma séance »).
   **COROS a renommé `getActivityDetail` en `queryActivitySummary` le 2026-12-17** (`queryActivityDetail` ne donne plus que appareil, météo,
   FC de récupération) : charge, dénivelé et ressenti des sorties n'étaient plus lus, la semaine paraissait presque vide (« sous la cible »).
   `ACTIVITY_SUMMARY_TOOLS` dans `integrations/coros/sync.py` (ancien nom en secours), outil ajouté à `REQUIRED_TOOLS` ; sorties du 17 au 20 relues
   une fois. Récupération COROS **d'avant la première sortie du jour** gardée (`before_training_percent` dans `coros_daily_data`,
   `fresh_recovery_percent` → `RecoveryReading`, signal noté « avant ta séance ») : la baisse après l'effort ne pèse plus sur la forme du jour.
   Page du Coach : titre et phrase selon l'état réel des séances du jour (`CoachPage/decisionText.ts` : faite, non faite, repos, à surveiller,
   gardée), mot de forme = niveau du serveur comme sur Aujourd'hui. Mise en garde qui nomme la mesure en cause (`_caution_reason`, plus de
   « récupération basse » pour une seule FC de repos) ; briefing : mots du Ressenti (4 = « Bien », jamais « légère fatigue »), une note de 4 ne
   rend plus prudent, ressenti au top face à une mesure en alerte dit franchement. Semaine dont tout le programme est fait : jamais « sous la cible ».

117. ✅ Coaching amélioré (version 1.46.0, demande de l'athlète) : **ressenti qui compte** (`coaching/decision.py` `_lone_measure`, `_feels_good`) :
   une seule mesure de la nuit hors norme (FC de repos, VFC, sommeil), score ≥ 50, récupération COROS ≥ 80 % si connue, et ressenti du jour ≥ 4/5 en
   énergie et bien-être sans maladie = séance gardée (`keep`, repère `FEELING_KEPT_MARK` repris par le briefing). **Charge prévue recalée** :
   `LoadScale` (un `float` avec `corrections` par famille endurance / qualité / renforcement, `training/load_estimation.py`), calculée par
   `athlete_load_scale(…, training_session_repository)` sur les séances du programme faites et associées des 10 dernières semaines (médiane
   mesuré / estimé, 3 séances au moins, 2 pour le renforcement, compté au tiers par défaut : la montre le mesure à peine). **Effet de la séance** :
   « Aerobic TE », « Anaerobic TE », « Training Focus » du résumé COROS (`coaching/training_effect.py`, règles pures, marge en relief) comparés
   au type de séance, dans l'analyse d'une sortie et le débrief (`DebriefContext.effect_review`, nouvelles validations seulement).
   **FC de récupération** : `queryActivityDetail` appelé **une fois par sortie** pendant la synchro (`integrations/coros/recovery_heart_rate.py`,
   clé `recovery_heart_rate` gardée dans le relevé `activities`, ajouté à `REQUIRED_TOOLS`), règles `coaching/recovery_heart_rate.py`
   (baisse en 2 min, arrêts < 110 bpm écartés, 3 relevés sur 10 jours face à 6 sur les 90 jours d'avant, écart ≥ 6 bpm), carte Forme
   `health/RecoveryHeartRate/`, `GET /api/training-stats/recovery-heart-rate`, conseil « Après l'effort » dans « Pour toi » si le cœur
   redescend moins vite. Pas de rattrapage : les relevés commencent avec les nouvelles sorties.

118. ✅ Débriefs refaits (version 1.47.0, maquette « OpenCoach — débriefs du coach » validée par l'athlète : « pas de la lecture de data ») :
   **après la séance**, `coaching/session_coach_note.py` (règles pures) : verdict en une phrase, « À retenir » (2 points au plus, des explications,
   **jamais un chiffre déjà sur la page**), « Pour la suite » (une action + la prochaine séance touchable) ; jamais « adaptée » ni « allégée ».
   Gardé dans `insights.coach` (avec des `tags` repris par le bilan), nouvelles validations seulement ; `TrainingDetails/CoachNoteCard.tsx`, l'ancien
   affichage reste pour les anciens débriefs. **Fin de semaine** : `coaching/weekly_review.py` (règles pures), `services/weekly_review.py` (dernière
   semaine close, calculé à la lecture : étiquettes des séances, ou déduites du texte d'un ancien débrief), `GET /api/coach/weekly-review` ; carte
   `coach/WeeklyReview/` sur la page du coach (remplace `LastWeekCard`, gardé en secours), version courte sur Aujourd'hui du dimanche soir au mercredi ;
   la notification du dimanche reprend sa phrase et ouvre `/coach` (`review_resolver`, l'ancien message en secours). La partie « semaine prochaine » ne compte que le programme (`NOT_PROGRAMME_TYPES` : repos et séances en plus, comme `split_week_work` ; 1.136.3).

119. ✅ Coaching relu (version 1.48.0, demande de l'athlète : « comme le ferait une IA », toujours sans IA) : **pourquoi cette séance ce jour-là**
   (`coaching/session_purpose.py`, règles pures ; `services/session_purpose.py` lit la semaine et ses deux jours voisins, le plan de la semaine, la
   sortie longue précédente et la prochaine course) remplace le texte générique `coach_rationale` de `/guidance` (repli sur l'ancien en cas d'erreur).
   Briefing : une forme (CTL − ATL) en alerte **seule**, avec nuit, récupération COROS (≥ 70 %) et ressenti bons, n'est plus « fatigue accumulée »
   ni une mise en garde (`_load_absorbed`). Endurance facile, récupération, reprise : **rien à manger sous 1 h 40** (`no_fuel_minutes`), « pars
   doucement » au lieu d'« allonge l'échauffement » (elles n'en ont pas). Semaine sans séance restante : consigne « Semaine bouclée » au lieu de
   « Garde le programme ». Phrase de projection de la semaine corrigée (« 12.7 % de la cible » ne voulait rien dire).

120. ✅ Planning relu (version 1.48.1) : **« Pas le temps de tout faire ? » respecte enfin le temps donné**. Une séance déplacée par l'athlète
   (`athlete_move`) bloquait tout : jamais retirée, jamais raccourcie (200 min demandées → 265 prévues). Désormais, pendant une décision de volume
   (`VOLUME_CHANGE`, ContextVar de `coaching/generation/persistence.py` posée par `api/coaching/volume.py`), elle garde son jour mais prend la durée
   recalculée (`_at_athlete_date`, identifiants COROS gardés), et une semaine réduite peut la retirer (`reduced_week`) ; les séances déjà sur la montre
   dont le contenu change y sont renvoyées (`_refresh_watch`). La semaine est refaite depuis son lundi (`trajectory_start_date=week_start`, comme la
   clôture du dimanche) : avant, « Tout remettre » rendait 195 min au lieu des 280 prévues. « Déplacer, inverser » : sortie longue à 4 jours ou moins
   d'une autre signalée (`LONG_RUN_SPACING_DAYS` dans `coaching/session_change.py`). Nom d'une vraie course retiré des tests publics.

121. ✅ Planning des courses relu (version 1.48.2, demande de l'athlète : « pas trop facile, le travail se fait avant, ensuite on garde le niveau »),
   vérifié par une saison simulée sur copie (chaque dimanche la semaine suivante est générée puis faite). **Une forme (CTL − ATL) très négative le
   dimanche soir ne met plus toute la semaine en récupération** si la nuit et la montre vont bien (`coaching/weekly_fatigue.py` `load_absorbed`,
   appelé par `_fatigue_requires_recovery` : seule alerte = charge, au-dessus de 2 × le seuil critique, récupération COROS ≥ 70 %, VFC ou FC de
   repos normales) : avant, toutes les semaines finissaient allégées, sans séance de qualité. **Course de préparation : affûtage la semaine de la
   course seulement** (`_TAPER_WEEKS = 0` dans `planning/readiness/race_phase.py`), la semaine d'avant garde ses deux séances de qualité avec une
   sortie longue raccourcie. Semaine refaite (« Pas le temps », « Tout remettre ») : le plan du coach passe d'abord ; une séance déplacée est reprise
   par la séance du même type (`_plan_adoptions`), garde son jour sauf si une autre séance de course y tombe (`_day_needed_elsewhere`), sinon elle
   est retirée ; déjà sur la montre, elle est annulée (à supprimer de la montre) au lieu de dépasser le temps donné.

122. ✅ Coach relu sur les vraies données (version 1.48.3) : **une séance facile n'est jamais à « inverser avec une plus facile »** (il n'y en a pas).
   Conseil du jour (`coaching/decision.py` `_gentle_still_fine`, `GENTLE_SESSION_TYPES`) : endurance, récupération ou reprise gardées quand la forme est
   moyenne (score ≥ 50) sans signalement de l'athlète (maladie, gêne, fatigue), avec la mesure en cause nommée ; « Pour toi » (`_form_advice`) : une
   fatigue de charge seule = « justement ce qu'il faut », peu d'énergie ou douleur = garder très facile ou annuler. Norme VFC : l'« HRV Baseline » de
   l'en-tête du résumé COROS (autre calcul, 32 ms) écrasait la norme du rapport VFC (43 ms) ; plus lue (`wellness_mapper.py`). Textes : « finit pile
   sur la cible » au lieu de « à 0 % près », temps et charge du bilan hebdo écrits comme on les dit (« 5 h 34 », charge entière).

123. ✅ Courbe de charge comparée à celle d'un coach (version 1.48.4), saison simulée sur copie avec CTL/ATL suivies chaque semaine. **Pas de semaine
   allégée dans les trois semaines avant une course** (`training_cycle.loading_weeks_before_race`, `RACE_UNLOADS_WITHIN_DAYS = 20`, appelé par
   `generation/context.py`) : avant-course + course servent de décharge (avant : trois semaines légères sur quatre). **Affûtage de l'objectif** sur
   deux semaines : 0,70 puis 0,40 du pic (`_taper_volume_factor`, Mujika et Bosquet 2007 : −40 à −60 %, intensité gardée) ; la réduction
   « semaine d'avant-course » des courses de préparation (`volume_factor`) ne s'ajoute plus à un affûtage déjà calculé par la trajectoire
   (`trajectory_taper` dans `_apply_race_readiness`) ; **fréquence gardée** : trois séances faciles en affûtage (`_taper_demand`), sortie longue
   raccourcie comprise. Volume de pic stable d'un bloc à l'autre (≈ 6 h, plafond de la demande de l'objectif) : voulu, « le travail avant, ensuite on
   garde le niveau » ; la progression passe par les séances de qualité et les courses.

124. ✅ Coaching relu en entier (version 1.48.5). **Trajectoire = programme** : la semaine en cours affichée est celle enregistrée
   (`WeeklyTrainingPlan`) et le cycle repart d'elle (`api/coach.py`, `first_week_start`) ; les courses de préparation sont connues des deux
   trajectoires (`race_dates`, `CurrentWeekCoachingInput.training_race_dates`) : pas de semaine allégée planifiée dans les trois semaines avant
   (`race_ahead`), récupération la semaine d'après (`race_just_done`, déclencheur EVENT), cycle remis à zéro ; règles dans
   `planning/trajectory/load_recovery_cycle.py`, reprises par `training_cycle.loading_weeks_before_race`. **Plan de course** : FC de montée sous le
   seuil (haut de Z3) dès que la course dure plus de 3 h, objectif compris (`_THRESHOLD_CLIMBS_MAX_MINUTES`). **Débrief** : la réserve n'est plus
   dite deux fois (résumé + point). Le renforcement n'a toujours pas de mot du coach (voulu : course à pied seulement).

125. ✅ Plan relu comme un grand coach, 1er lot (version 1.49.0, demande de l'athlète) : **deux séances dures par semaine au plus**
   (seuil 2, VMA, côtes, descentes ; le seuil 1 ne compte **pas** comme dur, sortie longue à blocs SV1 comprise : demande de l'athlète,
   déjà garanti par `maximum_quality_exposures`). **Trail : toute la gamme** (demande de l'athlète : « pour apprendre à courir longtemps »),
   la séance en courant tourne sur trois semaines (`trail_rotation.running_stimulus`, `_RUNNING_CYCLE` : développement VMA → seuil 2 →
   sortie rythme SV1, spécifique seuil 2 → SV1 → VMA), à côté de la séance de relief ; « Sortie rythme 30/40 min » (un bloc) ajoutées à
   `_SV1_VARIANTS`. **Lignes droites** : un footing par semaine de travail (base, développement, spécifique, ≥ 30 min) finit par 6 × 20 s
   (`variety_rotation.add_strides`, `WeeklySessionIntentSlot.strides`, `STRIDES_TEXT`). **D+ de la semaine** en préparation trail
   (`planning/readiness/weekly_vertical.py`, règles pures : ratio m/min de la course × 50/70/90 % en base/développement/spécifique, moitié
   en semaine légère, rien en affûtage) ; la sortie longue et la côte (250 m) d'abord, le reste aux footings, ≤ 3,5 m/min de leur vraie
   durée (`easy_run_elevation_gain_m` de l'enveloppe) ; « D+ prévus » dans le Plan (`plannedElevation` de `weekLoad.ts`). **Renforcement
   par phase** (`_STRENGTH_MINUTES` de `phase_prescription.py`) : 35–45 min en base et développement, 20–30 min en spécifique ; aucun la
   semaine de la course. Pas de débrief de renforcement (choix de l'athlète).

126. ✅ Façon de courir une course de préparation (version 1.50.0, demande de l'athlète) : `races.race_role` (migration `a7c9e1b3d5f8`,
   `training` / `preparation` / `rehearsal`, vide = préparation, ignoré pour l'objectif principal), « Comment tu la cours ? » dans `RaceForm`
   (`<select>` natif, seulement pour une course de préparation), étiquette de `RaceHero`. **Course d'entraînement** (`is_training_run`, dans
   `race_readiness.py` et `race_impact.py`) : elle remplace la sortie longue de sa semaine (`WeeklyReadinessTarget.training_run`, sortie longue
   retirée dans `_apply_race_readiness`), ne fixe ni affûtage, ni progression de sortie longue, ni phase (`resolve_race_phase`), ni semaine de
   récupération (`_unloading_race_dates` dans `generation/context.py`, pas d'événement EVENT) ; deux jours faciles avant et deux après
   (`TRAINING_RUN_EASY_DAYS`). **Répétition générale** : même plan qu'une préparation, textes du plan de course propres (`_strategy_section`,
   `_countdown_section`). Changer le rôle d'une course proche refait la semaine (`_start_changed`). Sortie rythme bornée à 55–75 min comme tout
   seuil 1 (`SV1_MIN_MINUTES`, `SV1_MAX_MINUTES`).

127. ✅ Suivi de la charge et VFC (version 1.51.0, relecture « grand coach ») : **VFC jugée sur 7 jours** (Plews, Altini) :
   `ReadinessComparison.hrv_week` (moyenne des 7 dernières nuits, 4 au moins, `compare_with_baseline(…, recent_days)` lu dans l'historique
   déjà chargé par `readiness/service.py`) décide du niveau ; une nuit critique dans une semaine normale = `warning` ; note de la mesure =
   ¾ semaine + ¼ nuit. **ACWR et monotonie** (`training/load_monitoring.py`, règles pures) : ATL / CTL (0,8–1,3 sûr, > 1,5 trop vite,
   Gabbett), monotonie de Foster sur 7 jours (> 2 = jours trop semblables), `GET /api/training-stats/load-monitoring` (CTL/ATL de
   `personal_advice_context.latest_form`, charges du jour de `DailyTrainingLoadService`), carte « Rythme de la charge » dans Forme
   (`health/LoadMonitoring/`). **Garde-fou** : une semaine prévue ne dépasse jamais 1,3 × la moyenne des 4 dernières semaines
   (`week_cap_minutes`, `_apply_load_ramp_guard` dans `trajectory/service.py`, avant le plafond « Pas le temps ») ; sortie longue ≤ 45 %
   du plafond ; sans effet sur une progression normale (vérifié par saison simulée).

128. ✅ Estomac, chaleur et alternance (version 1.52.0, relecture « grand coach ») : **entraînement de l'estomac** (`gut_training_carbs`,
   `race_carbs_per_hour` dans `personal_advice.py`) : sortie de 2 h ou plus avant une course longue (≥ 2 h 30 : 70 g/h, ≥ 4 h : 80 g/h),
   50 g/h puis +8 g/h par sortie à pied d'au moins 1 h 50 des 10 dernières semaines (`fueled_long_runs`, lu sans doublon par
   `personal_advice_context._fueled_long_runs`) ; une valeur notée par l'athlète dans Nutrition est gardée telle quelle. **Eau et sel selon
   la température prévue** (`heat_extra` : < 8 °C moins d'eau, 18/24/28 °C +100–150/+200–300/+300–400 ml/h et +100/200/300 mg de sodium).
   **Alternance du dernier bloc avant l'objectif** (`_alternate_specific_weeks` dans `trajectory/service.py`, spécifique, 2 à 8 semaines
   avant, pas de course de préparation avant) : deux séances dures = semaine « intensité », sortie longue × 0,9 (`cap_long_run_slot`) ;
   une seule (séance en courant au seuil 1, cycle de `trail_rotation`) = semaine « volume » ; la semaine du pic (`long_run_rehearsal`) n'est
   jamais touchée. Week-end choc : seulement avec samedi et dimanche disponibles (expliqué dans l'aide du Plan).

129. ✅ Tour général du 2026-12-22 (version 1.52.1) : 116 routes de lecture et 27 pages (360 px clair, 390 px sombre, 1280 px) contrôlées
   sur copie de base, sans erreur ni débordement. Corrigés : « Pour toi » lit la récupération COROS (`coros_recovery_percent`) et le
   ressenti comme le briefing (`_absorbs_load`) : une charge seule en alerte avec un corps qui l'encaisse ne dit plus « inverse ou
   annule » ; anciens bilans hebdo réécrits à la lecture (« 334.48 min », « 615.0 sur 749.5 » : `rewrite_stored_text` dans
   `/api/coach/today`) ; carte « Cette semaine » du Coach : « Semaine allégée », « Affûtage » ou « Reprise » au lieu de la phase ;
   durées de séance « 2 h 20 » (`readableMinutes` de `weekLoad.ts`) ; repères 0,8 / 1,3 posés au bord de la zone sûre (« Rythme
   de la charge ») ; chaussure au-delà de 100 % = « durée de vie dépassée » ; statut CoachIA sans charger la bibliothèque
   Anthropic (1,4 s au premier appel) ; « Tes passages » préparés au démarrage ; message de copie NAS de la sauvegarde
   (« copiée : None »).

130. ✅ Audit système et PWA (versions 1.53.0 et 1.53.1 pour nginx, 2026-12-22). **Dépendances** : failles connues corrigées (pip-audit sur
   `requirements/constraints.txt` : cryptography 51, urllib3 2.8.1, aiohttp 3.14.5, certifi, multidict, setuptools ; pytest 9 en dev ;
   jsdom 31 côté tests, `npm audit` à 0). Mise à jour ciblée : `piptools compile -P <paquet>` (sans `--upgrade` global). **nginx** :
   fichiers `/assets/` gardés un an (`expires 1y`, ancien fichier = 404), page d'accueil, `sw.js`, `version.json` et manifeste
   toujours revérifiés (`expires -1`, map `$opencoach_expires`), manifeste servi en `application/manifest+json` ; `expires` ne
   remplace pas les `add_header` de sécurité (à installer avec `sudo upgrade.sh`). **PWA** : icônes adaptables Android
   (`icon-maskable-*.png`, fond plein, sommet dans la zone sûre) et icône monochrome des notifications (`badge-96.png`), générées
   depuis le tracé du logo ; manifeste avec `lang`, raccourcis (Ressenti, Plan, Activités, Courses), `launch_handler`
   `navigate-existing`, description au « tu ». Service worker (caches v4) : cache des fichiers limité à 160 entrées (`trimCache`),
   notifications avec `badge` et `tag` (`REPLACEABLE_KINDS` dans `services/push_notification.py` : messages du jour seulement, jamais
   les rappels datés ni les associations), réabonnement automatique sur `pushsubscriptionchange`. iPhone dans Safari : la rubrique
   Notifications explique l'installation (`pwa/installHint.ts`). Pastilles de sport d'Activités : nom accessible « Course 1 ».
   VM (sudo, à faire par l'athlète) : 45 mises à jour Debian dont sécurité, pas d'`unattended-upgrades`, pas de pare-feu.

131. ✅ Scripts d'installation et de mise à niveau relus (version 1.53.2) : `install-services.sh` remet l'ancienne configuration nginx
   si `nginx -t` refuse la nouvelle (le site restait sinon avec un fichier cassé) ; `upgrade.sh` ne garde que les 3 dernières copies de
   base `opencoach-AAAAMMJJ-HHMMSS.db` (90 Mo chacune, jamais purgées) et vérifie les six timers, plus seulement Intervals ;
   `install-application.sh` construit le frontend avec le Node 22 du compte s'il existe (jsdom 31 l'exige, Node 20 ne fait qu'avertir) ;
   `unattended-upgrades` dans les paquets requis, activé par `check-environment.sh --install` si `/etc/apt/apt.conf.d/20auto-upgrades`
   n'existe pas (un réglage présent est respecté). Tests dans `tests/test-nginx-bootstrap.sh` et `tests/test-upgrade-bootstrap.sh`.

132. ✅ Coach relu (version 1.53.3, saison simulée sur copie et textes sur les vraies données) : une sortie longue déplacée par une course proche
   (`ensure_long_run_slot`, dimanche protégé) ne partage plus son jour avec le renforcement (`_strength_off_long_run_day` : dernier jour d'avant sans
   séance dure, sinon retiré). Briefing : une nuit de VFC basse dans une semaine normale est dite telle quelle (« cette nuit… moyenne de la semaine dans
   la norme ») au lieu de « nuit dans ta norme ». Bilan de la semaine lu après son dimanche : « cette semaine » au lieu de « la semaine prochaine »
   (`_following_week`, `next_label` affiché par `WeeklyReviewCard`).

133. ✅ Forme au jour J et absences prévues (version 1.54.0, demande de l'athlète). **Forme prévue** : `training/form_projection.py` (règles pures :
   CTL/ATL au jour le jour comme la montre, répartition d'une semaine future, verdict de fraîcheur : objectif +5 à +25, +35 si la course dure 3 h
   ou plus ; préparation : un peu de fatigue est normal), `services/form_projection.py` (départ = dernier relevé COROS, séances prévues à l'échelle
   de la montre via `athlete_load_scale`, puis `target_duration_minutes` de la trajectoire (exposé par `/api/coach/trajectory`) × charge par minute
   des 6 dernières semaines ; semaine d'une course de préparation à 50 %, rien les deux veilles et lendemains d'une course sauf l'activation de la
   veille ; absences sans charge), `GET /api/training-stats/form-projection?race_id=` (`api/form_projection.py`), carte
   `health/FormProjection/` dans Forme (prochaine course) et sur la page d'une course à venir (courbes lissées sur 5 jours à l'écran, infobulle
   aux vraies valeurs). **Absences** : indisponibilités datées de `athlete_constraints` (types voyage, travail, famille, autre ; « Pas
   d'entraînement » = `unavailable`, « Un peu de temps » = `limited` + minutes), `api/absences.py` (`GET/POST /api/absences`, `PUT/DELETE
   /api/absences/{id}`, 3 mois au plus) ; séances prévues pendant une absence complète annulées, celles déjà sur la montre signalées
   (`remove_from_watch`) ; carte `training/Absences/` dans le Plan. Deux défauts du recalcul de la semaine en cours corrigés au passage (absence,
   course, arrêt, « Pas le temps ») : **une semaine commencée garde son type** (`_week_recovery` dans `generation/context.py` : une semaine allégée
   décidée dimanche redevenait une semaine de charge dès que la forme revenait), et **la semaine est refaite à partir de demain**
   (`AthleteConstraintPlanningService._refresh`, rien le dimanche) : la séance du jour, peut-être déjà sur la montre, ne bouge plus. Le serveur
   de développement suit `OPENCOACH_API_TARGET` (`vite.config.ts`, 8000 par défaut) : **les essais sur copie de base doivent viser 8011**.

134. ✅ Absences et forme au jour J relues (version 1.54.1) : une absence supprimée ou raccourcie **remet les séances qu'elle avait annulées**
   (repère `cancelled_by_absence` dans la prescription, `_restore_sessions` de `api/absences.py` appelé avant le recalcul ; sans lui, le recalcul
   les gardait annulées comme un choix de l'athlète), sauf celles déjà sur la montre. Forme prévue : départ du relevé de **la veille** (celui du
   jour arrive le matin, avant la séance, qui n'était jamais comptée), jours « Un peu de temps » plafonnés au temps donné ; la réponse porte
   `today` pour le repère « Auj. » de la carte (trait plein jusqu'au dernier relevé).

135. ✅ Audit de l'interface (version 1.54.2, pages en 360 px et 1280 px sur copie de base). Ressenti : avant d'avoir noté le jour,
   `/api/coach/check-in/today` ne renvoie rien et la carte disait « Pas de séance prévue » chaque matin : `GET /api/coach/check-in/today/sessions`
   (à faire et faites, `done`), `sessionsToDo` ; une séance faite s'affiche « Faite : … ». Aujourd'hui : « Le mot du coach » ne répète plus les
   mesures de la nuit déjà dans « Forme du jour » (`today/coachWordLines.ts`). Briefing du matin : « Pas de séance prévue » plus jamais dit deux
   fois. Courbes de Progression : deux mois trop proches ne se chevauchent plus (`minGap` dans `TrendChart`). Forme au jour J : valeurs
   « aujourd'hui » = dernier relevé (comme la montre et la page du coach), calcul toujours depuis la veille.

136. ✅ Données centralisées et santé du serveur (version 1.55.0, demande de l'athlète : « OC est un centralisateur », demain Garmin ou Suunto via
   Intervals.icu). Récupération et VO2max ajoutées au relevé quotidien (`wellness_daily.readiness_percent`, `vo2max`, migration `b8d0f2a4c6e9`,
   lus dans `readiness` et `vo2max` d'Intervals) ; **le coach lit `services/device_status.py`**, jamais une table d'un fournisseur : COROS
   s'il a un relevé récent, sinon la montre reliée à Intervals (score du jour, briefing « Récupération de ta montre », « Pour toi », CoachIA,
   carte « Forme de ta montre », courbe VO2max de Progression). Forme et fatigue d'un seul fournisseur (`_keep_form_pair` dans
   `wellness_aggregation.py` : les échelles diffèrent), forme presque nulle d'un fournisseur qui ne voit pas les sorties écartée. Restent propres
   à COROS, sans équivalent dans Intervals : prédictions, niveau de course, FC de récupération, effet de la séance, envoi des séances et parcours.
   Administration → Santé du serveur (`services/server_health.py`, `GET /api/admin/health`, `admin/HealthSection.tsx`) : disque, mémoire,
   processeur, base, sauvegarde, copie NAS, tâches, synchros, Journal, tunnel, BRouter ; lecture seule, une mesure en échec n'en cache pas
   d'autre, une ligne à régler ouvre sa rubrique. **Les tâches planifiées tournent sur le dépôt** : une colonne ajoutée au modèle casse les
   synchros tant que la migration n'est pas appliquée (arrivé le 2026-12-22 à 20 h 16, migration appliquée tout de suite).

137. ✅ CoachIA à sa place et allure d'application (version 1.56.0, demande de l'athlète). CoachIA : bouton flottant **en bas à droite sur PC
   seulement** ; sur téléphone, une bulle dans l'en-tête à côté de l'avatar (`CoachIaHeaderButton`), qui ouvre le même panneau par
   `OPEN_COACH_IA_EVENT` (`coachIa/openCoachIa.ts`). Application installée sur téléphone (`pwa/appGestures.ts`, classe `oc-installed` sur
   `<html>`, rien dans un navigateur) : tirer la page vers le bas tout en haut = rafraîchir (`APP_REFRESH_EVENT`, la page est remontée par la
   clé `refreshKey` d'`App.tsx`), glisser depuis le bord gauche = retour (l'iPhone n'a pas ce geste en PWA), jamais avec un panneau ouvert ni
   sur une carte ou un champ (`data-no-gesture` pour exclure une zone) ; page sans rebond, boutons et menus non sélectionnables au toucher
   long. Partout : pas de flash au toucher, fondu de 160 ms entre deux écrans (**opacité seule** : une transformation décalerait les éléments
   fixés), retoucher l'onglet ouvert remonte en haut en douceur. Barre d'état : `apple-mobile-web-app-status-bar-style` = `default` et
   `theme-color` suivant le thème choisi dans l'appli (`syncThemeColor`). Panneau du profil : « Installer l'application » (Android,
   `beforeinstallprompt` gardé par `pwa/installPrompt.ts`) ou le geste Safari (iPhone), `pwa/InstallCard.tsx`, rien une fois installé.

138. ✅ Ton de CoachIA (version 1.57.0, demande de l'athlète) : `coach_ai_settings.tone` (migration `c0e2a4b6d8f1`, « equilibre » par défaut),
   six tons dans `services/coach_ai/tones.py` (équilibré, bienveillant, exigeant, motivant, direct, pédagogue), consigne ajoutée aux règles
   par `system_prompt`. **Le ton ne change que la façon de dire** : faits, règles d'OpenCoach et prudence (douleur, malaise : consulter) restent ;
   « exigeant » = discipline, jamais d'insulte ni de pousser à courir malade ou blessé. `PUT /api/coach-ai/tone` (compte branché, secret
   intact), choix en tuiles dans Réglages → CoachIA (`ToneChooser`) et `<select>` natif sous le champ de la discussion (`ToneSelect`).
   Les textes du coach déterministe ne changent pas.

139. ✅ CoachIA plus utile (version 1.58.0, demande de l'athlète). **« Demander à CoachIA »** (`coachIa/AskCoachIa.tsx`, `openCoachIa(question)`) :
   sous le débrief d'une séance, l'analyse d'une sortie, « Comprendre la séance », le bilan de la semaine et sur la page d'une course (à venir
   ou courue) ; nouvelle conversation, question envoyée tout de suite, page ouverte jointe. **Mémoire validée** : table `coach_ai_memories`
   (migration `d2f4b6c8e0a3`, 30 notes de 160 caractères au plus, doublon sans accents ignoré), `services/coach_ai/memory.py` ; CoachIA
   propose `[[retenir:…]]`, carte « Retenir » (`kind="memory"`, en plus des actions, même coupées), rien n'est gardé sans l'athlète ; notes
   rappelées dans chaque prompt comme données, `GET/POST/DELETE /api/coach-ai/memories`, carte dans Réglages → CoachIA. **Titres** :
   `[[titre:…]]` dans la première réponse seulement (sans appel en plus) ; **recherche** sans accents dans titres et messages
   (`GET /api/coach-ai/conversations?q=`), champ en haut de « Mes conversations ».

140. ✅ Ressenti sans réseau et alerte de santé du serveur (version 1.59.0, demande de l'athlète). **Ressenti hors ligne**
   (`core/checkin/offlineQueue.ts`) : un envoi qui échoue faute de réseau garde la note dans `localStorage` (`opencoach.pendingCheckin`, la
   dernière seulement) et rend un état `pending` affiché tout de suite ; envoyée au démarrage et à l'événement `online`
   (`sendPendingCheckIn` dans `main.tsx`), puis `CHECKIN_SYNCED_EVENT`. Le serveur date le ressenti du jour même : une note d'un autre jour
   est **abandonnée**, jamais datée d'aujourd'hui ; un refus du serveur n'est pas gardé. **Alerte serveur** (`services/server_health_alerts.py`,
   type `server_health`, `admin_only`) : disque (à surveiller ou presque plein), mémoire et processeur saturés, tunnel coupé ; les synchros,
   la sauvegarde, les tâches et le Journal ont déjà la leur. Une fois par 24 h et par contrôle, tout de suite si « à surveiller » devient
   « en erreur », oubliée au retour à la normale (état dans `data/notifications/server-health-alerts.json`, isolé par `conftest.py`) ;
   portée par la tâche COROS des 15 min, sans appel réseau (BRouter et systemctl des tâches ne sont pas relus).

141. ✅ Proprioception (version 1.60.0, demande de l'athlète) : trois séances guidées de 9 à 11 min, sans matériel (`coaching/proprioception.py` :
   « Équilibre de base », « Chevilles de trail » avec coussin ou serviette, « Proprioception avancée » ; 5 exercices chacune, tenus par jambe, 15 s pour
   changer), `GET /api/coach/proprioception` (`api/coaching/guided_routines.py`, consigne de souffle `PROPRIOCEPTION_BREATH`), famille « Proprioception »
   (sigle PR) de la bibliothèque, bouton `ProprioceptionButton` (`routines/RoutineButtons.tsx`, même écran que les gammes, `PROPRIOCEPTION_KIND`).
   **Facultatives, hors charge, hors programme, rien d'enregistré**, jamais proposées par le coach. 14 dessins ajoutés à `drawings.ts` (cheville en
   orange, coussin `cushion`), vérifiés à l'œil ; `tests/test_exercise_drawings.py` couvre aussi ces exercices.

142. ✅ Audit du coach (version 1.60.1, 2026-12-23, saison simulée sur copie). **Renforcement dosé au temps réel** (`strength_minutes` dans
   `prescription/strength.py` : 4 min de mise en route, chaque série = effort + 75 s de récupération comme la séance guidée) : une séance de 20 min
   avait 5 exercices à 3–4 séries (40 min en vrai) ; on retire des exercices, puis des séries (2 exercices × 2 séries au moins), la série en plus
   de la 3e semaine seulement si elle tient. **Semaine raccourcie** (semaine manquée −10 %, garde-fou de progression) : `make_room_for_long_run`
   (`sessions/duration/allocator.py`, appelé par `generation/service.py`) retire une séance (2e qualité, puis footing…, ordre du point 48) quand les
   minimums des autres laissent moins de 70 % de sa durée à la sortie longue (avant : 60 min au lieu de 108). Eau d'une sortie longue par temps
   froid : fourchette jamais à l'envers (« 1,1 à 1,0 L ») ; terrain de la sortie longue au « tu ».
   1.60.2 : `install-services.sh` laisse `/var/www/opencoach` au compte du projet (il le rendait à root à chaque `sudo upgrade.sh`,
   et `deploy-frontend.sh` redemandait sudo).
   1.60.3 : yoga et renforcement sans analyse du coach (`NO_HEART_RATE_ANALYSIS_SPORTS` dans `activity_analysis.py` : une séance de yoga
   était « une sortie d'endurance qui développe le moteur aérobie ») ; D+ du plan de course écrit « 1 442 m ».

143. ✅ Sortie écourtée (version 1.60.4) : le mot du coach d'une séance d'endurance courue sous 75 % de sa durée prévue le dit (étiquette
   `cut_short`, `CUT_SHORT_SHARE` dans `coaching/session_coach_note.py`, moins de la moitié : la durée construit l'endurance) et renvoie vers
   « Pas le temps de tout faire ? » ; deux sorties écourtées dans la semaine = point « La durée des sorties » du bilan (`weekly_review.py`).
   Nouvelles validations seulement. Activation d'avant-course absente quand J-2 et J-1 sont indisponibles : voulu, pas corrigé.

144. ✅ Renforcement guidé plus clair (version 1.61.0, demande de l'athlète : « Exercice suivant » touché à chaque série ne faisait faire qu'une
   série par exercice). En-tête « Série 4 sur 16 · exercice 2 sur 5 » (toutes les séries de la séance, une série côté par côté compte une fois :
   `seriesCount`, `seriesNumber` dans `guidedSteps.ts`), barre avec une case par série (`SeriesBar`), grand bouton « Série 1 sur 3 faite », bouton
   du bas « Passer l'exercice » (souplesse et gammes gardent « Exercice suivant »). Étapes faites et heures réelles gardées dans `GuidedState`
   (`done`, `startedAt`, `finishedAt`, reprise comprise). Fin : résumé (durée, séries faites, exercices, « Passé ») et image 1080 × 1350 à
   partager (`summaryImage.ts`, dessinée sur l'appareil, `shareFile` : menu de partage du téléphone vers Strava, sinon téléchargement).

145. ✅ Musculation à la carte et dessins animés revus (version 1.62.0, demande de l'athlète). Cinq séances (`coaching/gym_sessions.py` : Bras,
   Pectoraux, Haut du corps, Corps entier, Corps entier sans matériel ; durée = `strength_minutes`), `GET /api/coach/gym` (format des exercices du
   renforcement guidé), famille `gym` « Musculation » (sigle MU) de la bibliothèque, bouton `GymButton` (`routines/RoutineButtons.tsx`) qui ouvre
   `GuidedStrength` avec `canComplete={false}` et un texte de fin propre : **facultatives, hors charge, hors programme, jamais proposées par le
   coach, rien d'enregistré** ; résumé et image à partager comme le renforcement. Neuf exercices ajoutés (fiches dans `exercise_guide.py`,
   souffle « extension », « élévation », « écarté » dans `breathing.py`, dessins vérifiés à l'œil). Animation (`figure.ts`, `ExerciseDrawing.tsx`) :
   60 images/s, accélération en cosinus, `motionAt` (avancement, aller ou retour) ; zone orange plus vive vers la position d'effort et qui
   « respire » sur une position tenue ; flèche pleine pendant le geste qu'elle montre ; ombre au sol sous les appuis ; zones des bras dessinées
   par-dessus le bras (elles étaient cachées : biceps du curl).

146. ✅ Carte des muscles travaillés (version 1.63.0, demande de l'athlète) : `GuidedStrength/muscleMap.ts` (règles pures : muscles sollicités par
   exercice, d'après le nom, principal 1 et secondaires moins ; intensité = poids × séries faites, rapportée au plus sollicité ; muscles principaux ≥ 50 %,
   quatre au plus ; silhouettes de face et de dos en chemins SVG partagés par l'écran et le canvas). Dans le résumé de fin (`MuscleMap`) et sur l'image
   à partager (corps à droite des chiffres, muscles principaux en orange). Tout exercice ajouté au moteur doit être reconnu par une règle de `RULES`.
   1.63.1 : aussi sur la page d'une séance de renfo déjà faite (`FinishedSummary` dans `GuidedStrengthButton.tsx`) : séries réelles gardées sur
   l'appareil à la fin de la séance guidée (`saveFinished`, 12 séances au plus), sinon toutes les séries prévues (`allDone`).

147. ✅ PPS dans le profil sportif (version 1.64.0, demande de l'athlète). Pass Prévention Santé de la FFA : depuis le 15 janvier 2026, **valable
   12 mois à compter de sa délivrance** (CG de pps.athle.fr ; les « 3 mois » de certains textes officiels sont l'ancienne règle), 5 €, courses
   illimitées, valable le jour de la course. Colonnes `athlete_profiles.pps_number`, `pps_issued_on`, `pps_alerts_sent` (migration `e4b6d8f0a2c5`),
   règles pures `planning/pps.py` (fin = veille du même jour un an plus tard, statut, courses prévues après la fin, une alerte à la fois),
   `services/pps.py`, `GET/PUT/DELETE /api/profile/pps` (`api/pps.py`). Notification type `pps` (9 h–20 h, tâche des 15 min, chaque message une
   seule fois) : un mois et une semaine avant la fin, à l'expiration (si récente), course à 60 jours ou moins après la fin. Un PPS ajouté ou
   « J'ai mon nouveau PPS » (`renewal`) = dépense libre de 5 € dans Budget (catégorie Courses) ; corriger la date déplace la dépense.
   Carte `profile/pps/PpsCard.tsx`, formulaire en `PanelForm`.
   1.65.0 (demande de l'athlète) : numéro en grand, sélectionnable, bouton « Copier » ; certificat PDF ou photo en base (table `pps_certificates`,
   migration `f6d8a0c2e4b7`, une ligne par athlète, 8 Mo au plus, type lu dans les premiers octets), `PUT/GET/DELETE /api/profile/pps/certificate`
   (envoi brut, `?download=true` = pièce jointe), retiré avec le PPS ; gardé hors ligne par le service worker (préfixe `/api/profile`).

148. ✅ Audit du 2026-12-23 (version 1.65.1) : 125 routes de lecture chronométrées et 27 pages contrôlées (360 px clair, 390 px sombre, 1280 px)
   sur copie de base, Journal vide. Plus rapide : écrans de connexion et panneau Budget chargés à la demande (`auth/AuthGate.tsx` en `lazy`,
   `budget/BudgetPanelHost.tsx` monté à la première ouverture), meilleurs efforts de l'an dernier préparés au démarrage (bilan de l'année
   précédente 1,4 s → instantané). Corrigé : durée d'une sortie sur deux lignes (`splitWords`, unités en petit), prénom coupé au milieu du
   mot (bouton « Modifier » en icône sur téléphone), « Intensité : Supplémentaire » et texte technique d'une séance en plus, zone facile
   « 60–153 bpm » dite « < 153 bpm » (`heroZone`), créneau « Au sec » tronqué, renfo dessiné en bloc orange « Z4 » dans le Plan
   (`StrengthProfile` : séries neutres, pas de zone). La 404 de `/version.json` n'existe qu'en développement (StrictMode, double appel).

149. ✅ Échauffements détaillés (version 1.66.0, demande de l'athlète : « un échauffement avant chaque séance, détaillé comme les séances ») :
   `coaching/warmups.py` (règles pures). Course : l'étape d'échauffement garde sa durée (20 min au moins) mais reçoit son déroulé ligne par ligne
   (`running_warmup` : footing très facile, montée d'allure, gammes classiques ou trail, accélérations, montées ou descentes d'essai selon le type ;
   `running_cooldown`), posé par `_with_warmup_detail` dans `build_session_guidance` sur `SessionGuidanceStep.intervals` ; **la montre reçoit toujours une
   seule étape**. Endurance facile, récupération, reprise : toujours d'une traite (point 49), « pars plus doucement » à la place. Renforcement et
   musculation : cinq exercices sans matériel, tous déjà dessinés, choisis selon les muscles de la séance (`strength_warmup_kind` : jambes, haut, tronc,
   complet), dans les 4 min de mise en route déjà comptées (`warmup_exercises` de `/guidance`, `warmup` de `/api/coach/gym`) ; la séance guidée les
   enchaîne d'abord (`WARMUP_PACE` : 10 s entre deux, « Passer l'échauffement », rien de gardé, pas refait à la reprise d'une séance commencée).
   Bibliothèque : chaque séance a échauffement, séance, « comment la courir » (`effort`) et retour au calme (`LibrarySession.warmup`, `cooldown`,
   `start_note`, `effort`, ajoutés par `_with_warmup` sur tout le catalogue).

150. ✅ HIIT et nouveaux exercices (version 1.67.0, demande de l'athlète : « d'autres exercices, et des séances HIIT ») : six séances à la carte
   (`coaching/hiit_sessions.py` : 40/20 coureur, Tabata jambes et cardio 20/10, pliométrie trail 30/30, sans saut, EMOM 12 min), `GET /api/coach/hiit`,
   famille « HIIT » (sigle HI) de la bibliothèque, `HiitButton` + `routines/hiitPace.ts`. **Facultatives, hors charge, hors programme, jamais proposées par
   le coach, rien d'enregistré**. Écran guidé en circuit (`GuidedPace.circuit` : tour par tour, `roundRestSeconds` entre deux tours, pause 0 = EMOM qui
   enchaîne, `summary` pour le résumé), échauffement cardio (`STRENGTH_WARMUPS["hiit"]`). Cinq exercices dessinés et vérifiés à l'œil (Jumping jacks,
   Squat jacks, Patineur, Pogo jumps, Fente avant), ajoutés aussi à la rotation du renfo (jambes base et spécifique, corps entier spécifique) et à une
   séance de musculation « Jambes et fessiers ». **Renforcement dessiné pareil partout** (`isStrengthSession`, `sessionColor`, `STRENGTH_COLOR` dans
   `today/zones.ts`) : gris, sans zone ni intensité, sur Aujourd'hui (barre, détail), la page de la séance et le Plan (jour de renfo seul gris dans la frise).

151. ✅ Mêmes mots partout (version 1.67.1, demande de l'athlète : « vérifie s'il n'y a pas d'autres incohérences ») : un seul nom par type de séance
   (`sessionTypeName` dans `core/training/sessionTypeLabel.ts`, repris par `humanizeSessionType` du Coach et `formatSessionType` ; avant, trois listes
   et des types restés en anglais technique), une seule écriture de la zone cardiaque (`readableZone` dans `today/zones.ts` : « Z4 · 163–170 bpm »,
   zone facile « < 153 bpm », sur Aujourd'hui, le Coach et la page de la séance), badge « En plus » d'une séance hors programme partout (plus de
   « Supplémentaire »). Un nouvel écran qui affiche un type, une zone ou une couleur de séance passe par ces fonctions.

152. ✅ Lisibilité (version 1.68.0, demandes de l'athlète) : **sortie renommable** (crayon à côté du nom, `ActivityDetailPage/RenameActivity.tsx`,
   `PUT /api/activities/{id}/name`, colonne `activities.name_locked`, migration `a9b1c3d5e7f0` : la synchro ne remplace plus un nom choisi) ;
   **recherche des sorties** (`ActivityPage/search.ts`) sans accents, chaque mot doit se retrouver, nom, sport, famille et **date** sous toutes ses
   formes (« 23/12 », « 2025-12-23 », « 23 décembre », « décembre 2025 », « mardi », « hier » ; un nombre seul = mot entier). **Forme** : heure de la
   dernière synchro dans le bouton « Synchro COROS », à droite du titre sur téléphone ; fiches « Comment lire ? » sur chaque carte et « Comment lire
   tes chiffres » dans le panneau d'une mesure (`health/guide/guides.ts` : quoi, comment lire, bon signe, à surveiller, quoi faire, exemple ;
   seuils repris de `thresholds.toml`, phrase sur les valeurs de l'athlète par `personalReading` et `freshnessReading`) : **à garder cohérent si un
   seuil du coach change**. Navigation sur téléphone : « Nouveau parcours » ouvre un `ActionMenu` (Dessiner, Proposer une boucle, Ouvrir un GPX ;
   nouvelles props `primary` et `icon`), trois boutons sur PC. Bibliothèque sur téléphone : familles dans un `<select>` natif, tuiles sur PC.

153. ✅ Mes documents (version 1.69.0, demande de l'athlète : « toutes les informations pour remplir les inscriptions ») : page `/profile/documents`
   (`modules/documents/`, sous Profil sportif dans le panneau du profil, `ACCOUNT_LINKS`) avec le PPS (déplacé du profil sportif, notification qui
   ouvre cette page), la pièce d'identité (type, numéro, nom, prénoms, date de fin, photos recto et verso), la licence (fédération, club, numéro,
   date de fin, photo) et la personne à prévenir (nom, lien, téléphone avec « Appeler », deuxième personne, groupe sanguin, allergies, traitement).
   Tables `athlete_documents` (une ligne par type, `fields_encrypted`) et `athlete_document_files` (`data_encrypted`), migration `b1c3e5a7d9f2` :
   **informations et fichiers chiffrés** par `SecretCipher.encrypt_bytes` (clé `OPENCOACH_SECRET_KEY`, seule la date de fin reste lisible pour les
   rappels). Règles pures `planning/documents.py`, `services/documents.py`, `api/documents.py` (`GET /api/documents`, `PUT/DELETE /api/documents/{kind}`,
   `PUT/GET/DELETE /api/documents/{kind}/files/{side}`). Notification `documents` (un mois, une semaine, expirée), tâche des 15 min. Chaque carte
   réunit ses actions dans un seul menu « Options » (`DocCard`), PPS compris (seul « Renouveler » reste visible quand il est temps).
   **Fermer d'un geste** (`components/ui/panelSwipe.ts`, posé par `SidePanel`) : panneau latéral vers la droite, volet du bas (menu « Plus »)
   vers le bas, le panneau suit le doigt ; jamais depuis une carte, un champ, une zone qui défile de côté ou `data-no-gesture`.

154. ✅ Cartes de chaleur et domicile (version 1.70.0, demande de l'athlète : « qui passe où, comme Suunto ou Garmin », couleurs différentes, désactivables).
   **Mes passages** : `planning/personal_heatmap.py` (règles pures : coupé aux trous > 250 m, Douglas-Peucker à 8 m, format polyline),
   `services/personal_heatmap.py` (sorties à pied, sans doublon, empreinte = nombre et taille des flux de latitude, préparé au démarrage ;
   ~100 Ko pour 340 sorties), `GET /api/maps/heatmap` ; couche canvas `core/map/heatmap.ts` (`HeatLayer`, traits additionnés : orange puis jaune).
   **Traces OSM** : tuiles publiques `gps.tile.openstreetmap.org/lines` (bleu-violet, CSP `img-src`), usage modéré. Strava refusé : connexion
   exigée et conditions qui ne prévoient pas l'affichage ailleurs. Les deux dans `useHeatLayers` (Navigation et aperçu des Réglages seulement),
   menu « Calques » de la carte (`LayerSelect` : `ActionMenu`, balisage compris, légende des couleurs), défauts dans Réglages → Cartes
   (`heatmap`, `osm_traces` de `users.map_preferences`). **Domicile** : `athlete_profiles.home_address`, `home_latitude`, `home_longitude`
   (migration `c3e5a7b9d1f4`), `GET/PUT/DELETE /api/maps/home`, carte « Ton domicile » du Profil perso (`personal/HomePanel.tsx`, recherche
   `PlaceSearch`) ; petite maison sur **toutes** les cartes (`useBaseLayer`, `core/map/homePlace.ts`), bouton maison de l'éditeur (départ ou
   point à la maison), départ de « Proposer une boucle » rempli d'office. `ActionMenu` passe au-dessus des panneaux (`z-[90]`).

155. ✅ Boutons regroupés (version 1.70.1, demande de l'athlète : « regroupe les endroits où il y a plusieurs boutons ») : un `ActionMenu` à la place
   des rangées d'actions, sur téléphone comme sur PC. Comptes (Modifier, Nouveau PIN, Désactiver, Admin, Supprimer), Notifications (« Options » :
   Tout marquer comme lu, Choisir mes notifications, Tout effacer ; filtres en `<select>` natif sur téléphone), éditeur de Navigation
   (« Partager » + « ⋯ » : GPX, COROS via `useSendRouteToCoros`, Supprimer), carte « Parcours » d'une séance (« ⋯ » : Ouvrir, Changer, Retirer ;
   un seul « Choisir un parcours », le choix propose déjà une boucle), CoachIA (Tester, Débrancher), Journal (Actualiser, Tout copier, Tout
   marquer traité), Agenda (Google Agenda, Copier). Les rangées de filtres, périodes et sports restent des pastilles.

156. ✅ Audit du code (version 1.70.2, 2026-12-24) : 81 routes de lecture et 28 pages contrôlées sans erreur ; code mort retiré (`import_fit_activity`,
   `six_months_ago`, `parse_coros_fit`, deux exports de l'écran) ; noms, courses et lieux réels retirés des tests et des exemples (**dépôt public :
   données neutres seulement**). Mes documents : le sélecteur de photo s'ouvre sans délai (Safari refuse un sélecteur ouvert en différé) ; panneau
   fermé d'un geste : il part d'où le doigt l'a laissé.

157. ✅ Corrections du 2026-12-24 (version 1.70.3, demandes de l'athlète) : « Entraînement hybride » (renfo COROS) affiché en vélo, « hybride » contenant « ride » :
   le renforcement passe avant le vélo dans `FAMILY_PATTERNS` (`ActivityPage/sport.ts`). Navigation : « Domicile » au lieu de « Maison » (`HOME_LABEL`).
   **Météo au domicile** s'il est renseigné, sinon la ville des Réglages : `modules/weather/weatherPlace.ts` (`useWeatherPlace`, attend la lecture du domicile :
   une seule requête) pour la page Météo, le widget, le meilleur créneau, la météo d'une séance et le badge ; `services/weather_position.py` pour le briefing du
   matin, le rappel de la veille et « Pour toi ». Météo des courses et des sorties inchangée (leur propre lieu).

158. ✅ Carte de chaleur lisible (version 1.70.4, rendu 2 choisi par l'athlète parmi cinq) : quand « Mes passages » est affiché, le fond passe en gris
   (classe `oc-heat-on` sur la carte, fond `oc-base-tiles`, filtre dans `index.css`) : l'orange ne se confond plus avec les routes d'OSM. Calque retiré =
   couleurs normales ; le balisage n'est pas grisé. 1.70.5 (demande de l'athlète) : même fond gris sous les traces OSM (classe `oc-traces-on`, une classe par
   calque pour qu'en retirer un ne rende pas les couleurs quand l'autre reste affiché).

159. ✅ Séances sans cardio dessinées pareil partout (version 1.70.6, demande de l'athlète) : `isNonCardioSession` (`today/zones.ts`, ex-`isStrengthSession`) =
   renfo, muscu, proprio, souplesse, yoga, entraînement hybride (type ou sport), en gris, sans zone ni « Z2 ». **Une case grise par tour** (1.70.8, choix de
   l'athlète : « 3 × 5 exercices » = 3 cases ; `roundsOf` = séries de l'exercice qui en a le plus, lues dans la consigne par `seriesOf`), ou une barre grise sans
   exercices détaillés, cases étirées sur toute la largeur (1.70.9) : `today/SeriesBlocks.tsx`, seul dessin utilisé par le Plan (`SessionProfile`),
   Aujourd'hui et la page d'une séance (`ZoneBar`) ; étapes grises dans « Entraînement prévu » (`StepList neutral`) ; renfo gris dans le fil des activités.

160. ✅ Nom et sport d'une sortie gardés (version 1.70.7) : la synchro COROS (`upsert_coros_activity`) réécrivait le nom à chaque passage sans lire
   `name_locked` (seul le dépôt le lisait) ; elle respecte maintenant `name_locked` et le nouveau `sport_locked` (migration `d5f7a9c1e3b6`, posé par
   `PUT /api/activities/{id}/sport`, lu aussi par `SqlActivityRepository`). Le nom et le sport suivent la **séance en plus** de la sortie
   (`_follow_on_extra_session`, Plan, Aujourd'hui, Coach) ; une séance du programme garde son titre. Migration de données `e7a9c1b3d5f8` pour les sorties déjà renommées.

161. ✅ Relecture du code (version 1.70.10, 2026-12-24) : accès aux données vérifiés (chaque lecture par identifiant contrôle l'athlète). Les deux synchros COROS
   prenaient « aujourd'hui » en UTC (`coros_activities_sync`, `CorosImportService.import_history`) : entre minuit et 1 h (2 h l'été), la journée de Paris était
   ignorée ; calées sur `ATHLETE_TIMEZONE`. Ressenti en attente d'envoi daté du jour local (`localDay`), plus de `toISOString()`. **Une date se lit à l'heure de
   Paris** : jamais `datetime.now(timezone.utc).date()` ni `toISOString().slice(0, 10)` sur l'heure actuelle.

162. ✅ Écran de bienvenue (version 1.71.0, demande de l'athlète) : à la première connexion sur un appareil, `modules/pwa/WelcomeGuide.tsx` (plein écran,
   monté dans `App.tsx`) guide en trois étapes : installer l'application (bouton d'Android, gestes de Safari sur iPhone, menu du navigateur sinon),
   activer les notifications (sur iPhone dans Safari : expliqué, possible seulement une fois installée), dernière étape « Une documentation complète » (bouton « Ouvrir la documentation » vers « Bien démarrer », 1.71.1). Règles
   pures `pwa/welcome.ts` (étapes déjà faites sautées, rien si tout est en place, `opencoach.welcome.done` posé par « Plus tard » ou à la fin ; l'appli
   installée sur iPhone a son propre stockage, donc l'écran y revient pour les notifications). Abonnement partagé avec Réglages → Notifications
   (`pwa/pushSubscribe.ts`). Le message « Activer les notifications ? » attend que l'écran soit passé. Documentation → Installer et se repérer : « Revoir
   l'écran de bienvenue » (`OPEN_WELCOME_EVENT`).

163. ✅ Records personnels (version 1.72.0, demande de l'athlète) : `training/personal_records.py` (règles pures : un record **bat** un temps existant,
   jamais la première fois ; record de toujours, sinon meilleur de l'année, sur 1 km, 5 km, 10 km, semi, marathon ; plus longue sortie de l'année dès
   10 km et après 5 sorties à pied dans l'année ; la plus longue distance d'abord), `services/personal_records.py` (sorties à pied d'avant, sans
   doublon, temps de chaque sortie gardés en mémoire par `best_efforts.activity_efforts`), `GET /api/activities/{id}/records`, lignes sous le nom dans la
   carte nuit d'une sortie (`ActivityDetailPage/RecordLines.tsx`). Notification type `records`, tâche des 15 min, 7 h–22 h, sorties des 3 derniers jours,
   une fois par sortie (`activities.records_checked_at`, migration `f8b0c2d4e6a9`), attend le détail de la montre.

164. ✅ Tests de terrain guidés (version 1.73.0, demande de l'athlète) : `coaching/field_tests.py` (règles pures : demi-Cooper 6 min → VMA = vitesse des
   6 meilleures minutes ; seuil 30 min → FC et allure des 20 dernières des 30 meilleures minutes ; valeurs aberrantes écartées ; prescription au format du
   moteur, `field_test` dans la prescription), `services/field_tests.py`, `api/field_tests.py` (`POST /api/coach/field-tests`,
   `GET /api/training-sessions/{id}/field-test`, `POST .../field-test/apply`). Séance « en plus » de type `physiological_test` (sans `planning_key`),
   envoyée à COROS **sans cible** (`FEEL_GUIDED_SESSION_TYPES`). Famille « Tests de terrain » (sigle TE) de la bibliothèque, bouton « Programmer ce test »
   (`library/ScheduleTestButton.tsx`) ; carte « Résultat du test » sur la page de la séance (`training/FieldTestCard.tsx`). **Jamais appliqué tout seul** :
   VMA ou SV2 du profil changés au toucher, mesure historisée `source="field_test"`, une seule fois par test (`field_test_applied`). L'ancien module
   `physiology/testing/` (propositions qui remplacent une séance de qualité, sans écran) reste en place, inutilisé par l'interface.

165. ✅ Veille de course (version 1.74.0, demande de l'athlète) : notification type `race_eve` (`services/race_eve.py`, tâche des 15 min, 18 h–21 h, course du
   lendemain encore prévue, une fois : `races.eve_notified_on`, migration `a0c2e4f6b8d1`) avec l'heure de départ et du dîner (repas du soir de
   `build_race_meals`), qui ouvre `/races/<id>?panel=eve`. Check-list `RaceDetails/RaceEvePanel.tsx` (règles pures `raceEve.ts` : dossard, papiers,
   montre, réveil calé sur le premier repas, tenue ; matériel conseillé d'après `/gear` sans les accessoires ; ravitos d'après `packing` du plan ; repas du
   soir et du jour J ; cases gardées sur l'appareil), ouverte aussi par la carte « Demain, ta course » de J-2 au jour J.

166. ✅ Sommeil avant l'objectif (version 1.75.0, demande de l'athlète) : `planning/race_sleep.py` (règles pures : durée habituelle = médiane des 30 dernières
   nuits mesurées, 10 au moins, sinon 8 h ; +30 min les deux nuits d'avant ; réveil 30 min avant le premier repas du jour J de `build_race_meals`, sinon 3 h avant
   le départ ; coucher de la veille = réveil − durée habituelle − 15 min), `GET /api/races/{id}/sleep` (dans `api/race_meals.py`, sommeil de `wellness_daily`,
   la mesure la plus longue si deux fournisseurs), carte `RaceDetails/RaceSleepCard.tsx` sur la page de l'objectif principal de J-5 au jour J, avant les tuiles,
   avec le sommeil mesuré de chaque nuit passée. Les montres ne donnent pas l'heure du coucher : rien n'est déduit de plus.

167. ✅ Image d'une sortie à partager (version 1.76.0, demande de l'athlète) : bouton de partage en haut de la page d'une sortie avec trace GPS
   (`ActivityDetailPage/ShareActivityButton.tsx`, aperçu dans un `PagePanel`, puis `shareFile`). Même dessin que l'image d'un parcours
   (`navigation/share/drawShareCard.ts`, nouveaux champs `subtitle`, `stats` — quatre au plus — et `extra`, encadré du bas sans météo) ; règles pures
   `activityShare.ts` (trace et profil allégés à 1 500 points, durée courte « 2 h 06 », dénivelés `reliefLine`). Fond de carte = réglage du compte.

168. ✅ Courbe des prédictions COROS (version 1.77.0, demande de l'athlète ; relevées depuis le 2026-12-08, COROS n'en garde pas l'historique) :
   `services/race_predictions.py` (prédictions 5 km, 10 km, semi, marathon des bilans `fitness_assessment`, une par jour ; phrase sur le 10 km, sinon le 5 km :
   progrès, stable ou en baisse, seuils de bruit `NOTEWORTHY_SECONDS` 10/20/45/90 s), `GET /api/training-stats/predictions`, carte « Tes temps prédits » dans
   Forme (`health/Predictions/` : quatre tuiles touchables, écart en cobalt seulement au-delà du seuil, une distance à la fois sur la courbe — échelles trop
   différentes —, axe inversé et échelle d'au moins 4 fois le seuil : `chartDomain`), fiche « Comment lire ? » `predictions`. Le coach n'utilise pas ces
   chiffres pour estimer les courses (point 84).

169. ✅ Deux défauts d'affichage (version 1.77.1, captures de l'athlète) : sur la page d'une sortie, le texte du débrief sur fond nuit (`CoachNoteCard`) était
   recoloré en sombre par une ancienne règle de `TrainingDetailsV3.css` (classe `oc-coach-note-night` exclue) ; le sélecteur « Zones FC / Allure » de la carte
   (`z-[500]` pour passer au-dessus de Leaflet) débordait sur la barre d'onglets : conteneur en `isolate`. **Toute carte Leaflet avec des boutons posés
   dessus doit avoir un conteneur `isolate`** (Navigation l'avait déjà).

170. ✅ Badge de synchro d'une séance (version 1.78.0, demande de l'athlète : « redondant sync COROS et Intervals.icu ») : un seul badge
   (`training/sync/SyncBadge.tsx`, règles pures `sync/syncState.ts` : « Synchronisée », « En partie », « En cours », « À vérifier », « Pas synchronisée »)
   qui ouvre un `PagePanel` avec chaque destination (montre COROS, calendrier Intervals.icu), son état et l'heure du dernier envoi (« hier à 20 h 00 »).
   Séance à faire seulement. Remplace la pastille « COROS », la ligne « Intervals.icu synchronisé », « Sur ta montre » (carte « Ta séance », séance du
   jour du Plan) et la petite montre des lignes du Plan (`SyncMark`, icône seule). `IntervalsSyncStatus.tsx` supprimé. **Tout nouvel écran qui montre
   l'envoi d'une séance passe par `SyncBadge` / `SyncMark`.** Le bouton « Synchro COROS » de Forme (une action) reste.

171. ✅ Badge de synchro réduit au logo (version 1.78.1, demande de l'athlète) : nuage seul (1.78.2 : `CloudCheck` bleu dès qu'au moins un service
   a la séance, `Cloud` gris clair `--oc-neutral-mark` sinon, choix de l'athlète ; 1.78.3 : dans le panneau, icône de chaque service en bleu si synchronisée, grise sinon), même règle pour `SyncMark` ; le détail (états, heures, erreurs) reste dans le panneau.

172. ✅ Fiche d'une montre dans Matériel (version 1.79.0, demande de l'athlète) : toucher une montre ouvre `equipment/WatchPanel.tsx` (les autres objets
   gardent le formulaire, `RowActions.open`) : sorties, km, heures, première et dernière sortie (`services/watch_details.py`, nom d'appareil des
   sorties comparé au modèle par `same_watch`, sans doublon ; sorties COROS sans appareil attribuées à la **seule** montre COROS), puis « Chez COROS »
   (`queryDevices`, `integrations/coros/devices.py` : modèle, numéro de série, fin de garantie, en orange 60 jours avant ; Bluetooth non gardé ;
   lecture gardée 6 h en mémoire, `clear_watch_cache` dans `conftest.py`), `GET /api/equipment/watches/{id}`. **COROS ne donne ni batterie, ni
   logiciel, ni stockage.** Relevé des outils COROS du 2026-12-24 : `queryPersonalRecords`, `querySleepStages`, `queryActivityLapData` à suivre.

173. ✅ Records COROS dans Forme (version 1.80.0, demande de l'athlète) : `queryPersonalRecords` (`sport=run`), lu par
   `integrations/coros/personal_records.py` (miles écartés, plus longue sortie et plus gros dénivelé gardés), `services/coros_records.py` (lecture gardée
   3 h en mémoire, `clear_coros_records_cache` dans `conftest.py` ; la sortie n'est liée que si elle est dans OpenCoach), `GET /api/training-stats/coros-records`,
   carte « Tes records » (`health/CorosRecords/`), sous « Tes temps prédits ». Les records d'OpenCoach (point 163) restent la seule source des notifications.

174. ✅ Phases du sommeil (version 1.81.0) : `querySleepStages` (texte, une nuit par jour de réveil, « Main sleep » et « Nap »), lu par
   `integrations/coros/sleep_stages.py`, `services/sleep_stages.py` (nuit passée gardée en mémoire, celle du jour 20 min, `clear_sleep_stages_cache`
   dans `conftest.py`), `GET /api/training-stats/sleep-stages?day=` (31 jours au plus). Carte « Ta nuit » (`health/SleepNight/`) en tête du panneau
   Sommeil de Forme : coucher, réveil, phases en marches (éveil orange, bleus du paradoxal au profond), totaux, siestes. COROS donne l'heure du coucher.

175. ✅ Intervals.icu la veille, comme COROS (version 1.81.1, demande de l'athlète : « tout harmoniser la veille ») : le rappel de 20 h envoie les séances
   du lendemain (`_sync_day_to_intervals` dans `commands/send_tomorrow_training_reminder.py`, une séance annulée déjà envoyée est retirée, jamais
   bloquant) ; la clôture du dimanche n'envoie plus que le lundi (`_sync_next_week_best_effort`). `sync_period(…, only_sent=True)` met à jour ou retire
   seulement les séances déjà envoyées : utilisé pour le reste de la semaine le dimanche et après « Déplacer, inverser ou annuler » (`api/session_change.py`).

176. ✅ Tours de la montre (version 1.82.0) : `queryActivityLapData` (`labelId` + `sportType` obligatoire, JSON `lapGroups` : type 2 = tours,
   -1 = total, distance en cm) lu par `integrations/coros/laps.py`, `services/watch_laps.py` (code sport comme le FIT, gardé en mémoire,
   `clear_watch_laps_cache` dans `conftest.py`), `GET /api/activities/{id}/watch-laps`. Sur une sortie COROS sans détail (FIT plus donné au-delà de
   trois mois), la tuile « Tours » les reprend (`ActivityDetailPage/useWatchLaps.ts`) ; pas de surlignage sur la carte (pas de flux).

177. ✅ Photos des documents visibles (version 1.82.1, demande de l'athlète : « importer et voir une CNI ») : cases recto / verso dans la carte
   (`documents/FileSlots.tsx` : aperçu de l'image, case vide qui ouvre le sélecteur, grand format en `PagePanel` avec Remplacer et Télécharger, adresse
   suffixée pour ne pas garder l'ancienne photo) ; une photo peut venir **avant** les informations (`PUT /api/documents/{kind}/files/{side}` crée le
   document vide au lieu de répondre 409, pièce d'identité = carte d'identité par défaut). Les entrées du menu « Options » restent.

178. ✅ Tailles dans Matériel (version 1.83.0, demande de l'athlète) : `athlete_shoes.size`, `athlete_gear.size` et `athlete_profiles.sizes` (JSON,
   migration `c1e3a5b7d9f2`). Pointure d'une paire (profil : `Shoe.size`) et taille d'un objet (`/api/equipment/gear`) dans le formulaire et sur la ligne ;
   carte « Tes tailles » (`equipment/SizesCard.tsx`, règles pures `sizes.ts`, `GET/PUT /api/equipment/sizes`) : tailles habituelles + tailles par marque
   tirées du matériel en service (`sizesByBrand`, chaussures d'abord).

179. ✅ Audit du 2026-12-24 (version 1.83.1) : 85 routes de lecture (toutes < 0,15 s une fois le premier appel passé) et 28 pages contrôlées
   (360 px clair, 390 px sombre, 1280 px) sur copie de base, sans débordement ni texte trop petit, Journal vide. Santé du serveur : la synchro
   COROS était dite en retard (« Dernière il y a 8 h ») alors que les sorties arrivent toutes les 15 min ; le contrôle lit aussi
   `last_activities_sync_at` (`config["coros_activities_sync"]`), comme le garde-fou des synchros. Forme : prédictions retirées de la carte
   « Forme COROS » (doublon de « Tes temps prédits »). Code mort retiré : `export_backup` (seuls les tests l'appelaient), `PREDICTION_LABELS`.

180. ✅ Seconde relecture (version 1.83.2) : code mort retiré (`build_day_schedule_capacities`, `has_physiological_test_protocol_details`,
   `constraints_have_prolonged_physiological_disruption`, `constraints_require_return_to_training` : seuls les tests les appelaient, gardés en aide de
   test). Documentation relue en entier ; chaque libellé entre « » vérifié dans le code de l'écran. Corrigé : envoi de la veille (COROS **et**
   Intervals.icu, le lundi part avec le débrief du dimanche : l'aide disait « à la main »), « Remettre le programme complet », météo du domicile,
   rubrique CoachIA en double.

181. ✅ Troisième passe (version 1.83.3) : dates et fuseau, avertissements React, 158 panneaux ouverts, 16 rubriques Réglages/Administration,
   routes d'écriture avec données invalides (aucune 500), journaux système, accessibilité : rien de cassé. Aujourd'hui : « Le mot du coach » ne
   répète plus « Pas de séance prévue » (`coachWordLines`), déjà dit par la carte de la séance. Les 404 du débrief et du parcours d'une course sont
   voulus (« rien encore »), gérés par l'écran.

182. ✅ Améliorations groupées (version 1.84.0, demande de l'athlète) : **sauvegarde vérifiée chaque nuit** (`backup/verify.py` : ZIP intact,
   manifeste, `PRAGMA integrity_check`, tables principales ; appelée par `scripts/backup_database.py`, une archive qui ne se relit pas est effacée
   et la sauvegarde comptée en échec, statut `verified` dans `backup-status.json`, Santé du serveur « Vérifiée » ou rouge). **Remarque sur la nuit**
   (`coaching/sleep_quality.py`, règles pures : ≥ 45 min d'éveil au milieu de la nuit, ou sommeil profond < 10 % dès 5 h de sommeil ; jamais de
   séance changée ni de note de forme) dans `remark` de `/api/training-stats/sleep-stages`, la carte « Ta nuit » et le briefing du matin.
   **Page Forme** : raccourcis sous le titre (`health/HealthJumpBar.tsx`, défilement vers `forme-jour`, `forme-tendances`, `forme-temps`,
   `forme-charge`, `forme-progression`) et « Tes temps » (`health/TimesGroup.tsx` : meilleurs temps, records COROS, prédictions, une carte à la
   fois, choix gardé dans `opencoach.health.timesView`). Aujourd'hui : durées du jour « 45′ », « 1h20 » (`today/dayMinutes.ts`). Tes tailles
   par marque : chaussures et vêtements seulement.

183. ✅ Relecture de la 1.84.0 (version 1.84.1) : raccourcis de Forme, « Tes temps », durées « 1h20 » (36 px de colonne à 360 px : tient) et pages
   Aujourd'hui, Forme, Matériel contrôlés en 360/390/1280 px sans débordement ; remarque sur la nuit essayée sur 14 vraies nuits (une seule
   signalée : la règle ne se déclenche pas à tort). Vérification des sauvegardes : base copiée en flux (plus 100 Mo en mémoire), manifeste
   qui n'est pas un objet refusé proprement.

184. ✅ Installation et première utilisation (version 1.85.0, demande de l'athlète), vérifiées de bout en bout dans un bac à sable isolé (copie du code,
   base vide, autre port, `PYTHONPATH` sur la copie) : **une sauvegarde d'une version plus ancienne se restaure** (`upgrade_imported_database` dans
   `backup/restore.py` : la copie temporaire passe par `alembic upgrade` en sous-processus, `OPENCOACH_DATABASE_URL` sur elle, 240 s au plus ;
   une version plus récente ou inconnue est refusée avec « mets d'abord OpenCoach à jour »), testée avec la sauvegarde du 23 décembre (11 s,
   733 sorties). Écran de première installation : bouton « Choisir le fichier ZIP », ce que fait la restauration, attente que le serveur s'arrête
   puis revienne (clés restaurées), « Sauvegarde restaurée » sur la connexion (`auth/restoredNotice.ts`). Marges des écrans plein page :
   `.pwa-safe-screen` posait 0 et écrasait `px-4` (carte collée aux bords). Compte neuf : carte « Pour bien démarrer » sur Aujourd'hui
   (`today/StartChecklist.tsx`, règles `startSteps.ts` : profil, montre, course, programme ; rien si un état est illisible, croix = masquée),
   « Rien de prévu cette semaine » au lieu de « Jour de repos » sans aucune séance (Aujourd'hui et Plan), météo sans lieu = « Choisis ta ville ».
   Toutes les pages parcourues avec un compte vide et avec la sauvegarde restaurée : aucune 500. Les migrations passent sans `OPENCOACH_SECRET_KEY`
   (générée après elles par `install-services.sh`). Notice d'installation remise à jour (tunnel et NAS réglés dans l'application, `--ia`).
   1.85.1 : la notice (`docs/INSTALLATION_help.md`) et le README, restés hors du commit de la 1.85.0, livrés à part.

185. ✅ Audit complet du 2026-12-24 au soir (version 1.85.2) : code mort (aucun réel : aides de test, imports différés), 85 routes de lecture
   (< 300 ms), routes d'écriture avec données invalides (aucune 500), 28 pages en 360/390/1280 px, console React, accessibilité, journal des
   problèmes, santé du serveur, journaux système, `npm audit` et `pip-audit` : rien à signaler, sauf **`/api/coach/trajectory` en erreur 500
   quand le profil n'a aucun jour d'entraînement** et qu'un objectif est prévu (Aujourd'hui et Plan) : `WeeklyPlanningContextError` rend
   maintenant « pas de trajectoire », comme sans objectif (`tests/test_trajectory_incomplete_profile.py`).

186. ✅ Chaleur, altitude, gênes qui reviennent, horaires de sommeil (version 1.86.0, demande de l'athlète). **Chaleur et altitude d'une course**
   (`planning/race_acclimatization.py`, règles pures ; `GET /api/races/{id}/acclimatization` dans `api/race_weather.py`) : dans le dernier mois,
   maximale prévue (dès J-16) ou habituelle ≥ 24 °C = s'y habituer de J-14 à J-3 (sorties faciles au chaud, qualité au frais, bain chaud, eau et sel),
   puis conseils de prudence les derniers jours ; parcours GPX à 2 000 m ou plus, ou 30 % au-dessus de 1 500 m = quand arriver, allure au souffle et
   au cœur, signes qui font redescendre. Pas d'appel météo avant J-28. Carte `RaceDetails/RaceAcclimatizationCard.tsx` (détail en `PagePanel`).
   **Gêne qui revient** (`coaching/recurring_pain.py`, lu par `load_recurring_pain` de `personal_advice_context.py`) : même zone, même côté, 3 jours
   sur 21 dans le Ressenti, encore dans les 7 derniers ; lien dit si les deux tiers (2 au moins) suivent un même genre de séance la veille ; conseil
   « Une gêne qui revient » dans « Pour toi » (séance de course du jour ou du lendemain), renvoi kiné ou médecin, programme inchangé.
   **Tes horaires** (`coaching/sleep_regularity.py`, `services/sleep_regularity.py`, `GET /api/training-stats/sleep-regularity`) : 14 nuits COROS,
   **deux appels de 7 nuits** (`querySleepStages` n'en rend que 7 par appel), gardées 3 h (`clear_sleep_regularity_cache` dans `conftest.py`) ; écart
   moyen à la médiane ≤ 30 min régulier, ≤ 1 h assez, sinon irrégulier ; décalage du week-end ≥ 1 h signalé ; dès 7 nuits. Carte
   `health/SleepRegularity/` sous « Ta nuit ». Aucune note de forme ni séance changée.

187. ✅ Paire du jour, chaleur et course rejouée (version 1.87.0, demandes de l'athlète). **Paire du jour** : `training_sessions.shoe_id` (migration
   `b3d5f7a9c1e4`, sans clé étrangère), `proposed_shoe` / `shoe_reason` dans `personal_advice.py` (préférée pour les séances clés, sinon la moins portée
   ces derniers jours, usée seulement à défaut), `GET/PUT /api/training-sessions/{id}/shoe` (`api/session_shoe.py`), carte `training/SessionShoe/` :
   **une proposition**, l'athlète change ou revient à la proposition ; la paire choisie est mise sur la sortie du jour par `auto_assignment` si elle
   convient (jamais d'association sortie ↔ séance). **Chaleur** (exception voulue au point 31 : seules les allures changent, jamais sans l'athlète) :
   `coaching/weather_pace.py` (règles pures : 0,3 % d'allure par degré au-dessus de 18 °C, dit dès 22 °C ; vent ≥ 25 km/h et grand froid = conseil seul ;
   `with_weather_paces` ralentit le travail seulement et garde l'original dans `prescription.weather_pace`, `without_weather_paces` le remet),
   `services/weather_pace.py`, `GET/POST /api/training-sessions/{id}/weather-pace` (séance d'allure, J à J+2 ; déjà sur la montre = renvoyée).
   Alerte dans la tuile météo de la séance (`WeatherPace/WeatherPaceAlert.tsx` : « Demain 36 °C : veux-tu que j'allège la séance ? », Oui / Non,
   revenir possible) ; rappel de 20 h : « Demain chaud… pense à alléger la séance » avec les heures chaudes (`heat_window`, `reminder_heat_note`).
   **Course rejouée** : bilan d'une course (`DEBRIEF_VERSION = 3`) avec écart par terrain (`terrain`) et temps arrêté à chaque ravito du GPX (`aid_stops` :
   < 0,3 m/s, de 300 m avant à 500 m après, trace à ±15 % du GPX) ; `RaceDetails/RaceReplay.tsx` (courbe de l'écart cumulé au plan, `raceReplay.ts`).

188. ✅ Recherche globale et comparateur de sorties (version 1.88.0, demandes de l'athlète). **Recherche** : `search/matching.py` (règles pures,
   mêmes règles que la recherche des sorties : sans accents, chaque mot doit se retrouver, dates sous toutes leurs formes, « demain » compris, nombre seul =
   mot entier, début de mot mieux noté), `services/global_search.py` (sorties sans doublon, séances, courses, parcours, chaussures et matériel, produits,
   rappels, dépenses, 500 dernières notifications, bibliothèque ; filtré par athlète, < 100 ms), `GET /api/search?q=&limit=`. Écran `modules/search/` :
   `SearchPanel` (`SidePanel`, champ 16 px, clavier de l'iPhone suivi par `useKeyboardArea`, catégories, « Voir les N résultats » en `PagePanel`), pages et
   documentation cherchées par l'écran (`localSearch.ts`), `SearchHost` monté une fois dans `App.tsx` (événement `OPEN_SEARCH_EVENT`, Ctrl+K / ⌘K), loupe
   sur Aujourd'hui. Bibliothèque ouverte par lien (`/library?family=…&session=…`). **Comparateur** : `training/activity_compare.py` (règles pures : relevé
   tous les 100 m, allure sur 200 m, **temps en mouvement** — arrêts < 0,5 m/s retirés —, écart cumulé seulement sur le même parcours, phrase de synthèse),
   `services/activity_compare.py` (candidates : au même endroit via `activity_passages`, puis 20 dernières du même sport ; montées et descentes de la sortie
   ouverte chronométrées sur l'autre par `segment_duration`), `GET /api/activities/{id}/compare-candidates`, `GET /api/activities/{id}/compare/{autre}`.
   Bouton aux deux flèches en haut de la page d'une sortie (`activities/ActivityCompare/`), panneau : chiffres côte à côte, `CompareChart` (cobalt / orange
   `--oc-chart-1/2`, curseur commun, `data-no-gesture`).

189. ✅ Recherche et alertes météo (version 1.88.1, demandes de l'athlète) : catégorie « Mes documents » en tête de la recherche (PPS, pièce
   d'identité, licence, personne à prévenir, **toujours proposés, remplis ou non** : « pps » y mène ; informations déchiffrées cherchées sans être
   affichées), messages des notifications retirés de la recherche (inutiles). Alertes météo : seules les heures à venir comptent (`upcomingHours`
   dans `weather/alerts.ts`), une pluie de 1 h du matin n'est plus annoncée dans la journée.

190. ✅ Recherche plus pertinente (version 1.88.2, demande de l'athlète : « ça marche pas ouf ») : `search/matching.py` coupe les mots à la
   ponctuation, compte double un mot du titre (`title=` de `score`), tolère une faute de frappe dès 4 lettres (`_close` : lettre en trop, en
   moins, changée ou inversée ; moins de points) ; le score part avec chaque résultat (`score` de `/api/search`). Écran : catégories rangées par
   leur meilleur résultat (`orderCategories` dans `search/searchRanking.ts`, pages et aide comprises), mot tapé surligné sans tenir compte des
   accents (`highlightParts`), six dernières recherches sur l'appareil (`opencoach.search.recent`), champ vide à chaque ouverture. Un bloc
   « Meilleurs résultats » essayé puis retiré : il répétait les catégories. Loupe dans l'en-tête du téléphone à côté de CoachIA
   (`search/SearchHeaderButton.tsx`) ; le bouton d'Aujourd'hui reste sur PC seulement.

191. ✅ Fêtes et comparateur strict (version 1.89.0, demandes de l'athlète). **Noël et Nouvel An** (`planning/holidays.py`, règles pures) : jamais de
   séance le 25 décembre ni le 1er janvier (`blocked_training_dates` les ajoute, donc programme, semaine refaite, souplesse et forme prévue suivent) ;
   seule proposition, facultative : « 40 à 50 min en endurance facile, rien de plus » (`EASY_RUN_OFFER`), dans le briefing du matin (`holiday`), la
   carte de la séance du jour d'Aujourd'hui (`today/holidays.ts`) et les vœux. Vœux « Joyeux Noël ! » / « Bonne année ! » avec une phrase drôle sur la
   table qui change chaque année (`holiday_wish`), envoyés une fois 9 h–21 h par `send_holiday_wishes` (`services/birthday.py`, même type `birthday`,
   rebaptisé « Anniversaire et fêtes », date de naissance non requise). **Comparateur** : seules les sorties comparables sont proposées
   (`compare_candidates`) : même famille de sport, longueur à ±25 % (`comparable_length`) et même trace, 70 % au moins en commun dans les deux sens
   (`track_overlap` : un point tous les 100 m, à 60 m près, emprises qui se touchent d'abord) ; la liste « dernières sorties du même sport » est retirée.

192. ✅ Audit du 2026-12-25 (version 1.89.1) : code mort (écran : rien ; serveur : `_weather_pace_advice` retiré, restes = aides de test et
   script de maintenance), règles de bugs de ruff (B023, B035 : faux positifs, fonctions appelées tout de suite), 87 routes de lecture (< 300 ms),
   recherche et comparateur (< 0,15 s), 28 pages en 360/390/1280 px sans débordement ni erreur, Journal vide, `npm audit` et `pip-audit` à 0.
   Recherche deux fois plus rapide (≈ 0,05 s) : `normalize` et `_close` gardés en mémoire (`lru_cache`, les mots se répètent beaucoup).

193. ✅ Inscription sur invitation (version 1.90.0, demande de l'athlète du 2026-12-25 : ouvrir OpenCoach à d'autres athlètes, chacun en
   autonomie). Page de connexion : « Demander une invitation » (`modules/invitations/RequestInvitationPage.tsx` : prénom, nom, e-mail, un mot
   facultatif, champ piège à robots) → `POST /api/invitations/request` (public, `PUBLIC_PREFIXES`), table `invitation_requests` ; 3 demandes par heure
   et par adresse IP, 40 par jour en tout ; une adresse déjà inscrite est ignorée **sans le dire** ; notification `invitation_requests` aux admins
   (`admin_only`, rangée en « Système »). Administration → Invitations (`modules/invitations/InvitationsSection.tsx`) : demandes en attente (panneau :
   message, « Envoyer l'invitation », « Refuser »), bouton « Envoyer une invitation », invitations envoyées (En attente, Compte créé, Expirée, Retirée ;
   renvoyer un nouveau lien, retirer). Invitation (table `invitations`, migration `c5e7a9b1d3f6`, `services/invitations.py`, `/api/admin/invitations`) :
   lien `/invitation/<jeton>` à usage unique, **7 jours**, lié à l'adresse ; seule l'empreinte SHA-256 du jeton est gardée (lien affiché une fois) ;
   une nouvelle invitation retire l'ancienne. E-mail envoyé si un serveur est réglé, sinon lien à copier. `GET /api/invitations/{jeton}` (public) ouvre
   la création de compte avec l'adresse imposée (`InvitationLinkPage`, `CreateAccountPage` prop `invitation`) ; `POST /api/auth/register` accepte
   `invitation_token` (compte non admin, invitation marquée utilisée). La création directe par un admin (Comptes) reste.

194. ✅ Production séparée du développement (version 1.91.0, phase 1 de l'ouverture). Le serveur et les tâches planifiées tournent sur une
   **version figée** : `scripts/deploy-backend.sh [réf]` (compte du projet, sans sudo) extrait le commit (`git archive`) dans
   `~/opencoach-prod/releases/<version>-<commit>` avec son propre `.venv` (installation éditable dans ce dossier), vérifie que serveur et tâches
   se chargent, **essaie la migration sur une copie de la base**, copie la base si une migration attend (`data/backups/avant-version-*.db`, 3 au
   plus), migre, bascule `~/opencoach-prod/current`, redémarre et contrôle `/api/health` (qui donne maintenant la version), `/ready` et
   `/api/auth/setup-status` ; échec = **retour automatique** à la version d'avant. `scripts/rollback-backend.sh [--list|nom]` ; 5 versions gardées ;
   fonctions communes `scripts/lib/release.sh`. Données séparées du code : `environment.home_root()` (`OPENCOACH_HOME`, sinon le dossier du code)
   pour `.env` et `data/` (`database.session.PROJECT_ROOT`, `auth.ENV_PATH`), `CODE_ROOT` pour VERSION, config et migrations. Services
   systemd : `@RUN_ROOT@` (`current` s'il existe, sinon le dépôt) pour ExecStart, WorkingDirectory et PYTHONPATH, `OPENCOACH_HOME=@PROJECT_ROOT@`.
   `install.sh` et `upgrade.sh` figent la version avant `install-services.sh`. Santé du serveur : ligne « Code en service » (orange tant que le
   serveur exécute le dépôt). **Livrer = `./scripts/deploy-backend.sh` puis `./scripts/deploy-frontend.sh`** (plus de simple redémarrage). Les
   migrations doivent rester additives : un retour arrière ne touche que le code. Le dépôt a `core.fileMode=false` : un nouveau script
   exécutable se déclare avec `git update-index --chmod=+x` (1.91.1 : sans lui, la livraison s'arrêtait sur « Permission non accordée »).

195. ✅ Surveillance depuis l'extérieur (version 1.92.0, phase 1 de l'ouverture). Administration → Surveillance (`admin/MonitoringSection.tsx`) :
   deux adresses de pulsation d'un service externe (healthchecks.io, Uptime Kuma hébergé ailleurs…), table `monitoring_settings` (une ligne,
   migration `d7f9b1c3e5a8`, adresses **chiffrées**, affichées masquées « https://hôte/…9f3a »), `services/monitoring.py`, `api/admin_monitoring.py`
   (`GET/PUT /api/admin/monitoring`, `POST .../test/{heartbeat|backup}`). Pulsation du serveur toutes les 15 min par la tâche COROS
   (`send_heartbeat_safely`), **seulement si `/api/health/ready` répond** ; pulsation de la sauvegarde après une sauvegarde réussie et vérifiée
   (`scripts/backup_database.py`). Pas de pulsation = le service externe prévient (VM éteinte, disque plein, serveur ou tâches arrêtés, nuit
   sans sauvegarde). Santé du serveur : « Surveillance externe » (orange sans réglage, ou si la dernière pulsation a échoué depuis 45 min).

196. ✅ Exercice de restauration (version 1.93.0, phase 1 de l'ouverture) : une fois par semaine (refait la nuit suivante après un échec), après la
   sauvegarde vérifiée, `scripts/backup_database.py` appelle `backup/drill.py` (`run_drill_if_due`) : l'archive est restaurée dans un dossier temporaire,
   mise à niveau par `upgrade_imported_database` si elle est plus ancienne, **chaque table du modèle relue par SQLAlchemy**, comptes / sorties / séances
   comparés à la base en service (2 % de marge). La base en service n'est jamais écrite. État dans `data/backups/restore-drill.json`, ligne « Exercice de
   restauration » de Santé du serveur (rouge si échec, orange au-delà de 9 jours), notification `backup_errors` aux admins en cas d'échec.
   Essai sur l'archive réelle du 2026-12-25 : 1,3 s, migration appliquée, 735 sorties.

197. ✅ Copies du NAS chiffrées (version 1.94.0, phase 1 de l'ouverture) : une archive contient la base de tous les comptes **et le `.env`**.
   « Copie vers le NAS » → « Chiffrer les copies » (`BackupSection/EncryptionPanel.tsx` : 12 caractères au moins, confirmée, case « notée ailleurs ») ;
   phrase gardée chiffrée par `OPENCOACH_SECRET_KEY` dans `backup_export_settings.encrypted_passphrase` (migration `e9b1d3f5a7c2`), jamais renvoyée,
   `PUT/DELETE /api/backups/export/encryption`. `backup/encryption.py` : format `.zip.enc` (en-tête `OCENC1`, scrypt N=2^15, AES-256-GCM par morceaux
   de 1 Mio en construction STREAM : morceau retiré, déplacé ou fin coupée = refus). `run_export` chiffre à côté de l'archive, envoie, efface ; la VM
   garde ses ZIP en clair ; rétention du NAS sur `.zip` et `.zip.enc`. Restauration d'un `.zip.enc` (admin et premier écran) : phrase en base64 dans
   l'en-tête `X-OpenCoach-Passphrase` (`core/backup/encryptedBackup.ts`, `_decrypted_upload`). Secours sans serveur :
   `python -m opencoach.commands.decrypt_backup fichier.zip.enc`. **Sans la phrase, une copie chiffrée est perdue.**
   Essai sur copie avec `OPENCOACH_HOME` dans le bloc-notes : **sans lui, restauration et copie d'essai écrivent dans le vrai `data/backups`**.

198. ✅ Installation testée de zéro et saisons de référence (version 1.94.1, fin de la phase 1 de l'ouverture). **Test d'installation**
   (`tests/fresh-install/run.sh`, job CI « Installation complète (Debian 13) », PR et `main` seulement, ≈ 15 min) : Debian 13 avec systemd dans Docker,
   `install.sh --without-routing`, puis contrôles (santé et version derrière nginx, base, page, `version.json`, 6 tâches, version figée, `.env` et base
   en 600), premier compte, sauvegarde + exercice de restauration, `upgrade.sh`, journal du serveur sans erreur. Il a trouvé deux défauts, corrigés :
   `check-environment.sh --install` lance `apt-get update` avant de vérifier les paquets (machine neuve), `install-services.sh` met `data/` en 700 et la
   base en 600. **Saisons de référence** (`tests/test_golden_seasons.py`, outils `tests/golden_seasons.py`, références `tests/golden/*.txt`) : athlète
   fictif en base mémoire, semaine générée chaque dimanche (heure figée : `date` et `datetime` des modules `opencoach.*`) puis réalisée ; trail 42 km avec
   course de préparation, route semi à 3 jours. **Un changement voulu du moteur modifie ces fichiers : relire le diff, puis
   `OPENCOACH_UPDATE_GOLDEN=1 pytest -q tests/test_golden_seasons.py`.** Elles ont trouvé une phase qui reculait avant une course de préparation :
   « course longue » jugée sur l'estimation de forme (qui baisse en progressant) ; désormais temps visé, sinon barème (`race_phase.is_long_race`).
   Priorités de course valides : `primary` et `training` (pas `secondary`).

199. ✅ Isolement des données vérifié sur toute l'API (version 1.94.2, phase 2 de l'ouverture) : `tests/test_data_isolation.py`. Deux comptes ;
   chaque table liée à un athlète (colonne `athlete_profile_id` ou `user_id`, ou clé étrangère vers une table déjà remplie) reçoit une ligne de B
   dont les textes portent `SECRETB`, puis A appelle **les 306 routes** (lues dans l'OpenAPI), celles à identifiant avec ceux de B : aucune réponse
   acceptée ne contient le repère, aucune ne répond « OK » sur un objet de B, aucune 500, et les lignes de B sont identiques à la fin. Réseau coupé,
   `SessionLocal` des modules remplacé. **Un nouveau paramètre d'adresse doit être rangé dans `PARAM_TABLES` ou `PARAM_SKIPPED`**, une table
   impossible à remplir dans `TABLE_SKIPPED`, une suppression qui répond toujours « supprimé » dans `IDEMPOTENT` (aujourd'hui l'appareil de
   notifications, filtré par compte). Vérifié en retirant le filtre d'athlète de `get_race` : le test échoue. Aucune fuite trouvée.

200. ✅ Limites de débit par compte (version 1.95.0, phase 2 de l'ouverture) : `services/rate_limits.py` (fenêtre glissante en mémoire, par compte et par
   règle, un refus n'est pas compté) appliqué par `api/rate_limit_middleware.py` (ASGI simple, après l'authentification : lit `scope["state"]["user_id"]`,
   routes publiques non concernées ; réponse 429 + `Retry-After`, message « Trop de synchros demandées : réessaie dans 8 min. »). Règles : synchros 12 / 10 min,
   essais 20 / 10 min, e-mail du bilan 5 / jour, envois COROS 60 / h, détails COROS 60 / h, imports 5 000 / jour (archive Strava), adresses 120 / 10 min,
   tronçons 600 / 10 min, boucles 30 / h, codes-barres 60 / 10 min, CoachIA 120 / h, filet général 6 000 requêtes / 5 min (1.101.1). Écran : `core/api/rateLimitNotice.ts`
   écoute les 429 de l'API (fetch enveloppé dans `main.tsx`) et `ToastProvider` affiche « Doucement » avec le message du serveur. `conftest.py` remet les
   compteurs à zéro à chaque test (toute la suite parle au nom du même compte). **Nouvelle route qui appelle un service extérieur : lui donner une règle.**

201. ✅ Tes données : export et suppression par l'athlète lui-même (version 1.96.0, phase 2 de l'ouverture, droits d'accès, de portabilité et
   d'effacement). `services/account_data.py` : `account_clauses` (parcours des clés étrangères depuis `users`, partagé par l'export et la suppression ;
   `services/account_deletion.py` n'en est plus qu'un alias), `delete_account` (efface aussi l'invitation du compte et la demande à son adresse, sans clé
   étrangère), `export_account` (ZIP : `LISEZMOI.txt`, un JSON par table, champs des documents déchiffrés, photos des documents et PPS dans `documents/`,
   images des partages dans `images/` ; jamais PIN, sel, jetons ni colonnes `encrypted_*`). `api/account_self.py` : `GET /api/account/export`
   (fichier temporaire effacé après l'envoi), `POST /api/account/delete` (code PIN + `confirm`, cookie retiré ; le seul administrateur est refusé avec
   un renvoi vers Comptes). Limites : 5 exports par jour, 10 essais de PIN par heure. Profil perso : carte « Tes données » (Télécharger, Supprimer →
   `personal/DeleteAccountPanel.tsx`). Sur la vraie base : 23 Mo, 9 s, aucun secret dans l'archive. **Nouvelle table liée à un compte sans clé étrangère :
   l'ajouter à `delete_account`, sinon elle survit à la suppression.**

202. ✅ Confidentialité, conditions et consentement (version 1.97.0, phase 2 de l'ouverture). Pages publiques `/legal/privacy` et `/legal/terms`
   (`modules/legal/LegalPage.tsx`, rendues par `main.tsx` hors de l'authentification ; textes dans `legalContent.ts`), liens en bas de la connexion.
   Responsable de l'instance (nom, e-mail) dans Administration → Confidentialité (`admin/LegalSection.tsx`, table `legal_settings`, une ligne,
   migration `f1c3e5a7b9d4`, `services/legal.py`, `GET /api/legal` public, `GET/PUT /api/admin/legal`), avec le **registre des traitements** prérempli
   à télécharger (`admin/legalRegister.ts`) et le renvoi vers un juriste (HDS). Consentement explicite aux données de santé : case obligatoire à la
   création du compte (`accept_terms` de `/api/auth/register`), `users.terms_version` + `terms_accepted_at` ; un compte sans la version en cours voit
   `TermsGate` une fois (`GET/POST /api/account/terms`), jamais bloquant hors ligne. **Changer le fond des textes = augmenter `TERMS_VERSION`**
   (`services/legal.py`) : tout le monde les accepte de nouveau.

203. ✅ Premier réglage guidé (version 1.98.0, phase 2 de l'ouverture : un nouvel athlète démarre seul). Carte « Pour bien démarrer »
   → « Fais ton premier réglage » ouvre `modules/onboarding/FirstSetup.tsx` (PagePanel, 4 étapes : toi, ton cœur, ton allure, ta semaine ;
   règles pures `setup.ts`), puis la suite (mesurer sa VMA si inconnue, montre, course, programme). Ce qui est inconnu est estimé par le
   serveur, sans rien enregistrer : `physiology/profile_estimates.py` (FC max Tanaka 208 − 0,7 × âge ; seuil 90 % de la FC max ou 85 % de la
   réserve ; zones Friel du coach, `_ZONE_UPPER_RATIOS` ; SV1 = haut de Z2 ; VMA d'après un temps de course sur route, part de VMA tenue
   1 − 0,06 × ln(durée / 6 min)), `GET /api/profile/estimates`. « Je ne sais pas » pour la VMA = rien d'enregistré, test de terrain proposé.
   E-mail d'invitation : les trois premiers pas, l'installation, la documentation et la confidentialité.

204. ✅ Conditions version 2 (version 1.98.1, demande de l'athlète : ne pas pouvoir être tenu responsable d'une perte ou d'un vol des données) :
   serveur personnel sans garantie, données déposées en connaissance de cause, responsabilité exclue « dans toute la mesure permise par la loi »,
   engagement du responsable (ne pas utiliser, consulter, vendre ni transmettre ; accès seulement pour faire fonctionner ou réparer ; prévenir d'une
   fuite ; effacer à la suppression), clause de divisibilité. `TERMS_VERSION = 2` : tout le monde accepte de nouveau. La faute lourde et l'obligation
   de sécurité du RGPD restent : relecture juridique faite par l'athlète.

205. ✅ « La méthode du coach » dans la Documentation (version 1.98.2, phase 3 : coaching pro) : `help/content/method.ts`, sept rubriques
   (En bref, La saison, L'intensité, La charge, Le conseil du jour, Les courses, Ce qu'il ne fait jamais), chiffres du moteur et références
   (Seiler, Stöggl, Mujika, Bosquet, Gabbett, Foster, Plews, Friel). **À garder cohérent dans la même PR quand une règle du moteur change**
   (phases, affûtage, garde-fou 1,3, séances dures, allures, décision du jour, rôles des courses).

206. ✅ Plan de saison (version 1.99.0, phase 3) : vue « Saison » du Plan (3e choix sur téléphone, « Voir toute la saison » en PagePanel sur PC),
   `training/plan/SeasonPlan.tsx`, règles pures `seasonPlan.ts` : semaines de la préparation jusqu'à l'objectif principal (passées = temps couru
   lu dans `/api/training-stats/trends`, 8 semaines au moins ; à venir = `target_duration_minutes` de la trajectoire, exposé en `targetMinutes`),
   blocs par phase avec leurs courses et ce qu'on y travaille (`PHASE_FOCUS`, mêmes mots que « La méthode du coach »), courses de la saison,
   totaux (déjà couru, encore prévu, plus longue sortie). Rien de nouveau côté serveur.

207. ✅ Bilan mensuel (version 1.100.0, phase 3) : « Le bilan du coach » dans le panneau d'un mois de « Bilan de l'année » (`season/MonthReportSection.tsx`),
   règles pures `coaching/monthly_report.py` (en bref, programme suivi : pas de jugement sous 4 séances prévues, séances en plus, charge de fond,
   FC de repos et VFC face au mois d'avant, sommeil < 7 h, régularité, prochaine course), données `services/monthly_report.py` (sorties sans doublon,
   séances du programme via `type`, charge de fond COROS d'abord : les échelles diffèrent), `GET /api/season-review/month?year=&month=`. PDF sans
   dépendance (`season/monthReport.ts` `monthReportBlocks`, `simplePdf`), mêmes textes que l'écran. La notification du 1er ouvre `/season?year=&month=`.

208. ✅ Tests proposés au bon moment (version 1.101.0, fin de la phase 3) : `coaching/field_test_suggestion.py` (règles pures : demi-Cooper ou seuil 30 min
   au moins 8 semaines après le dernier du même genre, VMA d'abord ; semaine allégée déjà planifiée (`week_type="recovery"`, hors affûtage et reprise) ;
   jour à venir, non bloqué, ni veille ni lendemain d'une séance dure ou longue, pas de course dans les 10 jours après ni les 3 avant ; footing facile
   remplacé d'abord, sinon jour libre), `services/field_test_suggestion.py` (derniers tests = séances `physiological_test` faites + mesures `field_test`,
   rien si un test est déjà prévu ou si une proposition de l'ancien système `physiological_test_proposals` attend), `GET /api/coach/test-suggestion`.
   Carte `training/TestSuggestion/TestSuggestionCard.tsx` sur Aujourd'hui et le Plan (semaine en cours) : « Programmer le test » = route des tests
   + annulation du footing (`changeSession` mode `plan`) ; « Pas maintenant » gardé sur l'appareil pour la semaine. **Jamais posé sans l'athlète.**

209. ✅ Relecture de la phase 3 (version 1.101.1) : plan de saison, « Encore prévu » ne compte plus que le reste de la semaine en cours (doublon avec
   « Déjà couru ») ; bilan mensuel, un test de terrain n'est plus compté comme séance du programme (`_NOT_PROGRAMME`) ; test proposé jamais le lundi
   après la sortie longue du dimanche d'avant (`heavy_days` de `suggest_test`, séances lues depuis la veille du lundi). Limite de débit : le filet
   général ne compte plus `/api/auth/session`, `/api/auth/setup-status`, `/api/account/terms` ni `/api/health` (vérifiés à chaque page : une rafale
   d'onglets faisait croire à une déconnexion), et passe de 1 500 à 6 000 requêtes / 5 min : une page en ouvre une trentaine, parcourir vite
   une cinquantaine de pages suffisait à être bloqué. Audits refaits sur copie (toutes les routes de lecture, identifiants lus dans la base, deux passages
   froid / chaud ; pages en 360/390/1280 px avec les panneaux ouverts, la console et les zones tactiles) : aucune erreur.

210. ✅ Arrivée sans COROS (version 1.102.0, demande de l'athlète : un nouvel athlète Garmin, Suunto ou Polar passe par Intervals.icu). **Trace GPS et
   altitude lues chez Intervals** (`latlng` : latitudes dans `data`, longitudes dans `data2`, vérifié sur de vraies sorties Suunto ; `altitude`) :
   avant, ses sorties n'avaient ni carte, ni montées, ni passages, ni carte de chaleur, ni comparateur, ni GPX. Noms par défaut en français
   (`french_default_name` du mapper Intervals : « Morning Trail » → « Trail du matin », plus les noms COROS), sport affiché en français
   (`formatSportType` dans `SportPicker`). **Envoi d'une séance tout de suite** : `POST /api/training-sessions/{id}/intervals`
   (`api/session_intervals.py`, `sync_period(…, session_id=)`, règle « envoi Intervals » 60 / h), entrée « Envoyer vers Intervals.icu » du menu
   « Options » (`training/intervalsAction.ts`) quand COROS n'est pas relié. Comptes reliés lus une fois par `core/integrations/watchLinks.ts`
   (`useWatchLinks`, gardé une minute) : l'entrée COROS n'apparaît plus sans COROS, « Synchro COROS » de Forme devient « Synchro Intervals » (ou
   disparaît), les textes du parcours d'une séance ne promettent COROS que s'il est relié. Courbes d'une sortie : aire fermée morceau par morceau
   (`areaUnderPath`, trait en diagonale quand l'altitude avait des trous), courts trous de l'altitude enjambés (`BRIDGE_POINTS`). Restent propres à
   COROS : prédictions, niveau de course, records de la montre, FC de récupération, effet de la séance, envoi des parcours.

211. ✅ Boutons sans nom de service (version 1.102.1, demande de l'athlète : « juste sync, le système synchronise le bon ») : « Synchro » dans Forme et
   « Synchroniser » au résultat d'une course interrogent **tous** les comptes reliés (`core/integrations/watchSync.ts` : `syncWatch`, `fetchWatchSyncState`,
   dernière synchro tous comptes confondus) ; « Envoyer sur ta montre », « Mettre à jour sur ta montre », « Réessayer l’envoi » pour COROS comme pour
   Intervals.icu (séances et parcours). Les explications (calendrier COROS à vérifier…) gardent le nom du service. **Faux Intervals.icu**
   (`scripts/dev/fake_intervals.py`, bibliothèque standard, données inventées : 6 semaines de sorties avec GPS, nuits, calendrier en mémoire lisible sur
   `/_fake/events`) : un compte relié avec l'identifiant fictif `i000000` lui parle si `OPENCOACH_FAKE_INTERVALS_URL` vise la machine
   (`intervals_base_url` du client) ; **les vrais comptes vont toujours chez intervals.icu**. Sur la VM : service utilisateur `opencoach-fake-intervals`
   (port 18555), relié au compte d'essai de l'athlète.

212. ✅ Profil incomplet dit clairement (version 1.102.2, compte d'essai : course ajoutée, « ta semaine n'a pas pu être recalculée ») : le profil n'avait
   aucun jour d'entraînement. `WeeklyPlanningContextError` dit quoi régler (« Choisis tes jours d'entraînement dans ton profil sportif (« Semaine type ») »,
   distance de l'objectif à indiquer), et l'enregistrement d'une course reprend ce texte suivi de « Créer mon programme » dans le Plan
   (`refresh_current_week_for_race`).
213. ✅ Cibles des séances envoyées à Intervals.icu (version 1.102.3, essai sur le compte de test) : sans FC dans le profil, le coach donne une allure
   (% de VMA) que l'envoi ignorait (étapes sans cible) : `_format_target` la transmet en « 6:51-7:28/km Pace » ; la sortie longue partait sans aucune
   cible même avec un profil cardio : chaque étape a la sienne (`_step_target_text`), échauffement et retour au calme reçoivent la cible facile de
   `recovery_intensity` (`_recovery_target_text`), aussi pour les séances continues. Test : `tests/test_intervals_workout_targets.py`.
214. ✅ Séances fractionnées vers Intervals.icu (version 1.102.4, test demi-Cooper du compte d'essai parti en texte brut) : le moteur écrit
   `work_structure.type = "intervals"`, l'envoi n'acceptait que `"repeats"` : toute séance de qualité et tout test partaient en une seule étape. Les deux
   sont lus ; échauffement et retour au calme trouvés par `phase` des blocs, avec la cible facile ; répétitions guidées comme pour COROS
   (`_work_target`, `watch_guidance`) : allure pour seuil 1, tempo, seuil, VMA, vitesse ; rien pour les séances au ressenti (tests, côtes, descentes).
215. ✅ Premiers tests d'un nouveau compte (version 1.103.0, demande de l'athlète : « un nouveau ne connaît pas son historique ») : programme commencé
   depuis moins de 6 semaines (premier `WeeklyTrainingPlan`) et VMA jamais testée = démarrage (`StartingState`, `_starting_test` dans
   `coaching/field_test_suggestion.py`) : carte « Bientôt, ton premier test » qui compte les **2 sorties à pied de préparation** depuis le début du
   programme (sans doublon), puis demi-Cooper proposé **sans attendre une semaine allégée** (footing remplacé ou jour libre, mêmes garde-fous) ; test de
   seuil au moins 10 jours après, tant que le programme a moins de 12 semaines ; ensuite la règle des 8 semaines. `date` null + `runs_done` / `runs_needed`
   dans `/api/coach/test-suggestion`. Validation : `profile_update` (règles pures) — demi-Cooper = VMA, FC max (médiane glissante de 5 relevés, seulement
   si elle dépasse celle du profil), seuils et zones estimés d'après la FC max **s'ils sont vides** (mesures `source="estimated"`) ; seuil 30 min = seuil 2
   mesuré, zones recalées (Friel), seuil 1 en haut de la zone 2 s'il est vide ou posé par OpenCoach. La carte du résultat liste ce qui changera (`changes`).
   Toujours un toucher de l'athlète.
216. ✅ Faux Intervals.icu plus fidèle (version 1.103.1) : le détail d'une sortie annonce ses courbes (`stream_types`, comme le vrai : sans elles,
   OpenCoach n'en demandait aucune) et un demi-Cooper d'essai est créé chaque jour à 10 h (`_half_cooper` : 20 min, 6 min à ≈ 14,5 km/h et FC
   jusqu'à 190, 10 min), pour essayer la lecture des tests de terrain sur le compte d'essai.
217. ✅ Changer la sortie d'une séance validée (version 1.104.0, compte d'essai : test associé à la mauvaise sortie, impossible à corriger) :
   « Changer de sortie » sous « Sortie associée » (page d'une séance, `ConfirmDialog`), `POST /api/training-sessions/{id}/reopen`
   (`api/session_reopen.py`) : sortie retirée, statut `planned`, débrief (`session_execution_analyses`) effacé, repère `field_test_applied` retiré ;
   l'athlète choisit ensuite la bonne sortie comme d'habitude et le débrief est refait. Jamais d'association automatique.
218. ✅ Renforcement et Intervals.icu (version 1.104.1, Journal du compte d'essai : « Cette séance n'a pas d'étapes à envoyer ») : seuls la course
   (trail compris) et le vélo partent vers Intervals.icu (`_map_sport_type`) ; l'entrée « Envoyer sur ta montre » est grisée pour les autres sports
   avec la raison (`SENDABLE_SPORTS` dans `training/intervalsAction.ts`).
219. ✅ Parcours d'un nouvel athlète rejoué de bout en bout (version 1.104.2, serveur vide : invitation, premier réglage, faux Intervals.icu,
   course, programme, 27 pages en 360/390/1280 px). Corrigé : premier test toujours visible quand les 2 sorties de préparation sont faites mais
   qu'aucun jour ne convient (compte créé en fin de semaine, semaine suivante pas encore prête) : carte d'attente « dans ta semaine prochaine »
   au lieu de rien ; le premier réglage annonce ce premier test au lieu de « programme un test » ; « Tes temps » (Forme) sans onglets Records et
   Prédits sans COROS, grille de Régularité fixée (débordait de 21 px en 360 px) ; Aujourd'hui ne demande plus l'état des sauvegardes (403) à
   un compte non admin.
220. ✅ Footing jamais plus long que la sortie longue (version 1.104.3, vu dans la 2e semaine d'un nouvel athlète : semaine allégée, sortie longue
   plafonnée à 85 min, footing de 90 min) : `_keep_long_run_longest` dans `planning/sessions/duration/allocator.py` arrête les séances support et
   endurance 10 min sous la sortie longue de la semaine (`LONG_RUN_MARGIN_MINUTES`), la semaine est un peu plus courte. Saison de référence route :
   une semaine allégée passe de 185 à 180 min. Rappelé dans « La méthode du coach ».
221. ✅ Athlète sans montre ni course (version 1.104.4, serveur vide) : tout répond sans erreur. Textes rendus exacts : le footing ne promet plus
   « l'allure indiquée » quand la VMA est inconnue (`catalog.py` : « zone 1-2, ou l'allure facile si elle est donnée ») ; « Crée ton programme »
   (Pour bien démarrer, premier réglage) dit « dès cette semaine s'il y reste deux jours d'entraînement » (`week_to_create`, sinon la suivante).
222. ✅ Deux tests à 10 jours d'écart au moins (version 1.104.5, compte d'essai : seuil proposé le 29/12, trois jours après le demi-Cooper). Le
   démarrage ne trouvait pas de jour assez loin et la règle habituelle (semaine allégée) prenait le relais sans regarder l'autre test : elle
   choisit maintenant un jour à partir du dernier test, quel qu'il soit, + `THRESHOLD_AFTER_VMA_DAYS` (`suggest_test`).
223. ✅ Noël et le Nouvel An dans « Déplacer, inverser ou annuler » (version 1.104.6, capture de l'athlète : 1er janvier proposé à 72 %) :
   `_day_possible` (`coaching/session_change.py`) écarte `is_rest_holiday`, pour le mode du jour, le mode plan et les cartes de CoachIA.
   Connexion à l'abonnement Claude : Entrée envoyée une fois le code affiché par Claude Code (0,5 à 3 s, `ENTER_MAX_DELAY_SECONDS`) ; le test
   échouait sur une machine chargée (code et Entrée lus ensemble = collage). Faux Intervals.icu : test de seuil d'essai chaque jour à 15 h
   (`_threshold_test`, FC ≈ 169 et 4:50 /km lus par `read_result`).
224. ✅ Nom d'une sortie importée (version 1.104.7, essai d'un athlète sans montre : deux GPX importés s'appelaient « sortie ») : nom de
   l'archive Strava, sinon nom inscrit dans le GPX (`read_track_title`, traduit par `french_default_name`), sinon nom du fichier s'il est parlant
   (`_file_title` : ni numéro d'export Strava, ni « sortie »), sinon sport et heure (`default_title` : « Course du soir »). Le reste du parcours
   sans montre (import, doublon, carte, météo, GPX, records) fonctionne.
225. ✅ Messages des athlètes (version 1.105.0, demande de l'athlète avant l'arrivée des invités) : « Signaler un problème ou une idée » dans le
   panneau de la photo (`modules/feedback/FeedbackPanel.tsx`, monté une fois par `FeedbackHost`, ouvert par `openFeedback()` ou l'adresse
   `?feedback=1`) : type, message, puis « Tes messages » avec les réponses. Seuls le texte, la page (sans paramètres) et la version partent.
   Table `feedback_messages` (migration `a2c4e6b8d0f3`, clé étrangère vers `users` : export et suppression du compte la suivent),
   `services/feedback.py`, `api/feedback.py` (`GET/POST /api/feedback` ; admin : `GET /api/admin/feedback`, `PUT .../{id}/read`,
   `POST .../{id}/reply`, `DELETE .../{id}`), limite 20 messages / jour. Notifications `feedback` (admins, `admin_only`) et `feedback_replies`
   (l'auteur, texte de la réponse). Administration → Messages (`admin/FeedbackSection.tsx` : filtres, panneau lu / réponse, « Options »).
226. ✅ Tableau de bord de l'admin (version 1.106.0, demande de l'athlète : « une meilleure lisibilité » ; pour les montres, **seulement reliée
   ou non, aucune marque, aucun modèle, aucune info perso**). Administration → Vue d'ensemble, première rubrique (`admin/OverviewSection.tsx`,
   textes purs `overviewText.ts`) : carte nuit du serveur (phrase, version, jauges de `/api/admin/health`), « À traiter » (messages, demandes
   d'invitation, journal, contrôles à vérifier), « Les athlètes » (actifs, venus cette semaine, montre reliée, jamais venus ; liste avec dernière
   visite et montre : synchro arrêtée depuis 48 h d'abord). `GET /api/admin/overview` (`services/admin_overview.py`, `watch_state` : reliée =
   connexion COROS ou Intervals activée avec secret). `users.last_seen_on` (migration `b4d6f8a0c2e5`) écrit au plus une fois par jour par
   `_note_visit` du middleware. Rubriques regroupées (Tableau de bord, Athlètes, Serveur, Réglages) ; pastilles du menu (`HubSection.badge`
   de `SectionHub`) sur Messages, Invitations et Journal.
227. ✅ « Quoi de neuf » (version 1.107.0, demande de l'athlète) : `modules/whatsNew/` (`releases.ts` = historique écrit pour l'athlète, le plus
   récent d'abord ; règles pures `whatsNew.ts`). Carte `WhatsNewCard` sur Aujourd'hui avec les nouveautés depuis la dernière version vue sur
   l'appareil (`opencoach.whatsNew.seen`) ; rien à la toute première visite (version notée sans rien montrer), la croix la range, « Tout voir »
   ouvre Documentation → « Quoi de neuf » (rubrique générée depuis `RELEASES`). Le test vérifie l'ordre et l'absence de doublon.
228. ✅ E-mail en secours des notifications (version 1.108.0) : un athlète **sans aucun appareil abonné** reçoit par e-mail les messages importants
   (`EMAIL_KINDS` de `services/notification_preferences.py` : séance de demain, programme de la semaine, réponses de l'admin, rappels, PPS, documents,
   veille de course ; jamais le briefing ni les alertes du jour), si un serveur d'e-mails est réglé et s'il ne l'a pas coupé (clé `email_fallback` de
   `users.notification_preferences`, activée par défaut). `services/notification_email.py`, appelé par `send_training_reminder` ; un échec d'envoi ne
   bloque jamais la notification. `GET /api/notifications/preferences` donne `email_fallback` et `mail_ready` ; interrupteur `EmailFallbackCard` dans
   Réglages → Notifications, caché sans serveur d'e-mails. `conftest.py` remplace `notification_email._deliver` : jamais de vrai e-mail en test.
229. ✅ Catalogue des exercices (version 1.109.0, lot 1 de la refonte du renfo, demande de l'athlète : « un vrai système de séances, pas figé ») :
   `planning/sessions/exercises/catalog.py` = **la seule fiche structurée** de chaque exercice (mouvement `PATTERNS`, muscles 0–1 comme `muscleMap.ts`,
   niveau 1–3, matériel `EQUIPMENT` « l'un de », versions `easier` / `harder`, dose, unilatéral, impacts, articulations `JOINTS`, `TAGS` excentrique /
   pliométrie / stabilité / trail). Une chaise, une marche ou une table ne comptent pas comme matériel. `tests/test_exercise_catalog.py` : même liste que
   `exercise_guide.py`, toute séance (renfo, muscu, HIIT) n'utilise que des exercices du catalogue, versions cohérentes, chaque mouvement faisable sans
   matériel. `GET /api/coach/exercises` (fiches + libellés), matériel du profil `athlete_profiles.strength_equipment` (migration `c6e8a0b2d4f7`,
   `GET/PUT /api/profile/strength-equipment`). Bibliothèque : onglets « Séances / Exercices » (`?view=exercises`), `library/exercises/` (filtres purs
   `exerciseFilters.ts`, fiche `ExerciseSheet` en `PagePanel` : dessin, muscles, « Du plus facile au plus dur », souffle ; `EquipmentPanel`).
   **Nouvel exercice = fiche du catalogue + fiche d'exécution + souffle + règle de `muscleMap.ts` + dessin vérifié à l'œil.**
   Suite prévue : générateur et « Demander au coach » (2), « La composer moi-même » et « Mes séances » (3), renfo du programme par le générateur (4).
230. ✅ Créer une séance de renfo (version 1.110.0, lot 2 de la refonte du renfo) : générateur déterministe `planning/sessions/exercises/generator.py`
   (zones `full` / `legs` / `upper` / `core` combinables, objectifs `runner` / `strength` / `endurance` / `power`, niveau 1–3, 20 à 75 min). Chaque zone a
   sa suite de mouvements (`_ZONE_SLOTS`) ; chaque case reçoit le meilleur exercice du catalogue (`allowed` : niveau, matériel, « à éviter », articulations
   gênées, pas de sauts au niveau 1 ; `_score` : niveau, favoris, récents, objectif, équilibre des muscles, graine). Doses par objectif (`dose_for`),
   durée tenue par `strength_minutes` (repos de 75 s de la séance guidée), gainage choisi au fil de la séance puis rangé à la fin. Gênes du Ressenti des
   3 derniers jours → articulations (`sore_joints_from_areas`). `api/strength_generator.py` : `POST /api/coach/strength/generate` (`previous` + `seed` =
   « Autre version »), `/alternatives` (même mouvement), `/schedule` (séance en plus `type="strength"`, exercices dans
   `prescription.work_structure.description`, relus par `/guidance` donc séance guidée depuis sa page ; hors charge). Écran `library/builder/`
   (`StrengthBuilderButton` sous les onglets de la Bibliothèque, demande gardée sur l'appareil, `builderRules.ts`). Suite : « La composer moi-même »
   et « Mes séances » (3), renfo du programme par le générateur (4).
231. ✅ Composer et garder ses séances de renfo (version 1.111.0, lot 3 de la refonte du renfo) : « Créer une séance de renfo » propose « Demander au coach »
   (générateur du point 230) ou « La composer moi-même » (`library/builder/ComposeForm.tsx` : nom, `ExercisePicker` dans le catalogue, séries − / +,
   répétitions libres « 12 », « 30 s », « 10 par jambe », ordre par flèches ; durée estimée comme `strength_minutes`). « Garder » range la séance dans
   « Mes séances » (table `saved_strength_sessions`, 50 au plus, exercices du catalogue seulement, `MySessions.tsx` : relancer, modifier, ajouter au Plan,
   supprimer). Une séance à la carte terminée en séance guidée (`onDone` de `GuidedStrength`, une fois, échauffement exclu) est notée (table
   `strength_logs`, `POST /api/coach/strength/done`) ; ces exercices et ceux du renfo du Plan fait sur 21 jours sont moins proposés par le générateur
   (`services/strength_sessions.recent_exercise_names`). Migration `d8f0a2b4c6e9` ; routes `GET/POST /api/coach/strength/mine`,
   `PUT/DELETE /api/coach/strength/mine/{saved_id}`. **Hors charge, hors programme.** Suite : renfo du programme par le générateur (4).
232. ✅ Renfo du programme par le générateur (version 1.112.0, lot 4 de la refonte du renfo) : `build_strength_exercises` appelle d'abord
   `_generated_exercises` (`prescription/strength.py`) ; les séances fixes ne restent qu'en secours (pas de contexte : saisons de référence, tests).
   Contexte `StrengthContext` (`VariantPreferences.strength`, posé par `load_variant_preferences` via `strength_sessions.strength_context`) : matériel du
   profil, exercices récents (séances à la carte et renfo du Plan faits sur 21 jours, **renfo du Plan prévu sur 14 jours même pas fait** :
   `planned_exercise_names`), exercices maîtrisés (faits 2 fois en 6 semaines → version `harder`, permise un niveau au-dessus), gênes du Ressenti
   (3 jours), niveau (séances de renfo faites sur 10 semaines : < 4 = 1, < 12 = 2, sinon 3), course principale qui descend (≥ 20 m D+/km →
   `prefer_tags` excentrique / trail). Objectif selon la phase (`_GOAL_BY_LEVEL` : général, force, explosivité des jambes en spécifique, entretien
   sans sauts ni progression), zones selon le stimulus (`core_session_focus` pour le tronc), 5 exercices au plus, graine = semaine de la phase.
   Générateur dès 15 min (`MIN_MINUTES`, plancher du renfo du programme). **Bogue corrigé** : `variant_preferences or VariantPreferences()`
   (`generation/service.py`, `session_swap.py`) jetait les préférences d'un athlète sans favori ni « à éviter » (`__bool__` faux) : séances
   réellement faites, vitesse des sorties longues et contexte du renfo n'étaient pas lus pour lui. Toujours `is not None`.
233. ✅ Matériel de renfo dans Matériel et Budget, recherche dans le menu (version 1.113.0, demandes de l'athlète) : catégories de renfo du
   catalogue du matériel (`STRENGTH_GEAR` et `STRENGTH_CATEGORIES` de `equipment/gear_catalog.py` : élastique, haltères, kettlebell, barre de traction,
   abonnement salle de sport, tapis de sol). **Le matériel du coach = les objets de renfo en service** (`services/strength_equipment.py` : `owned`,
   `set_owned`) : « Ton matériel » de la Bibliothèque crée l'objet dans Matériel (ou remet en service l'ancien), décocher le range (ses dépenses restent) ;
   `athlete_profiles.strength_equipment` n'est plus lu, recopié en objets par la migration de données `e0a2c4e6f8b1`. Groupe « Renfo » de Matériel
   (`Usage` `strength`), catégorie « Renfo » du Budget (`gear_budget_category`, `BudgetPanel`). Menu latéral PC : « Rechercher » (`SEARCH_ITEM`, ouvre la
   recherche) remplace « Documentation », toujours dans le panneau du profil ; bouton « Rechercher » d'Aujourd'hui retiré.
234. ✅ Rotation des exercices de renfo (version 1.114.0, demande de l'athlète : « renfo jambes 30 min, toujours les mêmes exercices ») : « Créer ma
   séance » envoyait toujours la graine 0, donc la même séance. Graine neuve à chaque demande (`freshSeed`) et exercices de **la dernière séance
   proposée sur l'appareil** envoyés comme `previous` (`rememberProposed`, `recentlyProposed`, `opencoach.strength.proposed` ; une seule séance : avec
   trois, tout devenait « déjà vu » et la rotation s'essoufflait, mesuré). Générateur : un exercice récent perd 8 points (`RECENT_PENALTY`, contre 3) et ne
   revient que sans autre choix pour son mouvement ; tirage 0 à 3. Cinq exercices de jambes sans matériel (squat pulsé, good morning, pont fessier tenu,
   ruade à quatre pattes, mollets sur une jambe) avec fiche, souffle, règle de muscles et dessin vérifié à l'œil. `tests/test_exercise_drawings.py` lit
   aussi le catalogue : tout exercice du catalogue a son dessin. Mesure (jambes 30 min, coureur) : 0 % d'exercices communs d'une séance à la suivante au
   niveau 2, 33 % au niveau 1 (une seule charnière de hanche et un seul exercice de mollets sans matériel à ce niveau).
235. ✅ Page Renfo (version 1.115.0, demande de l'athlète : « une page renfo/muscu du coureur, différente de la bibliothèque ») : `/strength`
   (`modules/strength/StrengthPage.tsx`, groupe Préparer du menu, avant Bibliothèque). Carte nuit (séances du mois, 30 jours, dernière, barres des
   8 semaines, « Créer une séance » = `StrengthBuilderPanel`), « À venir » (renfo prévu au Plan sur 14 jours, ouvre la séance), « Historique » sur un an
   par mois (renfo du Plan fait : « Programme » ou « En plus » ; séances à la carte terminées en guidé : « À la carte ») avec détail en `PagePanel`
   (muscles, exercices, refaire en guidé, garder, ouvrir la séance), « Tes muscles » sur 30 jours (`MuscleMap`, règles pures `strengthPage.ts`),
   « Mes séances » (`SavedDetail` de la Bibliothèque). Serveur : `services/strength_page.py` (lecture seule), `GET /api/coach/strength/overview`
   (exercices complétés par leur fiche et l'échauffement). La musculation et le HIIT de la Bibliothèque terminés en guidé sont maintenant notés
   (`logDone` dans `RoutineButtons.tsx`). Hors charge, hors programme, comme avant.
236. ✅ Renfo en circuit (version 1.116.0, demande de l'athlète : « faire les 5 exercices, puis recommencer les 5, pas les 3 séries du même
   d'un coup ; 10/15 s pour changer de mouvement, une pause à la fin des 5 ; transitions et pauses bien marquées, en gris clair ») : `STRENGTH_PACE`
   (`guidedSteps.ts`) = circuit, `TRANSITION_SECONDS` 15 entre deux exercices, `ROUND_REST_SECONDS` 90 entre deux tours, comme les applications de
   circuit (transition courte + vraie pause après chaque tour). Renfo du Plan, séances créées ou gardées, musculation : même déroulé ; HIIT inchangé.
   Écran : « Tour 2 sur 3 · exercice 3 sur 5 », barre groupée par tour, écrans « Transition » et « Pause entre les tours » sur fond gris
   (`--oc-surface-muted`), exercice suivant expliqué pendant la transition, « Passer l'exercice » va à l'exercice suivant du tour (`nextExercise(…,
   circuit)` : il terminait la séance au dernier exercice d'un tour, HIIT compris). Reprise : clé `opencoach.guided-strength.v2`. Durée
   (`strength_minutes`, `estimateMinutes`) calculée sur le circuit : mise en route + efforts + transitions + pauses, plus 75 s par série
   (séances plus courtes à contenu égal ; musculation ≈ 20 min).
237. ✅ Plus d'exercices de renfo (version 1.117.0, demande de l'athlète : « d'autres modèles et solutions pour progresser, élastique, chaise, pack d'eau ») :
   25 exercices ajoutés au catalogue (14 pour les jambes : assis-debout sur chaise, squat élastique, squat bulgare, pistol assisté, reverse Nordic, squat cosaque,
   fente avec montée de genou, fente isométrique, leg curl glissé, pont fessier élastique, abduction couchée, coquillage, marche latérale, mollets assis lestés ;
   haut du corps et tronc : développé et écartés à l'élastique, tractions négatives et tractions, face pull, pompes piquées, position creuse, gainage latéral sur
   les genoux, crunch vélo, nage au sol), chacun relié par `easier` / `harder` pour une échelle de progression. « Step-up chargé » demande une charge
   (charge maison : voir le point 238, l'objet « Charge maison » du Matériel a été retiré en 1.118.0).
   Fiches, souffle, règles de `muscleMap.ts` et dessins vérifiés à l'œil. Sources : Fleet Feet, Marathon Handbook, Runner's World.
238. ✅ Charge maison, ressenti et matériel depuis Renfo (version 1.118.0, demandes de l'athlète : « charge maison dans le matériel, ça veut rien dire »).
   **Charge maison** : plus un objet (retiré du catalogue du matériel et de « Ton matériel », `OWNABLE_EQUIPMENT`) ; un exercice chargé (`home` dans son
   matériel) est toujours faisable et, sans haltères ni kettlebell ni salle, sa dose porte la charge (`Exercise.home_load`, `HOME_LOADS` : « 10 · avec un pack
   de 6 bouteilles d'eau contre la poitrine ») ; « Remplacer » propose d'abord sa version sans charge (`BODYWEIGHT_SWAPS`, dans `alternatives`). Doses
   jusqu'à 100 caractères. **Ressenti de fin de séance** (`StrengthFeeling.tsx`, fin d'une séance guidée de renfo, pas souplesse ni HIIT) : « Trop facile /
   Juste bien / Trop dur », table `strength_feelings` (migration `f2c4e6a8b0d3`, un ressenti par séance et par jour), `POST /api/coach/strength/feeling` ;
   le dernier ressenti de moins de 28 jours (`feeling_adjustment`) règle la séance suivante, programme et séances créées : trop facile = exercices de cette
   séance en version plus dure (`mastered`) et +2 répétitions / +10 s, trop dur = versions plus faciles (`eased`, `_eased`) et −2 / −10 s (`effort`).
   **Page Renfo** : carte « Ton matériel » (`strength/StrengthGear.tsx`) avec « Ajouter du matériel » (type, nom, prix, date) : `createGear`, ou avec un prix
   `createBudgetEntry` + `new_item` (objet du Matériel et dépense en un appel). **Poids et résistance** : `athlete_gear.load_kg` (haltères, kettlebell) et
   `band_level` (élastique : light, medium, strong, extra ; migration `a4d6f8b0c2e5`), saisis dans Matériel (`LoadFields.tsx`, `strengthLoad.ts`) et la page
   Renfo ; un `PUT` qui ne les envoie pas les garde. `strength_equipment.loads` → `LoadItem` (`StrengthContext.loads`, `GenerationRequest.loads`) ;
   `chosen_load` (générateur) écrit la charge à prendre dans la dose (« 6 · avec les haltères de 12,5 kg ») : force la plus lourde, endurance la plus
   légère, coureur entre les deux, +1 cran pour les jambes, −1 pour bras et épaules, ±1 selon le dernier ressenti.
239. ✅ Audit du renfo et fiche des exercices (version 1.119.0, demandes de l'athlète). **Œil sur chaque exercice** d'une séance de renfo
   (`library/exercises/ExercisePeek.tsx` : `ExercisePeekButton`, catalogue, matériel et préférences chargés au premier toucher puis gardés ;
   `inline` = le nom devient le bouton, pour une ligne déjà chargée de boutons) : séance créée et remplacements, composition et choix d'un
   exercice, « Mes séances », historique de la page Renfo ; même fiche `ExerciseSheet` que la Bibliothèque. **Ressenti** : les versions plus dures
   ou plus faciles des exercices jugés (`feeling_targets`) reçoivent un bonus (`FEELING_BONUS`, sinon la pénalité « déjà fait » les écartait), la
   version plus dure est permise un niveau au-dessus ; un exercice change **soit** de version, **soit** de répétitions et de charge, jamais les deux ;
   « trop dur » favorise les exercices simples. Poids et résistance gardés seulement pour leur catégorie (`strength_load_fields` de
   `gear_catalog.py`, appelé à la création, à la modification et par Budget `new_item`).
240. ✅ Dessins animés revus et écrans du renfo retouchés (version 1.120.0, demandes de l'athlète). `figure.ts` : accélération en
   « smootherstep », arrêt plus long sur la position d'effort (`HOLD_EFFORT`), `figureShapes(…, { breath })` (le buste respire sur une
   position tenue), ombre qui reste sous les pieds en l'air, plus petite et plus claire. `ExerciseDrawing.tsx` : halo doux derrière le
   personnage (dégradé, `useId`), fantôme de la position d'effort qui s'efface en approchant, halo de la zone qui travaille, flèche qui se
   trace pendant le geste (`pathLength`), animation suspendue hors de l'écran (`IntersectionObserver`). Tractions et tractions négatives
   redessinées (suspendu, pieds décollés, menton au-dessus de la barre). Autres noms des exercices (`ALIASES` de `catalog.py`, champ
   `aliases` de `/api/coach/exercises`, lus par `filterExercises`) : « fente bulgare » trouve le squat bulgare, « pull-up » les tractions.
   Page Renfo : un objet touché s'ouvre pour changer nom, poids ou résistance, ou le ranger (`EditGearPanel`, envoie tous les champs pour
   ne rien effacer), « Poids ? » / « Résistance ? » si la valeur manque ; dessins plus grands en séance guidée ; Matériel ne répète plus
   la catégorie quand le nom la reprend.
241. ✅ Bulles qui se mettent à jour et menu mobile (version 1.121.0, demandes de l'athlète). **Ouvrir une liste marque ses notifications lues**
   (`services/notification_seen.py` `mark_seen`, par adresse de la notification) : « Tes messages » (`GET /api/feedback`), Administration → Messages
   (`GET /api/admin/feedback`) et Invitations (`GET /api/admin/invitations`). Un admin qui écrit lui-même un message est aussi prévenu. Écran :
   `core/events/badges.ts` (`thenRefreshBadges`, `ADMIN_COUNTS_EVENT`, `NOTIFICATIONS_EVENT`) relit les pastilles de l'Administration et la bulle de
   l'avatar après chaque lecture ou action (messages, invitations, journal) ; badge « Auj. » du Plan relu sur `TRAINING_SESSION_UPDATED_EVENT`, « À noter »
   du Ressenti sur `CHECKIN_SYNCED_EVENT`. **Toute action qui change un compteur passe par `thenRefreshBadges`.** Une notification push reçue fait relire la bulle de l'avatar et les compteurs de l'Administration à la page ouverte (message `opencoach:push` du service worker, écouté par `useNotificationFeed` ; 1.136.2). Volet « Plus » : tuiles de trois par ligne,
   icône au-dessus du nom (`MenuTile`), sans défilement sur un téléphone ; avatar de l'en-tête à 40 px centré comme la loupe et CoachIA. Bibliothèque :
   création de séances de renfo et « Mes séances » retirées (doublon de la page Renfo), lien vers la page Renfo (`StrengthPageLink`).
242. ✅ « Cette semaine » sur la page Renfo (version 1.122.0, demande de l'athlète) : remplace « À venir ». `services/strength_page._week` (renfo du
   lundi au dimanche, prévu, fait, pas fait ; séances à la carte terminées en guidé ; annulées écartées), `week` de `/api/coach/strength/overview`
   avec la sortie associée (`_activity_item` : nom, durée en mouvement, FC moyenne, calories ; jamais d'association automatique). Écran
   `strength/StrengthWeek.tsx`, règles pures `weekItems.ts` (« À faire », « Aujourd'hui », « Faite », « Pas faite » ; résumé = séries de la séance
   guidée gardées sur l'appareil, sinon toutes les séries prévues, durée de la montre), « Partager l'image » (`ShareSummaryButton`).
243. ✅ Retouches (version 1.122.1, demandes de l'athlète) : volet « Plus » sur une grille de 6, lignes toujours pleines (`sheetSpans` de `menu.ts` :
   tuiles de 2 ou de 3 colonnes, larges en haut du premier groupe et en bas des autres ; Renfo après Courses), **seules les alertes** y gardent un
   point orange sans chiffre (plus de « J-42 »), page floutée derrière un volet du bas, en-tête du volet avec trait et croix dans un rond.
   Bibliothèque, onglet Séances : la recherche montre aussi les exercices du catalogue (noms et autres noms). « Proposer un parcours » : les
   chiffres de la séance remplacent toujours ceux de la fois d'avant (une recherche déjà lancée pour cette séance est gardée).
244. ✅ Audit du 2026-12-27 (version 1.122.2) : code mort (serveur : `exercise_for` ; écran : deux types jamais utilisés), règles de bugs de ruff
   (B023, B905, PLW2901 : faux positifs, `zip` de paires voulus), dates de l'écran (toutes calées à midi), journal vide, routes récentes < 30 ms.
   Corrigé : l'état des comptes reliés restait une minute après avoir relié ou débranché une montre (`forgetWatchLinks` jamais appelé) :
   `core/integrations/linksChanged.ts` (`WATCH_LINKS_CHANGED_EVENT`, émis par l'enregistrement COROS / Intervals.icu et la fin de la connexion
   COROS, `useWatchLinks` relit tout de suite). Recherche globale : catégorie « Exercices » (catalogue + `ALIASES`, adresse
   `/library?view=exercises&exercise=…` qui ouvre la fiche).
245. ✅ Durée des séances sur la montre (version 1.122.3, sortie longue de 1 h 40 affichée 2 h sur la montre) : le bloc principal d'une séance
   continue recevait **la distance de toute la séance** (16 km) comme cible COROS, échauffement et retour au calme s'y ajoutaient.
   `_main_share_of_session_distance` (`integrations/coros/workout_mapper.py`) : distance entière seulement pour une séance d'un seul bloc ;
   sinon course à pied = durée du bloc, trail (COROS impose une distance) = part au prorata du temps, arrondie à 100 m. Les distances
   explicites du bloc restent prioritaires. Rappel : les heures en base sont en UTC.
246. ✅ Séance déplacée et COROS (version 1.122.4, séance déplacée de jeudi à samedi restée au jeudi sur la montre) : **COROS ne sait ni déplacer
   ni supprimer une séance planifiée** (« Moving or removing a scheduled workout is not supported », lu dans `list_tools()` le 2026-12-27) ;
   `updateScheduledWorkout` ne change jamais la date, il répondait « OK » et OpenCoach croyait la séance déplacée. Désormais
   (`push_training_session_to_coros`) : même `idInPlan` retrouvé au nouveau jour (déplacée par l'athlète dans l'appli, l'identifiant
   survit, vérifié) = mise à jour ; sinon `createScheduledWorkout` au nouveau jour, nouvel identifiant, `remove_from_watch` dans la réponse,
   message et notification (`_ask_to_remove_old_copy`, type `sync_errors`) « supprime l'ancienne du … dans l'application COROS » (choix de
   l'athlète). Une séance dont la date COROS diffère n'est jamais « déjà à jour ». `watch_remove` dans `POST .../change`, `SessionChanger`.247. ✅ Audit « réalité » des synchros (version 1.123.0, demande de l'athlète : comparer OpenCoach à la vraie montre, lecture seule). Calendrier COROS et
   Intervals.icu comparés au Plan, sorties COROS à la base, notifications réellement parties. **Ta montre et ton plan** : le rappel de 20 h relit ensuite
   `queryTrainingSchedule` des 7 prochains jours (`integrations/coros/schedule.py` lit le rapport texte, règles pures `coaching/watch_calendar.py` :
   mauvais jour, séance disparue, durée à 15 min et 15 % près, séance annulée encore sur la montre, ancienne copie de même nom ; une séance pas encore
   notée comme envoyée n'est jamais signalée), `services/watch_calendar_check.py` prévient une fois par ensemble d'écarts (empreinte dans
   `config["watch_calendar_check"]` de la connexion COROS, oubliée quand tout est réglé ; type `sync_errors`). **Pour un audit :
   `python -m opencoach.commands.check_watch_calendar`** (lecture seule, rien d'envoyé). **Nom des sorties COROS** : COROS range le titre (nom de la
   séance faite ou donné dans l'appli) sous « Location » de `querySportRecords`, son « name » n'est que le sport ; `_activity_title` du mapper lit le
   titre d'abord, les 177 sorties existantes sont renommées à la synchro suivante depuis les relevés gardés (sauf nom choisi par l'athlète).
   `querySportRecords` rend 20 sorties par défaut (`limit`) : la synchro en demande 100 par fenêtre de 7 jours. Alerte « Données de la nuit absentes » :
   l'app COROS n'est citée que si COROS est relié (`providers`), et renvoie vers Forme.
248. ✅ Dessins d'exercices plus réels (version 1.124.0, demande de l'athlète). `figure.ts` : membres pleins effilés (`limb` : cuisse, mollet et biceps
   renflés, bouts arrondis tracés en segments, chemins en M, L, Q seulement), mains, baskets dessinées, buste bombé de profil et en V de face, bassin
   (`pelvis`) qui relie les jambes ; `Shape.shadow` distingue l'ombre des formes pleines du corps. Mouvement (`blend`) : main relative à l'épaule qui
   tourne autour (`arc`, `turnOf` : par l'avant pour un grand geste de profil, même sens pour deux bras qui font le même geste, sens opposés pour un
   balancier), pied posé qui se soulève en avançant (`step`), tête en léger retard, descente plus lente que la remontée (`DOWN`, `UP` de `motionAt`,
   qui reçoit le dessin). Le test du cadre vérifie le contour entier (une seule vérification à la fin, sinon trop lent). Coude posé au sol des
   exercices couchés sur le côté rectifié. README : encart d'invitation à essayer le serveur.
249. ✅ Page GitHub et documentation (version 1.124.1, demande de l'athlète) : README réécrit (tableau complet des possibilités, CoachIA facultatif,
   plusieurs athlètes, administration, « Sous le capot »), notice d'installation complétée (invitations, surveillance, e-mail, confidentialité,
   copies chiffrées, exercice de restauration), feuille de route remise à jour. Captures `docs/captures/` refaites dans un bac à sable (base vide,
   `OPENCOACH_HOME` dans le bloc-notes, faux Intervals.icu sur un autre port, athlète et courses fictifs, tracé BRouter local) : téléphone 390 px,
   PC 1280 px, messages à l'écran masqués et carte du test retirée par `localStorage` ; cartes en résolution réduite (Navigation < 1,5 Mo).
   Tractions et tractions négatives dessinées de face (`PULL_UP_HANG`, `PULL_UP_TOP`, zones `LATS` dans `drawings.ts`), demande de l'athlète.

250. ✅ Bouton « Remonter » et CoachIA dans le menu (version 1.125.0, demandes de l'athlète) : `components/ui/BackToTop.tsx` (règle `backToTop.ts` :
   visible au-delà de 1,2 écran défilé), monté une fois dans `App.tsx`, au-dessus de la barre d'onglets sur téléphone, en bas à droite sur PC.
   CoachIA : entrée `COACH_IA_ITEM` au-dessus de « Rechercher » dans le menu du PC (avec `--ia` seulement), bouton flottant retiré ; la bulle de
   l'en-tête du téléphone reste. Bande claire en bas de Forme sous un panneau : le voile fixe d'un `SidePanel` posé dans la page mesurait 24 px de
   moins que l'écran ; **`SidePanel` est rendu par un portail sur `document.body`** (`createPortal`), indépendant de la page qui l'ouvre.

251. ✅ Pastilles des sous-menus sur l'avatar (version 1.125.1, demande de l'athlète) : compteurs de l'Administration (messages, demandes d'invitation,
   journal) partagés par `core/admin/useAdminCounts.ts` (relus sur `ADMIN_COUNTS_EVENT`, au retour sur l'app, toutes les 10 min) entre la page
   Administration, le lien « Administration » du panneau du profil (pastille rouge) et la bulle de l'avatar (`avatarCount` = le plus grand des
   notifications non lues et de ce qui attend l'admin : un message à lire est souvent aussi une notification, pas compté deux fois). **Toute pastille
   rangée dans un sous-menu doit remonter sur l'avatar.** Journal : la collecte santé du matin signalait 9 fois « cookie de session Intervals.icu non
   configuré » pour un compte Intervals sans cookie ; la relance des partenaires est facultative (l'import se fait quand même), plus signalée.

252. ✅ Accessibilité et menu à groupes (version 1.126.0). Audit de l'interface : **panneaux latéraux** (`SidePanel`) : focus placé dans le panneau à
   l'ouverture et rendu au bouton qui l'a ouvert, Tab gardé dans le panneau du dessus (règles dans `components/ui/panelFocus.ts`), messages à l'écran
   compris (`data-toast-region` de `ToastProvider`, joignables au Tab et lus : plus d'`aria-modal`) ; un panneau dont le contenu place lui-même le
   focus le dit (`focusesItself`, recherche). Lien « Aller au contenu » au premier Tab (vers `#contenu`, l'enveloppe de la page dans `App.tsx`, pas de
   `<main>` ajouté). Jeton `--oc-accent-solid` (`#2e5bff`, survol `#1f47e6`, en valeur fixe : le sombre redéfinit `--oc-brand-500`) pour le fond des
   boutons pleins à texte blanc (5,2:1 en clair et en sombre) ; `--oc-accent` reste celui des textes et liens. `--oc-muted-soft` `#636c75` (4,7:1 sur le
   fond de page). Bulle de la photo et pastille Administration en orange du menu. **Menu latéral PC** : Préparer, Suivre et Gérer (icône dans
   `MenuGroup.shape`) s'ouvrent au clic, un seul à la fois, celui de la page en cours ouvert d'office (`SidebarFolder`), point orange sur un groupe fermé
   qui contient une alerte ; replié, l'icône du groupe ouvre au clic une bulle de ses pages (Échap ou clic ailleurs la ferme). Exception à « rien ne se
   déplie » ajoutée aux Règles de travail. Téléphone inchangé.

253. ✅ Objectif sans course, lot 1 (version 1.127.0, demande de l'athlète : un nouveau doit avoir un plan même sans course). Six objectifs prévus
   (`planning/training_goal.py`, `GOALS` : Garder la forme, Gagner en vitesse, Remise en forme, Reprendre le sport, Partir de zéro avec alternance
   marche-course, Préparer un 5 km / 10 km), **seuls les deux premiers actifs** (`available`), les autres « Bientôt » (lots 2 et 3). Colonnes
   `athlete_profiles.training_goal`, `training_goal_previous`, `training_goal_started_on` (migration `b9d1f3a5c7e2`) : un changement vaut le lundi suivant
   (`goal_for_week` lit l'objectif d'avant jusque-là), le tout premier choix tout de suite ; bloc de durée fixe, la suite est proposée, jamais lancée.
   `services/training_goal.py`, `GET/PUT /api/profile/goal`. Moteur : l'objectif passe par `WeeklyPlanningContextBuilder.training_goal_provider` →
   `CurrentWeekCoachingInput.training_goal` → `CoachingTrajectoryInput` ; une course principale (ou une course de préparation proche, `race_phase`)
   passe toujours devant. « Gagner en vitesse » (mode entretien, phase base) : seuil ajouté à la VMA (`speed_goal_requirement`) et deux séances de
   qualité dès que la semaine n'est pas allégée (`_maintenance_quality_limit(speed_goal=True)`, seuil 0,9 au lieu de 1,04). Saisons de référence
   `sans-course-maintain` et `sans-course-speed` (avec 4 séances par semaine, le renfo saute les semaines à deux qualités : voulu pour l'instant).
   Écran : carte `training/Goal/GoalCard.tsx` dans le Plan (semaine en cours, cachée s'il y a une course principale), tuiles `GoalOptions`, étape
   « Ton objectif » du premier réglage (`SETUP_STEPS` : « J'ai une course » crée la course principale, sinon un objectif).

254. ✅ Objectif sans course, lot 2 (version 1.128.0) : « Préparer un 5 km / 10 km » actifs. Le choix crée un **chrono en solo** = course principale
   de rôle `time_trial` (`races.race_role`, aucune migration ; `TIME_TRIAL_ROLE` dans `planning/training_goal.py`), « Chrono 5 km », dimanche de la
   dernière semaine du bloc (`time_trial_date`) ou date choisie (3 semaines à 6 mois), jamais dans le passé quand il est reprogrammé. Le moteur le
   prépare comme une course ; changer d'objectif retire le chrono prévu ; une vraie course principale refuse le choix. Chrono couru : VMA estimée par
   `vma_from_race` (`chrono_result`), appliquée **au toucher** (`POST /api/profile/goal/chrono-vma`, mesure `source="field_test"`, protocole
   « Chrono 5 km », une fois). `GET /api/profile/goal` donne `time_trial`, `time_trial_missing`, `chrono` ; le PUT accepte `date` et refait la semaine
   seulement si le bloc commence cette semaine. **Courses de 10 km ou moins** (`SHORT_RACE_MAX_KM`) : affûtage d'une semaine
   (`phase_policies_for` → `SHORT_RACE_PHASE_POLICIES`, passé à `allocate_coaching_phases` par la trajectoire et `coaching.py`) et VMA au lieu du
   seuil en spécifique (`contextual_prescription.py`). Tests de terrain : le chrono sert de test ; « Gagner en vitesse » propose un demi-Cooper dans
   ses deux dernières semaines sans attendre une semaine allégée (`GoalTest`, `_goal_test`), sauf demi-Cooper déjà fait dans le bloc. Les objectifs
   de reprise (lot 3) ne proposeront pas de test au démarrage. Écran : carte `GoalCard` (chrono à venir, temps et VMA, « Mettre à jour ma VMA »,
   date dans le panneau), `RaceDetails/TimeTrialCard.tsx` (comment courir le chrono), étiquette « Chrono en solo » de `RaceHero`, le rôle survit à
   « Modifier ». Saison de référence `chrono-5km`.

255. ✅ Objectif sans course, lot 3 (version 1.129.0) : les six objectifs sont actifs. « Reprendre le sport », « Remise en forme » et « Partir
   de zéro » (`GENTLE_GOALS`) mettent la semaine en phase **fondation** (endurance facile + renfo, aucune séance dure ; remise en forme : 4 semaines,
   puis base) dans `coaching.py` (`gentle_foundation`), seulement sans course. Semaine du bloc lue par `goal_week_for_planning`
   (`training_goal_week_provider` → `CurrentWeekCoachingInput.training_goal_week`). `_apply_gentle_goal` (`trajectory/service.py`) réduit le volume
   (`gentle_volume_factor` : reprise 50 → 100 % en 6 semaines, remise en forme 85 → 100 %, zéro 60 %), raccourcit les footings de la reprise
   (20 min à `restart_easy_max_minutes`), et pour « Partir de zéro » garde trois sorties réparties et pose `envelope.run_walk_week`.
   **Marche-course** (`planning/sessions/run_walk.py`, `PLAN` : 8 × (1′ + 2′) … 2 × (15′ + 1′), puis 30 min continues) : le générateur
   (`_run_walk_session`) remplace chaque sortie facile ou longue par la séance de la semaine, structure `intervals` (course = travail en endurance
   facile, marche = récupération au ressenti RPE 1–2). Sur COROS, une récupération au ressenti part **sans cible** (`_rpe_only`), Intervals.icu
   reçoit « 2m recovery ». Aucun test de terrain pendant ces blocs (`_gentle_block`). Saisons de référence `sans-course-fitness`,
   `sans-course-restart`, `sans-course-zero`. 1.129.1 : « Changer la séance » ne propose rien pour une marche-course (`is_run_walk`) ;
   l'objectif d'avant, encore valable jusqu'au lundi, est lu comme un bloc avancé (`FINISHED_BLOCK_WEEK`), plus comme une 1re semaine à 50 %.

256. ✅ Audit « coach pro » (version 1.129.2, 2026-12-27, appuyé sur Nielsen BJSM 2025 et la critique d'Impellizzeri). **Plafond par sortie** :
   aucune sortie à pied prévue (sortie longue comprise) ne dépasse la plus longue des 30 derniers jours, courses comprises, de plus de **15 %**
   (choix de l'athlète, 10 % dans l'étude ; +5 min au moins) : `longest_run_30_days_minutes` (`planning/history/metrics.py`), `_apply_run_spike_cap`
   en dernier dans `build_current_week_coaching`. Le plafond 1,3 × la moyenne de 4 semaines reste, la carte « Rythme de la charge » est présentée comme
   un repère, plus comme une « zone sûre ». **Reprise, remise en forme, partir de zéro** : la semaine du bloc = 1 + semaines faites (au moins deux jours
   de course, `_weeks_done` de `services/training_goal.py`), jamais plus que le calendrier : une semaine ratée est refaite. Restent à faire (accord
   de l'athlète à demander) : renfo deux fois par semaine, allure objectif sur route, récupération selon l'âge.

257. ✅ Renfo en option et souplesse avec équilibre (version 1.130.0, lot B de l'audit, demandes de l'athlète : « 1 séance de renfo et une en option,
   2 fixes c'est beaucoup pour un débutant », « une séance d'étirement avec de la proprioception facile »). Le programme garde **une** séance de renfo ;
   `coaching/optional_strength.py` (règles pures) propose une seconde séance de 20 min dans la semaine en cours : seulement si le programme a un renfo,
   pas de course dans la semaine, au moins 2 jours du renfo du programme, ni le jour ni la veille d'une séance dure ou d'une sortie longue, jour sans
   séance d'abord ; haut du corps + tronc si le renfo du programme est `strength_lower_body`, sinon jambes. `services/optional_strength.py`,
   `GET/POST /api/coach/strength/optional` (le POST génère avec le générateur et pose une séance en plus, `prescription.optional_strength`, 409 si
   plus rien à proposer). Carte `strength/OptionalStrengthCard.tsx` dans le Plan (semaine en cours) et la page Renfo, « Pas cette semaine » gardé sur
   l'appareil. Deux renfos fixes essayés puis retirés (ils tombaient le même jour). Souplesse : routine `balance` « Souplesse et équilibre »
   (`coaching/mobility.py` : mollets, ischios, hanche + `BALANCE`, `TOE_RAISE`, `TIGHTROPE`, déplacés de `proprioception.py` qui les importe), présente
   chaque semaine dans `_ROTATION`.

258. ✅ Allure objectif sur route (version 1.131.0, fin du lot B de l'audit) : `planning/sessions/race_pace.py` (règles pures : course de plus de 10 km
   jusqu'au marathon, moins de 10 m D+/km, temps visé sinon `expected_minutes` ; blocs 3 × 8 → 3 × 12 min pour un semi, 2 × 15 → 3 × 20 min au-delà de
   30 km, récupération en trottinant, raccourcis pour tenir dans le temps donné ; allure = centre en % de VMA, resserré à ±5 s/km par le moteur).
   `_race_pace_slots` (`trajectory/service.py`, fin de `_apply_race_readiness`) : en spécifique, semaine de charge, la séance de seuil devient
   `race_specific` en course à pied (chaque semaine avec deux qualités, une semaine sur deux avec une seule) ; l'allure passe par
   `TrainingWeekEnvelope.race_pace_seconds_per_km` / `race_distance_km` → `SessionGenerationRequest` → `_race_pace_structure`, `_race_pace_policy`,
   titre « Allure semi » / « Allure marathon ». `race_specific` ajouté à `PACE_GUIDED_SESSION_TYPES` (montre guidée à l'allure, débrief répétition par
   répétition, allure allégée à la chaleur). Sans allure (trail), la séance spécifique reste au ressenti. Saison de référence route : seuil → Allure semi.

259. ✅ 72 h entre deux séances dures après 50 ans (version 1.132.0, lot C de l'audit) : `planning/weekly/masters_spacing.py` (règles pures :
   `age_on` d'après `identity.birth_date`, `MASTERS_AGE = 50`, `HARD_GAP_DAYS = 3` entre deux séances de catégorie QUALITY, aucune la veille ni
   le lendemain d'une sortie longue ; séances clés placées d'abord ; une séance trop proche est échangée avec un footing bien placé, sinon posée un jour
   libre, sinon passée au seuil 1 `AEROBIC_ENDURANCE`, qui ne compte pas comme dur). `CurrentWeekCoachingInput.athlete_age` (rempli par
   `generation/context.py`), `_space_masters_hard_sessions` juste après `_protect_long_run_eve`. Volume inchangé. Saison de référence
   `trail-42km-masters` (même saison, née en 1970). « Déplacer, inverser ou annuler » (1.132.2, mode plan seulement, demande de l'athlète : **signaler,
   jamais retirer**) : `build_plan_options(…, masters=)` → `_score_day` avertit et retire 15 points quand une autre séance dure est à 2 jours
   (`HARD_GAP_DAYS - 1` ; la veille et le lendemain sont déjà signalés), l'âge lu par `services/session_change.py`.
   1.132.1 (relecture) : `race_specific` n'est guidé à l'allure que s'il a une cible `vma_percent` (`pace_guided` de `watch_guidance.py`, utilisé
   par le repère d'étape de la page et l'envoi COROS) : en trail, la séance spécifique affichait « allure » sans en avoir. 142 routes de lecture
   appelées sur copie : aucune erreur.

260. ✅ Audit du 2026-12-27 au soir (version 1.132.3) : 142 routes de lecture (aucune 500, aucune lente à chaud) et 31 pages
   (360 px clair, 390 px sombre, 1280 px) sans débordement ni erreur, Journal vide, 6 tâches à l'heure. Code mort : `poseAt`
   (écran) et la dépendance `class-variance-authority` retirés ; côté serveur, rien (les fonctions signalées servent aux scripts
   ou aux tests ; les arguments inutilisés de `personal_advice` & co sont des signatures communes, voulues). **La recherche
   (`SearchHost`) charge son panneau à la première ouverture** : elle importait toute la Documentation dans le fichier principal
   (617 → 415 Ko, 192 → 126 Ko compressés) ; ne pas réimporter `help/content` depuis un composant monté par `App.tsx`.
   « Tes passages » : traces des autres sorties gardées en mémoire (`_TRACK_CACHE` de `services/route_passages.py`, 120 au plus,
   empreinte = taille de chaque flux, `clear_track_cache` dans `conftest.py`) : ~200 → 40–110 ms à chaud.

261. ✅ Suite de l'audit (version 1.132.4) : `normalize_stream_number` (appelée ~200 000 fois par page d'une sortie) a un chemin rapide
   `float` / `int` / `None` avant `isinstance(…, Real)` (7× plus rapide, mêmes résultats) : détail d'une sortie 160 → 90 ms.
   Comparateur : traces réduites à un point tous les 100 m gardées en mémoire (`_SAMPLE_CACHE` de `services/activity_compare.py`,
   empreinte = taille des flux lue pour tous les candidats en une requête, `sample_track` / `samples_overlap` dans
   `training/activity_compare.py`, `clear_sample_cache` dans `conftest.py`) : 100 → 23 ms, listes identiques à l'ancienne version
   sur 68 sorties. Bouton commun `components/ui/Button.tsx` réécrit sans `tailwind-merge`, `clsx` ni `@radix-ui/react-slot`
   (classes dans `buttonClass.ts`, aussi pour un lien) : page d'une séance et Plan 202 → 169 Ko. `lib/cn.ts` supprimé.

262. ✅ Débriefs relus (version 1.133.0, demande de l'athlète : « pas de bilan de la semaine passée, débrief de séance très léger »). **Mot du coach**
   (`coaching/session_coach_note.py`) : titre qui nomme l'écart (« écourtée », « plus longue que prévu » : `_cut_short`, `_too_long`, +15 % et 10 min),
   point `too_long` (semaine allégée : garder la durée prévue ; sortie longue : la progression se fait seule), point `long_progress` (plus longue sortie
   à pied des 6 dernières semaines, `longest_recent_run_minutes`, rapportée à la prochaine course), dimanche sans semaine suivante = « ton programme
   arrive ce soir ». Faits ajoutés au contexte du débrief (`week_type`, `race_name`, `race_day`, lus par `services/session_debrief.py`) ; nouvelles
   validations seulement. **Bilan de la semaine** (`coaching/weekly_review.py`) : semaine allégée dite comme telle (résumé, repère, « On repart à la
   hausse »), durées réelles des sorties (`WeekSession.done_minutes`, `_duration_point` : écourtées et allongées), « sorties faciles trop rapides »
   seulement si 2 au moins ou toutes, consignes propres à chaque type (`SESSION_TIPS`). **« Comment j'ai construit ta semaine »**
   (`coaching/week_shape.py`, règles pures ; `services/week_shape.py`) : jours d'entraînement perdus (fête, absence, arrêt), séances gardées, renfo et
   footings qui sautent, renfo à la carte suggéré ; rien si la semaine a sa forme habituelle ou si l'athlète l'a réduite. `shape_note` de
   `/api/coach/weeks/{lundi}/progress` (carte `training/plan/WeekShapeNote.tsx` du Plan) et `next_shape_note` du bilan.

263. ✅ Débrief étape par étape (version 1.134.0, demande de l'athlète : « regarder chaque partie, chaque boucle, conforme au programme, la distance,
   la durée, la FC… comme le ferait un vrai coach ») : `coaching/step_review.py` (règles pures) relit les étapes prévues dans la prescription
   (`blocks` + `work_structure`, dans l'ordre reçu par la montre : échauffement, répétitions et récupérations, retour au calme) et les compare aux
   tours de la montre quand ils suivent les étapes (séance envoyée par OpenCoach ; dernière étape arrêtée plus tôt ou plus tard acceptée), sinon
   à la sortie découpée au temps. Par étape : prévu (durée ou distance, cible) et fait (durée, distance, allure, FC moyenne), verdict conforme,
   écourté, allongé, trop rapide, trop lent, FC trop haute ; répétitions jugées à l'allure si la montre guidait à l'allure (`pace_guided`), le reste
   à la FC, **plus doucement n'est jamais une faute** ; sortie continue : kilomètres ou tours au-dessus de la zone nommés (`lap_notes`).
   `GET /api/training-sessions/{id}/steps` (`api/session_steps.py`), **calculé à la lecture** (rien d'enregistré, vaut pour les séances déjà faites,
   course à pied seulement), carte « Étape par étape » sous le débrief (`TrainingDetails/StepReview.tsx`, `stepReviewApi.ts`), à la place de
   « Tes répétitions » quand elle existe, panneau au-delà de 9 étapes.

264. ✅ Débriefs qui situent (version 1.135.0, demande de l'athlète : « que ça ressemble à du vrai coaching ») : `coaching/coach_reading.py`
   (règles pures, un chiffre seulement s'il compare). « Ta forme » (`form_reading`) : sortie longue = dérive du cœur face à la médiane des
   5 dernières sorties longues fiables (`endurance.usual_drift`, écart ≥ 2 points, cause dite : chaleur, relief, fatigue, ravitaillement) ; sortie
   facile = allure à FC égale face aux sorties comparables (`pace_change_at_same_heart_rate`) ; fractionné = vitesse face à la dernière séance au
   même format. « Face à ta course » (`race_reading`, course de 2 h 30 ou plus dans les 120 jours, après une sortie longue ou de 90 min) : plus longue
   sortie à viser (`peak_long_run_minutes` : 60 % de la durée dès 5 h, sinon 70 %, 1 h 30 à 4 h, au plus tard 3 semaines avant), la plus longue des
   6 semaines, la prochaine sortie longue prévue, sortie trop plate pour un trail (< 40 % du D+/km de la course), glucides par heure (même règle que
   `gut_training_carbs`) ; à moins de 3 semaines, « le travail est fait ». **Constat, jamais de promesse sur le programme.** Champs `form` et `race` du
   mot du coach (nouvelles validations), les idées déjà dites sortent de « À retenir » (`_Point.about`). Bilan de la semaine : « Sur 4 semaines »
   (`trend_reading` : temps de course par semaine, médiane des semaines d'avant, semaine allégée voulue, plus longue sortie qui s'allonge) et
   « Face à ta course » (`trend`, `race_gap` de `/api/coach/weekly-review`, `_running_history` dans `services/weekly_review.py`), calculés à la lecture.

265. ✅ Raisonnement du coach relu sur les vraies données (version 1.135.1). **Une seule sortie longue « pic »** : le débrief, le bilan de la
   semaine et « Le mot du coach » lisent le pic **réellement prévu** par la trajectoire (`api/coaching/long_run_plan.py`
   `planned_long_run_peaks`, plus longue `long_run_target_minutes` avant chaque course, `PlannedPeak` dans `coach_reading.py`, passé par la
   validation, `/weekly-review` et `/outlook`) ; avant, deux formules différentes annonçaient 3 h 20 (semaine du 11) et 3 h 15–3 h 45 (le 16)
   alors que le programme, plafonné par le délai, prévoyait 2 h 55. Sans trajectoire : aucune durée annoncée. Pic prévu ≥ 15 min sous l'idéal du
   moteur (`peak_long_run_minutes`) = le coach dit que le délai l'oblige à viser moins. « Le mot du coach » compare la sortie longue à la plus
   longue **réellement courue** la semaine d'avant (`_longest_run`), plus à la durée prévue. **Note du jour** : la charge (CTL, ATL) est celle de
   la veille au soir (`ReadinessService._load_entering_day`) ; la montre met la charge du jour à jour après la séance, le soir d'une sortie
   longue la forme passait de −5 à −24 « critique » (note 80 → 60) à cause de la séance même.

266. ✅ Site vitrine (version 1.136.0, maquette A « éditoriale » validée par l'athlète ; but : faire tester, donc tout mène à « Demander une invitation »).
   Sources dans `site/` (HTML et CSS écrits à la main, **aucun script ni appel extérieur** : polices Archivo et Inter servies par le site, images WebP
   tirées de `docs/captures/`, image d'aperçu `assets/img/og.png` 1200 × 630, données structurées `WebApplication`, `_headers` avec une CSP stricte),
   construites par `python3 scripts/site/build.py` dans `site-dist/` (ignoré par git) : page « Nouveautés » tirée de `releases.ts` (30 dernières),
   404 et `sitemap.xml`. En-tête et pied de page de `index.html` entre repères `HEADER` / `FOOTER`, repris par les autres pages. Hébergé par
   un Worker Cloudflare `opencoach` en fichiers seuls (`wrangler.jsonc` : `assets` = `site-dist`, page 404 ; build `python3 scripts/site/build.py`, déploiement `npx wrangler deploy`) sur `decouvrir-opencoach.homecronos.ovh`. Application :
   `/invitation` sans jeton ouvre la demande d'invitation (`isInvitationRequestPath`). **Une fonction annoncée sur le site doit exister** ; une capture
   refaite dans `docs/captures/` se reconvertit en WebP. Test : `tests/test_site_build.py`.
   Saisons de référence : la date d'ajout des courses est fixée (`RaceSpec.added_on`, sinon avant l'historique) ; elle prenait la vraie date du
   jour et la saison `chrono-5km` changeait d'un lundi à l'autre (la préparation part de la semaine d'ajout de la course).

267. ✅ Trouver une pente (version 1.137.0, demande de l'athlète : « demain j'ai besoin d'une pente entre 6 et 10 %, je ne sais pas où » ; **la VM d'abord,
   le service en ligne en secours et dit comme tel**, comme BRouter). `/navigation/climbs` (`navigation/climbs/ClimbFinder.tsx`, `ClimbMap.tsx`, règles
   d'affichage `climbRules.ts`, `climbApi.ts`), entrée « Trouver une pente » de Navigation, « Options » et case « Terrain » des séances de côte et de
   descente (`SLOPE_SESSION_TYPES`, `openSlopeFinder(sessionId)`). Règles pures `planning/slope_finder.py` : traces rééchantillonnées tous les 25 m,
   pente sur 50 m, montée = plus long tronçon dont la pente moyenne est dans la fourchette, sans replat sous `bas − 2,5 %` ni mur au-dessus de
   `haut + 6 %` ; zones Douce 3–6, Côte 6–10, Raide 10–15, Très raide 15–35 ; doublons fusionnés (70 % de points communs à 40 m, ou même pied et
   même sommet à 60 m) ; passages comptés sur toutes les traces (`TrackIndex`, pied puis sommet dans le sens de la montée). `services/slope_finder.py` :
   tes sorties à pied (altitude de la montre, sans doublon, traces en mémoire), puis **la carte en ligne seulement si moins de 3 montées**
   (`ENOUGH_KNOWN`) ou à la demande (`online=true`, bouton « Chercher aussi sur la carte (service en ligne) ») : routes et chemins d'OpenStreetMap
   par Overpass (`integrations/overpass.py`, ponts, tunnels et chemins privés écartés, rues recollées aux carrefours par `chain_ways`) et altitudes IGN
   (`route_planner.elevations`, secours Open-Meteo), gardées en mémoire 24 h ; une panne = `problem` dit à l'écran, les montées de tes sorties restent.
   Cible d'une séance (`GET /api/climbs/session/{id}`) : fourchette lue dans la consigne (« entre 6 et 14 % »), sinon par type ; **longueur d'une
   répétition estimée** (`estimate_length` : VMA × part de l'effort, ralentie par le profil personnel en relief à la pente bas + 0,4 × écart) et temps
   pour redescendre à 65 % de VMA face à la récupération prévue ; approximation dite à l'écran. « M'y emmener » (`POST /api/climbs/route`) : parcours
   départ → pied (BRouter de la VM, puis brouter.de) → sommet (tracé de la montée), ouvert dans l'éditeur. Limites : 40 recherches / h, 120 parcours / h.
   1.137.1 (demandes de l'athlète) : carte « Ta pente » sur la page d'une séance de côte à faire (`training/SessionSlope/SessionSlopeCard.tsx` : pente,
   longueur d'une répétition, bouton qui ouvre la recherche préremplie, il ne reste que le lieu) ; toucher une côte la surligne sur la carte **sans panneau**
   (le panneau couvrait la carte, plus de zoom possible) : carte « Côte choisie » sous la carte avec « Voir le détail » (panneau) et « M'y emmener » ; la
   molette zoome sur cette carte.
   1.137.2 : barre de chargement pendant la recherche (même barre fine que les boucles, qui défile : le serveur ne donne pas d'avancement), phrase
   « Je cherche dans tes sorties… » puis, après 4 s sans réponse, « Je complète avec la carte en ligne… ».
   1.138.0 (demande de l'athlète : « faire la séance dans cette pente, aller, l'exercice, retour, même si le temps prévu dépasse », depuis **le lieu choisi**,
   pas forcément le domicile) : « Faire ma séance ici » (carte « Côte choisie », seulement venu d'une séance) → `POST /api/climbs/workout`
   (`session_workout` : approche BRouter de la VM puis brouter.de, sinon ligne droite ; répétitions coupées à la longueur visée par `cut_to_length`,
   aller-retour sur la côte ; retour par le même chemin ; points et tronçons prêts pour l'éditeur). Règles pures `workout_plan` : trajets à 70 % de la
   VMA, aller face à l'échauffement (reste à faire sur place), fin de séance = blocs hors échauffement et corps de séance (endurance facile + retour au
   calme), couverte en partie par le retour ; **dépassement du temps prévu dit franchement** au-delà de 5 min. Panneau `climbs/WorkoutSteps.tsx`
   (textes `workoutRules.ts`), « Ouvrir le parcours » = éditeur avec `?for` : enregistré, il est associé à la séance.
   1.139.0 (demandes de l'athlète) : **aller et retour à la bonne durée**, jamais exactement le même chemin. Allure des trajets = celle du bloc
   d'échauffement (milieu de sa fourchette, `_warmup_speed`, sinon 65 % de la VMA) ; distance visée = échauffement à cette allure **moins 12,5 %**
   (acceptée entre 82 et 92 %, `DETOUR_AIM`, `detour_fits`, trop long compté double) : arriver un peu avant que la montre lance la première
   répétition ; retour visé sur la fin de séance de la même façon. Chemin direct trop court = détour par un point W sur l'ellipse de foyers
   départ / côte (`detour_via`), aller d'un côté, retour de l'autre ; `LoopRouter` (VM : trois essais en corrigeant la taille, service public : un
   seul), tracé coupé en deux tronçons à W (`split_at`). **Côte trop loin** (aller direct > 92 % de l'échauffement) : message et bouton
   « Allonger l'échauffement à N min » (`needed_warmup_minutes`, arrondi à la minute ; au-delà de 60 min, choisir un départ plus proche) →
   `POST /api/climbs/session/{id}/warmup` (`extend_warmup` : bloc d'échauffement et durée de la séance, `prescription.warmup_extended`, jamais
   plus court ; renvoyée à COROS si elle y est, mise à jour sur Intervals.icu si déjà envoyée), puis le parcours est refait.

268. ✅ Choix gardés et séance du jour (version 1.140.0, demandes de l'athlète). **Échauffement allongé par l'athlète** (point 267, bouton de la
   séance sur une côte) : repère `warmup_extended` (`WARMUP_MARKER` de `planning/sessions/athlete_swap.py`) traité comme un choix de l'athlète
   dans `coaching/generation/persistence.py` : séance gardée telle quelle quand la semaine est refaite (course, absence, arrêt…), jamais retirée
   comme obsolète ; refaite à sa demande (« Pas le temps de tout faire ? », `VOLUME_CHANGE`), elle est recalculée mais garde l'échauffement validé
   (`with_athlete_warmup`, durée augmentée d'autant ; une semaine réduite peut encore la retirer). **Filigrane du sport** sur la carte
   « Séance du jour » d'Aujourd'hui (style C « double trait » de la maquette « OpenCoach — filigrane de la séance du jour », choisi par
   l'athlète) : `components/ui/SportWatermark.tsx` (icône de `SPORT_ICONS`, famille par `watermarkFamily` : renfo et autres séances sans cardio
   = haltère), trait de 1,5 px à la vraie taille (`size` + `absoluteStrokeWidth`), écho décalé, règles `.oc-sport-watermark` dans `index.css`.
   Bilan sur Aujourd'hui : « Bilan de la semaine dernière » dès le lundi, « Bilan de ta semaine » le dimanche soir (`teaserTitle`) ; la page du
   coach garde les dates.

269. ✅ Séance de côte validée en une fois (version 1.141.0, demande de l'athlète : « une seule action, avec une coche verte par étape »).
   « Valider la séance et le parcours » (panneau « Ta séance sur cette côte ») remplace « Allonger l'échauffement » puis « Ouvrir le parcours » :
   `POST /api/climbs/session/{id}/apply` (`api/slope_finder.py`) allonge l'échauffement si `warmup_minutes`, renvoie la séance à COROS / Intervals.icu
   s'ils l'ont déjà (`_sync_session`), refait le parcours, l'enregistre et l'associe (`attach_route`), puis envoie le GPX dans COROS **seulement si la
   séance est déjà sur la montre** (`on_watch`, après le rappel de 20 h), sinon il part avec elle la veille. Réponse `steps` (`warmup`, `watch`,
   `route`, `gpx` ; `ok`, `skipped`, `error`). Fenêtre `climbs/ValidationDialog.tsx` (étapes annoncées par `plannedSteps`, résultats révélés un par
   un, « Voir ma séance ») ; coche en vert `--oc-check` : **seconde exception à « aucun vert »**, voulue par l'athlète, réservée à cette coche.
   « Retoucher le parcours dans l'éditeur » reste. L'ancienne route `/warmup` est gardée (tests), l'écran ne s'en sert plus.

270. ✅ Audit du code de 1.137 à 1.141 (version 1.141.1). Corrigé : l'aller et le retour vers la côte passaient par **le même point de détour**
   (le retour part dans l'autre sens, donc le même `side=1` le met de l'autre côté ; `-1` retombait sur le point de l'aller) ; un nouvel essai de
   « Valider la séance et le parcours » après un échec du parcours échouait (échauffement déjà allongé refusé) : `warmup_minutes` déjà atteint =
   étape « déjà » + montre renvoyée ; un parcours enregistré mais pas associé est retiré ; fenêtre de validation : Échap et Tab écoutés en capture
   sur `window` avec `stopPropagation` (sinon Échap fermait le `PagePanel` du dessous pendant l'enregistrement), focus rendu à l'ouverture ;
   « Faire ma séance ici » seulement pour une séance à faire (`to_do` de `/api/climbs/session/{id}`).

271. ✅ Indicateurs hors de la plage en orange partout (version 1.142.0, demande de l'athlète : « comme dans la page du coach », panneaux compris) :
   `components/ui/indicatorTone.ts` est **la seule** règle (`isOutOfRange`, `OUT_TILE` bordure et fond orange pâle, `OUT_TEXT`, `toneColor`,
   `noteBox` pour l'encadré du coach) : dans la plage cobalt, en dehors orange, **jamais rouge** pour un indicateur (« à surveiller » comme
   « en alerte » ; `NormBar`, anneau de forme, anneau du coach). « Forme du jour » montre toujours la mesure qui sort : durée de sommeil plutôt
   que le score si c'est elle, et tuile « Fraîcheur » (CTL − ATL, seuil −10, `FRESHNESS_WARNING`) en cinquième quand la charge est en alerte
   (avant, « un indicateur à surveiller » sans dire lequel). Tendances et panneau de Forme reprennent le niveau du serveur (`trendTones`) ;
   la fraîcheur des tendances est jugée sur sa propre valeur (`freshnessTone`, autre relevé que le score du jour). Aussi : rythme de la
   charge, FC de récupération (`trend = slower`), endurance (`attention` de `/api/training-stats/endurance` : fragile ou en baisse),
   horaires irréguliers, remarque sur la nuit, forme au jour J (`tired` ou `too_fresh`), récupération de la montre sous 50 %, verdicts du
   débrief. **Tout nouvel indicateur avec une plage passe par `indicatorTone.ts`.**
   1.142.1 (audit) : « Ressenti et charge » en orange si énergie ou bien-être baissent (`attention`, `feeling_load_attention`), forme au jour J en
   orange dès que le verdict n'est pas `good` (`fresh` = fraîcheur un peu juste, sous +5), `recoveryTone` (inutilisé) retiré.

272. ✅ Harmonisation (version 1.142.2, demande de l'athlète : « jamais deux infos différentes sur deux pages ») : titre du bilan commun
   (`teaserTitle` de `WeeklyReviewCard`, aussi sur la page du coach : « Bilan de la semaine dernière », carte de secours `LastWeekCard` comprise) ;
   mot de la forme du jour unique (`readinessLabel` de `today/readinessTiles.ts`, repris par `CoachHero` : plus de « Bonne » face à « En bonne forme »),
   décompte et phrase des mesures à surveiller (`alertCount`, `alertSentence`) ; usure des chaussures en une seule règle (`shoeWear` de
   `widgets/shoeWear.ts`, reprise par `equipment/inventory.ts`) ; J-x des courses arrondi (`Math.round`, plus `Math.ceil` : un changement d'heure
   ajoutait un jour). **Sortie encore en cours** (vu le 2026-12-29 : synchro pendant la course, résumé partiel de 49 min, fichier FIT refusé
   trois fois) : une sortie commencée il y a moins de 4 h (`NOT_READY_HOURS`, `_still_recent` de `services/coros_activity_details.py`) dont
   COROS refuse le fichier est notée en information, sans arrêter les autres ni alerter le Journal ; le résumé se corrige à la synchro suivante.
   1.142.3 : tuiles de la page du coach (`signals.ts`) alignées sur Aujourd'hui : « Fraîcheur » (plus « Fatigue récente ») arrondie, seuil −10, score de sommeil en %.

273. ✅ Repères sur un parcours (version 1.143.0, demande de l'athlète : « une alerte sur ma montre au début de la côte »). **Vérifié le 2026-12-29**
   par un parcours d'essai envoyé à COROS puis relu (`queryRoutes` + `routeId`) : un `<wpt>` du GPX est gardé et converti en point de passage COROS
   (`coros_type`, `coros_flag`), la montre prévient à l'approche. `build_gpx` écrivait déjà `planned_routes.waypoints`. « Faire ma séance ici » et
   « M'y emmener » posent « Début côte » / « Haut côte » (« Début descente » / « Bas descente ») : `slope_waypoints` de `services/slope_finder.py`.
   Éditeur : drapeau « Poser un repère » sur la carte et carte « Repères » (`navigation/waypoints/` : `snapToTrack` à 60 m du tracé, noms proposés
   de 30 caractères au plus, `WaypointPanel` pour renommer ou supprimer), noms affichés en permanence sur la carte (`.oc-route-waypoint-label`).
   1.143.1 (demande de l'athlète : « simple, juste un point avec mon texte », pas de types ni de points proposés par OpenStreetMap) : « Ajouter des
   repères » dans le menu du parcours d'une course (`openRaceCourseEditor`, `/navigation/new?race=<id>`) ouvre sa trace (`GET /api/races/{id}/course/gpx`,
   `_course_gpx` partagé avec l'envoi COROS) dans l'éditeur ; chaque enregistrement remplace le GPX de la course (`updateRace` de `NavigationPage`).
   1.143.2 (audit) : en mode « Poser un repère », toucher le tracé pose le repère (le trait touchable de `RouteMap` ajoutait un point du tracé) ;
   « Tout effacer » retire aussi les repères ; « M'y emmener » nomme les repères d'une descente d'après l'altitude (`_ends_lower`).

274. ✅ Audit sécurité, code mort et lenteurs (version 1.143.4, 2026-12-29). **Connexion** : verrou par compte en plus du verrou par
   adresse (`compte:<identifiant>` dans `_login_states` de `api/auth.py` : 10 PIN faux = 15 min, `ACCOUNT_ATTEMPTS_FACTOR`,
   `ACCOUNT_LOCK_FACTOR`), même pour un identifiant inconnu ; un identifiant inconnu coûte le même calcul scrypt (`_dummy_pin`) ;
   entrées oubliées au-delà de 5 000 (`_prune_login_states`). Liens d'invitation : `Host` seulement (réécrit par nginx), plus
   `X-Forwarded-Host` envoyé tel quel par le navigateur. Documents et certificat PPS lus par morceaux, arrêtés à 8 Mo (`read_limited`
   de `api/pps.py`). **Imports** (FIT/GPX/TCX d'une sortie, détail d'une sortie, GPX de Navigation, parcours d'une course) : calcul
   et écriture dans un fil à part (`run_in_threadpool`) ; ils tournaient sur la boucle du serveur et le figeaient pour tous
   (0,4 s par sortie de 4 h, archive Strava = des centaines). **Une route `async def` ne fait que lire le corps : le reste passe
   par `run_in_threadpool`.** Code mort retiré (~425 lignes) : `RacePreparationService` et des méthodes de l'ancien coach
   conversationnel (`build_training_context`, `history_summary`, `weekly_plan_context`, `list_between`, `send_to_all`…).
   Contrôlé sans suite : `pip-audit` et `npm audit` à 0, noms de fichiers des sauvegardes, XML (expat 2.9), échappement de la page
   publique, routes publiques, 140 routes de lecture (< 0,2 s à chaud, lentes à froid = appels COROS et météo).

275. ✅ Tâches de fond, squelettes et navigation (version 1.144.0, demandes de l'athlète du 2026-12-29 : « la meilleure expérience user possible »).
   **Tâches de fond** `services/background.py` (règle de travail « Rien ne fait attendre l'écran ») : `run_later` (lancer et oublier, échec dans le
   journal) et `start` (tâche suivie, une seule par compte et par sorte, oubliée 1 h après, fichier effacé), `notify_later` (notification hors
   requête), `session_factory(db)` (session sur le moteur de la requête), `INLINE` en test (`conftest.py`). Suivi `api/jobs.py` :
   `GET /api/jobs/{id}`, `GET /api/jobs/{id}/file` (compte qui l'a lancée seulement). Passés en tâche : export de mes données
   (`POST /api/account/export`, était GET), sauvegarde (`POST /api/backups`), copie NAS (`POST /api/backups/export`), e-mail du bilan
   (`POST /api/season-review/email`, serveur d'e-mails vérifié avant) ; lancer et oublier : e-mail de bienvenue, e-mail d'invitation (admin
   prévenu par notification s'il ne part pas), notifications des messages, des demandes d'invitation et de l'ancienne copie COROS. Écran :
   `core/jobs/jobs.ts` (`runJob`, `downloadJobFile`), message « en cours » qui reste quel que soit l'écran (`JOB_EVENT` écouté par `ToastProvider`).
   **Squelettes** `components/feedback/Skeletons.tsx` (`TodaySkeleton` à la place exacte des cartes d'Aujourd'hui, `PageSkeleton`,
   `AppShellSkeleton` au démarrage avec menu, en-tête et onglets ; reflet `.oc-skeleton`, arrêté sous « réduire les animations ») à la place de
   l'écran « OC » et de la barre fine (`PageLoadingIndicator` supprimé ; l'écran « OC » reste pour la création de compte). **Navigation**
   (`core/navigation/scrollMemory.ts`) : page ouverte depuis le menu = en haut, retour arrière = même hauteur (essais 1,5 s le temps que le
   contenu arrive) ; pages principales préchargées au repos (`prefetchMainPages` d'`App.tsx`, pas en mode économie de données).

276. ✅ Horaire de la course (version 1.145.0, demande de l'athlète : « ma course de février est de nuit, propose des essais de nuit ») :
   `planning/race_timing.py` (règles pures, conseils seulement) : course de nuit = 45 min ou plus entre coucher et lever du soleil
   (`dark_minutes`, tables approchées `sun_times` de `race_gear.py`), départ matinal avant 7 h 30, heures chaudes 11 h–15 h de mai à
   septembre ; montré dès J-70 si l'heure de départ est donnée, essais de J-56 à J-10 (`try_window`) en citant les sorties longues prévues
   (`long_endurance`), puis repos, sommeil et repas les derniers jours. Dans `GET /api/races/{id}/acclimatization` (`_timing_advice`, durée
   du plan de course sinon l'objectif), carte « Chaleur, altitude et horaire » ; une sortie longue de la fenêtre d'une course de nuit affiche
   « Un essai de nuit » (`_night_rehearsal` de `session_brief.py`, `RaceSummary.start_time`). Montre : une séance faite ou marquée non faite
   encore sur la montre n'est plus une « ancienne copie » (`used` de `coaching/watch_calendar.compare`, faux message du 2026-12-29 à 20 h).

277. ✅ Salutation selon l'heure (version 1.145.1, demande de l'athlète) : titre d'Aujourd'hui « Bonjour » de 5 h à midi, « Bon après-midi »
   jusqu'à 18 h, « Bonsoir » ensuite et la nuit (`today/greeting.ts`), relu chaque minute si la page reste ouverte.

278. ✅ Vérification de cohérence du 2026-12-29 (version 1.145.2) : sorties COROS des 14 derniers jours (10 / 10), calendrier COROS et
   Intervals.icu face au plan, Journal, tâches et chiffres des pages comparés. Corrigé : **rappel « Nouvelle sortie synchronisée » envoyé
   pendant la course** avec un résumé partiel (6,9 km pour 14,4) : la synchro COROS demande le détail avant les rappels, une sortie COROS
   sans fichier commencée il y a moins de 4 h attend (`_maybe_in_progress`, `IN_PROGRESS_HOURS`), reprise aux synchros des 8 h suivantes
   (`PENDING_HOURS`), jamais deux fois pour une séance (notification de même adresse). **Deux « Fraîcheur »** : Aujourd'hui et Coach
   lisent celle du matin (point 265), Forme celle d'après les séances du jour ; chacune le dit maintenant (« ce matin », « séances du jour
   comprises »). **Forme au jour J d'une course de préparation** : fraîcheur prévue ≥ +5 = « Frais pour cette course », plus « Un peu de
   fatigue, c'est voulu ».

279. ✅ Ta montée (version 1.146.0, demande de l'athlète : « commence le système de prévision en côte »). `training/climb_efficiency.py` (règles pures) :
   tronçons d'environ 3 min qui montent d'au moins 4 % (après 10 min, FC prise une minute après le début du tronçon), modèle personnel
   VAM = a + b × pente + c × FC sur 12 mois (40 tronçons et 8 sorties au moins, rien si pente ou FC ne font pas monter plus vite) ; prévision sur
   5, 8 et 12 % au haut des zones 2, 3 et 4 ; évolution = médiane des sorties des 6 dernières semaines (3 au moins) face à celles d'avant (5 au moins),
   « stable » sous 5 % (une sortie varie d'environ 5 % d'une fois à l'autre, mesuré sur deux ans le 2026-12-29). `services/climb_efficiency.py` (tronçons
   gardés en mémoire par sortie, empreinte = taille des flux, `clear_climb_efficiency_cache` dans `conftest.py`, préparé au démarrage),
   `GET /api/training-stats/climb-efficiency`, carte `health/ClimbEfficiency/` dans Forme sous l'endurance, fiche « Comment lire ? » `climb`.
   Constat seulement : le moteur ne s'en sert pas. Test de connexion à Claude fiabilisé : le faux `claude` passe en mode brut avant d'afficher le lien.

280. ✅ Cartes d'Aujourd'hui (version 1.146.1, revue better-interface demandée par l'athlète : « cards plus modernes et plus compactes, pas de refonte »).
   Composant commun `components/ui/Card.tsx`, **trois variantes au plus** : `main` (carte phare, une par page : 18 px, p-5 puis p-6, un bouton plein
   `CardPrimaryButton`), `standard` (14 px, p-4 puis p-5, en-tête `CardHeader` : titre 13 px + un lien `CardLink` ou un repère), `compact` (une ligne
   d'au moins 56 px) ; `tone="night"` (jeton `--oc-nav-bg`) n'est pas une variante. `onOpen` + `openLabel` : toute la carte est un bouton au nom court,
   son contenu en description. États communs `CardSkeleton` (`.oc-skeleton`) et `CardMessage` (vide, erreur avec « Réessayer »). Pas d'ombre, bordure
   au survol 150 ms, bouton plein réduit à 0,96 à l'appui, jamais de carte dans une carte (sous-éléments à 10 px sur fond atténué). Aujourd'hui : un seul
   ordre (celui du code, plus de `order-*`), écarts 12 px puis 20 px sur PC, une action par carte (« Toute la semaine » retiré, « Analyse complète »
   dans l'en-tête), erreur du conseil du jour affichée (`useCoachToday().retry`, elle se faisait passer pour « pas encore de mesure »). Titre du bilan en
   casse normale (`teaserTitle`, capitales par CSS sur la page du coach). Les encarts du haut (partagés avec Plan et Profil) ne sont pas encore passés
   au composant. **Nouvelle carte : partir de `Card`.**

281. ✅ Cartes harmonisées dans toute l'app (version 1.146.2, demande de l'athlète : « applique ces modifications pour tout OC, le Dashboard comme base,
   n'oublie pas les sidepanel »). Toute carte (bordure `--oc-border` + fond `--oc-surface`, marge ≥ p-3) : arrondi 14 px, marge p-4 puis lg:p-5
   (p-5 puis lg:p-6 pour une carte phare), sans ombre ; cartes nuit sur le jeton `--oc-nav-bg` (plus de `#141a2b` écrit en dur) ; titres de carte en
   17 px (jeton `--oc-type-card-title`) ; petits titres de 13 px en casse normale (`first-letter:uppercase`, plus de capitales). Panneaux latéraux :
   contenu sur le fond de page `--oc-page` (les cartes s'y lisent comme sur Aujourd'hui ; volets du bas restés blancs), bouton de fermeture rond
   identique au volet du bas (zone de 44 px). Forme du jour en % (« 83 % ») sur Aujourd'hui, Forme et la page du coach. Les nouvelles cartes partent
   de `components/ui/Card.tsx` (point 280).

282. ✅ Suite de l'harmonisation (version 1.146.3, demande de l'athlète : « continue à améliorer ») : « % » de la forme du jour sous le chiffre
   (Aujourd'hui, Forme, Coach) ; boutons pleins et boutons à bordure des formulaires et panneaux en pilule (`rounded-full`) avec la réduction
   à 0,96 à l'appui, comme `CardPrimaryButton` (codemod sur 20 boutons ; les boutons à état, onglets et pavés restent tels quels) ; chargements
   en lignes au reflet (`LoadingLines` de `components/feedback/Skeletons.tsx`, `role="status"`) au lieu de « Chargement… » (16 endroits) ;
   espace entre les cartes d'une page 12 px puis 20 px sur PC (`gap-3 lg:gap-5`, `space-y-3 lg:space-y-5`) sur la page d'une sortie,
   d'une séance, Forme, Ressenti, Profil, Profil perso, Documents, Notifications, Bibliothèque. **Un nouveau chargement passe par `LoadingLines`.**

283. ✅ Descriptif d'une séance refait (version 1.147.0, maquette C « L'essentiel d'abord » choisie par l'athlète, « pour tout OC ») :
   `training/PlannedWorkout/WorkoutHero.tsx` (carte nuit « Le cœur de la séance » : travail en grand d'après la première étape du corps de
   séance — répétition unique, paliers ou durée —, son nom teinté de la zone, cible, récup, total s'il diffère, ce que suit la montre, dessin
   et prises ; `heroFacts`), puis carte « Le déroulé » (`StepList` : une ligne courte par étape, barre de zone, résumé « 4 × 5 min · 4:39–4:49 /km ·
   récup. 1 min », durée, chevron). Le panneau d'une étape (`StepPanel`, titre « Étape 2 sur 4 · 23 min · séance ») range tout en cartes : repère de
   la montre et consigne courte (`cue`), déroulé numéroté, autres repères, comment faire et conseils. Page d'une séance : plus de carte autour
   (sauf chargement, erreur, repos) ; renfo détaillé = carte « Entraînement prévu » avec la liste des exercices. Même modèle dans la Bibliothèque
   (`SessionDetail` : carte nuit de l'exemple et de « comment la courir », carte « Le déroulé ») et pour la séance associée d'une sortie.
   Corrigé au passage : `/library?family=…&session=…` (liens de la recherche) ouvrait la page « Séance introuvable » du Plan (`pageFromLocation`
   prenait tout `?session=` pour un ancien lien). **Tout nouvel écran qui décrit une séance reprend `WorkoutHero` + `StepList`.**

284. ✅ Harmonisation, suite (version 1.147.1) : les 15 grandes cartes nuit en tête de page (Coach, Météo, Ressenti, Renfo, Matériel, Budget,
   Nutrition, Notifications, Bibliothèque, Profils, Bilan de l'année, Courses, sortie, Vue d'ensemble) passent à 18 px, marge p-5 puis lg:p-6
   (ou lg:px-7 pour celles en grille) et liseré `ring-1 ring-white/5`, comme `Card` `variant="main" tone="night"` ; `CARD_TITLE` (pages Sortie et Séance)
   et les titres `<h2>` de 15–16 px en gras passent à 17 px, `CARD` à p-4 puis lg:p-5 ; états vides en pointillés à px-6 py-8 ; sélecteurs de vue
   du Plan et de la Bibliothèque identiques (rail `rounded-[12px]` sur `--oc-surface-muted` avec liseré, choix `rounded-[9px]` blanc ombré).

285. ✅ Revue better-interface (version 1.147.2) : pastille de filtre commune `components/ui/chip.ts` (`chipClass(active)` : choisie = cobalt pâle
   bordé de cobalt, sinon blanche bordée de gris) sur Activités, Matériel, Budget et Administration → Messages ; les choix d'un formulaire (plein
   cobalt) et les sélecteurs de vue (rail gris) restent à part. Interrupteur commun `components/ui/Switch.tsx` (bordure et bouton visibles coupé,
   contour de focus du navigateur) dans Réglages → Notifications, CoachIA et Intervals.icu. `SectionHub` : plus de carte autour d'une rubrique
   ouverte (en-tête posé sur la page, cartes de la rubrique dessous) ; la Documentation garde son texte dans une carte. Focus visible sur les
   champs de la connexion et de la recherche d'adresse ; plus de `transition-all`. **Nouveau filtre : `chipClass` ; nouvel interrupteur : `Switch`.**

286. ✅ Volets, bulle de la semaine et CoachIA (version 1.148.0, demandes de l'athlète). **Volets du bas sur téléphone** : `SidePanel`
   `placement="auto"` (par défaut) = volet du bas sous 1 024 px (`useIsDesktop`), panneau latéral sur PC ; fond `--oc-page` et surtitre comme
   le panneau latéral, focus gardé dedans, fermé en tirant vers le bas ; clavier de l'iPhone suivi (`useKeyboardGap` : `visualViewport`, le volet
   se pose au-dessus et se raccourcit). `placement="right"` explicite pour CoachIA et la recherche (plein écran, ils suivent eux-mêmes le clavier),
   `bottom` = menu « Plus » (blanc, barre d'onglets joignable). **« Comment j'ai construit ta semaine »** : bulle ronde à côté des flèches du Plan
   (`plan/WeekShapeNote.tsx`, prop `note` de `PlanHeader`), point cobalt tant que la note n'a pas été lue (`opencoach.weekShape.seen`), note en panneau.
   **CoachIA reprend la discussion d'une page** : `chat.conversation_for_page` (dernière conversation dont un message de l'athlète est parti de
   cette séance, sortie — fournisseur compris — ou course, lu dans `coach_ai_messages.page` : rétroactif, sans migration),
   `GET /api/coach-ai/conversations/for-page`, rouverte à l'ouverture du panneau sur la page (`pageKey`, `resumePage` de `CoachIaPanel`) ;
   « Demander à CoachIA » ne renvoie pas une question déjà posée dans cette discussion. **Détail de page enrichi**
   (`services/coach_ai/page_data.py`) : séance faite et sortie = débrief enregistré (mot du coach, détail), étape par étape (`session_steps`),
   tours de la montre (30 au plus : durée, distance, allure, FC moyenne et max, D+), séance prévue associée à une sortie (consigne).

287. ✅ Harmonisation, suite (version 1.148.3, demandes de l'athlète). **Halo des cartes foncées** : classe `.oc-night-glow` (`index.css`, halo
   bleu en haut à droite de la carte des Notifications, taille relative) sur **toutes** les cartes foncées des pages (`Card` `tone="night"`, cartes
   nuit en tête de page, bilan de la semaine, mot du coach, course et saison du Plan, fiche montre) ; plus aucun `radial-gradient` écrit à la main.
   Bulles d'aide des courbes et images à partager non concernées. **Nouvelle carte foncée = `oc-night-glow` + `ring-1 ring-white/5`.**
   **Messages d'erreur** : composant commun `components/ui/ErrorText.tsx` (icône, rouge `--oc-danger` ≥ 4,5:1, `role="alert"`, `onRetry` =
   « Réessayer », `boxed` = fond rouge pâle) à la place de 64 écritures différentes ; « Réessayer » sur le chargement de Renfo et des Notifications.
   **Nouveau message d'erreur : `ErrorText`.** Écrans d'entrée : connexion et création de compte sans cadre dans la carte, carte 14 px, boutons
   principaux en pilule de 48 px (connexion, création, demande d'invitation, restauration, bienvenue). Anciens briefings « forme 60/100 » affichés
   « forme 60 % » (`readable_title` dans `api/notifications.py`, rien de réécrit en base).

288. ✅ Audit et harmonisation (version 1.148.4) : tour de 30 pages en 360/390/1280 px sans erreur. Sélecteur de vue commun
   `components/ui/segmented.ts` (`SEGMENT_RAIL` + `segmentClass(active, extra)` : rail gris 12 px bordé, choix blanc soulevé) sur les périodes
   de Forme, « Tes temps », Progression, le Plan, la Bibliothèque et le Journal ; les choix de formulaire (plein cobalt) restent à part.
   **Nouveau sélecteur de vue : `segmentClass`.** Derniers boutons carrés passés en pilule (séance guidée, respiration, création de renfo,
   partage d'un parcours, recherche de pente), cartes à 14 px (Renfo, Bibliothèque), titres de carte à 17 px en gras (Invitations,
   Surveillance, objectif du Plan, matériel de course), tuiles d'icône à 10 px.

289. ✅ Passe complète (version 1.148.5) : 30 pages en 360/390/1280 px, panneaux et écrans d'entrée relus à l'œil. **Textes des cartes foncées**
   en jetons (`tokens.css` : `--oc-night-text-2/3/4`, `--oc-night-accent`, `--oc-night-accent-soft`, `--oc-night-warm`, mêmes valeurs dans les deux
   thèmes) à la place de 17 couleurs écrites à la main ; seul le doré du trophée des records reste. **`--oc-danger-solid`** (#c62828, 5,6:1 avec
   le blanc, aussi en sombre où `--oc-danger` est trop clair) pour tout bouton de suppression plein (`ConfirmDialog` `tone="danger"`, annuler une
   séance, supprimer mon compte) ; « Déconnecter partout » en `--oc-warning`, « Supprimer mon compte » en `--oc-danger` (l'orange fixe était illisible
   en sombre). Boutons d'action pleins en pilule partout (Plan, Renfo, tests, souplesse, « Avant de partir », aide…), boutons « + » ronds ; les cases
   à choisir restent carrées. Étiquette d'altitude de la carte d'une sortie détachée du relief, titre de la forme du jour resserré sur téléphone.
   Les captures « page entière » de Playwright posent à tort le menu PC sur le contenu : mesurer à l'écran avant de conclure.

290. ✅ Renfo fait = séance du Plan (version 1.149.0, demande de l'athlète). Une séance à la carte terminée en guidé (renfo créé ou gardé,
   musculation, HIIT : `POST /api/coach/strength/done`) crée aussi une séance « en plus » du jour, **faite**, type `strength`, sans sortie
   (`_done_session` dans `api/strength_generator.py`, `prescription.strength_log_id` relie la note `strength_logs` : la page Renfo ne la montre
   qu'une fois, étiquette « À la carte ») ; réponse `session_id`, message « Ajoutée à ton Plan » avec « Voir la séance » (`useLogDone`).
   **Une séance faite sans sortie peut recevoir la sortie de la montre** (`ValidateTrainingSessionService.execute` ne refuse plus que les
   séances qui ont déjà une sortie) : la page d'une séance faite sans sortie propose le même choix que pour valider ; jamais d'association
   automatique. La reprise après coupure réseau exige une sortie associée (`current.activityId`).

291. ✅ Squelettes de chargement partout (version 1.149.1, demande de l'athlète : « toutes les pages comme le Dashboard »). Briques communes dans
   `components/feedback/Skeletons.tsx` : `SkeletonBlocks` (conteneur `role="status"`), `SkeletonHero` (carte sombre), `SkeletonCard`, `SkeletonList`,
   `SkeletonTiles` ; chaque page assemble celles qui ont sa forme : Analyse du coach, page d'une séance, Ressenti, Activités, page d'une sortie,
   Courses et page d'une course, Météo, Budget, Forme (tendances, ressenti du jour, progression), Notifications (carte « À lire » sans « Tout est lu »
   avant la réponse), Bibliothèque, Renfo, Mes documents, Bilan de l'année, Navigation, Rappels, Administration et ses rubriques, Réglages.
   **Une page qui charge ses données affiche un squelette, jamais `LoadingBar` sur une page vide** ; la barre fine ne reste que pour rafraîchir un
   contenu déjà affiché (changement de période des Activités). Vérifié en ralentissant l'API de 3 s dans le navigateur d'essai.
   Audit du 2026-12-30 (1.151.1) : 30 pages en 360/390/1280 px, 27 pages en chargement lent, 147 routes de lecture : aucune erreur ; seul
   reste corrigé le texte « Calcul des quantités… » de la carte nuit de Nutrition (`RaceFuelHero`, squelette nuit).
   Site vérifié (1.151.2) : rendu 390/1280 px clair et sombre sans défaut ; « Quatre questions » → « Cinq questions » (le premier réglage a
   gagné l'étape « Ton objectif »). Les captures `docs/captures/` datent du 2026-12-27 (avant l'harmonisation et Progression).

292. ✅ Page « Progression », d'abord « Mon niveau » (version 1.150.0, demande de l'athlète : Forme était trop longue) : `/level` (`modules/level/LevelPage.tsx`, groupe Suivre
   du menu après Ressenti, `TrendingUp`) réunit la partie course : niveau de course à pied (`CorosFitnessCard show="level"`), « Tes temps », régularité,
   endurance en sortie longue, « Ta montée », progression multi-mois (`LongTermTrends`). Forme garde la récupération au quotidien (forme du jour,
   ressenti, tendances, forme de la montre, ressenti et charge, forme au jour J, rythme de la charge, FC de récupération) ; raccourcis réduits à
   Aujourd'hui, Tendances, Charge ; une carte en bas de chaque page mène à l'autre. Rubrique `level` de la Documentation.
   1.150.1 : chaque carte (niveau, forme de la montre, temps, records, prédits, régularité, endurance, montée) distingue `undefined` (chargement :
   `SkeletonCard` avec `block` pour la place d'un graphique) de `null` (rien à montrer : cachée). **Une carte qui se cache sans données garde ce
   squelette pendant son chargement.**
   1.150.2 (choix de l'athlète) : nom « Progression », adresse `/progression` (`/level` toujours lue, identifiant de page `level`), la carte des
   courbes devient « Sur plusieurs mois ». Renfo fait : pas de carte « Débrief du coach » vide, « Ta séance » (exercices, muscles) en premier,
   badge « Renforcement » (`formatSportType` accepte `strength`), objectif égal au titre non répété.

293. ✅ Supprimer une séance en plus (version 1.151.0, demande de l'athlète : doublon entre son renfo guidé et la séance en plus de sa sortie COROS).
   `DELETE /api/training-sessions/{id}` (`api/session_delete.py`) : seulement hors programme et pas sur une montre (`deletion_refusal` de
   `training_session_serializers.py`, exposé en `deletable` dans la réponse) ; débrief effacé, prises de la séance rendues au stock (une prise
   partagée avec la sortie reste à la sortie), la sortie reste. Bouton « Supprimer cette séance » en bas de la page d'une séance (`ConfirmDialog`
   danger). **Une sortie ne porte qu'une séance** (`_free_activity` avant `/validate`) : déjà sur une séance en plus supprimable = les deux sont
   réunies, sinon 409 qui nomme la séance. Corrigé : une séance faite sans sortie pouvait la recevoir côté serveur (1.149.0) mais la liste des
   sorties restait grisée (`ActivitySection`, `completed` = faite **et** associée) ; intensité « low » des renfos à la carte inconnue du moteur
   (`/api/coach/today` en 500) : alias `low` → `easy`, renfos créés en `easy`.

294. ✅ Bonhomme des muscles redessiné (version 1.151.3, demande de l'athlète) : composant commun `components/body/MuscleBody.tsx`
   (face et dos, « Devant / Dos », corps d'un bloc et muscles posés dessus avec un fin espace, jetons `--oc-body-base` et `--oc-body-muscle`,
   orange `--oc-figure-hot` d'autant plus vif que le muscle a travaillé), utilisé par `MuscleMap` (fin de séance, page d'un renfo, page Renfo)
   et la fiche d'un exercice ; silhouettes dans `muscleMap.ts` (`BODY_FRONT`, `BODY_BACK`), reprises par l'image à partager. **Tout nouvel
   écran qui montre les muscles passe par `MuscleBody`.** Bouton « Remonter » plus clair en sombre (`.oc-back-to-top`) ; « Prévu et réalisé »
   d'une séance sans cardio : FC moyenne et calories au lieu de distance et dénivelé.

295. ✅ Matériel d'une séance et mot du coach (version 1.152.0, demandes de l'athlète). **Séance sans course** (renfo, musculation,
   souplesse : `isNonCardioSession`) : carte « Ton matériel » à la place de la paire (`training/SessionGear/`, à faire et faite), pastilles
   du matériel de renfo en service (`STRENGTH_GEAR`) à toucher, plusieurs objets, « Ajouter » ouvre `AddGearPanel` de la page Renfo (objet
   ajouté coché d'office) ; **compact, jamais une grande liste** (demande de l'athlète : le reste du Matériel n'y figure pas).
   `training_sessions.gear_ids` (JSON, sans clé étrangère, migration `c1d3e5f7a9b0`), `GET/PUT /api/training-sessions/{id}/gear`
   (`api/session_gear.py` : objets de l'athlète seulement, un objet supprimé est ignoré à la lecture). **« Le mot du coach »**
   d'Aujourd'hui (`CoachWord` de `today/parts.tsx`, règles pures `today/coachWord.ts`) : titre et phrase de la décision du jour
   (`decisionHeadline`, `decisionSummary` de la page du coach : jamais deux textes différents), pastilles forme du jour et mesures hors
   de leur plage (orange `OUT_TILE`), carte entière cliquable vers le coach, plus de lien « Analyse complète » ni de lignes du briefing
   (`coachWordLines` supprimé).
   1.152.1 (audit du 2026-12-30) : 148 routes de lecture sur copie (aucune 500, toutes < 0,15 s à chaud), fichier principal 420 Ko
   (130 Ko compressé). Code mort retiré : `physiology/heart_rate_zones.py` (jamais importé) et `secondReading` (écran) ; le reste
   signalé sert aux tests ou aux scripts. Alertes B023 de ruff : faux positifs déjà connus. Harmonisation : derniers « Chargement… » écrits
   en clair passés à `LoadingLines` (liste des notifications, panneau Budget), boutons ronds de l'en-tête et du panneau à 0,96 à l'appui,
   accent des cartes nuit en jeton (`--oc-night-accent`) au lieu de `#a9bcff`. Couleurs en dur restantes = couleurs de données (chaleur,
   traces OSM, soleil, trophée), voulues.
   1.152.2 (audit des pages du 2026-12-30 : 31 pages en 360 px clair, 390 px sombre et 1280 px, sans débordement, texte trop petit ni
   erreur) : code sport COROS 401 (« GPS Cardio ») inconnu, la sortie s'affichait « COROS (401) » et l'analyse en faisait une sortie
   d'endurance. `SPORT_NAMES[401] = "Cardio extérieur"` ; cardio (salle, extérieur) et « Entraînement hybride » ajoutés à
   `NO_HEART_RATE_ANALYSIS_SPORTS`, comme l'écran les range déjà avec le renfo. Les barres des graphiques Météo et Bilan de l'année
   (9 à 23 px de large) restent des cibles étroites mais contiguës : voulu.
   1.152.3 (demandes de l'athlète) : captures du site et du README refaites dans le bac à sable (Camille Martin, « Trail des Crêtes »
   fictif, renfo fait, nuit et ressenti posés sur la copie), avec deux vues de renfo (`docs/captures/renfo.png`, `seance-renfo-mobile.png`,
   section « Renfo » du site). Séance sans course : une seule carte « Ton matériel », montre de la sortie rappelée dedans (`watch` de
   `SessionGearCard`), plus de « Matériel utilisé » ni de chaussures. Forme du jour : « Récupération de ta montre » quand la mesure vient
   d'Intervals.icu (`RecoveryReading.source`, passé jusqu'à `_evaluate_coros_recovery`), « COROS » seulement pour une COROS.

296. ✅ Pages plus courtes sur téléphone (version 1.153.0, demandes de l'athlète). Recherche et CoachIA en volet du bas sur téléphone
   (`SidePanel` `tall` : hauteur fixe, raccourcie au-dessus du clavier ; panneau latéral sur PC). Activités : plus de recherche dans la page
   (loupe, champ, « Chercher partout » et `ActivityPage/search.ts` retirés), tout passe par la recherche générale, dont les mots de sport
   suivent les familles des pastilles (`_SPORT_WORDS` de `services/global_search.py`, première famille trouvée : « Entraînement hybride »
   n'est plus du vélo) ; `normalize` déplacé dans `modules/search/normalize.ts`. Onglets sur toute la largeur (`segmentRailFill`,
   `segmentClass(…, fill)` de `components/ui/segmented.ts`) : « Tes temps » (Progression), Courses « À venir / Passées », Rappels
   « À venir / Passés » (dès qu'il y a un passé), Renfo « Cette semaine / Historique / Mes séances » (téléphone seulement, tout affiché sur
   PC). **Pas systématique** (demande de l'athlète) : un onglet seulement quand il raccourcit vraiment une page longue.

297. ✅ FC douteuse (version 1.154.0, proposition validée par l'athlète) : `training/heart_rate_quality.py` (règles pures, temps en mouvement
   seulement, sortie ≥ 10 min) : FC présente moins de 70 % du temps (une mesure tous les ≤ 15 s compte : enregistrement espacé de Strava et des
   montres), exactement la même valeur 8 min, FC à 3 bpm de la cadence 40 % du temps (pas par minute ou par jambe doublée), au-dessus de la FC
   max + 8 pendant plus d'une minute, sous 80 bpm à plus de 2,5 m/s à pied 3 min, plus de 6 sauts de 35 bpm en 5 s. `without_unreliable_heart_rate`
   **retire** FC moyenne, FC max et flux de FC : tout le reste sait déjà juger sans FC, à l'allure. Appelée par `analyze_session_execution`, le
   débrief (`heart_rate_issue` de `DebriefContext` / `NoteFacts`, point « Je n'ai pas tenu compte de ta FC… »), `/steps` (`heart_rate_issue`,
   remarque en tête) et l'analyse de la page d'une sortie (zones et dérive ignorées, phrase en tête ; la courbe reste). Essai sur les 607 sorties
   avec FC du 2026-12-31 : 3 signalées. Une fausse alerte se règle en resserrant le seuil concerné, jamais en retirant la garde.

298. ✅ Types de l'API générés (version 1.154.1) : `frontend/openapi.json` (schéma du serveur, sans la version, écrit par
   `python -m opencoach.commands.export_openapi` ; `tests/test_openapi_schema.py` échoue s'il n'est plus à jour) → `npm run api:types`
   (`openapi-typescript` 7.13.0, en-tête par `frontend/scripts/api-types-header.mjs`) → `src/core/api/schema.ts`, généré, jamais modifié à la
   main (étape CI « Types de l'API à jour »). `src/core/api/types.ts` : `ApiResponse<'/api/…', 'get'>`, `ApiBody<…, 'put'>`, et
   `fromServer<TypeÉcran>(réponse)` qui vérifie la forme (champs, nullables, nombres) en laissant à l'écran ses listes de textes. Branché sur la
   recherche, le matériel d'une séance, la liste des séances (9 champs que le serveur peut omettre étaient supposés présents) et celle des courses.
   La séance du jour n'est pas branchée : sa partie « récupération » est un dictionnaire libre côté serveur. **Nouvel appel de l'écran : typer la
   réponse par `ApiResponse` ou `fromServer`** ; une route décrite sans modèle (187 sur 359) se précise en lui donnant un `response_model`.

299. ✅ Contrôle visuel automatique (version 1.154.2, job CI « Contrôle visuel des pages ») : `tests/visual/run.sh` monte un serveur vide dans un
   dossier temporaire (.env et base neufs, jamais la vraie base), le faux Intervals.icu (`scripts/dev/fake_intervals.py`), remplit un athlète
   fictif par l'API (`tests/visual/seed.py` : Camille Martin, course avec tracé GPX calculé, course passée, parcours, programme, matériel, ressenti,
   rappel ; aucun service extérieur), construit l'écran et le sert par `vite preview`, puis `tests/visual/pages.mjs` (`playwright-core` 1.57.0,
   dépendance de développement) parcourt 29 pages en 360 px clair, 390 px sombre et 1280 px : **échec** sur une erreur JavaScript, un débordement
   horizontal ou un texte sous 12,5 px ; captures en pièce jointe (7 jours). **Une nouvelle page s'ajoute à `PAGES`.** Premier passage : onglet
   « Cette semaine » de Renfo sur deux lignes à 360 px (devenu « Semaine ») ; ancienne carte « Recommandation du coach / Test physiologique »
   (`physiological_test_proposals`) visible sur Aujourd'hui pour un nouvel athlète, avec un texte technique : à retirer (signalé à l'athlète).
300. ✅ Ancienne carte « Test physiologique » retirée (version 1.154.4, demande de l'athlète : doublon de la carte des tests, texte technique) :
   `get_generate_planned_training_week_service` ne branche plus `AutomaticPhysiologicalTestProposalService` (plus aucune proposition
   `physiological_test_proposals` créée), `suggested_test_for` ne se bloque plus sur une ancienne proposition en attente, module écran
   `modules/physiological-tests/` supprimé (carte d'Aujourd'hui, étiquettes « Test proposé » du Plan). Seule source des tests proposés :
   `coaching/field_test_suggestion.py`. Les routes `/api/coach/physiological-tests` et `physiology/testing/` restent, inutilisées par l'écran.
301. ✅ Moteur de trajectoire découpé (version 1.154.5, sans changement de comportement : saisons de référence identiques) : `planning/trajectory/service.py`
   (1 698 → 738 lignes : entrées, résultats, `build_training_trajectory`, `build_current_week_coaching`) garde l'ordre des étapes ; les règles sont dans
   `readiness_slots.py` (préparation des courses : affûtage, allure objectif, D+ de la semaine, reprise), `week_variety.py` (alternance du dernier bloc,
   lignes droites, seuil 1, veille de sortie longue, 72 h après 50 ans, objectifs doux) et `volume_guards.py` (plafond par sortie, garde-fou 1,3,
   temps donné par l'athlète). `service.py` les réexporte : les anciens imports (`from …service import _apply_run_spike_cap`) marchent toujours.
302. ✅ Pastille des rappels (version 1.155.0, demande de l'athlète) : `reminders.seen_at` (migration `d3f5a7c9e1b2`, rappels déjà partis notés vus),
   `GET /api/reminders/unread` (`unread_count`) ; ouvrir la page (`GET /api/reminders`) marque vus les rappels partis (`service.mark_seen`) et leurs
   notifications `/reminders` ; un rappel déplacé repart non vu. Menu : `remindersBadge` (orange, nombre, `liveBadges.ts`), relu au changement de page,
   au retour sur l'app et sur `REMINDERS_CHANGED_EVENT`, effacé sur la page. Page : carte « Vient de sonner » en tête (étiquette « Nouveau », `unread`),
   hors de l'onglet « Passés ». Un rappel relié à une course ouvre la course : la pastille reste jusqu'à la visite de la page Rappels.
303. ✅ Suite du découpage (version 1.155.1, sans changement de comportement) : `api/coach.py` (1 194 → 565 lignes, les routes) avec
   `api/coach_trajectory_parts.py` (semaines de charge, préparation des courses, sorties longues prévues, week-end choc de la trajectoire) et
   `api/coach_today_response.py` (réponse du conseil du jour, briefing, récupération de la montre), réexportés par `coach.py`.
   `components/ui/SidePanel.tsx` (567 → 359 lignes) : animation d'ouverture et de fermeture dans `panelTransition.ts` (`usePanelTransition`,
   `SIDE_PANEL_ANIMATION_MS`), clavier de l'iPhone dans `panelKeyboard.ts` (`useKeyboardGap`), à côté de `panelFocus.ts` et `panelSwipe.ts`.
304. ✅ Carte foncée en tête de chaque page (version 1.156.0, demande de l'athlète, règle ajoutée aux Règles de travail) : audit des 27 pages ; passées en
   foncé : semaine du Plan (`WeekStrip`, `night` de `WeekProgressBar` / `WeekTotalsLine`), séance du jour d'Aujourd'hui (`TodaySessionCard`), carte de la
   période d'Activités (`PeriodCard`), forme du jour de Forme (`ReadinessHero tone="night"`, claire sur Aujourd'hui), meilleurs temps de Progression
   (`widgets/BestEffortsCard`), « Nouveau parcours » de Navigation, « Prochaine course » de Matériel quand il n'y a pas de chaussures en tête
   (`RaceReadyCard night`), et nouvelle carte « Tes papiers » de Mes documents
   (`documents/PapersHero.tsx`, règles pures `papers.ts` : PPS, licence, pièce d'identité, personne à prévenir ; une licence valable dispense du PPS).
   Sur une carte foncée, `CardPrimaryButton` devient blanc. Déjà foncées : Coach, Météo, Ressenti, Renfo, Bibliothèque, Nutrition, Budget,
   Notifications, Bilan, Courses, course, sortie, séance (« Le cœur de la séance »), profils, Vue d'ensemble. Laissés clairs : menus de rubriques, éditeur de parcours, Rappels (1.156.1, l'athlète n'en voulait pas).
305. ✅ Audit du 2026-12-31 (version 1.156.1) : Journal vide, montre et plan d'accord, `npm audit` à 0, contrôle visuel sans défaut. Corrigé :
   **une seule règle « séance en plus »** (`training/extra_session.py` `is_extra_session`, `core/training/extraSession.ts` `isOffProgramme`) : type
   `supplementary`, ou séance créée par l'application avec une marque (`strength_log_id`, `optional_strength`, `generated_strength`, `field_test`) ; le
   renfo guidé du 30/12 (type `strength`) comptait comme séance du programme (« 3/4 » au lieu de « 2/3 · + 3 en plus »), dans `split_week_work`, la
   projection de charge, le bilan, la suppression et les étiquettes « En plus ». **« Sous la cible » seulement si une séance du programme est passée sans
   être faite** (`on_track` de `weekly_assessment._resolve_status`, séances annulées comprises dans les manquées) : sinon l'écart ne vient que de la charge
   mesurée par la montre, plus basse que l'estimation. Rappels : carte foncée retirée (demande de l'athlète).
306. ✅ Séances à répétitions revues et interface harmonisée (version 1.157.0, demande de l'athlète : audit VMA / seuil face à la littérature, puis
   visuel). **Rotation** : `planning/weekly/week_number.py` `continuous_week_number` (semaines depuis le lundi 2025-12-29) remplace le numéro ISO,
   qui repartait de 1 au Nouvel An et répétait la même parité ; `_first_fitting_variant` ne tourne que sur les formes qui tiennent dans le temps
   (55 min donnaient trois fois la même). **VMA** : courte en base, de courte à longue en développement, aucune fraction seule sous 2 min en
   spécifique (`_VO2MAX_SPECIFIC_VARIANTS`) ; 4 min avec 3 min de récupération ; allure 93 % (4 min) à 102,5 % (≤ 1 min) ; au moins 9 min de travail
   dans une pyramide ou un fartlek. **Durée** : `lengthen_established_quality` (`duration/allocator.py`) : +10 min de seuil, +5 min de VMA après trois
   séances faites en 10 semaines, semaine de charge, développement ou spécifique, si le jour le permet. Sources : Buchheit et Laursen 2013,
   Wen 2019, Fleckenstein 2024 (les deux premières lues en résumé seulement). **Écran** : `.oc-page-shell` (`index.css`) = cadre de **toutes** les
   pages, `oc-page-title` / `oc-page-eyebrow` = titres, `components/ui/BackLink.tsx` = retour, `components/ui/roundTool.ts` = petits boutons ronds,
   `ActionMenu` en pilule (`night` = bouton blanc sur carte foncée), couleurs Tailwind en dur remplacées par `--oc-warning` / `--oc-danger`
   (sauf couleurs de données). **Nouvelle page : `oc-page-shell` + `oc-page-title`.**
307. ✅ Dessins des exercices et séance guidée embellis (version 1.158.0, demande de l'athlète). `figure.ts` : corps en silhouettes lissées (`limb` : demi-largeurs
   de chaque côté, `smooth`, un profil par segment : `THIGH_SHAPE`, `SHIN_SHAPE`, `TRUNK_SHAPE`…), ombre et lumière par croissants (`volume`), muscle en fuseau
   qui gonfle avec l'effort (`effort` de `figureShapes`), chaussures à semelle, visage de profil, haltères et kettlebell en volume ; formes de finition marquées `detail`,
   retirées sur une vignette (< 90 px, 30 images/s). De face, les deux côtés s'allument (`SHOULDERS_FRONT`, `CALF_FRONT`, segment `farUpper`). Rythme : sauts avec
   gravité et sans arrêt en l'air (`isJump`), gammes et jacks enchaînés avec rebond (`quick` = hauteur en px), `eyesClosed`. Cadre au plus près du geste
   (`topOf`, plus court pour un exercice au sol ; l'ancien champ `tall` est retiré), tapis au sol (`needsMat`), flèches qui s'allongent. Séance guidée : dessin dans sa carte,
   chrono en anneau (`GuidedStrength/TimerRing.tsx`, orange les trois dernières secondes, gris en pause), transition compacte où l'exercice suivant est visible sans défiler.
   **Un nouvel exercice ne demande toujours que ses poses** ; toute pose se vérifie à l'œil.
308. ✅ Ménage du code (version 1.158.1, demande de l'athlète : « code mort ou mal optimisé », rien de visible). **Retiré (≈ 13 000 lignes avec les tests)** :
   ancien système de tests physiologiques (`physiology/testing/`, routes `/api/coach/physiological-tests`, débranché au point 300 ; la table
   `physiological_test_proposals` et son modèle restent, sans migration ; le type de séance `physiological_test` sert toujours aux tests de terrain),
   `sport_disciplines` transmis partout pour lui seul (le champ du profil reste), contexte du jour `daily_contexts` (remplacé par le Ressenti, table vide
   gardée), routes jamais appelées par l'écran (`/api/coach/constraints`, `/api/daily-context/today`, `/api/coach/weeks/{lundi}/generate`,
   `strength/options`, `products/kinds`, `profile/reset`, `unread-count`, `badge/reset`, `PATCH /api/races/{id}/activity`), méthodes seulement testées,
   33 jetons et 8 classes CSS. **Lectures groupées** : `training/period_reads.py` (`over_period(service, athlète, début, fin)` : même service branché sur
   une seule lecture des sorties et des séances) pour la charge récente, l'historique, la semaine et le cycle ; `list_between` des ressentis.
   **Un calcul répété jour par jour ou semaine par semaine passe par `over_period`**, jamais par une lecture par jour. Contrôlé : réponses des
   142 routes de lecture identiques avant et après sur copie de base, saisons de référence inchangées.
309. ✅ Dessins d'exercices fidèles au geste (version 1.158.2, captures de l'athlète : gainage latéral sur les genoux, coquillage, marche latérale
   « pas ressemblants »). `figure.ts`, vue de face : chaussures à plat vues de devant, genoux qui viennent vers nous (35 % de l'écart ; `open: true`
   = genoux franchement ouverts : sumo, cosaque, fentes latérales), coudes choisis tout seuls (ils s'écartent et pendent ; ne fixer `elbows` que si
   besoin). `ea` / `eb` = coude imposé (avant-bras ou bras raccourci qui vient vers nous), `mat` = tapis en perspective pour un corps couché sur le
   côté (jambe proche `n` = jambe du **dessus**), `band: 'hands' | 'knees'` = élastique entre les mains ou en boucle au-dessus des genoux.
   **Un exercice « à l'élastique » montre son élastique** ; une flèche ne barre jamais le corps.
310. ✅ Scanner son matériel et garder les factures (version 1.159.0, demande de l'athlète). **Code-barres** : « Scanner le code-barres » à l'ajout
   (`ItemForm`, même `BarcodeScanner` que la Nutrition, règles pures `equipment/scan.ts`), `GET /api/equipment/barcode/{code}`
   (`api/equipment_purchases.py`) : d'abord les codes déjà enregistrés par l'athlète (table `equipment_barcodes`, écrite par `PUT` après l'ajout), puis
   UPCitemdb (100 recherches par jour **pour tout le serveur**, bonne pour les chaussures) et Open Products Facts
   (`integrations/product_barcode.py`, réponses gardées 24 h ; une panne = `unavailable`, jamais « inconnu » ; seul le code part).
   `equipment/barcode_product.py` (règles pures) tire du titre du vendeur type, modèle, catégorie ; **pointure seulement si son système est sûr**
   (US, UK, EU), jamais de prix. **Factures** : table `purchase_proofs` (migration `e5a7c9b1d3f4`, fichier chiffré, `ref_id` sans clé étrangère : la
   preuve survit à l'objet, 300 par athlète, 8 Mo), `GET/POST /api/equipment/proofs`, `GET .../{id}/file`, `DELETE .../{id}` ; date d'achat du
   formulaire, sinon celle de Budget. Écran : `equipment/proofs/` (fiche d'un objet et d'une montre), carte `documents/InvoicesCard.tsx`, recherche
   globale ; photo de plus de 1,5 Mo réduite sur l'appareil (`core/files/lightenPhoto.ts`).
311. ✅ Filigranes des cartes foncées et une seule carte foncée par page (version 1.160.0, maquette B « Motif » en « Léger » choisie par l'athlète) :
   `components/ui/NightWatermark.tsx` (`motif`), dessins calculés dans `nightMotifs.ts` (cadre 400 × 200, `NightMotif`), règles `.oc-night-watermark`
   dans `index.css` (à droite, effacé vers le texte et vers le bas ; posé en bas pour `week`, `steps`, `progress`). La carte porte `oc-watermarked` ;
   avec `Card`, prop `watermark`. Une carte qui a déjà son vrai relief (course, sortie, bilan de l'année) n'en reçoit pas, et **un motif en barres ou en
   courbe ne se pose jamais derrière de vraies barres** (il se lirait comme des données). Séance du jour : toujours le pictogramme du sport.
   **Règle rappelée par l'athlète : seule la carte la plus importante de la page est foncée.** Repassés en clair : prochaine course et bilan de la
   semaine d'Aujourd'hui, bilan de la page du coach, débrief de la séance sous une sortie (`tone="surface"` de `DebriefSection`), « Le cœur de la
   séance » d'une séance faite (le débrief y est foncé). « Ajouter une séance » : anciens fonds transparents et texte noir du bouton retirés.
   **Nouvelle carte foncée en tête = `NightWatermark` avec le motif de la page.**
312. ✅ Niveau et tolérance à la fatigue pris en compte par le coach (version 1.161.0, demande de l'athlète). Règles pures `planning/athlete/level.py`.
   **Niveau** = point de départ pendant les six premières semaines du programme (`DISCOVERY_DAYS`), ensuite les séances faites décident : premières séances de seuil et
   de VMA à mi-chemin (avancé) ou complètes (expert) (`starting_sessions`), plancher du renfo (`strength_floor`). **Débutant : une seule séance dure par semaine tant
   qu'il reste débutant** (`_limit_hard_sessions` dans `trajectory/week_variety.py`, la séance gardée alterne d'une semaine à l'autre, l'autre devient un footing ;
   `maximum_quality_exposures` de `weekly_demand.py` n'est lu nulle part : ne pas s'y fier). **Tolérance** (`athlete_profiles.fatigue_tolerance`, migration
   `a7c9e2b4d6f1`, `prudent` / `normal` / `hardened`) : semaines de charge avant une semaine allégée (2 / 2 à 3 / 3) et alerte de fatigue (récupération de la montre
   80 / 70 / 60 %, charge 1,5 / 2 / 2,5 × le seuil critique). Plafonds de sécurité identiques pour tous. L'ancien `fatigue_threshold` reste en base, non lu. Proposé au premier
   réglage d'après le temps de course (`profile/sport/levels.ts` : < 2 h ou inconnu débutant et prudent, 2 à 5 h intermédiaire, 5 à 8 h avancé, au-delà expert), choix expliqués
   par `LevelFields` (aussi dans « Ta semaine type »). **Propositions** comme la VMA (`coaching/level_suggestion.py`, `services/level_suggestion.py`,
   `GET /api/profile/level-suggestion`, `POST .../apply`, carte `profile/LevelSuggestionCard.tsx` sur Aujourd'hui et le profil) : niveau d'après volume, régularité et
   séances dures tenues, tolérance d'après ressenti, VFC et FC de repos des semaines de charge ; jamais pendant la découverte ni un arrêt, refus respecté 8 semaines sur l'appareil.
   Saisons de référence `trail-42km-debutant-prudent` et `trail-42km-endurci`.
313. ✅ Point faible, bilan de bloc et coup de pouce aux nouveaux (version 1.162.0, demande de l'athlète). **Point faible** : `coaching/weak_point.py` (règles pures, note 1 =
   « coûte vraiment du temps ») pour la prochaine course à 21–200 jours, hors course d'entraînement : montée (facteurs de `climb_profile` / coût de Minetti, +5 %), descente (aussi
   lente qu'à plat), endurance longue (dérive 8 %, ou 2e moitié 10 % plus lente via `pace_fade`, course ≥ 2 h), seuil / VMA (VMA **testée** depuis moins de 16 semaines seulement).
   Sans mesure : `unknown` ; rien ne ressort : `balanced` ; **ces deux valeurs laissent le plan strictement inchangé**. Priorité choisie à la création de la 1re semaine du bloc et gardée
   (`weekly_training_plans.training_focus`, migration `b9d1f3a5c7e4`, `services/training_focus.py`, `training_focus_provider`) ; une semaine déjà créée ne change jamais. Effet
   (`weekly/training_focus.py`) : la **nature** des séances, jamais leur nombre ni la charge : cycle en courant une fois sur deux (`focused_cycle`), relief deux semaines sur trois
   (`two_weeks_in_three`), seuil 1 plus souvent pour l'endurance, `_apply_running_focus` sur route. **Bilan de bloc** : `coaching/block_review.py` (bloc = jusqu'à la semaine allégée,
   6 semaines au plus, jugé dès 3 semaines et 60 % de séances faites), calculé à la lecture, `GET /api/coach/training-block`, `coach/TrainingBlock/` (carte « Ta priorité » du
   Coach, rappel de trois jours sur Aujourd'hui) ; repris par « Pourquoi cette séance » et CoachIA. **Nouveaux** : `services/newcomer_nudge.py` (type `getting_started`, secours
   e-mail, 10 h–19 h) : **un seul message** entre 2 et 14 jours après l'inscription, qui nomme la première étape manquante (profil, montre, programme) ; `users.setup_nudge_sent_on`.
314. ✅ Pages affichées tout de suite et semaine plus claire (version 1.163.0, demande de l'athlète). `frontend/src/core/cache/remembered.ts` : **`useRemembered(clé, initial)` remplace
   `useState` pour toute donnée lue sur le serveur et affichée** (la clé nomme la donnée et son objet, « race-course:<id> ») ; la page repart de la dernière valeur, la lecture habituelle la
   met à jour ; `loading` = en attente **et** `!isRemembered(clé)`. En mémoire seulement, une heure au plus et le jour même ; rien n'est gardé si la valeur est vide ; **toute écriture sur
   l'API vide la mémoire** (`installRememberedReset`), connexion et déconnexion comprises. Jamais pour un formulaire en cours de saisie. `src/test/setup.ts` la vide avant chaque test.
   « Cette semaine » (Aujourd'hui, Plan, Coach) : `extra_minutes` de `/api/coach/weeks/{lundi}/progress`, `programmeMinutes` et `extraText` de `weekLoad.ts` ; le temps prévu ne se compare
   qu'au temps du programme, le temps en plus est un second segment plus pâle de `WeekProgressBar`.

## État de la VM (audit du 2026-12-03)
Dépôt : `main` = `origin/main` (c9b83701), aucun commit non poussé ; seul `CLAUDE.md` n'était pas suivi.
Branches fusionnées supprimées le 2026-12-06 ; restent `archive/pre-ai-cleanup-2026-11-22` et deux branches historiques non fusionnées (`feat/sunday-weekly-coach-workflow`, `feat/weekly-debrief-history-and-athlete-approval`).

Constats VM :
5. Systemd : 1 service + 5 timers actifs, derniers runs en succès. ✅ `health-refresh` et `training-reminder` (installées hors dépôt)
   sont maintenant versionnées dans `systemd/` et gérées par `install-services.sh`.
6. Base : `data/opencoach.db` à jour (`alembic current` = head `c8e0a2d4f6b9` au 2026-12-15). ✅ Fichiers DB en 600 ; dernières sauvegardes
   dans `data/backups/` datées du 2026-11-22. ✅ `opencoach-backup.timer` installé (03:30, rétention 7 j, UMask 0077) ;
   archives conservées en local, copiées à la main sur le PC.
7. ✅ `.env` (600) : les 7 variables `OPENCOACH_AI_*` ont été retirées.
8. ✅ nginx (PR #54, #55, déployé) : écoute toujours `0.0.0.0:80`, mais `CF-Connecting-IP` et le schéma HTTPS ne sont crus
   que pour les requêtes locales du tunnel `cloudflared` ; en-têtes de sécurité ajoutés.
9. ✅ Déploiement : frontend redéployé (`0.8.5-c9b8370`). Tunnel `cloudflared` réparé le 2026-12-03 (token manquant, service en boucle).
10. Tests/lint : `pytest -q` 2854 OK ; `npm run lint` et `npm run build` OK. ✅ ruff 0.17.6 ajouté aux dépendances `[dev]` avec `[tool.ruff]`
    (règles E4/E7/E9/F) : 0 alerte, ruff exécuté en CI.
    ✅ Tests en doublon : 8 doublons identiques supprimés, 4 variantes masquées renommées et réactivées.
