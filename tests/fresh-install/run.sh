#!/usr/bin/env bash
# Installation complète d'OpenCoach de zéro dans une Debian 13 avec systemd, puis
# mise à niveau : ce que ferait un nouvel administrateur. Lancé par la CI (Docker requis).
#
#   bash tests/fresh-install/run.sh
set -Eeuo pipefail

ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/../.." && pwd)"
IMAGE="opencoach-fresh-install"
NAME="opencoach-fresh-install"
HOME_DIR="/home/athlete"
REPO="$HOME_DIR/OpenCoach"
EXPECTED_VERSION="$(tr -d '[:space:]' < "$ROOT/VERSION")"

step() { printf '\n\033[1;34m== %s\033[0m\n' "$*"; }
fail() { printf '\033[1;31mÉCHEC : %s\033[0m\n' "$*" >&2; exit 1; }
inside() { docker exec "$NAME" bash -c "$1"; }
as_athlete() { docker exec -u athlete -w "$REPO" "$NAME" bash -c "$1"; }

cleanup() {
    if [[ "${KEEP_CONTAINER:-0}" != "1" ]]; then
        docker rm -f "$NAME" >/dev/null 2>&1 || true
    fi
}
trap cleanup EXIT

step "Image Debian 13 + systemd"
docker build -q -t "$IMAGE" "$ROOT/tests/fresh-install" >/dev/null

step "Démarrage de la machine"
docker rm -f "$NAME" >/dev/null 2>&1 || true
docker run -d --name "$NAME" --privileged --cgroupns=host \
    -v /sys/fs/cgroup:/sys/fs/cgroup:rw --tmpfs /run --tmpfs /run/lock "$IMAGE" >/dev/null
for _ in $(seq 1 30); do
    state="$(docker exec "$NAME" systemctl is-system-running 2>/dev/null || true)"
    [[ "$state" == "running" || "$state" == "degraded" ]] && break
    sleep 1
done
echo "systemd : ${state:-inconnu}"

step "Copie du dépôt (comme un git clone)"
docker cp "$ROOT/." "$NAME:$REPO"
inside "chown -R athlete:athlete '$REPO' && rm -rf '$REPO/.venv' '$REPO/frontend/node_modules' '$REPO/frontend/dist' '$REPO/data'"
as_athlete "git status --short | head -5; git rev-parse --short HEAD"

step "Installation : sudo ./scripts/bootstrap/install.sh --without-routing"
inside "cd '$REPO' && ./scripts/bootstrap/install.sh --without-routing" || fail "install.sh a échoué"

check_running() {
    local label="$1"
    step "Contrôles ($label)"
    local health=""
    for _ in $(seq 1 30); do
        health="$(inside "curl -sf http://127.0.0.1/api/health" 2>/dev/null || true)"
        [[ -n "$health" ]] && break
        sleep 2
    done
    echo "santé : $health"
    [[ "$health" == *"\"version\":\"$EXPECTED_VERSION\""* ]] || fail "le serveur ne répond pas en $EXPECTED_VERSION derrière nginx"
    inside "curl -sf http://127.0.0.1/api/health/ready >/dev/null" || fail "la base n'est pas joignable"
    inside "curl -sf http://127.0.0.1/ | grep -q '<div id=\"root\"'" || fail "la page d'accueil n'est pas servie"
    inside "curl -sf http://127.0.0.1/version.json | grep -q '$EXPECTED_VERSION'" || fail "version.json absente ou fausse"
    inside "systemctl is-active --quiet opencoach-backend" || fail "opencoach-backend arrêté"
    local timers
    timers="$(inside "systemctl list-units --type=timer --state=active --no-legend 'opencoach-*' | wc -l")"
    echo "tâches planifiées actives : $timers"
    (( timers >= 6 )) || fail "il manque des tâches planifiées ($timers sur 6)"
    local current
    current="$(inside "readlink '$HOME_DIR/opencoach-prod/current'" || true)"
    echo "version figée : $current"
    [[ "$current" == releases/"$EXPECTED_VERSION"-* ]] || fail "le serveur ne tourne pas sur une version figée"
    inside "systemctl cat opencoach-backend | grep -q 'opencoach-prod/current'" || fail "l'unité systemd n'exécute pas la version figée"
    inside "stat -c '%a' '$REPO/.env' | grep -qx 600" || fail ".env n'est pas en 600"
    inside "stat -c '%a' '$REPO/data/opencoach.db' | grep -qx 600" || fail "la base n'est pas en 600"
}

check_running "après installation"

step "Premier compte"
inside "curl -sf http://127.0.0.1/api/auth/setup-status" | grep -q '"needs_setup":true' || fail "l'écran de première installation n'est pas proposé"
created="$(inside "curl -s -o /dev/null -w '%{http_code}' -H 'Content-Type: application/json' \
    -d '{\"first_name\":\"Camille\",\"last_name\":\"Martin\",\"email\":\"camille@example.test\",\"pin\":\"482915\"}' \
    http://127.0.0.1/api/auth/register")"
[[ "$created" == "201" ]] || fail "création du premier compte : HTTP $created"
inside "curl -sf http://127.0.0.1/api/auth/setup-status" | grep -q '"needs_setup":false' || fail "le premier compte n'est pas enregistré"

step "Sauvegarde de nuit, lancée à la main"
inside "systemctl start opencoach-backup.service" || fail "la sauvegarde a échoué"
inside "ls '$REPO'/data/backups/opencoach-*.zip >/dev/null" || fail "aucune archive créée"
inside "grep -q '\"verified\": true' '$REPO/data/backups/backup-status.json'" || fail "sauvegarde non vérifiée"
inside "grep -q '\"status\": \"success\"' '$REPO/data/backups/restore-drill.json'" || fail "l'exercice de restauration a échoué"

step "Mise à niveau : sudo ./scripts/bootstrap/upgrade.sh --without-routing"
inside "cd '$REPO' && ./scripts/bootstrap/upgrade.sh --without-routing" || fail "upgrade.sh a échoué"
check_running "après mise à niveau"
inside "curl -sf http://127.0.0.1/api/auth/setup-status" | grep -q '"needs_setup":false' || fail "le compte a disparu après la mise à niveau"

step "Journaux du serveur sans erreur"
if inside "journalctl -u opencoach-backend --no-pager | grep -E 'Traceback|ERROR'"; then
    fail "erreurs dans le journal du serveur"
fi

printf '\n\033[1;32mInstallation complète et mise à niveau réussies (%s).\033[0m\n' "$EXPECTED_VERSION"
