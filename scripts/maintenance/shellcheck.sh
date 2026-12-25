#!/usr/bin/env bash

set -Eeuo pipefail

PROJECT_ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/../.." && pwd)"

cd "$PROJECT_ROOT"

echo "========================================"
echo " OpenCoach - ShellCheck"
echo "========================================"
echo

if ! command -v shellcheck >/dev/null 2>&1; then
    echo "[FAIL] ShellCheck n'est pas installé."
    echo "       Installez-le avec : sudo apt install shellcheck"
    exit 3
fi

echo "[INFO] Analyse des scripts OpenCoach..."

shellcheck -x -P scripts/bootstrap scripts/bootstrap/install.sh scripts/bootstrap/check-environment.sh scripts/bootstrap/install-application.sh scripts/bootstrap/install-services.sh scripts/bootstrap/install-user-tools.sh scripts/bootstrap/upgrade.sh scripts/deploy-frontend.sh scripts/maintenance/check-version-consistency.sh scripts/maintenance/install-brouter.sh scripts/maintenance/install-node.sh scripts/maintenance/install-coach-ia.sh tests/test-deploy-frontend.sh tests/test-nginx-bootstrap.sh tests/test-install-user-tools.sh tests/fresh-install/run.sh

echo
echo "[ OK ] ShellCheck terminé sans erreur."