#!/usr/bin/env bash

# OpenCoach - Outils installés dans le compte propriétaire du projet.
#
# Responsabilités :
# - calcul d'itinéraires de la page Navigation : Java, BRouter et cartes de
#   France (environ 1 Go), lancés par un service utilisateur ;
# - avec --dev : Node.js 22, exigé par les tests du frontend ;
# - avec --ia : CoachIA, la discussion IA facultative (Claude Code et
#   bibliothèque Anthropic). Sans --ia, OpenCoach ne fait appel à aucune IA.
#
# Rien d'ici n'est indispensable : sans BRouter, OpenCoach utilise le service
# public. Un échec est signalé sans interrompre l'installation.
#
# Usage :
#   sudo ./scripts/bootstrap/install-user-tools.sh
#   sudo ./scripts/bootstrap/install-user-tools.sh --dev
#   sudo ./scripts/bootstrap/install-user-tools.sh --without-routing
#   sudo ./scripts/bootstrap/install-user-tools.sh --ia

set -Eeuo pipefail


SCRIPT_DIR="$(
    cd -- "$(dirname -- "${BASH_SOURCE[0]}")"
    pwd
)"

PROJECT_ROOT="$(
    cd -- "$SCRIPT_DIR/../.."
    pwd
)"

# shellcheck source=../lib/log.sh
source "$PROJECT_ROOT/scripts/lib/log.sh"


DEV_REQUESTED=0
ROUTING_REQUESTED=1
IA_REQUESTED=0

OPENCOACH_USER=""
OPENCOACH_UID=""
OPENCOACH_HOME=""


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
                printf '%s\n' \
                    "Utilisation : $0 [--dev] [--without-routing] [--ia]"
                exit 0
                ;;

            *)
                log_error \
                    "Argument inconnu : $1"

                exit 2
                ;;
        esac

        shift
    done
}


resolve_project_owner() {
    OPENCOACH_USER="$(
        stat -c '%U' "$PROJECT_ROOT"
    )"

    if [[ "$OPENCOACH_USER" == "root" ]]; then
        log_error \
            "Le projet OpenCoach ne doit pas appartenir à root."

        return 1
    fi

    OPENCOACH_UID="$(
        id -u "$OPENCOACH_USER"
    )"

    OPENCOACH_HOME="$(
        getent passwd "$OPENCOACH_USER" \
            | cut -d: -f6
    )"
}


# Environnement minimal de l'utilisateur : celui de root ne doit pas fuiter,
# et « systemctl --user » a besoin de XDG_RUNTIME_DIR.
run_as_project_owner() {
    runuser \
        -u "$OPENCOACH_USER" \
        -- \
        env -i \
        HOME="$OPENCOACH_HOME" \
        USER="$OPENCOACH_USER" \
        LOGNAME="$OPENCOACH_USER" \
        LANG="${LANG:-C.UTF-8}" \
        PATH="/usr/local/bin:/usr/bin:/bin" \
        XDG_RUNTIME_DIR="/run/user/$OPENCOACH_UID" \
        "$@"
}


# Garde les services de l'utilisateur actifs sans session ouverte.
start_user_services_manager() {
    local attempt

    loginctl \
        enable-linger \
        "$OPENCOACH_USER"

    for attempt in {1..15}; do
        if run_as_project_owner \
            systemctl \
            --user \
            show-environment \
            >/dev/null 2>&1; then

            return 0
        fi

        if (( attempt < 15 )); then
            sleep 1
        fi
    done

    log_warning \
        "Les services de l'utilisateur $OPENCOACH_USER ne démarrent pas."

    return 1
}


install_routing() {
    if (( ROUTING_REQUESTED == 0 )); then
        log_info \
            "Calcul d'itinéraires local non demandé : service public utilisé."

        return 0
    fi

    log_info \
        "Calcul d'itinéraires : Java, BRouter et cartes de France (environ 1 Go la première fois)"

    if start_user_services_manager \
        && run_as_project_owner \
            bash "$PROJECT_ROOT/scripts/maintenance/install-brouter.sh"; then

        log_success \
            "Calcul d'itinéraires installé."
    else
        log_warning \
            "Calcul d'itinéraires non installé : OpenCoach utilisera le service public."

        log_warning \
            "Pour réessayer, sans sudo : ./scripts/maintenance/install-brouter.sh"
    fi
}


install_tunnel() {
    log_info \
        "Accès internet : cloudflared (le jeton se colle ensuite dans Administration)"

    if start_user_services_manager \
        && run_as_project_owner \
            bash "$PROJECT_ROOT/scripts/maintenance/install-cloudflared.sh"; then

        log_success \
            "cloudflared installé."
    else
        log_warning \
            "cloudflared non installé : Administration → Accès internet restera indisponible."

        log_warning \
            "Pour réessayer, sans sudo : ./scripts/maintenance/install-cloudflared.sh"
    fi
}


install_development_node() {
    if (( DEV_REQUESTED == 0 )); then
        return 0
    fi

    log_info \
        "Node.js 22 pour les tests du frontend"

    if run_as_project_owner \
        bash "$PROJECT_ROOT/scripts/maintenance/install-node.sh"; then

        log_success \
            "Node.js 22 installé."
    else
        log_warning \
            "Node.js 22 non installé : les tests du frontend ne pourront pas être lancés."
    fi
}


install_coach_ia() {
    if (( IA_REQUESTED == 0 )); then
        return 0
    fi

    log_info \
        "CoachIA : Claude Code et bibliothèque Anthropic"

    if run_as_project_owner \
        bash "$PROJECT_ROOT/scripts/maintenance/install-coach-ia.sh"; then

        log_success \
            "CoachIA installé : chaque athlète branche son compte dans Réglages → CoachIA."
    else
        log_warning \
            "CoachIA installé en partie : voir les messages ci-dessus."

        log_warning \
            "Pour réessayer, sans sudo : ./scripts/maintenance/install-coach-ia.sh"
    fi

    # Le serveur relit .env à son démarrage.
    if systemctl is-active --quiet opencoach-backend; then
        systemctl restart opencoach-backend \
            || log_warning "Redémarrage du serveur impossible : sudo systemctl restart opencoach-backend"
    fi
}


main() {
    parse_arguments "$@"

    if (( EUID != 0 )); then
        log_error \
            "install-user-tools.sh doit être exécuté avec sudo."

        exit 1
    fi

    resolve_project_owner

    install_routing

    install_tunnel

    install_development_node

    install_coach_ia
}


# Les tests chargent ce fichier sans lancer l'installation.
if [[ "${BASH_SOURCE[0]}" == "$0" ]]; then
    main "$@"
fi
