#!/usr/bin/env bash
# Installe Node.js 22 pour l'utilisateur courant, sans sudo, comme la CI :
# Vitest (tests du frontend) refuse le Node 20 de Debian 13, qui suffit en
# revanche à construire l'application. Rejouable.
set -euo pipefail

NODE_VERSION="22.24.0"
NODE_SHA256="041b90ba23e6cdf953295aa9eb437e4eba1e161eb492d52b63c1860ae428a463"
NODE_NAME="node-v${NODE_VERSION}-linux-x64"
NODE_URL="https://nodejs.org/dist/v${NODE_VERSION}/${NODE_NAME}.tar.gz"

OPT="${HOME}/.local/opt"
BIN="${HOME}/.local/bin"

if [[ "${EUID}" -eq 0 ]]; then
  echo "À lancer avec le compte habituel, sans sudo." >&2
  exit 1
fi
if [[ "$(uname -m)" != "x86_64" ]]; then
  echo "Seul un processeur x86_64 est prévu." >&2
  exit 1
fi

mkdir -p "${OPT}" "${BIN}"
if [[ ! -x "${OPT}/${NODE_NAME}/bin/node" ]]; then
  WORK="$(mktemp -d)"
  trap 'rm -rf "${WORK:?}"' EXIT
  echo "Node.js ${NODE_VERSION}…"
  curl -fsSL --retry 3 -o "${WORK}/node.tar.gz" "${NODE_URL}"
  echo "${NODE_SHA256}  ${WORK}/node.tar.gz" | sha256sum --check --quiet
  tar -xzf "${WORK}/node.tar.gz" -C "${WORK}"
  mv "${WORK}/${NODE_NAME}" "${OPT}/${NODE_NAME}"
fi
for tool in node npm npx; do
  ln -sfn "${OPT}/${NODE_NAME}/bin/${tool}" "${BIN}/${tool}"
done
echo "Node.js ${NODE_VERSION} prêt dans ${BIN} (nouvelle session nécessaire la première fois)."
