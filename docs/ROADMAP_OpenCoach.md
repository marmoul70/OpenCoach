# OpenCoach — Feuille de route et état du projet

> Mise à jour : 27 décembre 2026 (version 1.124). Remplace la feuille de route d'août 2026
> (Suunto, Raspberry Pi, Telegram, moteur IA), devenue obsolète.

## 1. Vision

OpenCoach est un coach d'entraînement personnel open source (licence MIT),
orienté course à pied et trail, auto-hébergé.

Le coach est **100 % Python et déterministe** : aucun modèle de langage n'est
utilisé. Chaque décision (planification, conseil du jour, débrief) découle de règles
explicites et testées. Seule exception, facultative : CoachIA (option `--ia`), une
discussion avec le compte Claude de chaque athlète, qui explique et propose mais ne
décide rien.

Depuis le 25 décembre 2026, une instance peut accueillir plusieurs athlètes
(10 à 50), inscrits sur invitation, chacun en autonomie.

## 2. Architecture actuelle

```
COROS (OAuth + MCP) ─┐
Intervals.icu ───────┤  (Garmin, Suunto, Polar…)
Open-Meteo, IGN ─────┼─► synchronisation (timers systemd) ─► SQLite
BRouter (local) ─────┘                                         │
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
- Programme par cycles (phases, semaines allégées, affûtage), garde-fou de progression, deux séances dures au plus.
- L'athlète garde la main : déplacer, inverser, annuler ou changer une séance, « Pas le temps de tout faire ? », absences.
- Tests de terrain guidés (demi-Cooper, seuil 30 min) proposés au bon moment, valeurs appliquées seulement par l'athlète.
- Courses : temps estimé d'après l'historique, repas, sommeil, chaleur et altitude, matériel, veille de course, course rejouée.
- Navigation : parcours, boucles proposées, carte de chaleur, partage public, envoi COROS, parcours associé à une séance.
- Renfo : catalogue de 103 exercices dessinés, générateur selon le matériel et le ressenti, circuits guidés ; musculation, HIIT,
  proprioception, souplesse, gammes, respiration.
- Analyse : débriefs rédigés, répétition par répétition, records, comparateur, bilans de la semaine, du mois et de l'année.
- Au quotidien : nutrition et stock, budget, documents d'inscription, rappels, recherche globale.
- Montre relue chaque soir face au plan ; séances envoyées la veille (COROS et Intervals.icu).
- Plusieurs athlètes : invitations, isolement des données vérifié sur toutes les routes, limites de débit, export et suppression
  du compte, conditions et consentement.
- Exploitation : version figée avec retour arrière automatique, santé du serveur, journal, sauvegarde vérifiée et exercice de
  restauration, copies chiffrées vers un NAS, surveillance externe, tunnel Cloudflare réglé dans l'interface.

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
- Renforcement et autres séances sans course : pas envoyés à Intervals.icu (course et vélo seulement).
- COROS ne sait ni déplacer ni supprimer une séance planifiée : l'athlète supprime l'ancienne copie lui-même (il est prévenu).

Le détail des évolutions de chaque version est dans `CLAUDE.md` (points 1 à 249).
