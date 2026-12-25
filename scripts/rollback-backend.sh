#!/usr/bin/env bash
# OpenCoach — retour à une version précédente du serveur.
#
# Usage : scripts/rollback-backend.sh            version juste avant celle en service
#         scripts/rollback-backend.sh --list     versions disponibles
#         scripts/rollback-backend.sh <nom>      version précise (ex. 1.90.0-4c3759d)
#
# Seul le code change : la base reste telle quelle. Les migrations d'OpenCoach
# ajoutent des tables ou des colonnes sans rien retirer, une version précédente
# fonctionne donc sur une base plus récente.

set -Eeuo pipefail

SCRIPT_DIR="$(cd -- "$(dirname -- "${BASH_SOURCE[0]}")" && pwd)"
PROJECT_ROOT="$(cd -- "$SCRIPT_DIR/.." && pwd)"
# shellcheck source=lib/log.sh
source "$PROJECT_ROOT/scripts/lib/log.sh"
# shellcheck source=lib/release.sh
source "$PROJECT_ROOT/scripts/lib/release.sh"

if (( EUID == 0 )); then
    log_error "rollback-backend.sh se lance avec le compte du projet, pas avec sudo."
    exit 1
fi

CURRENT="$(current_release_name)"

list_releases() {
    find "$RELEASES_ROOT/releases" -mindepth 1 -maxdepth 1 -type d -printf '%T@ %f\n' 2>/dev/null \
        | sort -rn | cut -d' ' -f2-
}

case "${1:-}" in
    -h|--help)
        sed -n '2,10p' "$0" | sed 's/^# \{0,1\}//'
        exit 0
        ;;
    --list)
        list_releases | while read -r name; do
            if [[ "$name" == "$CURRENT" ]]; then echo "* $name (en service)"; else echo "  $name"; fi
        done
        exit 0
        ;;
    "")
        TARGET="$(list_releases | grep -vxF "$CURRENT" | head -1 || true)"
        ;;
    *)
        TARGET="$1"
        ;;
esac

if [[ -z "${TARGET:-}" || ! -f "$RELEASES_ROOT/releases/$TARGET/.ready" ]]; then
    log_error "Aucune version précédente utilisable${TARGET:+ : $TARGET}."
    exit 1
fi

log_info "Retour de ${CURRENT:-?} à $TARGET"
switch_current "$TARGET"
if restart_and_check "${TARGET%-*}"; then
    log_success "OpenCoach ${TARGET%-*} remis en service."
    exit 0
fi
log_error "La version $TARGET ne répond pas : regarde « journalctl -u opencoach-backend »."
exit 1
