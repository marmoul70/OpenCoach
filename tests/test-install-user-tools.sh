#!/usr/bin/env bash
# Outils du compte utilisateur : appels vérifiés avec de fausses commandes.

set -Eeuo pipefail

PROJECT_ROOT="$(
    cd -- "$(dirname -- "${BASH_SOURCE[0]}")/.."
    pwd
)"
SCRIPT="$PROJECT_ROOT/scripts/bootstrap/install-user-tools.sh"

# shellcheck source=scripts/bootstrap/install-user-tools.sh
source "$SCRIPT"

failures=0
CALLS="$(mktemp)"
trap 'rm -f "$CALLS"' EXIT
FAIL_ON=""

check() {
    if eval "$2"; then
        printf '[ OK ] %s\n' "$1"
    else
        printf '[FAIL] %s\n' "$1" >&2
        failures=$((failures + 1))
    fi
}

# Remplacent les vraies commandes : rien n'est installé.
runuser() {
    printf 'runuser %s\n' "$*" >> "$CALLS"
    [[ -z "$FAIL_ON" || "$*" != *"$FAIL_ON"* ]]
}
loginctl() { printf 'loginctl %s\n' "$*" >> "$CALLS"; }
systemctl() { printf 'systemctl %s\n' "$*" >> "$CALLS"; }
sleep() { :; }

# shellcheck disable=SC2034  # Variables lues par le script chargé.
run_case() {
    : > "$CALLS"
    DEV_REQUESTED=0
    ROUTING_REQUESTED=1
    IA_REQUESTED=0
    OPENCOACH_USER="coureur"
    OPENCOACH_UID="1234"
    OPENCOACH_HOME="/home/coureur"
    parse_arguments "$@"
    install_routing > /dev/null
    install_tunnel > /dev/null
    install_development_node > /dev/null
    install_coach_ia > /dev/null
}

run_case
check "BRouter est installé par l'utilisateur" "grep -q 'runuser -u coureur .*install-brouter.sh' '$CALLS'"
check "les services survivent à la fermeture de session" "grep -qx 'loginctl enable-linger coureur' '$CALLS'"
check "l'environnement est celui de l'utilisateur" "grep -q 'env -i HOME=/home/coureur .*XDG_RUNTIME_DIR=/run/user/1234' '$CALLS'"
check "cloudflared est installé par l'utilisateur" "grep -q 'runuser -u coureur .*install-cloudflared.sh' '$CALLS'"
check "Node 22 est réservé au développement" "! grep -q 'install-node.sh' '$CALLS'"
check "sans --ia, aucune IA n'est installée" "! grep -q 'install-coach-ia.sh' '$CALLS' && ! grep -q 'systemctl restart' '$CALLS'"

run_case --ia
check "--ia installe CoachIA avec le compte de l'utilisateur" "grep -q 'runuser -u coureur .*install-coach-ia.sh' '$CALLS'"
check "--ia redémarre le serveur pour relire .env" "grep -qx 'systemctl restart opencoach-backend' '$CALLS'"
FAIL_ON="install-coach-ia.sh"
check "un échec de CoachIA n'interrompt pas l'installation" "run_case --ia --dev && grep -q 'install-node.sh' '$CALLS'"
FAIL_ON=""

run_case --dev --without-routing
check "--dev installe Node 22" "grep -q 'install-node.sh' '$CALLS'"
check "--without-routing évite BRouter" "! grep -q 'brouter' '$CALLS'"

FAIL_ON="install-brouter.sh"
check "un échec de BRouter n'interrompt pas l'installation" "run_case --dev && grep -q 'install-node.sh' '$CALLS'"
FAIL_ON="install-cloudflared.sh"
check "un échec de cloudflared n'interrompt pas l'installation" "run_case --dev && grep -q 'install-node.sh' '$CALLS'"
FAIL_ON="show-environment"
check "sans services utilisateur, BRouter est ignoré sans bloquer" "run_case && ! grep -q 'install-brouter.sh' '$CALLS'"

for caller in install.sh upgrade.sh; do
    check "$caller appelle install-user-tools.sh" "grep -q 'install-user-tools.sh' '$PROJECT_ROOT/scripts/bootstrap/$caller'"
    check "$caller transmet --ia" "grep -q '\"--ia\"' '$PROJECT_ROOT/scripts/bootstrap/$caller'"
done

# .env : CoachIA activé puis coupé, sans doublon ni autre ligne touchée.
# Sous-shell : le script chargé redéfinit ses propres chemins.
# shellcheck disable=SC2030,SC2031
env_flag_case() (
    # shellcheck source=scripts/maintenance/install-coach-ia.sh
    source "$PROJECT_ROOT/scripts/maintenance/install-coach-ia.sh"
    ENV_FILE="$(mktemp)"
    trap 'rm -f "$ENV_FILE"' EXIT
    printf 'AUTRE=1' > "$ENV_FILE"
    set_env_flag 1
    set_env_flag 1
    [[ "$(grep -c '^OPENCOACH_IA_ENABLED=1$' "$ENV_FILE")" == 1 ]] || return 1
    grep -qx 'AUTRE=1' "$ENV_FILE" || return 1
    set_env_flag 0
    grep -qx 'OPENCOACH_IA_ENABLED=0' "$ENV_FILE" && [[ "$(stat -c %a "$ENV_FILE")" == 600 ]]
)
check ".env : CoachIA activé puis coupé proprement" "env_flag_case"

for script in bootstrap/install-user-tools.sh maintenance/install-brouter.sh maintenance/install-cloudflared.sh maintenance/install-node.sh maintenance/install-coach-ia.sh; do
    # shellcheck disable=SC2031  # PROJECT_ROOT n'est redéfini que dans le sous-shell d'env_flag_case.
    check "$script est exécutable dans le dépôt" "git -C '$PROJECT_ROOT' ls-files -s 'scripts/$script' | grep -q '^100755'"
done

if ((failures > 0)); then
    exit 1
fi
