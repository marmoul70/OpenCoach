#!/usr/bin/env bash
# OpenCoach — mise en production du serveur depuis une version figée.
#
# Le serveur et les tâches planifiées ne tournent plus sur le dépôt de
# développement : chaque version est extraite d'un commit (git archive) dans
# ~/opencoach-prod/releases/<version>-<commit>, avec son propre environnement
# Python, puis ~/opencoach-prod/current pointe dessus. Les données (.env, data/)
# restent dans le dépôt, désigné par OPENCOACH_HOME.
#
# Étapes, chacune bloquante :
#   1. construire la version (ou la reprendre si elle existe déjà) ;
#   2. vérifier qu'elle se charge (serveur et tâches planifiées) ;
#   3. essayer la migration sur une copie de la base ;
#   4. copier la base si une migration attend, puis migrer la vraie base ;
#   5. basculer `current`, redémarrer le serveur ;
#   6. contrôler la santé et la version : en cas d'échec, retour automatique à la
#      version précédente.
#
# Usage : scripts/deploy-backend.sh [référence git]   (défaut : origin/main)
#         --no-restart   bascule sans redémarrer le serveur (installation)

set -Eeuo pipefail

SCRIPT_DIR="$(cd -- "$(dirname -- "${BASH_SOURCE[0]}")" && pwd)"
PROJECT_ROOT="$(cd -- "$SCRIPT_DIR/.." && pwd)"
# shellcheck source=lib/log.sh
source "$PROJECT_ROOT/scripts/lib/log.sh"
# shellcheck source=lib/release.sh
source "$PROJECT_ROOT/scripts/lib/release.sh"

REF="origin/main"
RESTART=1
KEEP_RELEASES=5

for argument in "$@"; do
    case "$argument" in
        --no-restart) RESTART=0 ;;
        -h|--help)
            sed -n '2,22p' "$0" | sed 's/^# \{0,1\}//'
            exit 0
            ;;
        *) REF="$argument" ;;
    esac
done

if (( EUID == 0 )); then
    log_error "deploy-backend.sh se lance avec le compte du projet, pas avec sudo."
    exit 1
fi

cd "$PROJECT_ROOT"

if [[ "$REF" == origin/* ]]; then
    git fetch --quiet origin || log_warning "Dépôt distant injoignable : utilisation de la copie locale de $REF."
fi

COMMIT="$(git rev-parse --short=7 "$REF^{commit}")"
VERSION="$(git show "$COMMIT:VERSION" | tr -d '[:space:]')"
NAME="$VERSION-$COMMIT"
RELEASE_DIR="$RELEASES_ROOT/releases/$NAME"
PREVIOUS="$(current_release_name)"

log_info "Mise en production d'OpenCoach $VERSION ($COMMIT)"
mkdir -p "$RELEASES_ROOT/releases"


build_release() {
    if [[ -f "$RELEASE_DIR/.ready" ]]; then
        log_success "Version $NAME déjà construite."
        return
    fi
    rm -rf "${RELEASE_DIR:?}"
    mkdir -p "$RELEASE_DIR"
    git archive "$COMMIT" | tar -x -C "$RELEASE_DIR"

    local target="."
    if grep -q '^OPENCOACH_IA_ENABLED=1' "$PROJECT_ROOT/.env" 2>/dev/null; then
        target=".[ia]"
    fi

    log_info "Environnement Python de la version (dépendances verrouillées)"
    python3 -m venv "$RELEASE_DIR/.venv"
    (
        cd "$RELEASE_DIR"
        export PIP_CONSTRAINT="$RELEASE_DIR/requirements/constraints.txt"
        export PIP_DISABLE_PIP_VERSION_CHECK=1
        .venv/bin/python -m pip install --quiet --upgrade pip
        # Installation « éditable » : le code reste lu dans le dossier de la
        # version, qui contient aussi VERSION, config/ et les migrations.
        .venv/bin/python -m pip install --quiet -e "$target"
    )
    date -u +%Y-%m-%dT%H:%M:%SZ > "$RELEASE_DIR/.ready"
    log_success "Version $NAME construite."
}


check_release_loads() {
    log_info "Chargement du serveur et des tâches planifiées"
    release_python "$RELEASE_DIR" -c '
import importlib
for module in (
    "opencoach.api.app",
    "opencoach.commands.sync_coros",
    "opencoach.commands.sync_intervals",
    "opencoach.commands.refresh_daily_health",
    "opencoach.commands.send_tomorrow_training_reminder",
    "opencoach.commands.run_weekly_debrief_workflow",
):
    importlib.import_module(module)
'
    log_success "La version se charge."
}


DATABASE_PATH=""
CHECK_COPY=""

cleanup() {
    if [[ -n "$CHECK_COPY" ]]; then
        rm -f "$CHECK_COPY" "$CHECK_COPY-wal" "$CHECK_COPY-shm"
    fi
}
trap cleanup EXIT


try_migration_on_copy() {
    DATABASE_PATH="$(database_path "$RELEASE_DIR")"
    if [[ -z "$DATABASE_PATH" ]]; then
        log_warning "Base hors SQLite : essai de migration sauté."
        return
    fi
    if [[ ! -f "$DATABASE_PATH" ]]; then
        # Elle démarrerait sur une base vide : on arrête tout.
        log_error "La version ne trouve pas la base ($DATABASE_PATH). Vérifie OPENCOACH_HOME et OPENCOACH_DATABASE_URL."
        exit 1
    fi
    CHECK_COPY="$(dirname "$DATABASE_PATH")/backups/.essai-migration-$NAME.db"
    mkdir -p "$(dirname "$CHECK_COPY")"
    log_info "Essai de la migration sur une copie de la base"
    copy_database "$RELEASE_DIR" "$DATABASE_PATH" "$CHECK_COPY"
    (
        cd "$RELEASE_DIR"
        OPENCOACH_HOME="$PROJECT_ROOT" OPENCOACH_DATABASE_URL="sqlite:///$CHECK_COPY" \
            .venv/bin/python -m alembic -c alembic.ini upgrade head >/dev/null
    )
    cleanup
    CHECK_COPY=""
    log_success "La migration passe sur la copie."
}


migrate_database() {
    [[ -n "$DATABASE_PATH" && -f "$DATABASE_PATH" ]] || return 0
    local current head
    current="$(alembic_in "$RELEASE_DIR" current 2>/dev/null | awk '{print $1}' | tail -1)"
    head="$(alembic_in "$RELEASE_DIR" heads 2>/dev/null | awk '{print $1}' | tail -1)"
    if [[ -n "$current" && "$current" == "$head" ]]; then
        log_success "Base déjà à jour ($head)."
        return
    fi
    local safety
    safety="$(dirname "$DATABASE_PATH")/backups/avant-version-$NAME.db"
    log_info "Copie de la base avant migration : $(basename "$safety")"
    copy_database "$RELEASE_DIR" "$DATABASE_PATH" "$safety"
    chmod 600 "$safety"
    # Trois copies au plus (une centaine de Mo chacune).
    find "$(dirname "$safety")" -maxdepth 1 -name 'avant-version-*.db' -printf '%T@ %p\n' \
        | sort -rn | tail -n +4 | cut -d' ' -f2- | while read -r old; do rm -f "$old"; done
    alembic_in "$RELEASE_DIR" upgrade head >/dev/null
    log_success "Base migrée ($head)."
}


build_release
check_release_loads
try_migration_on_copy
migrate_database

switch_current "$NAME"
log_success "current → $NAME"

if (( RESTART == 0 )); then
    log_info "Redémarrage du serveur non demandé."
    exit 0
fi

if restart_and_check "$VERSION"; then
    log_success "OpenCoach $VERSION en production."
    prune_releases "$KEEP_RELEASES"
    exit 0
fi

log_error "La nouvelle version ne répond pas correctement."
if [[ -n "$PREVIOUS" && "$PREVIOUS" != "$NAME" && -d "$RELEASES_ROOT/releases/$PREVIOUS" ]]; then
    log_warning "Retour automatique à $PREVIOUS"
    switch_current "$PREVIOUS"
    if restart_and_check "${PREVIOUS%-*}"; then
        log_warning "Version précédente $PREVIOUS remise en service (la base reste migrée)."
    else
        log_error "La version précédente ne répond pas non plus : regarde « journalctl -u opencoach-backend »."
    fi
fi
exit 1
