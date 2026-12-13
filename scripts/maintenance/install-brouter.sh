#!/usr/bin/env bash
# Installe le calcul d'itinéraires BRouter pour l'utilisateur courant, sans sudo :
# Java (Temurin), BRouter et les cartes de France, dans ~/.local/opt/brouter.
# Rejouable : ne télécharge que ce qui manque.
#   --maps-only : remplace les cartes qui ont changé (timer mensuel).
set -euo pipefail

BROUTER_VERSION="1.7.10"
BROUTER_SHA256="023fec3ba997758e8cd7ab9e1bae52e962af3f00b57683e3de86b84ffad01532"
JRE_NAME="OpenJDK21U-jre_x64_linux_hotspot_21.0.13.1_2.tar.gz"
JRE_SHA256="18f44fab9065217f3ba61d0eef8a7b5f3c3713aa7293001b0d4ac10ede3850f0"
JRE_URL="https://github.com/adoptium/temurin21-binaries/releases/download/jdk-21.0.13.1%2B2/${JRE_NAME}"
BROUTER_URL="https://github.com/abrensch/brouter/releases/download/v${BROUTER_VERSION}/brouter-${BROUTER_VERSION}.zip"
MAPS_URL="https://brouter.de/brouter/segments4"
# Carrés de 5 degrés couvrant la France métropolitaine et la Corse.
MAPS=(W10_N45 W5_N40 W5_N45 E0_N40 E0_N45 E0_N50 E5_N40 E5_N45)

PROJECT_ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/../.." && pwd)"
TARGET="${HOME}/.local/opt/brouter"
UNITS="${HOME}/.config/systemd/user"

if [[ "${EUID}" -eq 0 ]]; then
  echo "À lancer avec le compte habituel, sans sudo." >&2
  exit 1
fi

if [[ "$(uname -m)" != "x86_64" ]]; then
  echo "Seul un processeur x86_64 est prévu." >&2
  exit 1
fi
if [[ ! -d "${TARGET}/segments4" ]]; then
  free_mb="$(df --output=avail -m "${HOME}" | tail -n 1 | tr -d ' ')"
  if ((free_mb < 2500)); then
    echo "Espace disque insuffisant : ${free_mb} Mo libres, 2500 Mo nécessaires." >&2
    exit 1
  fi
fi

WORK="$(mktemp -d)"
trap 'rm -rf "${WORK:?}"' EXIT

download_checked() {
  curl -fsSL --retry 3 -o "$2" "$1"
  echo "$3  $2" | sha256sum --check --quiet
}

install_software() {
  if [[ ! -x "${TARGET}/jre/bin/java" || "$(cat "${TARGET}/jre/.source" 2>/dev/null)" != "${JRE_NAME}" ]]; then
    echo "Java (Temurin 21)…"
    download_checked "${JRE_URL}" "${WORK}/jre.tar.gz" "${JRE_SHA256}"
    mkdir -p "${WORK}/jre"
    tar -xzf "${WORK}/jre.tar.gz" -C "${WORK}/jre" --strip-components=1
    echo "${JRE_NAME}" > "${WORK}/jre/.source"
    rm -rf "${TARGET:?}/jre"
    mv "${WORK}/jre" "${TARGET}/jre"
  fi
  if [[ "$(cat "${TARGET}/.version" 2>/dev/null)" != "${BROUTER_VERSION}" ]]; then
    echo "BRouter ${BROUTER_VERSION}…"
    download_checked "${BROUTER_URL}" "${WORK}/brouter.zip" "${BROUTER_SHA256}"
    python3 -I -m zipfile -e "${WORK}/brouter.zip" "${WORK}/brouter"
    local root="${WORK}/brouter/brouter-${BROUTER_VERSION}"
    cp "${root}/brouter-${BROUTER_VERSION}-all.jar" "${TARGET}/brouter.jar"
    rm -rf "${TARGET:?}/profiles2"
    cp -r "${root}/profiles2" "${TARGET}/profiles2"
    mkdir -p "${TARGET}/customprofiles"
    echo "${BROUTER_VERSION}" > "${TARGET}/.version"
  fi
  # Réglage « course sur route » d'OpenCoach.
  cp "${PROJECT_ROOT}"/scripts/maintenance/brouter/*.brf "${TARGET}/profiles2/"
}

# Une carte à la fois, remplacée seulement une fois complète.
install_maps() {
  local refresh="$1" map file partial
  for map in "${MAPS[@]}"; do
    file="${TARGET}/segments4/${map}.rd5"
    partial="${file}.part"
    if [[ -f "${file}" && "${refresh}" != "refresh" ]]; then
      continue
    fi
    rm -f "${partial}"
    if [[ -f "${file}" ]]; then
      curl -fsSL --retry 3 -R -z "${file}" -o "${partial}" "${MAPS_URL}/${map}.rd5"
    else
      curl -fsSL --retry 3 -R -o "${partial}" "${MAPS_URL}/${map}.rd5"
    fi
    if [[ -s "${partial}" ]]; then
      mv "${partial}" "${file}"
      echo "Carte ${map} à jour."
    else
      rm -f "${partial}"
      echo "Carte ${map} inchangée."
    fi
    sleep 2
  done
}

install_units() {
  mkdir -p "${UNITS}"
  local unit
  for unit in "${PROJECT_ROOT}"/systemd/user/opencoach-brouter*; do
    sed "s#@PROJECT_ROOT@#${PROJECT_ROOT}#g" "${unit}" > "${UNITS}/$(basename "${unit}")"
  done
  systemctl --user daemon-reload
  systemctl --user enable --now opencoach-brouter.service opencoach-brouter-maps.timer
  # Sans cela, le service s'arrêterait à la fermeture de la session.
  [[ "$(loginctl show-user "${USER}" -p Linger --value 2>/dev/null)" == "yes" ]] \
    || loginctl enable-linger || echo "À faire une fois : sudo loginctl enable-linger ${USER}" >&2
}

mkdir -p "${TARGET}/segments4"
if [[ "${1:-}" != "--maps-only" ]]; then
  install_software
  install_maps missing
  install_units
else
  install_maps refresh
fi
systemctl --user restart opencoach-brouter.service
echo "BRouter installé dans ${TARGET}."
