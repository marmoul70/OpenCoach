#!/usr/bin/env bash

# OpenCoach - Bootstrap principal
#
# Point d'entrée unique pour préparer une VM OpenCoach.
#
# Usage :
#   sudo ./scripts/bootstrap/install.sh
#   sudo ./scripts/bootstrap/install.sh --dev
#   sudo ./scripts/bootstrap/install.sh --without-routing
#   sudo ./scripts/bootstrap/install.sh --ia

set -Eeuo pipefail


BOOTSTRAP_DIR="$(
    cd -- "$(dirname -- "${BASH_SOURCE[0]}")"
    pwd
)"

PROJECT_ROOT="$(
    cd -- "$BOOTSTRAP_DIR/../.."
    pwd
)"

# shellcheck source=scripts/lib/log.sh
source "$PROJECT_ROOT/scripts/lib/log.sh"


DEV_REQUESTED=0
ROUTING_REQUESTED=1
IA_REQUESTED=0


show_help() {
    printf '%s\n' "OpenCoach - Bootstrap"
    printf '\n'
    printf '%s\n' "Utilisation :"
    printf '  %s\n' "$0"
    printf '  %s --dev\n' "$0"
    printf '  %s --help\n' "$0"
    printf '\n'
    printf '%s\n' "Options :"
    printf '%s\n' \
        "  --dev       Installe également les dépendances de développement."
    printf '%s\n' \
        "  --without-routing  N'installe pas le calcul d'itinéraires (environ 1 Go)."
    printf '%s\n' \
        "  --ia        Installe CoachIA, la discussion IA facultative (Claude Code, Anthropic)."
    printf '%s\n' \
        "  --help      Affiche cette aide."
}


parse_arguments() {
    while (( $# > 0 )); do
        case "$1" in
            "--dev")
                DEV_REQUESTED=1
                ;;

            "--without-routing")
                ROUTING_REQUESTED=0
                ;;

            "--ia")
                IA_REQUESTED=1
                ;;

            "--help"|"-h")
                show_help
                exit 0
                ;;

            *)
                log_error \
                    "Argument inconnu : $1"

                show_help >&2

                exit 2
                ;;
        esac

        shift
    done
}


run_environment_installation() {
    local arguments=(
        "--install"
    )

    if (( DEV_REQUESTED == 1 )); then
        arguments+=(
            "--dev"
        )
    fi

    log_info \
        "Installation et validation de l'environnement OpenCoach"

    if ! "$BOOTSTRAP_DIR/check-environment.sh" \
        "${arguments[@]}"; then

        log_error \
            "Échec de la préparation de l'environnement OpenCoach."

        return 1
    fi

    log_success \
        "Environnement OpenCoach installé et validé."
}


get_server_ipv4() {
    local server_ip=""

    if command -v ip >/dev/null 2>&1; then
        server_ip="$(
            ip route get 1.1.1.1 2>/dev/null \
                | awk '
                    {
                        for (i = 1; i <= NF; i++) {
                            if ($i == "src" && (i + 1) <= NF) {
                                print $(i + 1)
                                exit
                            }
                        }
                    }
                '
        )"
    fi

    if [[ -z "$server_ip" ]] \
        && command -v hostname >/dev/null 2>&1; then
        server_ip="$(
            hostname -I 2>/dev/null \
                | awk '{ print $1 }'
        )"
    fi

    printf '%s' "$server_ip"
}


log_access_information() {
    local server_ip

    server_ip="$(
        get_server_ipv4
    )"

    if [[ -n "$server_ip" ]]; then
        log_info \
            "OpenCoach est accessible sur : http://$server_ip"
    else
        log_warning \
            "Impossible de déterminer automatiquement l'adresse IP du serveur."
    fi
}


# Version figée du serveur (~/opencoach-prod/current) : les services n'exécutent
# pas le dépôt. Non bloquant : sans elle, les services tournent sur le dépôt.
deploy_backend_release() {
    local owner owner_home

    owner="$(stat -c '%U' "$PROJECT_ROOT")"
    owner_home="$(getent passwd "$owner" | cut -d: -f6)"

    log_info \
        "Version figée du serveur"

    if runuser -u "$owner" -- git -C "$PROJECT_ROOT" rev-parse HEAD >/dev/null 2>&1 \
        && runuser -u "$owner" -- env \
            HOME="$owner_home" \
            OPENCOACH_RELEASES_DIR="$owner_home/opencoach-prod" \
            "$PROJECT_ROOT/scripts/deploy-backend.sh" HEAD --no-restart; then
        log_success \
            "Version figée du serveur prête."
    else
        log_warning \
            "Version figée impossible : les services tourneront sur le dépôt."
    fi
}


main() {
    parse_arguments "$@"

    log_info \
        "Bootstrap OpenCoach"

    run_environment_installation

    log_info \
        "Installation de l'application OpenCoach"

    application_arguments=()

    if (( DEV_REQUESTED == 1 )); then
        application_arguments+=(
            "--dev"
        )
    fi

    if ! "$BOOTSTRAP_DIR/install-application.sh" \
        "${application_arguments[@]}"; then

        log_error \
            "Échec de l'installation applicative OpenCoach."

        return 1
    fi

    log_success \
        "Application OpenCoach installée et migrée."

    deploy_backend_release

    log_info \
        "Installation des services OpenCoach"

    if ! "$BOOTSTRAP_DIR/install-services.sh"; then
        log_error \
            "Échec de l'installation des services OpenCoach."

        return 1
    fi

    log_success \
        "Services OpenCoach installés et configurés."

    user_tools_arguments=("${application_arguments[@]}")

    if (( ROUTING_REQUESTED == 0 )); then
        user_tools_arguments+=(
            "--without-routing"
        )
    fi

    if (( IA_REQUESTED == 1 )); then
        user_tools_arguments+=(
            "--ia"
        )
    fi

    "$BOOTSTRAP_DIR/install-user-tools.sh" \
        "${user_tools_arguments[@]}"

    log_access_information

    log_success \
        "Bootstrap OpenCoach terminé avec succès."
}


main "$@"
