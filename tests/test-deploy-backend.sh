#!/usr/bin/env bash
# Versions figées du serveur : retour arrière et câblage des scripts,
# avec de faux sudo et curl (rien n'est redémarré pour de vrai).

set -Eeuo pipefail

PROJECT_ROOT="$(
    cd -- "$(dirname -- "${BASH_SOURCE[0]}")/.."
    pwd
)"

failures=0
WORK="$(mktemp -d)"
trap 'rm -rf "${WORK:?}"' EXIT

check() {
    if eval "$2"; then
        printf '[ OK ] %s\n' "$1"
    else
        printf '[FAIL] %s\n' "$1" >&2
        failures=$((failures + 1))
    fi
}

# Deux versions construites, la plus récente en service.
RELEASES="$WORK/prod"
mkdir -p "$RELEASES/releases/1.0.0-aaaaaaa" "$RELEASES/releases/1.1.0-bbbbbbb" "$WORK/bin"
touch "$RELEASES/releases/1.0.0-aaaaaaa/.ready" "$RELEASES/releases/1.1.0-bbbbbbb/.ready"
touch -d '2026-01-01' "$RELEASES/releases/1.0.0-aaaaaaa"
ln -s releases/1.1.0-bbbbbbb "$RELEASES/current"

# Faux sudo : note l'appel. Faux curl : le serveur répond avec la version en service
# (ou une autre si FAKE_VERSION est posé, pour simuler une version cassée).
cat > "$WORK/bin/sudo" <<STUB
#!/usr/bin/env bash
echo "sudo \$*" >> "$WORK/calls"
STUB
cat > "$WORK/bin/curl" <<STUB
#!/usr/bin/env bash
name="\$(basename "\$(readlink "$RELEASES/current")")"
version="\${FAKE_VERSION:-\${name%-*}}"
for argument in "\$@"; do
    case "\$argument" in
        */api/health) printf '{"status":"healthy","version":"%s"}' "\$version" ;;
    esac
done
exit 0
STUB
cat > "$WORK/bin/sleep" <<'STUB'
#!/usr/bin/env bash
exit 0
STUB
chmod +x "$WORK/bin/"*

run() {
    PATH="$WORK/bin:$PATH" OPENCOACH_RELEASES_DIR="$RELEASES" "$@"
}

listing="$(run bash "$PROJECT_ROOT/scripts/rollback-backend.sh" --list)"
check "la liste marque la version en service" '[[ "$listing" == *"* 1.1.0-bbbbbbb (en service)"* && "$listing" == *"1.0.0-aaaaaaa"* ]]'

run bash "$PROJECT_ROOT/scripts/rollback-backend.sh" >/dev/null
check "retour à la version précédente" '[[ "$(readlink "$RELEASES/current")" == releases/1.0.0-aaaaaaa ]]'
check "le serveur est redémarré" 'grep -q "sudo -n systemctl restart opencoach-backend" "$WORK/calls"'

if FAKE_VERSION=9.9.9 run bash "$PROJECT_ROOT/scripts/rollback-backend.sh" 1.1.0-bbbbbbb >/dev/null 2>&1; then
    status=0
else
    status=1
fi
check "une version qui ne répond pas avec la bonne version échoue" '(( status == 1 ))'

if run bash "$PROJECT_ROOT/scripts/rollback-backend.sh" 0.1.0-inconnue >/dev/null 2>&1; then status=0; else status=1; fi
check "une version inconnue est refusée" '(( status == 1 ))'

# Câblage des scripts d'installation.
UPGRADE="$PROJECT_ROOT/scripts/bootstrap/upgrade.sh"
check "upgrade.sh fige la version avant de réinstaller les services" \
    'awk "/^main\\(\\)/,0" "$UPGRADE" | grep -A2 -F deploy_backend_release | grep -qF redeploy_services'
check "install.sh fige la version avant les services" \
    'grep -qF "deploy_backend_release" "$PROJECT_ROOT/scripts/bootstrap/install.sh"'
check "install-services.sh revient au dépôt sans version figée" \
    'grep -qF "RUN_ROOT=\"\$PROJECT_ROOT\"" "$PROJECT_ROOT/scripts/bootstrap/install-services.sh"'
check "deploy-backend.sh refuse sudo" \
    'grep -qF "pas avec sudo" "$PROJECT_ROOT/scripts/deploy-backend.sh"'
check "deploy-backend.sh essaie la migration sur une copie" \
    'grep -qF "try_migration_on_copy" "$PROJECT_ROOT/scripts/deploy-backend.sh"'

if (( failures > 0 )); then
    printf '%d contrôle(s) en échec.\n' "$failures" >&2
    exit 1
fi
printf 'Versions figées : tous les contrôles passent.\n'
