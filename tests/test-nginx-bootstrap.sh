#!/usr/bin/env bash

set -Eeuo pipefail

PROJECT_ROOT="$(
    cd -- "$(dirname -- "${BASH_SOURCE[0]}")/.."
    pwd
)"

PACKAGES="$PROJECT_ROOT/scripts/lib/packages.sh"
INSTALL_APP="$PROJECT_ROOT/scripts/bootstrap/install-application.sh"
INSTALL_SERVICES="$PROJECT_ROOT/scripts/bootstrap/install-services.sh"
BACKEND_SERVICE="$PROJECT_ROOT/systemd/opencoach-backend.service"
NGINX_CONFIG="$PROJECT_ROOT/nginx/opencoach.conf"

passed=0
failed=0


check() {
    local description="$1"
    shift

    if "$@"; then
        printf '[ OK ] %s\n' "$description"
        passed=$((passed + 1))
    else
        printf '[FAIL] %s\n' "$description" >&2
        failed=$((failed + 1))
    fi
}


check_nginx_package() {
    grep -Eq \
        '^[[:space:]]+nginx$' \
        "$PACKAGES"
}


check_frontend_build() {
    grep -Fq \
        'npm run build' \
        "$INSTALL_APP"
}


check_backend_loopback() {
    grep -Fq \
        -- '--host 127.0.0.1 --port 8000' \
        "$BACKEND_SERVICE"
}


check_nginx_proxy() {
    grep -Fq \
        'proxy_pass http://127.0.0.1:8000;' \
        "$NGINX_CONFIG"
}


check_nginx_api_upload_limit() {
    grep -A 5 -F 'location /api/ {' "$NGINX_CONFIG" \
        | grep -Fq 'client_max_body_size 100m;'
}


check_nginx_spa_fallback() {
    grep -Fq \
        "try_files \$uri \$uri/ /index.html;" \
        "$NGINX_CONFIG"
}


check_nginx_current_release_root() {
    grep -Fq 'root /var/www/opencoach/current;' "$NGINX_CONFIG"
}


check_bootstrap_preserves_releases() {
    ! grep -Fq 'rm -rf' "$INSTALL_SERVICES" \
        && grep -Fq 'OPENCOACH_FRONTEND_PREBUILT=1' "$INSTALL_SERVICES" \
        && grep -Fq 'deploy-frontend.sh' "$INSTALL_SERVICES"
}

check_web_root_owned_by_project_user() {
    # shellcheck disable=SC2016 # le texte cherché contient « $OPENCOACH_USER » tel quel
    grep -B 4 -Fx '        "$NGINX_FRONTEND_DIR"' "$INSTALL_SERVICES" | grep -Fq -- '-o "$OPENCOACH_USER"' \
        && ! grep -Fq -- '-o root' "$INSTALL_SERVICES"
}

check_nginx_installation() {
    grep -Fq \
        'install_nginx_configuration()' \
        "$INSTALL_SERVICES" \
        && grep -Fq \
            'nginx -t' \
            "$INSTALL_SERVICES"
}


check_nginx_restores_previous_config() {
    # Texte cherché tel quel dans le script (pas d'expansion voulue).
    # shellcheck disable=SC2016
    grep -Fq 'previous_config="$(mktemp)"' "$INSTALL_SERVICES" \
        && grep -Fq 'cp "$previous_config" "$NGINX_TARGET_FILE"' "$INSTALL_SERVICES"
}


check_nginx_cache_rules() {
    grep -A 3 -F 'location /assets/ {' "$NGINX_CONFIG" | grep -Fq 'expires 1y;' \
        && grep -A 2 -F 'location = /sw.js {' "$NGINX_CONFIG" | grep -Fq 'expires -1;' \
        && grep -Fq 'application/manifest+json webmanifest' "$NGINX_CONFIG" \
        && ! grep -A 4 -F 'location /assets/ {' "$NGINX_CONFIG" | grep -Fq 'add_header'
}


check_security_updates() {
    grep -Eq '^[[:space:]]+unattended-upgrades$' "$PACKAGES" \
        && grep -Fq '20auto-upgrades' "$PROJECT_ROOT/scripts/bootstrap/check-environment.sh"
}


check \
    "nginx est une dépendance système" \
    check_nginx_package

check \
    "le frontend est compilé pendant le bootstrap" \
    check_frontend_build

check \
    "FastAPI production écoute uniquement sur localhost" \
    check_backend_loopback

check \
    "Nginx proxifie /api vers FastAPI" \
    check_nginx_proxy

check \
    "Nginx autorise les sauvegardes jusqu'à 100 Mio sur l'API" \
    check_nginx_api_upload_limit

check \
    "Nginx supporte le fallback SPA" \
    check_nginx_spa_fallback

check \
    "le bootstrap installe et valide Nginx" \
    check_nginx_installation

check \
    "Nginx sert la release frontend active" \
    check_nginx_current_release_root

check \
    "le bootstrap conserve les releases et délègue le déploiement" \
    check_bootstrap_preserves_releases

check \
    "la racine web reste au compte du projet (déploiement sans sudo)" \
    check_web_root_owned_by_project_user

check \
    "une configuration Nginx refusée laisse l'ancienne en place" \
    check_nginx_restores_previous_config

check \
    "Nginx garde les fichiers versionnés et revérifie l'accueil, sans perdre les en-têtes de sécurité" \
    check_nginx_cache_rules

check \
    "les mises à jour de sécurité Debian sont installées et activées" \
    check_security_updates


printf '\n'
printf 'Tests réussis : %d\n' "$passed"
printf 'Tests échoués : %d\n' "$failed"

if (( failed > 0 )); then
    exit 1
fi

printf '\n'
printf '[ OK ] Tous les tests Nginx sont réussis.\n'
