# Installation, réinstallation et mise à niveau d’OpenCoach

Ce document décrit la procédure de référence pour installer OpenCoach, mettre à niveau une installation existante et reconstruire complètement l’application sur une nouvelle machine virtuelle.

L’objectif est qu’une VM Debian 13 neuve, le dépôt Git, la configuration locale et une sauvegarde des données suffisent à remettre OpenCoach en service.

## Installation rapide

Il te faut une machine ou une VM **Debian 13** neuve, un compte avec `sudo` (pas `root`), un accès à Internet et environ 5 Go libres.

```bash
sudo apt update && sudo apt install -y git
git clone https://github.com/marmoul70/OpenCoach.git
cd OpenCoach
sudo ./scripts/bootstrap/install.sh
```

Le script installe tout, crée le fichier `.env` et génère les clés secrètes : **rien à remplir à la main**. À la fin, il affiche l’adresse de l’application, par exemple `http://ADRESSE_IP_DU_SERVEUR`.

Ensuite, dans le navigateur :

1. crée ton compte : le premier compte est l’administrateur ;
2. complète ton profil sportif ;
3. relie ta montre dans **Réglages → COROS** ou **Réglages → Intervals.icu** (Garmin, Suunto, Polar et les autres passent par Intervals.icu) ;
4. ajoute tes courses, puis crée ton programme dans **Plan**.

La carte **« Pour bien démarrer »** de la page Aujourd’hui suit ces étapes et mène à chacune ; « Fais ton premier réglage » estime ce que tu ne connais pas encore (FC max, zones, VMA).

D’autres coureurs veulent l’utiliser ? Envoie-leur une invitation depuis **Administration → Invitations** : chacun crée son compte avec le lien reçu (valable 7 jours) et garde ses données séparées. La page de connexion propose aussi « Demander une invitation » : la demande t’arrive en notification.

Tu reprends une ancienne installation ? Sur le premier écran, choisis **« Restaurer une sauvegarde »** au lieu de créer un compte (section 16).

Le calcul d’itinéraires télécharge environ 1 Go de cartes. Pour t’en passer : `sudo ./scripts/bootstrap/install.sh --without-routing`.

| Tu veux… | Va à |
|---|---|
| Installer pas à pas | [section 4](#4-installation-complète-sur-une-nouvelle-vm) |
| Accéder à l’application, depuis Internet aussi | [section 7](#7-accès-à-lapplication) |
| Mettre à jour | [section 8](#8-mise-à-niveau-dune-installation-existante) |
| Comprendre un problème | [sections 11 à 14](#11-vérification-des-services) |
| Tout restaurer sur une nouvelle machine | [section 16](#16-repartir-complètement-de-zéro) |
| Savoir quoi sauvegarder | [section 18](#18-que-faut-il-sauvegarder-hors-de-la-vm-) |

---

> **Principe important**
>
> Toute dépendance nécessaire au fonctionnement d’OpenCoach doit être intégrée aux scripts de bootstrap. Une installation ne doit pas dépendre d’une suite de commandes manuelles connue uniquement de la machine de développement.

---

## 1. Architecture de déploiement

OpenCoach comprend principalement :

- un backend Python / FastAPI ;
- une base SQLite gérée avec SQLAlchemy et Alembic ;
- un frontend React / TypeScript / Vite ;
- Nginx pour servir le frontend et faire reverse proxy vers l’API ;
- des unités systemd pour les services OpenCoach ;
- des timers (synchronisations COROS et Intervals.icu, santé, rappels, débrief, sauvegarde) ;
- BRouter, le calcul d’itinéraires de la page Navigation, en service de l’utilisateur (`127.0.0.1:17777`).

En exploitation, le backend FastAPI écoute uniquement sur l’interface locale :

```text
127.0.0.1:8000
```

Nginx constitue le point d’entrée HTTP :

```text
Navigateur
    |
    v
Nginx :80
    |
    +---- / --------> Frontend OpenCoach
    |
    +---- /api/ ----> FastAPI 127.0.0.1:8000
```

L’accès depuis le réseau local se fait donc simplement avec :

```text
http://ADRESSE_IP_DU_SERVEUR
```

Il n’est pas nécessaire d’ajouter `:8000` ou `:5173`.

---

## 2. Environnement de référence

L’installation OpenCoach actuelle cible :

- Debian 13 ;
- Python 3.13 ;
- environnement virtuel Python `.venv` ;
- Node.js ;
- npm ;
- Nginx ;
- systemd ;
- Git ;
- SQLite.

Les scripts de bootstrap vérifient l’environnement et installent les paquets système déclarés par le projet.

---

## 3. Scripts principaux

### Installation complète

```bash
sudo ./scripts/bootstrap/install.sh
```

### Installation complète en environnement de développement

```bash
sudo ./scripts/bootstrap/install.sh --dev
```

Le mode `--dev` installe également les dépendances de développement.

### Options facultatives

```bash
sudo ./scripts/bootstrap/install.sh --without-routing   # sans le calcul d’itinéraires (environ 1 Go de cartes)
sudo ./scripts/bootstrap/install.sh --ia                # avec CoachIA, la discussion IA facultative
```

Les mêmes options existent pour `upgrade.sh`. Sans `--ia`, aucune IA n’est installée.

### Mise à niveau

```bash
sudo ./scripts/bootstrap/upgrade.sh
```

### Mise à niveau en développement

```bash
sudo ./scripts/bootstrap/upgrade.sh --dev
```

### Mise à niveau avec récupération Git

```bash
sudo ./scripts/bootstrap/upgrade.sh --pull
```

### Mise à niveau développement avec récupération Git

```bash
sudo ./scripts/bootstrap/upgrade.sh --dev --pull
```

L’option `--pull` est volontairement explicite. Le script ne doit pas modifier le dépôt Git sans demande. La récupération utilise un fast-forward uniquement afin d’éviter la création automatique d’un merge pendant un déploiement.

---

## 4. Installation complète sur une nouvelle VM

Cette procédure est celle à suivre lorsqu’on repart entièrement de zéro.

### 4.1 Créer la VM

Installer une nouvelle VM sous Debian 13.

Une fois connecté :

```bash
sudo apt update
sudo apt upgrade -y
```

Git est nécessaire pour récupérer OpenCoach :

```bash
sudo apt install -y git
```

Les autres dépendances applicatives doivent être prises en charge par le bootstrap OpenCoach.

### 4.2 Récupérer le dépôt

Créer le répertoire de travail :

```bash
mkdir -p ~/Projects
cd ~/Projects
```

Cloner OpenCoach :

```bash
git clone https://github.com/marmoul70/OpenCoach.git
```

Entrer dans le projet :

```bash
cd OpenCoach
```

Contrôler le dépôt :

```bash
git status
```

### 4.3 Configuration locale (`.env`)

Il n’y a rien à préparer pour une première installation. Le script crée `.env` à partir de `.env.example`, puis génère :

- la clé de chiffrement des identifiants (`OPENCOACH_SECRET_KEY`) ;
- le secret des sessions (`OPENCOACH_AUTH_SESSION_SECRET`) ;
- les clés des notifications (`OPENCOACH_VAPID_*`).

Une valeur déjà présente n’est jamais remplacée. Les identifiants COROS et Intervals.icu et le serveur d’e-mails se règlent dans l’application, pas dans ce fichier. Les options facultatives sont expliquées dans `.env.example`.

#### Règle de sécurité

Ne jamais ajouter `.env` au dépôt Git. Garde-en une copie en lieu sûr : sans `OPENCOACH_SECRET_KEY`, les identifiants enregistrés ne peuvent plus être déchiffrés.

### 4.4 Lancer l’installation

```bash
sudo ./scripts/bootstrap/install.sh
```

Pour développer OpenCoach, ajoute les outils de test :

```bash
sudo ./scripts/bootstrap/install.sh --dev
```

### 4.5 Ce que fait `install.sh`

Le bootstrap orchestre l’installation complète :

```text
Validation de Debian
        |
        v
Vérification / installation des paquets système
        |
        v
Installation applicative
        |
        +--> environnement virtuel Python
        +--> dépendances Python verrouillées
        +--> dépendances frontend
        +--> build Vite
        +--> migrations Alembic
        |
        v
Installation des services
        |
        +--> systemd
        +--> backend FastAPI
        +--> synchronisations COROS et Intervals.icu
        +--> santé, rappels, débrief et sauvegarde
        +--> frontend compilé
        +--> Nginx
        |
        v
Outils du compte utilisateur
        |
        +--> Java, BRouter et cartes de France
        +--> cloudflared (accès depuis Internet, réglé ensuite dans l’application)
        +--> Node.js 22 (--dev seulement)
        +--> CoachIA (--ia seulement)
        |
        v
OpenCoach opérationnel
```

Le bootstrap doit être préféré à une installation manuelle composant par composant.

---

## 5. Installation applicative seule

Le script :

```bash
sudo ./scripts/bootstrap/install-application.sh
```

permet de préparer la partie applicative.

En développement :

```bash
sudo ./scripts/bootstrap/install-application.sh --dev
```

Il prend notamment en charge :

- la création ou la réutilisation de `.venv` ;
- la mise à jour de pip ;
- l’installation du package Python OpenCoach ;
- les contraintes Python verrouillées ;
- les dépendances de développement lorsque `--dev` est utilisé ;
- `npm ci` pour le frontend ;
- `npm run build` ;
- la vérification de `frontend/dist/index.html` ;
- `alembic upgrade head`.

Ce sous-script est normalement appelé par `install.sh` ou `upgrade.sh`.

---

## 6. Installation des services seule

Le script :

```bash
sudo ./scripts/bootstrap/install-services.sh
```

redéploie les éléments d’exploitation.

Il prend notamment en charge :

- les permissions nécessaires ;
- les unités systemd OpenCoach ;
- le backend ;
- les timers (COROS, Intervals.icu, santé, rappels, débrief, sauvegarde) ;
- le déploiement du frontend compilé ;
- la configuration Nginx ;
- l’activation des services.

Ce sous-script est normalement appelé automatiquement.

---

## 6 bis. Calcul d’itinéraires et outils du compte

Le script :

```bash
sudo ./scripts/bootstrap/install-user-tools.sh
```

est appelé à la fin de `install.sh` et de `upgrade.sh`. Il installe, dans le compte propriétaire du projet :

- Java (Temurin), BRouter et les cartes de France dans `~/.local/opt/brouter` (environ 1 Go, 2,5 Go libres demandés) ;
- le service `opencoach-brouter` et la mise à jour mensuelle des cartes, actifs sans session ouverte (`loginctl enable-linger`) ;
- avec `--dev`, Node.js 22 dans `~/.local/opt`, exigé par les tests du frontend (le Node 20 de Debian suffit à construire l’application).

Les versions sont fixées et contrôlées par empreinte SHA-256. Les cartes déjà présentes ne sont pas retéléchargées.
Un échec n’interrompt pas l’installation : OpenCoach utilise alors le service public brouter.de.
L’option `--without-routing` de `install.sh` et `upgrade.sh` évite ce téléchargement.

Vérifier le service, sans sudo :

```bash
systemctl --user status opencoach-brouter.service --no-pager
```

### Ce qui se règle ensuite dans l’application

- **Accès depuis Internet** : `cloudflared` est déjà installé ; colle le jeton de ton tunnel Cloudflare dans **Administration → Accès internet**. L’encart « Chez Cloudflare » explique comment l’obtenir. Le jeton est essayé avant d’être gardé : un jeton faux ne coupe jamais l’accès.
- **Copie des sauvegardes hors de la VM** : **Administration → Sauvegardes → Copie vers le NAS** (partage réseau SMB, sans montage ni sudo), avec « Chiffrer les copies » pour protéger chaque archive par une phrase secrète. Voir aussi la section 18.
- **Surveillance depuis l’extérieur** : **Administration → Surveillance** accepte deux adresses de pulsation (healthchecks.io ou équivalent) : le serveur s’y signale toutes les 15 minutes, la sauvegarde après chaque nuit réussie. Le service externe te prévient si la VM s’arrête.
- **Serveur d’e-mails** : **Administration → E-mail**, pour les invitations, le souvenir de l’année et les messages de secours des athlètes sans notifications.
- **Confidentialité** : **Administration → Confidentialité**, nom et e-mail du responsable de l’instance, affichés dans les conditions et la politique de confidentialité.
- **CoachIA** (facultatif) : installé seulement avec `--ia` ; chaque athlète branche ensuite son propre compte Claude dans **Réglages → CoachIA**.

---

## 7. Accès à l’application

À la fin du bootstrap, OpenCoach affiche l’adresse d’accès déterminée pour le serveur.

Exemple :

```text
http://192.168.1.10
```

Depuis une autre machine du réseau :

```text
http://ADRESSE_IP_DU_SERVEUR
```

Nginx écoute sur le port HTTP standard `80`, d’où l’absence de port explicite dans l’adresse.

Cette adresse ne fonctionne que sur le réseau local. Pour installer l’application sur le téléphone avec les notifications, il faut une adresse en **HTTPS**, par exemple avec un tunnel Cloudflare (voir la section 6 bis).

---

## 8. Mise à niveau d’une installation existante

Pour une installation déjà fonctionnelle, utiliser `upgrade.sh` plutôt que refaire une installation manuelle.

En développement :

```bash
sudo ./scripts/bootstrap/upgrade.sh --dev
```

Si le script doit également récupérer les nouveaux commits :

```bash
sudo ./scripts/bootstrap/upgrade.sh --dev --pull
```

### 8.1 Dépôt Git propre obligatoire

`upgrade.sh` refuse volontairement de poursuivre si le dépôt contient des modifications locales non validées.

Contrôler avant l’upgrade :

```bash
git status
```

Le résultat attendu est équivalent à :

```text
Sur la branche main
Votre branche est à jour avec 'origin/main'.

rien à valider, la copie de travail est propre
```

Ce garde-fou empêche une mise à niveau de se mélanger avec du travail local non committé.

### 8.2 Séquence de mise à niveau

Le workflow de mise à niveau est conçu pour être conservateur :

```text
Contrôle Git
        |
        v
Éventuel git pull --ff-only
        |
        v
Lecture de la révision Alembic
        |
        v
Validation / mise à niveau de l’environnement
        |
        v
Sauvegarde SQLite
        |
        v
Vérification d’intégrité du backup
        |
        v
Réinstallation / mise à jour applicative
        |
        +--> Python
        +--> npm ci
        +--> build frontend
        +--> migrations Alembic
        |
        v
Version figée du serveur (scripts/deploy-backend.sh --no-restart)
        |
        v
Redéploiement des services
        |
        v
Vérification Alembic
        |
        v
Vérification systemd
        |
        v
Vérification HTTP frontend + API
        |
        v
Affichage de l’adresse d’accès
```

---

## 8.3 Versions figées du serveur et retour arrière

Le serveur et les tâches planifiées n’exécutent pas le dépôt Git : chaque mise en
production extrait un commit dans `~/opencoach-prod/releases/<version>-<commit>`, avec
son propre environnement Python, puis `~/opencoach-prod/current` pointe dessus. Les
données (`.env`, `data/`) restent dans le dépôt : les services les trouvent par la
variable `OPENCOACH_HOME`. Modifier le dépôt ne change donc rien à ce qui tourne.

```bash
./scripts/deploy-backend.sh               # met en production origin/main
./scripts/deploy-backend.sh <commit>      # ou un commit précis
./scripts/rollback-backend.sh --list      # versions disponibles
./scripts/rollback-backend.sh             # revient à la version précédente
```

`deploy-backend.sh` (avec le compte du projet, sans sudo) s’arrête à la première étape
qui échoue :

1. construit la version (ou reprend celle déjà construite) ;
2. vérifie que le serveur et les tâches planifiées se chargent ;
3. essaie la migration sur une copie de la base (effacée ensuite) ;
4. copie la base si une migration attend (`data/backups/avant-version-*.db`, trois
   gardées), puis migre la vraie base ;
5. bascule `current` et redémarre le serveur ;
6. contrôle `/api/health` (bonne version), `/api/health/ready` et
   `/api/auth/setup-status` pendant 60 s ; sinon, retour automatique à la version
   précédente.

Cinq versions sont gardées. Un retour arrière ne touche que le code : les migrations
d’OpenCoach ajoutent sans retirer, une version précédente fonctionne sur la base migrée.

Première activation sur une installation existante : après un premier
`deploy-backend.sh`, lancer une fois `sudo ./scripts/bootstrap/install-services.sh`
pour que les services pointent sur `~/opencoach-prod/current` (`upgrade.sh` le fait
aussi). Administration → Santé du serveur affiche « Code en service ».

---

## 9. Sauvegarde SQLite avant migration

Avant les migrations, `upgrade.sh` réalise une sauvegarde de la base SQLite.

Les sauvegardes sont placées dans :

```text
data/backups/
```

Le nom contient un horodatage, par exemple :

```text
data/backups/opencoach-20260825-205032.db
```

La sauvegarde utilise l’API de backup SQLite et non une simple copie brute du fichier.

C’est important car la base peut fonctionner avec le journal SQLite en mode WAL.

Le backup est ensuite contrôlé avec :

```sql
PRAGMA integrity_check;
```

L’upgrade ne doit pas continuer si la sauvegarde obtenue est invalide.

---

## 10. Base de données et Alembic

### Vérifier la révision

Depuis la racine du projet :

```bash
./.venv/bin/alembic current
```

La révision attendue doit correspondre à la tête des migrations :

```text
(head)
```

### Appliquer manuellement les migrations

En cas de diagnostic :

```bash
./.venv/bin/alembic upgrade head
```

En fonctionnement normal, il n’est pas nécessaire de lancer cette commande manuellement : les scripts d’installation et d’upgrade s’en chargent.

### 10.1 URL de base personnalisée

OpenCoach permet de surcharger l’URL de base avec la variable :

```text
OPENCOACH_DATABASE_URL
```

Exemple pour une base temporaire :

```bash
OPENCOACH_DATABASE_URL="sqlite:////tmp/opencoach-test.db" ./.venv/bin/alembic upgrade head
```

### 10.2 Paramètres SQLite

Pour une base SQLite fichier, OpenCoach configure notamment :

- les clés étrangères ;
- un délai d’attente en cas de verrouillage ;
- le mode WAL.

---

## 11. Vérification des services

### Backend

```bash
systemctl status opencoach-backend.service --no-pager -l
```

### Tâches planifiées

```bash
systemctl list-timers 'opencoach-*' --no-pager
```

### Nginx

```bash
systemctl status nginx.service --no-pager -l
```

### 11.1 Vérifier les ports

```bash
sudo ss -lntp
```

En déploiement normal :

- Nginx écoute sur le port `80` ;
- FastAPI écoute sur `127.0.0.1:8000` ;
- le backend ne doit pas être exposé directement en `0.0.0.0:8000`.

---

## 12. Vérifications HTTP

### Frontend

```bash
curl -I http://127.0.0.1/
```

### API

```bash
curl -s http://127.0.0.1/api/health/ready
```

Les autres adresses de l’API répondent `401` tant qu’on n’est pas connecté : c’est normal.

---

## 13. Diagnostic Nginx

Tester la syntaxe :

```bash
sudo nginx -t
```

Redémarrer si nécessaire :

```bash
sudo systemctl restart nginx
```

Afficher les dernières erreurs :

```bash
sudo tail -100 /var/log/nginx/error.log
```

Suivre le journal :

```bash
sudo tail -f /var/log/nginx/error.log
```

---

## 14. Logs du backend

Derniers messages :

```bash
journalctl -u opencoach-backend.service -n 100 --no-pager
```

Suivi en temps réel :

```bash
journalctl -u opencoach-backend.service -f
```

---

## 15. Tests de validation

Sur une machine de développement, activer éventuellement l’environnement :

```bash
source .venv/bin/activate
```

### Suite Python

```bash
pytest -q
```

### ShellCheck

```bash
./scripts/maintenance/shellcheck.sh
```

### Installation applicative

```bash
./tests/test-install-application.sh
```

### Nginx / déploiement

```bash
./tests/test-nginx-bootstrap.sh
```

### Upgrade

```bash
./tests/test-upgrade-bootstrap.sh
```

Avant un commit :

```bash
git diff --check
```

---

## 16. Repartir complètement de zéro

Cette section constitue la procédure courte de reprise après perte de la VM.

### Étape 1 — Nouvelle VM Debian 13

```bash
sudo apt update
sudo apt upgrade -y
sudo apt install -y git
```

### Étape 2 — Cloner le projet

```bash
mkdir -p ~/Projects
cd ~/Projects

git clone https://github.com/marmoul70/OpenCoach.git

cd OpenCoach
```

### Étape 3 — Lancer l’installation

```bash
sudo ./scripts/bootstrap/install.sh
```

### Étape 4 — Restaurer la sauvegarde

Ouvre OpenCoach dans le navigateur. Sur le premier écran, choisis **« Restaurer une sauvegarde »**, touche **« Choisir le fichier ZIP »** et envoie la dernière archive `opencoach-*.zip` : elle contient la base et le fichier `.env`, clés comprises.

- Une sauvegarde faite avec une version **plus ancienne** d’OpenCoach est mise à niveau automatiquement pendant la restauration.
- Une copie **chiffrée** du NAS (`opencoach-*.zip.enc`) s’envoie de la même façon : l’écran demande sa phrase secrète.
- Le serveur redémarre tout seul pour relire les clés restaurées ; l’écran attend son retour puis affiche la connexion avec « Sauvegarde restaurée ».
- Connecte-toi ensuite avec ton identifiant et ton PIN habituels.

### Étape 5 — Si l’écran ne revient pas

Relance le serveur à la main :

```bash
sudo systemctl restart opencoach-backend.service
```

#### Si l’écran répond « vient d’une version plus récente »

La sauvegarde a été faite avec un OpenCoach plus récent que celui installé : mets d’abord le code à jour (`sudo ./scripts/bootstrap/upgrade.sh --pull`), puis recommence.

Une copie chiffrée (`.zip.enc`) se déchiffre d’abord en ZIP, sans OpenCoach en marche ; la phrase secrète est demandée :

```bash
.venv/bin/python -m opencoach.commands.decrypt_backup CHEMIN/opencoach-….zip.enc
```

En dernier recours, les fichiers peuvent être remis à la main ; la mise à niveau applique ensuite les migrations. Remplace `CHEMIN/opencoach-….zip` par ton archive :

```bash
sudo systemctl stop opencoach-backend.service 'opencoach-*.timer'
mkdir -p ~/restauration && chmod 700 ~/restauration
python3 -m zipfile -e CHEMIN/opencoach-….zip ~/restauration
rm -f data/opencoach.db-wal data/opencoach.db-shm
install -m 600 ~/restauration/opencoach.db data/opencoach.db
install -m 600 ~/restauration/.env .env
sudo ./scripts/bootstrap/upgrade.sh
```

Supprime ensuite le dossier `~/restauration` : il contient tes clés.

### Étape 6 — Vérifier les services

```bash
systemctl status opencoach-backend.service --no-pager
systemctl list-timers 'opencoach-*' --no-pager
systemctl status nginx.service --no-pager
```

### Étape 7 — Vérifier HTTP

```bash
curl -I http://127.0.0.1/
curl -s http://127.0.0.1/api/health/ready
```

### Étape 8 — Accéder à OpenCoach

```text
http://ADRESSE_IP_DU_SERVEUR
```

---

## 17. Repartir de zéro sans ancienne base

Si aucune base ne doit être restaurée, ne pas créer manuellement les tables.

Lancer simplement :

```bash
sudo ./scripts/bootstrap/install.sh
```

Alembic reconstruit la structure de données à partir de l’historique des migrations du dépôt.

---

## 18. Que faut-il sauvegarder hors de la VM ?

Pour pouvoir reconstruire une instance complète après une perte de la VM, conserver au minimum :

1. le code source, normalement protégé par le dépôt Git distant ;
2. les informations permettant de reconstruire `.env` ;
3. une sauvegarde récente de `data/opencoach.db` ;
4. les éventuels secrets ou identifiants d’intégration non présents dans Git ;
5. toute autre donnée locale persistante ajoutée ultérieurement au projet.

Le dépôt Git ne doit pas contenir les secrets ni la base de production.

Le timer `opencoach-backup.timer` crée chaque nuit vers 03:30 une archive
`data/backups/opencoach-*.zip` (base SQLite + `.env`, droits 600), la relit
aussitôt comme pour une restauration (une archive qui ne se relit pas est
effacée et signalée) et supprime les archives de plus de 7 jours.

Une fois par semaine, un exercice de restauration remet l’archive dans un
dossier temporaire, la met à niveau si besoin et relit chaque table, sans
toucher à la base en service ; son résultat apparaît dans **Administration →
Santé du serveur**.

Pour en garder une copie hors de la VM sans rien faire, règle la copie vers
un NAS dans **Administration → Sauvegardes → Copie vers le NAS** : chaque
sauvegarde de nuit y est copiée, chiffrée si tu as choisi une phrase secrète
(**sans elle, une copie chiffrée ne peut pas être relue** : note-la ailleurs).
Sinon, copie régulièrement la plus récente à la main.

---

## 19. Différence entre installation et upgrade

Utiliser :

```bash
sudo ./scripts/bootstrap/install.sh --dev
```

lorsque :

- la VM est neuve ;
- OpenCoach n’est pas encore installé ;
- on reconstruit complètement l’environnement.

Utiliser :

```bash
sudo ./scripts/bootstrap/upgrade.sh --dev
```

lorsque :

- OpenCoach est déjà installé ;
- le code a évolué ;
- des migrations peuvent avoir été ajoutées ;
- les dépendances ont pu changer ;
- le frontend doit être reconstruit ;
- les services doivent être redéployés.

---

## 20. Commandes de référence

### Installation neuve — développement

```bash
sudo ./scripts/bootstrap/install.sh --dev
```

### Installation neuve — standard

```bash
sudo ./scripts/bootstrap/install.sh
```

### Upgrade — développement

```bash
sudo ./scripts/bootstrap/upgrade.sh --dev
```

### Upgrade — standard

```bash
sudo ./scripts/bootstrap/upgrade.sh
```

### Upgrade avec Git

```bash
sudo ./scripts/bootstrap/upgrade.sh --pull
```

### Upgrade développement avec Git

```bash
sudo ./scripts/bootstrap/upgrade.sh --dev --pull
```

### État Git

```bash
git status
```

### Révision DB

```bash
./.venv/bin/alembic current
```

### Backend

```bash
systemctl status opencoach-backend.service
```

### Nginx

```bash
sudo nginx -t
systemctl status nginx.service
```

### Tests

```bash
pytest -q
./scripts/maintenance/shellcheck.sh
./tests/test-install-application.sh
./tests/test-nginx-bootstrap.sh
./tests/test-upgrade-bootstrap.sh
```

---

## 21. Mise à jour des dépendances Python

OpenCoach utilise deux niveaux de déclaration pour les dépendances Python.

Le fichier :

```text
pyproject.toml
```

décrit les dépendances requises par le projet et les plages de versions acceptées.

Le fichier :

```text
requirements/constraints.txt
```

contient les versions exactes validées pour OpenCoach.

Il permet d’obtenir un environnement Python reproductible lors :

- d’une nouvelle installation ;
- d’une reconstruction complète de la VM ;
- d’une mise à niveau ;
- de l’exécution de la CI GitHub.

`requirements/constraints.txt` est généré automatiquement avec `pip-tools`.

Il ne doit pas être modifié manuellement.

### 21.1 Ajouter une dépendance Python

Une nouvelle dépendance permanente ne doit pas être ajoutée uniquement avec :

```bash
pip install nom-du-paquet
```

Cette commande peut servir temporairement pour tester une bibliothèque, mais la dépendance définitive doit être déclarée dans :

```text
pyproject.toml
```

Exemple pour une dépendance applicative :

```toml
dependencies = [
    "fastapi>=0.141,<1",
    "nouvelle-bibliotheque>=1,<2",
]
```

Pour une dépendance réservée au développement :

```toml
[project.optional-dependencies]
dev = [
    "pytest>=8,<9",
    "pip-tools>=7.6,<8",
]
```

### 21.2 Régénérer le verrouillage

Après toute modification d’une dépendance dans `pyproject.toml`, exécuter :

```bash
./scripts/maintenance/update-python-dependencies.sh
```

Le script :

1. vérifie l’environnement virtuel OpenCoach ;
2. vérifie que `pip-tools` est disponible ;
3. régénère `requirements/constraints.txt` ;
4. verrouille les dépendances directes et transitives ;
5. verrouille également les dépendances nécessaires au build Python ;
6. exécute `pip check` ;
7. signale les erreurs avant le commit.

### 21.3 Workflow lors de l’ajout d’un package

```text
Modification de pyproject.toml
        |
        v
./scripts/maintenance/update-python-dependencies.sh
        |
        v
requirements/constraints.txt régénéré
        |
        v
Tests OpenCoach
        |
        v
Contrôle du diff
        |
        v
Commit pyproject.toml + constraints.txt
```

Après la régénération, lancer au minimum :

```bash
pytest -q
./scripts/maintenance/shellcheck.sh
git diff --check
```

Si une dépendance frontend a également été modifiée :

```bash
cd frontend
npm run lint
npm run build
cd ..
```

### 21.4 Ne pas modifier le lock manuellement

Ne jamais éditer directement :

```text
requirements/constraints.txt
```

Toute modification doit provenir de :

```bash
./scripts/maintenance/update-python-dependencies.sh
```

Cela garantit que le fichier reste cohérent avec `pyproject.toml` et que les dépendances transitives sont prises en compte.

### 21.5 Installation reproductible

Les scripts d’installation utilisent automatiquement :

```text
requirements/constraints.txt
```

avec les contraintes pip runtime et build.

La CI GitHub utilise le même fichier.

Ainsi, pour un commit OpenCoach donné :

```text
VM OpenCoach
      |
      +---- requirements/constraints.txt
      |
GitHub Actions
      |
      +---- requirements/constraints.txt
```

les deux environnements utilisent les mêmes versions Python validées.

### 21.6 Quand faut-il régénérer le lock ?

Régénérer `requirements/constraints.txt` lorsque :

- une dépendance est ajoutée dans `pyproject.toml` ;
- une dépendance est supprimée ;
- une plage de version est modifiée ;
- on souhaite volontairement mettre à jour les versions verrouillées ;
- `pip-tools` lui-même est mis à jour.

Ne pas régénérer le lock automatiquement à chaque démarrage ou à chaque installation.

Le lock représente les versions validées du projet et doit évoluer volontairement avec un commit.

---

## 22. Règles de maintenance du bootstrap

Pour conserver une installation reproductible :

- toute nouvelle dépendance système doit être déclarée dans les scripts prévus à cet effet ;
- toute nouvelle dépendance Python doit être déclarée dans `pyproject.toml` ;
- après toute modification Python, `requirements/constraints.txt` doit être régénéré avec `./scripts/maintenance/update-python-dependencies.sh` ;
- toute nouvelle dépendance frontend doit être déclarée dans `package.json` et verrouillée dans `package-lock.json` ;
- toute modification de schéma de base doit passer par Alembic ;
- les services nécessaires doivent être gérés par les scripts bootstrap ;
- une étape manuelle indispensable à l’installation doit être considérée comme une dette à automatiser ;
- les scripts Bash doivent utiliser les fonctions de log OpenCoach ;
- les scripts doivent rester vérifiables par ShellCheck et par les tests bootstrap.

---

## 23. Objectif de reproductibilité

La cible du système d’installation OpenCoach est la suivante :

> **Une VM Debian 13 neuve + le dépôt Git + la configuration locale + une sauvegarde des données doivent suffire pour reconstruire OpenCoach.**

Cette règle doit être conservée lors des évolutions futures du projet.

L’utilisation de l’application est expliquée dans sa page **Documentation**. Ce guide reste dans le dépôt pour être lisible même quand OpenCoach n’est plus accessible.

---

## 24. Workflow hebdomadaire automatisé

OpenCoach exécute automatiquement le workflow de fin de semaine le dimanche soir.

À partir de 20:00, OpenCoach vérifie toutes les 15 minutes si la dernière séance
de la semaine est terminée et suffisamment synchronisée.

Lorsque la semaine devient éligible, le workflow enchaîne :

1. la clôture de la semaine ;
2. le débrief hebdomadaire ;
3. l'adaptation du planning N+1 ;
4. l’envoi de la séance du lundi à la montre COROS et à Intervals.icu ;
5. la notification Push indiquant que le programme est prêt.

Le timer opencoach-weekly-debrief.timer fonctionne le dimanche de 20:00 à
23:45 et lance opencoach-weekly-debrief.service.

Les unités sont versionnées dans :

- systemd/opencoach-weekly-debrief.service
- systemd/opencoach-weekly-debrief.timer

Le workflow est idempotent : un débrief déjà clôturé, un planning déjà appliqué
et une notification déjà envoyée ne sont pas dupliqués.

Le champ notification_sent_at n'est renseigné qu'après une livraison Push
réussie vers au moins un abonnement.

Le timer opencoach-training-reminder.timer fonctionne uniquement du lundi au
samedi à 20:00 afin de ne pas envoyer le dimanche un rappel basé sur un planning
qui pourrait encore être modifié par le débrief hebdomadaire. Il envoie aussi la
séance du lendemain à la montre COROS et à Intervals.icu (et son parcours associé).
