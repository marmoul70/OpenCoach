# OpenCoach — Feuille de route et état du projet

> Mise à jour : 8 décembre 2026. Remplace la feuille de route d'août 2026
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
- Coach du jour : briefing chiffré, rappels (check-in, association des sorties), séances à régler.
- Suivi du matériel : kilométrage des chaussures et vélos.
- Envoi des séances vers COROS.
- Débrief des séances et débrief hebdomadaire.
- Préparation des courses et calendrier.
- Notifications push et centre de notifications.
- Sauvegarde et restauration ZIP, sauvegarde automatique quotidienne.
- Courses : parcours GPX (profil, tronçons, temps de passage, ravitaillements), bilan après course.
- Forme : progression sur 3, 6 ou 12 mois.
- Reprise après blessure ou maladie, palier par palier.
- Briefing du matin en notification, mode hors ligne, gestion des comptes par l'admin.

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
4. Conseils personnalisés (PR #75 à #78) :
   - « Pour toi » dans la fiche de séance (terrain, nutrition, chaussures, météo, forme, allures) ;
   - plan de course personnalisé (estimation, stratégie, ravitaillement) ;
   - seuil FC proposé d'après les sorties, « Le mot du coach » de la semaine ;
   - autres sports COROS reconnus.
5. Matériel (PR #79, #80) :
   - chaussures modifiables ; les km saisis deviennent la base du compteur ;
   - nouvelles sorties ajoutées automatiquement à la bonne paire (après la dernière saisie des km).
6. Coaching journalier (PR #81 à #86) :
   - état de forme : mesures de la nuit précédente si la nuit n'est pas encore remontée ;
   - charge prévue recalée sur l'échelle de la montre (bilan de semaine, analyse de séance) ;
   - rappel pour associer une sortie synchronisée à sa séance (jamais d'association automatique) ;
   - encart « À régler » des séances passées restées prévues ;
   - briefing du jour chiffré (VFC, FC repos, sommeil, consigne par séance) ;
   - rappel de check-in le matin si nuit difficile avant une séance exigeante ;
   - garde-fous de synchro COROS : alerte en cas d'échec, de connexion expirée ou de retard,
     bandeau sur l'accueil, fréquences de 1 à 3 h.

7. Évolutions de décembre 2026 (PR #101 à #108) :
   - Météo : choix de la ville (recherche Open-Meteo, villes récentes) ;
   - Courses : import GPX, profil, carte, tronçons, temps de passage et ravitaillements ;
     bilan après course (verdict, tronçons, gestion de l'allure, récupération, estimation recalée) ;
   - Forme : progression sur 3, 6 ou 12 mois (volume, forme/fatigue, efficacité, FC repos, VFC, VO2max) ;
   - Reprise après blessure ou maladie : arrêt déclaré dans Ressenti, paliers validés par l'athlète,
     feu vert final transmis au moteur de plan ;
   - Briefing du matin en notification (forme, consigne, météo), dès que la nuit est synchronisée ;
   - Mode hors ligne : écran Coach, plan et séances lisibles sans réseau ;
   - Réglages → Comptes : création, désactivation, nouveau PIN (admin).

Ouverts :

- Renforcement : non envoyable vers COROS (limite de l'API COROS MCP).
- Sauvegardes : conservées en local sur la VM, puis copiées à la main sur le PC (choix de l'utilisateur).
