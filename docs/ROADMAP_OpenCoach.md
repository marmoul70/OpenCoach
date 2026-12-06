# OpenCoach — Feuille de route et état du projet

> Mise à jour : 6 décembre 2026. Remplace la feuille de route d'août 2026
> (Suunto, Raspberry Pi, Telegram, moteur IA), devenue obsolète.

## 1. Vision

OpenCoach est un coach d'entraînement personnel open source (licence MIT),
orienté course à pied et trail, auto-hébergé.

Le coach est **100 % Python et déterministe** : aucun modèle de langage n'est
utilisé. Chaque décision (planification, adaptation, débrief) découle de règles
explicites et testées.

## 2. Architecture actuelle

```
COROS (OAuth + MCP) ─┐
Intervals.icu ───────┼─► synchronisation (timers systemd) ─► SQLite
Open-Meteo ──────────┘                                         │
                                                               ▼
                         moteur Python : charge, forme, planification,
                         adaptation quotidienne, débrief hebdomadaire
                                                               │
                                                               ▼
              API FastAPI ─► nginx ─► tunnel Cloudflare ─► PWA React (mobile/PC)
                                                     └─► notifications push
```

- Hébergement : VM Debian 13 sur Proxmox.
- Backend : Python 3.13, FastAPI, SQLAlchemy 2, Alembic, SQLite.
- Frontend : React 19, TypeScript, Vite, Tailwind 4, installable en PWA.
- Services systemd : backend, synchronisations COROS et Intervals, rafraîchissement
  santé, rappel d'entraînement, débrief hebdomadaire, sauvegarde quotidienne.

## 3. Fonctionnalités en place

- Comptes avec identifiant + PIN, premier compte administrateur, sessions révocables.
- Import des activités, du bien-être et des données physiologiques.
- Plan hebdomadaire généré, adaptation quotidienne, replanification.
- Envoi des séances vers COROS.
- Débrief des séances et débrief hebdomadaire.
- Préparation des courses et calendrier.
- Notifications push et centre de notifications.
- Sauvegarde et restauration ZIP, sauvegarde automatique quotidienne.

## 4. Chantiers

Le suivi détaillé est dans `CLAUDE.md` (section « Chantiers en cours »).

Terminés :

1. Frontend : tests Vitest et découpage des gros composants (PR #59 à #62).
2. Sécurité : Content-Security-Policy injectée au build et testée (PR #64).
3. Coach (PR #68 à #73) :
   - préparation de chaque course, y compris les courses de préparation ;
   - volume hebdomadaire indicatif, dépassement validé par l'athlète ;
   - séances trail (côtes, descentes, D+ sur la sortie longue) ;
   - séances plus variées ;
   - fiche de séance détaillée ;
   - envoi COROS des séances de côte.

Ouverts :

- Écran admin « Réglages → Comptes » : backend prêt, interface reportée.
- Renforcement : non envoyable vers COROS (limite de l'API COROS MCP).
- Sauvegardes : conservées en local sur la VM, puis copiées à la main sur le PC (choix de l'utilisateur).
