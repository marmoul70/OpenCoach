#!/usr/bin/env bash
# CoachIA (option --ia) : installe ce qu'il faut pour la discussion IA
# facultative, avec le compte habituel, sans sudo. Rejouable.
#
# - Claude Code dans ~/.local/bin (mode « abonnement Claude ») ;
# - la bibliothèque Anthropic dans l'environnement Python (mode « clé API »),
#   aux versions verrouillées de requirements/constraints.txt ;
# - OPENCOACH_IA_ENABLED=1 dans .env.
#
# Sans cette installation, OpenCoach ne fait appel à aucune IA.
# Chaque athlète branche ensuite son propre compte dans Réglages → CoachIA.
#
# Usage :
#   ./scripts/maintenance/install-coach-ia.sh            installer ou mettre à jour
#   ./scripts/maintenance/install-coach-ia.sh --disable  couper CoachIA (conversations gardées)
set -euo pipefail

PROJECT_ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/../.." && pwd)"
ENV_FILE="${PROJECT_ROOT}/.env"
VENV_PYTHON="${PROJECT_ROOT}/.venv/bin/python"
CONSTRAINTS_FILE="${PROJECT_ROOT}/requirements/constraints.txt"
# Installateur officiel de Claude Code : installe dans ~/.local/bin, sans sudo.
CLAUDE_INSTALLER_URL="https://claude.ai/install.sh"
CLAUDE_BIN="${HOME}/.local/bin/claude"

# Pose (ou remplace) une ligne NOM=valeur dans .env, sans rien afficher d'autre.
set_env_flag() {
  local value="$1"
  if [[ ! -f "${ENV_FILE}" ]]; then
    echo "Fichier .env introuvable : installe d'abord OpenCoach." >&2
    return 1
  fi
  if grep -q '^OPENCOACH_IA_ENABLED=' "${ENV_FILE}"; then
    sed -i "s/^OPENCOACH_IA_ENABLED=.*/OPENCOACH_IA_ENABLED=${value}/" "${ENV_FILE}"
  else
    if [[ -s "${ENV_FILE}" && -n "$(tail -c1 "${ENV_FILE}")" ]]; then
      printf '\n' >> "${ENV_FILE}"
    fi
    printf '# CoachIA : discussion IA facultative (install-coach-ia.sh)\nOPENCOACH_IA_ENABLED=%s\n' "${value}" >> "${ENV_FILE}"
  fi
  chmod 600 "${ENV_FILE}"
}

install_claude_code() {
  if [[ -x "${CLAUDE_BIN}" ]]; then
    echo "Claude Code déjà installé : mise à jour…"
    "${CLAUDE_BIN}" update >/dev/null 2>&1 || echo "Mise à jour de Claude Code impossible pour l'instant (version actuelle gardée)."
    return 0
  fi
  echo "Claude Code…"
  local work
  work="$(mktemp -d)"
  curl -fsSL --retry 3 -o "${work}/install.sh" "${CLAUDE_INSTALLER_URL}"
  bash "${work}/install.sh" >/dev/null
  rm -rf "${work:?}"
  if [[ ! -x "${CLAUDE_BIN}" ]]; then
    echo "Claude Code n'a pas été installé dans ${CLAUDE_BIN}." >&2
    return 1
  fi
}

install_anthropic_library() {
  if [[ ! -x "${VENV_PYTHON}" ]]; then
    echo "Environnement Python introuvable : installe d'abord OpenCoach." >&2
    return 1
  fi
  echo "Bibliothèque Anthropic (clé API)…"
  (
    cd "${PROJECT_ROOT}"
    PIP_CONSTRAINT="${CONSTRAINTS_FILE}" "${VENV_PYTHON}" -m pip install --quiet -e ".[ia]"
  )
}

main() {
  if [[ "${EUID}" -eq 0 ]]; then
    echo "À lancer avec le compte habituel, sans sudo." >&2
    exit 1
  fi
  case "${1:-}" in
    "--disable")
      set_env_flag 0
      echo "CoachIA coupé. Redémarre le serveur OpenCoach ; les conversations restent dans la base."
      exit 0
      ;;
    "")
      ;;
    *)
      echo "Argument inconnu : $1 (attendu : rien, ou --disable)" >&2
      exit 2
      ;;
  esac

  local status=0
  install_claude_code || { echo "Mode abonnement indisponible : Claude Code non installé." >&2; status=1; }
  install_anthropic_library || { echo "Mode clé API indisponible : bibliothèque Anthropic non installée." >&2; status=1; }
  set_env_flag 1
  echo "CoachIA installé. Redémarre le serveur OpenCoach, puis chaque athlète branche son compte dans Réglages → CoachIA."
  exit "${status}"
}

# Les tests chargent ce fichier sans lancer l'installation.
if [[ "${BASH_SOURCE[0]}" == "$0" ]]; then
  main "$@"
fi
