#!/usr/bin/env bash
# OpenCoach — fonctions communes aux versions figées du serveur
# (deploy-backend.sh, rollback-backend.sh). À sourcer après log.sh, avec
# PROJECT_ROOT défini.

RELEASES_ROOT="${OPENCOACH_RELEASES_DIR:-$HOME/opencoach-prod}"
BACKEND_URL="${OPENCOACH_BACKEND_URL:-http://127.0.0.1:8000}"


# Nom de la version en service (lien `current`), vide s'il n'y en a pas.
current_release_name() {
    local target
    target="$(readlink "$RELEASES_ROOT/current" 2>/dev/null || true)"
    [[ -n "$target" ]] && basename "$target"
    return 0
}


# Python d'une version, avec les données de l'instance.
release_python() {
    local release_dir="$1"
    shift
    (cd "$release_dir" && OPENCOACH_HOME="$PROJECT_ROOT" .venv/bin/python "$@")
}


alembic_in() {
    local release_dir="$1"
    shift
    (cd "$release_dir" && OPENCOACH_HOME="$PROJECT_ROOT" .venv/bin/python -m alembic -c alembic.ini "$@")
}


# Chemin de la base SQLite vue par la version (vide si ce n'est pas SQLite).
database_path() {
    release_python "$1" -c '
from sqlalchemy.engine import make_url
from opencoach.database.session import DATABASE_URL
url = make_url(DATABASE_URL)
print(url.database if url.get_backend_name() == "sqlite" and url.database else "")
'
}


# Copie cohérente d'une base SQLite ouverte (API de sauvegarde de SQLite).
copy_database() {
    local release_dir="$1" source="$2" target="$3"
    rm -f "$target" "$target-wal" "$target-shm"
    (umask 077 && release_python "$release_dir" -c '
import sqlite3, sys
source = sqlite3.connect(sys.argv[1])
target = sqlite3.connect(sys.argv[2])
with target:
    source.backup(target)
target.close()
source.close()
' "$source" "$target")
}


# Bascule atomique du lien `current`.
switch_current() {
    local name="$1"
    ln -sfn "releases/$name" "$RELEASES_ROOT/current.new"
    mv -Tf "$RELEASES_ROOT/current.new" "$RELEASES_ROOT/current"
}


restart_backend() {
    if sudo -n systemctl restart opencoach-backend 2>/dev/null; then
        return 0
    fi
    log_warning "Redémarrage impossible sans mot de passe : lance « sudo systemctl restart opencoach-backend »."
    return 1
}


# Redémarre le serveur puis attend qu'il réponde avec la version attendue.
restart_and_check() {
    local expected="$1" attempt body
    restart_backend || return 1
    for attempt in $(seq 1 30); do
        sleep 2
        body="$(curl -fsS --max-time 5 "$BACKEND_URL/api/health" 2>/dev/null || true)"
        if [[ "$body" == *"\"version\":\"$expected\""* ]] \
            && curl -fsS --max-time 5 -o /dev/null "$BACKEND_URL/api/health/ready" \
            && curl -fsS --max-time 5 -o /dev/null "$BACKEND_URL/api/auth/setup-status"; then
            log_success "Le serveur répond ($expected, base joignable) après $((attempt * 2)) s."
            return 0
        fi
    done
    log_error "Pas de réponse correcte du serveur après 60 s (attendu : $expected)."
    return 1
}


# Garde les `keep` versions les plus récentes, plus celle en service.
prune_releases() {
    local keep="$1" current name
    current="$(current_release_name)"
    find "$RELEASES_ROOT/releases" -mindepth 1 -maxdepth 1 -type d -printf '%T@ %f\n' \
        | sort -rn | tail -n +"$((keep + 1))" | cut -d' ' -f2- | while read -r name; do
            [[ -n "$name" && "$name" != "$current" ]] || continue
            rm -rf "${RELEASES_ROOT:?}/releases/${name:?}"
        done
}
