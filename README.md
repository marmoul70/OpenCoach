# OpenCoach

**Mon coach de course à pied et de trail, dans une seule application, hébergée chez moi.**

OpenCoach prépare mes semaines d'entraînement, suit ma forme, analyse mes sorties et m'accompagne jusqu'au départ de mes courses. L'application est en français, gratuite et open source (licence MIT).

**[📖 Guide d'installation](docs/INSTALLATION_help.md)**

> [!NOTE]
> **J'ouvre mon serveur à quelques coureurs qui veulent essayer OpenCoach.**
> Rien à installer : découvre OpenCoach sur **[decouvrir-opencoach.homecronos.ovh](https://decouvrir-opencoach.homecronos.ovh)**, puis [demande une invitation](https://opencoach.homecronos.ovh/invitation) : ton prénom, ton nom et ton e-mail suffisent. Tu recevras une invitation par e-mail dès que je l'aurai validée.
> C'est gratuit, sans publicité, et tes données ne sont ni vendues ni transmises. Les places sont limitées : c'est mon serveur personnel.

<p align="center">
  <img src="docs/captures/aujourdhui.png" width="24%" alt="Aujourd'hui : forme du jour et séance prévue">
  <img src="docs/captures/plan.png" width="24%" alt="Plan : la semaine, jour par jour">
  <img src="docs/captures/course-mobile.png" width="24%" alt="Une course : profil, compte à rebours et jour J">
  <img src="docs/captures/renfo-mobile.png" width="24%" alt="Renfo : séances faites et à venir">
</p>

<p align="center"><em>Captures réalisées avec un athlète, des sorties et des courses fictifs.</em></p>

## Pourquoi ce projet ?

Je suis Marmoul, 42 ans, sportif amateur. Je cours, surtout en trail, et j'avais envie d'une chose simple : **tout retrouver au même endroit**.

Ma montre d'un côté, mon plan de l'autre, les traces GPX, la météo, le matériel, la nutrition et le budget des courses encore ailleurs… Je voulais une seule application qui relie tout cela, qui s'adapte à ma vraie vie (une séance annulée, une sortie en plus, une semaine chargée) et dont les données restent chez moi.

Comme je ne l'ai pas trouvée, je l'ai imaginée, puis construite **avec l'aide de Claude**, l'assistant de développement d'Anthropic. J'apporte le besoin, les choix et les essais sur le terrain ; Claude écrit l'essentiel du code.

<p align="center">
  <img src="docs/captures/accueil.png" width="80%" alt="Aujourd'hui sur ordinateur : forme du jour, mot du coach, séance et objectif">
</p>

## Ce que fait OpenCoach

| | |
|---|---|
| 🏃 **Programme** | Une nouvelle semaine chaque dimanche soir, calée sur mes courses, ma charge et ce que j'ai vraiment fait. Phases de base, développement, spécifique et affûtage, semaine allégée toutes les 3 à 4 semaines, deux séances dures au plus. Vue de la semaine, de la route jusqu'à la course et de toute la saison |
| 🗓️ **L'athlète garde la main** | Déplacer, inverser, annuler ou changer une séance (pourcentage de placement pour chaque jour), « Pas le temps de tout faire ? » pour raccourcir une semaine, absences et voyages prévus à l'avance, reprise guidée après une blessure ou une maladie |
| ❤️ **Forme du jour** | Sommeil, variabilité cardiaque (jugée sur 7 nuits), FC de repos, récupération de la montre et ressenti résumés en une note, avec un conseil simple : garder, rester prudent ou se reposer. Briefing du matin, tendances, rythme de la charge, forme prévue au jour de la course |
| 😊 **Ressenti** | Énergie, bien-être, gêne, maladie ou indisponibilité en quelques touches, même sans réseau. Une gêne qui revient au même endroit est signalée |
| ⌚ **Montres** | COROS en direct ; Garmin, Suunto, Polar et les autres via Intervals.icu. Sorties, nuits, courbes et traces GPS récupérées seules ; séances envoyées la veille sur la montre ; calendrier de la montre comparé au plan chaque soir. Import FIT, GPX, TCX et archive Strava |
| 📊 **Analyse d'une sortie** | Carte, courbes synchronisées, zones, tours, montées et descentes, meilleurs efforts, records, endurance en fin de sortie, effet de la séance, comparateur avec une autre sortie au même endroit, classement de mes passages, image à partager |
| 🗣️ **Débriefs** | Après chaque séance : un verdict, ce qu'il faut retenir et la suite. Répétition par répétition pour le fractionné. Bilan de la semaine, du mois (en PDF) et de l'année, souvenir de l'année par e-mail |
| 🧪 **Tests de terrain** | Demi-Cooper et test de seuil guidés, proposés au bon moment (et dès le début pour un nouvel athlète) ; VMA, FC max et zones mises à jour seulement si je le veux |
| ⛰️ **Courses** | Toutes préparées, pas seulement l'objectif. Profil GPX, temps estimé d'après mon historique, temps de passage calés sur mon allure réelle en montée et en descente, stratégie, ravitaillement et quantités de produits, repas et sommeil des derniers jours, météo (prévue ou habituelle), chaleur et altitude, matériel à emporter, check-list de la veille, fiche imprimable, bilan après la course |
| 🗺️ **Navigation** | Dessiner un parcours par les chemins ou la route, boucles proposées selon la distance et le D+ d'une séance, carte de chaleur de mes passages, export GPX, envoi dans COROS, lien de partage public, parcours associé à une séance |
| 💪 **Renfo et plus** | Générateur de séances de renfo selon mon matériel, ma forme et mes gênes, ou séances composées moi-même ; circuits guidés avec chrono, transitions et pauses ; 103 exercices dessinés et animés ; musculation, HIIT, proprioception, souplesse, gammes et respiration |
| 📚 **Bibliothèque** | 109 séances en 16 familles, avec échauffement, déroulé et retour au calme, favoris et séances à éviter |
| 🎒 **Au quotidien** | Matériel et usure des chaussures, tailles, nutrition et stock de produits (code-barres), budget de l'année, documents d'inscription (PPS, licence, pièce d'identité, personne à prévenir), rappels datés, météo, recherche dans toute l'application |
| 🤖 **CoachIA (facultatif)** | Une discussion avec ton propre compte Claude, pour expliquer et proposer. Il ne décide rien : chaque proposition s'applique seulement si tu la confirmes. Sans l'option `--ia`, aucune IA n'est installée : le coach reste 100 % déterministe |
| 👥 **Plusieurs athlètes** | Inscription sur invitation, chaque athlète en autonomie avec ses données séparées, export et suppression de son compte, messages à l'administrateur |
| 🛡️ **Administration** | Vue d'ensemble, santé du serveur, journal des problèmes, sauvegardes vérifiées chaque nuit et copiées (chiffrées) vers un NAS, exercice de restauration, accès internet par Cloudflare, surveillance externe |

<p align="center">
  <img src="docs/captures/course.png" width="49%" alt="Page d'une course sur ordinateur">
  <img src="docs/captures/sortie.png" width="49%" alt="Page d'une sortie : chiffres, carte et analyse du coach">
</p>
<p align="center">
  <img src="docs/captures/forme.png" width="49%" alt="Forme : note du jour, ressenti et tendances">
  <img src="docs/captures/navigation.png" width="49%" alt="Navigation : un parcours sur la carte avec son profil">
</p>
<p align="center">
  <img src="docs/captures/renfo.png" width="74%" alt="Renfo sur ordinateur : la semaine, les muscles travaillés, le matériel et les séances gardées">
  <img src="docs/captures/seance-renfo-mobile.png" width="24%" alt="Une séance de renfo faite : muscles travaillés et exercices">
</p>

## Ses particularités

- **L'athlète décide.** Le coach conseille, mais rien n'est appliqué sans mon accord : ni une séance déplacée, ni une nouvelle VMA, ni une sortie associée.
- **Un coach sans IA.** Toutes les règles sont écrites en Python et vérifiables : mêmes données, même conseil. La méthode est expliquée dans l'application (« La méthode du coach »), avec ses références.
- **Toutes les courses sont préparées**, pas seulement l'objectif principal, chacune selon son rôle : entraînement, préparation ou répétition générale.
- **Pensé pour le trail** : dénivelé de la semaine, côtes et descentes calées sur la prochaine course, sorties longues, temps de passage selon mon allure réelle en relief.
- **Mes données chez moi** : base et sauvegardes sur mon serveur. L'application s'installe sur le téléphone, et les dernières données vues restent lisibles hors ligne.

## Sous le capot

- **Serveur** : Python 3.13, FastAPI, SQLAlchemy, Alembic, SQLite
- **Interface** : React 19, TypeScript, Vite, Tailwind CSS 4, application installable (PWA) pour mobile et ordinateur
- **Cartes et itinéraires** : Leaflet, OpenStreetMap, IGN et BRouter (installé sur le serveur)
- **Météo** : Open-Meteo
- **Mise en production** : version figée, migration essayée sur une copie de la base, retour automatique en cas d'échec
- **Qualité** : plus de 4 400 tests automatiques (dont des saisons d'entraînement simulées et un test d'installation complète sur Debian 13), lancés à chaque modification

## Installation

Il faut une machine ou une VM sous **Debian 13** :

```bash
git clone https://github.com/marmoul70/OpenCoach.git
cd OpenCoach
sudo ./scripts/bootstrap/install.sh
```

Le script s'occupe de tout et affiche l'adresse de l'application à la fin. Le premier compte créé est l'administrateur ; on peut aussi, sur ce premier écran, restaurer la sauvegarde d'une ancienne installation.

👉 **[Guide d'installation complet](docs/INSTALLATION_help.md)** : pas à pas, accès depuis Internet, mise à jour et restauration.

## Bon à savoir

- C'est un projet personnel, fait d'abord pour mon usage. Il évolue souvent.
- La synchronisation automatique passe par COROS ou Intervals.icu (qui relie Garmin, Suunto, Polar…). Sans montre, les sorties s'importent en fichier FIT, GPX ou TCX.
- OpenCoach ne remplace ni un médecin ni un entraîneur diplômé.

Une idée ou un problème ? [Ouvre une *issue*](https://github.com/marmoul70/OpenCoach/issues).

## Licence

[MIT](LICENSE)
