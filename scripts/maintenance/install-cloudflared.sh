#!/usr/bin/env bash
# Installe cloudflared pour l'utilisateur courant, sans sudo, dans ~/.local/opt/cloudflared
# (lien dans ~/.local/bin), et le service utilisateur opencoach-tunnel.
# Le jeton du tunnel se colle ensuite dans Administration → Accès internet.
# Rejouable : ne télécharge que si la version change.
set -euo pipefail

CLOUDFLARED_VERSION="2026.11.2"
CLOUDFLARED_SHA256="56f13335143ec0e22772963290683a84a04114a35ec64cbc794a4d39ff9bb8cf"
CLOUDFLARED_URL="https://github.com/cloudflare/cloudflared/releases/download/${CLOUDFLARED_VERSION}/cloudflared-linux-amd64"

PROJECT_ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/../.." && pwd)"
TARGET="${HOME}/.local/opt/cloudflared"
UNITS="${HOME}/.config/systemd/user"

if [[ "${EUID}" -eq 0 ]]; then
  echo "À lancer avec le compte habituel, sans sudo." >&2
  exit 1
fi
if [[ "$(uname -m)" != "x86_64" ]]; then
  echo "Seul un processeur x86_64 est prévu." >&2
  exit 1
fi

if [[ "$(cat "${TARGET}/.version" 2>/dev/null)" != "${CLOUDFLARED_VERSION}" ]]; then
  echo "cloudflared ${CLOUDFLARED_VERSION}…"
  mkdir -p "${TARGET}"
  partial="${TARGET}/cloudflared.partiel"
  curl -fsSL --retry 3 -o "${partial}" "${CLOUDFLARED_URL}"
  echo "${CLOUDFLARED_SHA256}  ${partial}" | sha256sum --check --quiet
  chmod 755 "${partial}"
  mv "${partial}" "${TARGET}/cloudflared"
  echo "${CLOUDFLARED_VERSION}" > "${TARGET}/.version"
fi
mkdir -p "${HOME}/.local/bin" "${HOME}/.config/opencoach"
chmod 700 "${HOME}/.config/opencoach"
ln -sfn "${TARGET}/cloudflared" "${HOME}/.local/bin/cloudflared"

mkdir -p "${UNITS}"
cp "${PROJECT_ROOT}/systemd/user/opencoach-tunnel.service" "${UNITS}/"
systemctl --user daemon-reload
# Démarré au prochain jeton enregistré ; relancé s'il y en a déjà un (nouvelle version).
systemctl --user enable opencoach-tunnel.service
if [[ -f "${HOME}/.config/opencoach/tunnel-token" ]]; then
  systemctl --user restart opencoach-tunnel.service
fi
[[ "$(loginctl show-user "${USER}" -p Linger --value 2>/dev/null)" == "yes" ]] \
  || loginctl enable-linger || echo "À faire une fois : sudo loginctl enable-linger ${USER}" >&2
echo "cloudflared installé : colle le jeton du tunnel dans Administration → Accès internet."
