#!/usr/bin/env bash
# Contrôle visuel des pages, de bout en bout, sur un serveur vide et un athlète fictif.
#   bash tests/visual/run.sh [dossier de sortie]
# Base, .env et données dans un dossier temporaire : la vraie base n'est jamais touchée.
# En local, réutilise la construction de l'écran (frontend/dist) si VISUAL_SKIP_BUILD=1.
set -euo pipefail
cd "$(dirname "$0")/../.."
ROOT=$(pwd)
OUT=${1:-$ROOT/visual-report}
PYTHON=${PYTHON:-$ROOT/.venv/bin/python}
[ -x "$PYTHON" ] || PYTHON=python3
API_PORT=${VISUAL_API_PORT:-8031}
WEB_PORT=${VISUAL_WEB_PORT:-4183}
FAKE_PORT=${VISUAL_FAKE_PORT:-18575}

HOME_DIR=$(mktemp -d)
PIDS=()
cleanup() {
  # Les enfants d'abord : l'aperçu de Vite se relance dans un second processus, qui restait ouvert.
  for pid in "${PIDS[@]}"; do
    pkill -P "$pid" 2>/dev/null || true
    kill "$pid" 2>/dev/null || true
  done
  rm -rf "${HOME_DIR:?}"
}
trap cleanup EXIT

mkdir -p "$OUT" "$HOME_DIR/data"
# Chemin absolu : le script change de dossier (frontend) en route.
OUT=$(cd "$OUT" && pwd)
rm -f "${OUT:?}"/*.png "${OUT:?}"/ids.json
(
  umask 077
  KEY=$("$PYTHON" -c "from cryptography.fernet import Fernet; print(Fernet.generate_key().decode())")
  AUTH=$("$PYTHON" -c "import secrets; print(secrets.token_urlsafe(48))")
  printf 'OPENCOACH_SECRET_KEY=%s\nOPENCOACH_AUTH_SESSION_SECRET=%s\nOPENCOACH_FAKE_INTERVALS_URL=http://127.0.0.1:%s/api/v1\n' \
    "$KEY" "$AUTH" "$FAKE_PORT" > "$HOME_DIR/.env"
)
set -a
# shellcheck disable=SC1091
. "$HOME_DIR/.env"
set +a
export OPENCOACH_HOME=$HOME_DIR OPENCOACH_DATABASE_URL=sqlite:///$HOME_DIR/data/opencoach.db
"$PYTHON" -c "from opencoach.database.session import engine; assert '$HOME_DIR' in str(engine.url), engine.url"
"$PYTHON" -m alembic upgrade head > "$OUT/migrations.log" 2>&1

"$PYTHON" scripts/dev/fake_intervals.py --port "$FAKE_PORT" > "$OUT/fake-intervals.log" 2>&1 &
PIDS+=($!)
"$PYTHON" -m uvicorn opencoach.api.app:app --host 127.0.0.1 --port "$API_PORT" > "$OUT/server.log" 2>&1 &
PIDS+=($!)
for _ in $(seq 1 60); do
  curl -fs "http://127.0.0.1:$API_PORT/api/health" > /dev/null && break
  sleep 1
done
curl -fs "http://127.0.0.1:$API_PORT/api/health" > /dev/null

"$PYTHON" tests/visual/seed.py "http://127.0.0.1:$API_PORT" "$OUT"

cd frontend
[ "${VISUAL_SKIP_BUILD:-0}" = 1 ] && [ -d dist ] || npm run build > "$OUT/build.log" 2>&1
OPENCOACH_API_TARGET=http://127.0.0.1:$API_PORT npx vite preview --host 127.0.0.1 --port "$WEB_PORT" --strictPort > "$OUT/preview.log" 2>&1 &
PIDS+=($!)
cd "$ROOT"
for _ in $(seq 1 30); do
  curl -fs "http://127.0.0.1:$WEB_PORT/" > /dev/null && break
  sleep 1
done

node tests/visual/pages.mjs "http://127.0.0.1:$WEB_PORT" "$OUT"
