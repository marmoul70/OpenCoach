# OpenCoach

**Mon coach de course à pied et de trail, dans une seule application, hébergée chez moi.**

OpenCoach prépare mes semaines d'entraînement, suit ma forme, analyse mes sorties et m'accompagne jusqu'au départ de mes courses. L'application est en français, gratuite et open source (licence MIT).

**[📖 Guide d'installation](docs/INSTALLATION_help.md)**

> [!NOTE]
> **J'ouvre mon serveur à quelques coureurs qui veulent essayer OpenCoach.**
> Rien à installer : va sur **[opencoach.homecronos.ovh](https://opencoach.homecronos.ovh)**, touche « Demander une invitation » sur la page de connexion, puis laisse ton prénom, ton nom et ton e-mail. Tu recevras une invitation par e-mail dès que je l'aurai validée.
> C'est gratuit, sans publicité, et tes données ne sont ni vendues ni transmises. Les places sont limitées : c'est mon serveur personnel.

<p align="center">
  <img src="docs/captures/aujourdhui.png" width="32%" alt="Aujourd'hui : forme du jour et séance prévue">
  <img src="docs/captures/plan.png" width="32%" alt="Plan : la semaine, jour par jour">
  <img src="docs/captures/course-mobile.png" width="32%" alt="Une course : profil et carte du parcours">
</p>

<p align="center"><em>Captures réalisées avec un athlète et des courses fictifs.</em></p>

## Pourquoi ce projet ?

Je suis Marmoul, 42 ans, sportif amateur. Je cours, surtout en trail, et j'avais envie d'une chose simple : **tout retrouver au même endroit**.

Ma montre d'un côté, mon plan de l'autre, les traces GPX, la météo, le matériel, la nutrition et le budget des courses encore ailleurs… Je voulais une seule application qui relie tout cela, qui s'adapte à ma vraie vie (une séance annulée, une sortie en plus, une semaine chargée) et dont les données restent chez moi.

Comme je ne l'ai pas trouvée, je l'ai imaginée, puis construite **avec l'aide de Claude**, l'assistant de développement d'Anthropic. J'apporte le besoin, les choix et les essais sur le terrain ; Claude écrit l'essentiel du code.

## Ce que fait OpenCoach

| | |
|---|---|
| 🏃 **Programme** | Une nouvelle semaine chaque dimanche, selon mes courses, ma charge et ce que j'ai vraiment fait |
| ❤️ **Forme du jour** | Sommeil, variabilité cardiaque, FC de repos et ressenti résumés en une note |
| ⌚ **Montre** | Sorties et données de santé récupérées chez COROS et Intervals.icu, séances de course envoyées à la montre COROS |
| 📊 **Analyse** | Courbes, carte, zones, montées, endurance, et un débrief après chaque séance |
| ⛰️ **Courses** | Profil GPX, temps de passage, plan de course, ravitaillement, repas d'avant-course, météo et matériel |
| 🗺️ **Navigation** | Parcours à dessiner sur carte, boucles proposées selon la distance et le dénivelé, export GPX |
| 💪 **Séances** | 77 séances en bibliothèque, renforcement guidé avec chrono |
| 🎒 **Au quotidien** | Matériel, usure des chaussures, nutrition, budget, notifications et bilan de saison |

<p align="center">
  <img src="docs/captures/course.png" width="49%" alt="Page d'une course sur ordinateur">
  <img src="docs/captures/navigation.png" width="49%" alt="Création d'un parcours sur la carte">
</p>

## Ses particularités

- **L'athlète décide.** Le coach conseille. Je peux déplacer, inverser ou annuler une séance, et le programme en tient compte.
- **Toutes les courses sont préparées**, pas seulement l'objectif principal.
- **Pensé pour le trail** : dénivelé, descentes, sorties longues et temps de passage calés sur mon allure réelle en montée et en descente.
- **Mes données chez moi** : base et sauvegardes sur mon serveur. L'application s'installe sur le téléphone et les dernières données vues restent lisibles hors ligne.

## Sous le capot

- **Serveur** : Python 3.13, FastAPI, SQLAlchemy, SQLite
- **Interface** : React 19, TypeScript, Vite, Tailwind CSS 4, pour mobile et ordinateur
- **Cartes et itinéraires** : Leaflet, OpenStreetMap, IGN et BRouter
- **Météo** : Open-Meteo
- **Qualité** : plus de 4 000 tests automatiques, lancés à chaque modification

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
- La synchronisation automatique passe par COROS ou Intervals.icu. Les sorties des autres montres s'importent en fichier FIT, GPX ou TCX.
- OpenCoach ne remplace ni un médecin ni un entraîneur diplômé.

Une idée ou un problème ? [Ouvre une *issue*](https://github.com/marmoul70/OpenCoach/issues).

## Licence

[MIT](LICENSE)
