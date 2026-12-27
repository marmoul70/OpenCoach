# Envoi des séances OpenCoach vers COROS

## Objectif

Conserver une prescription de coaching complète, la convertir en entraînement structuré COROS et permettre la création ou la mise à jour d'une séance individuelle dans le calendrier COROS.

Le système maître reste OpenCoach. L'envoi manuel et le déclenchement automatique à J-1 utilisent le même moteur de conversion et de synchronisation. Le déclenchement automatique est limité aux séances planifiées du lendemain, au moment de la préparation de leur notification ; il ne synchronise jamais une semaine entière.

## Audit de l'existant

### Création des séances OpenCoach

OpenCoach dispose de deux flux distincts :

- La saisie manuelle du calendrier sert principalement à enregistrer une activité déjà réalisée. Elle renseigne les métadonnées générales (sport, durée, distance, D+, intensité et zone cardiaque), mais ne construit pas de structure d'intervalles exploitable par une montre.
- Le moteur de planification et de génération du coach crée des séances planifiées avec une prescription structurée versionnée. Celle-ci conserve les blocs, la structure de travail, les répétitions, les récupérations et les cibles d'intensité.

La prescription est persistée dans `training_sessions.prescription`. Le format version 2 conserve, pour chaque bloc, sa phase métier, sa durée, ses cibles éventuelles et sa prescription d'intensité propre. Les formats version 1 déjà enregistrés restent lisibles.

Les phases générées sont qualifiées : échauffement, travail principal, complément facile et retour au calme. Les phases faciles reçoivent une prescription facile distincte ; elles n'héritent pas artificiellement de l'intensité du bloc principal. Les cibles RPE restent conservées dans OpenCoach même lorsqu'elles ne sont pas pilotables directement par COROS.
L'activation pré-course conserve également son échauffement, ses accélérations fractionnées, le temps facile complémentaire et son retour au calme ; les répétitions courtes ne remplacent pas artificiellement toute la durée planifiée.

### Connecteur COROS existant

Le connecteur OpenCoach réutilise :

- l'autorisation OAuth COROS déjà en place ;
- le stockage chiffré des jetons ;
- le renouvellement des jetons ;
- le client MCP HTTP existant et sa découverte dynamique des outils.

Aucun second compte COROS ni nouveau secret d'API n'est nécessaire.

## Fonctionnement retenu

Le bouton **Envoyer vers COROS** est proposé sur les séances planifiées éligibles depuis les actions de séance du calendrier.

Pour une création, OpenCoach interroge si disponible le calendrier COROS sur la date exacte avec `queryTrainingSchedule`. Les séances déjà présentes sont remontées dans le message de confirmation final ; elles n'empêchent pas l'ajout d'une séance supplémentaire.

Pour une mise à jour, OpenCoach appelle d'abord `queryScheduledWorkoutDetails` avec la dernière date connue de la copie COROS (`coros_scheduled_date`) et l'identifiant COROS mémorisé. Le service exige `editable=true`, conserve le cours retourné comme base, remplace les champs pilotés par OpenCoach, puis appelle `updateScheduledWorkout` avec le même identifiant, à la date où la séance se trouve dans COROS. **COROS ne sait ni déplacer ni supprimer une séance planifiée** (l'outil ne change jamais la date). Pour une séance déplacée dans OpenCoach, OpenCoach cherche d'abord le même `idInPlan` au nouveau jour (l'athlète l'a déplacée dans l'appli COROS) et la met à jour ; sinon il la crée au nouveau jour (`createScheduledWorkout`), garde le nouvel identifiant et demande à l'athlète, par le message de l'envoi et une notification, de supprimer l'ancienne copie dans l'appli COROS.

- la date de la séance au format `yyyyMMdd` ;
- le sport COROS ;
- le nom et la description destinés à l'athlète ;
- les phases et répétitions converties depuis la prescription OpenCoach.

Les stimuli secondaires regroupés dans une intention de séance ne restent pas de simples métadonnées : chaque stimulus secondaire reconnu par le catalogue possède une consigne qualitative dédiée (endurance, seuil, vitesse, VO2max, montée, descente, spécificité course, renforcement, récupération ou activation pré-course). Ces consignes sont reprises dans la description persistée puis transmise à COROS. Elles ne fabriquent ni répétition, ni distance, ni durée, ni cible de D+ absente de la prescription.

Le contenu transmis est le cours complet ; les sections d'un entraînement peuvent utiliser des cibles différentes selon le sport : temps, distance ou dénivelé.

Cette opération ajoute directement une séance autonome à une date du calendrier COROS. Elle ne crée pas de modèle réutilisable dans la bibliothèque COROS et ne modifie pas un plan d'entraînement COROS existant.

Après confirmation du serveur COROS, OpenCoach indique que la séance est ajoutée au calendrier. L'utilisateur doit ensuite synchroniser la montre avec l'application COROS pour récupérer le programme.

## Synchronisation automatique à J-1

Le traitement des rappels du lendemain (`send_tomorrow_training_reminder.py`) tente de synchroniser chaque séance planifiée avant de persister et d'envoyer sa notification.

- La synchronisation est tentée uniquement si une connexion COROS existe et est activée pour le profil.
- Le traitement appelle le même flux que l'action manuelle, avec les mêmes validations de prescription, renouvellement OAuth, réservation SQL atomique, création/mise à jour et réconciliation.
- Une séance déjà à jour reste inchangée ; une séance déjà liée est mise à jour avec son `idInPlan` existant si sa prescription a évolué.
- Les états `pending`, `unknown` ou les résultats ambigus restent protégés : le rappel automatique ne fournit jamais la confirmation manuelle exigée pour autoriser une nouvelle création après un résultat incertain.
- Si COROS est indisponible, si la séance n'est pas compatible ou si l'état distant ne permet pas une opération sûre, la notification d'entraînement reste envoyée. Elle inclut un message indiquant que la synchronisation n'a pas été confirmée.
- Si COROS n'est pas activé, le rappel conserve son contenu habituel sans message COROS.

La notification reste donc prioritaire et indépendante de la disponibilité du service COROS. La synchronisation de la montre physique avec l'application COROS reste une action à effectuer par l'athlète après l'ajout au calendrier.

## Contrat de prescription version 2

Avant toute conversion, OpenCoach vérifie l'intégrité de la prescription persistée :

- chaque phase possède un nom, des consignes, un type de phase reconnu et une intensité structurée ;
- les durées des phases, lorsqu'elles sont toutes renseignées, doivent totaliser exactement la durée de séance ;
- les cibles de distance, de dénivelé et de durée doivent être des entiers strictement positifs ;
- les séances continues doivent porter une durée valide ; les séances fractionnées doivent contenir au moins une série ;
- chaque série définit exactement une cible de travail primaire (durée ou distance), avec ses unités et son nombre de répétitions ;
- les cibles secondaires de dénivelé peuvent être conservées sans remplacer la cible primaire de durée ou de distance ;
- les récupérations valident séparément durée, unité, distance et dénivelé ;
- les bornes d'intensité doivent être numériques, positives ou nulles et cohérentes.

Les prescriptions version 1 restent acceptées avec les règles historiques. Une prescription version 2 incomplète ou incohérente est refusée avant l'appel COROS, afin d'éviter une séance guidée partiellement ou incorrectement définie.

## Correspondances prises en charge

| Donnée OpenCoach | COROS |
|---|---|
| Course à pied | Sport 1 |
| Vélo | Sport 2 |
| Trail | Sport 5, sous contraintes de cibles |
| Échauffement | Section 1 |
| Travail principal | Section 2 |
| Complément facile | Section 2 |
| Récupération inter-répétitions | Section 3 |
| Retour au calme | Section 4 |
| Durée | Cible en secondes |
| Distance | Cible en mètres |
| Fréquence cardiaque absolue en bpm | Intensité type 1, plage absolue |
| VMA avec allure dérivée | Intensité type 2, allure absolue en secondes/km |
| Intensité par phase | Cible propre à la section, jamais héritée automatiquement d'une autre phase |
| Répétitions | Groupes d'intervalles COROS (20 répétitions maximum par groupe) |
| Dénivelé positif | Cible trail en mètres si la prescription fournit explicitement un D+ |
| Fraction trail en montée | Cible de dénivelé par répétition si elle est fournie |
| Récupération trail | Cible distance ou dénivelé ; jamais une durée |
| Intensité de récupération | Prescription facile de la phase périphérique, si COROS peut la piloter |
| Consignes non pilotables | Description de la séance, sans conversion arbitraire |

La cible d'allure calculée pour une répétition métrique est prioritaire sur la cible générale lorsque cette donnée est explicitement présente dans la prescription. Une cible en réserve de fréquence cardiaque (HRR) n'est jamais assimilée à des bpm : elle est refusée si aucune cible absolue compatible n'est disponible.

## Données de course incomplètes

Le D+ d'une course est une donnée optionnelle. Une valeur absente reste `None` de la saisie jusqu'au profil de demande ; elle n'est jamais remplacée par zéro. Le profil utilise alors `ElevationDemand.UNKNOWN`, avec des demandes de montée et descente non renseignées. La demande de volume peut être estimée sur la distance seule et expose `elevation_data_available=false` pour signaler qu'elle est partielle. Un D+ explicitement égal à zéro reste, lui, une course classée plate.

## Limites explicites

Le convertisseur refuse une séance lorsqu'une conversion fidèle n'est pas possible. Il ne fabrique pas de cible ou de durée manquante.

- Les séances sans prescription structurée (notamment les saisies manuelles d'activités réalisées) ne sont pas éligibles.
- Les séances de renforcement, natation et autres sports non pris en charge par la création COROS MCP sont refusées.
- Une séance uniquement prescrite en RPE ne peut pas devenir une cible automatique COROS : le RPE n'est pas converti arbitrairement en fréquence cardiaque ou en allure.
- COROS impose des cibles en distance ou en dénivelé pour le trail, pas des cibles en temps. Les phases trail chronométrées et les récupérations trail chronométrées sont donc refusées.
- Les structures techniques, circuits et renforcement ne sont pas aplaties en une séance continue.
- Les phases `technique`, `strength` et `transition` ne disposent pas encore d'un guidage COROS fidèle : elles entraînent un refus explicite. Plusieurs phases `main` ou plusieurs intensités `recovery` sont également refusées plutôt que de n'en transmettre qu'une. Une phase `recovery` isolée dans une séance continue est refusée ; dans une séance fractionnée, elle sert à piloter les récupérations des répétitions.
- COROS limite la création aux dates comprises entre aujourd'hui et les 90 prochains jours, dans le fuseau du compte COROS ; la validation finale de cette fenêtre est effectuée par le service COROS.
- COROS n'accepte pas les cibles chronométrées dans un entraînement de type Trail. Si une séance Trail contient des étapes chronométrées, OpenCoach la crée comme entraînement Run afin de conserver le guidage complet ; la description demande alors de lancer la séance en mode Trail Run sur la montre (COROS permet l'exécution d'un workout Run dans ce mode). Le type Trail n'est utilisé que lorsque toutes les phases et récupérations disposent de cibles distance ou D+ explicites.
- Un bloc RPE seul reste visible dans OpenCoach et dans les consignes textuelles, mais ne peut pas être transformé en cible COROS. Si aucune autre cible physiologique compatible n'existe, l'envoi est refusé.
- La description COROS est limitée à 1 000 caractères : les cibles et répétitions déjà guidées par les étapes structurées ne sont pas répétées inutilement. Les consignes de phase, stimuli secondaires, intensités non pilotables et données secondaires utiles sont conservées ; les notes complémentaires sont ajoutées dans la limite disponible. Si les consignes essentielles dépassent la capacité, l'envoi est refusé au lieu de tronquer le texte.
- Une cible D+ et une cible distance ne peuvent pas être simultanément des cibles automatiques d'une même section COROS. La cible structurée prioritaire est transmise et l'autre donnée est conservée dans la description.
- Le profil de demande de course sert à qualifier les besoins relatifs (montées, descentes, endurance), mais ne fournit pas une répartition de terrain par séance. Aucune cible D+ n'est donc calculée automatiquement à partir du seul D+ de la course ; elle doit provenir d'une prescription explicite ou d'une future source de parcours/terrain fiable.
- La mise à jour d'une séance autonome déjà envoyée utilise obligatoirement `queryScheduledWorkoutDetails`, vérifie `editable=true`, puis appelle `updateScheduledWorkout` avec le même `idInPlan` et le cours complet. Elle ne crée jamais une seconde séance. Si la mise à jour a un résultat réseau incertain, l'identifiant existant est conservé et la reprise reste une mise à jour, après confirmation.
- La mise à jour d'une séance dont la date OpenCoach a changé cible le même `idInPlan` : OpenCoach conserve séparément la date de dernière présence confirmée dans COROS et la date cible du calendrier OpenCoach.
- Tant que la séance est liée à une copie COROS (`coros_workout_id`) ou que son envoi est en état `pending`, `synced` ou `unknown`, le déplacement manuel depuis OpenCoach est bloqué côté interface **et côté service backend**. Cette protection évite de désynchroniser les deux calendriers. Le déplacement doit être effectué dans l'application COROS ; la suppression distante n'est pas incluse dans ce flux.
- Le passage d'une séance à « réalisée » ou « non réalisée » dans OpenCoach ne supprime ni ne modifie la copie distante. L'interface demande confirmation et rappelle de vérifier le calendrier COROS.

## Protection contre les doublons

Les colonnes suivantes sont ajoutées à `training_sessions` :

- `coros_workout_id` : identifiant de la copie planifiée COROS (`idInPlan`), conservé en interne ;
- `coros_scheduled_date` : dernière date confirmée de cette copie dans le calendrier COROS, distincte de la date de séance OpenCoach ;
- `coros_sync_status` : `pending`, `synced`, `failed` ou `unknown` ;
- `coros_sync_started_at` : date UTC de début de la requête en cours ;
- `coros_last_synced_at` : date de confirmation ;
- `coros_payload_hash` : empreinte du contenu envoyé ;
- `coros_sync_error` : dernier message d'erreur exploitable.

L'intention d'envoi est enregistrée avant l'appel distant. Ainsi, si le processus s'arrête pendant la requête, un second clic n'envoie pas aveuglément une copie supplémentaire.

La prescription est revérifiée après la réservation atomique et après le retour de COROS. Si le contenu OpenCoach change pendant la préparation ou pendant l'appel distant, la requête ne présente pas l'ancienne version comme synchronisée avec la nouvelle. Si COROS a déjà accepté l'ancienne version et retourné son identifiant, cet identifiant est conservé et la prochaine tentative met à jour la même séance au lieu d'en créer une seconde. Un état `failed` avec identifiant COROS est donc repris comme une mise à jour.

- `synced` : le même contenu ne peut pas être envoyé une seconde fois ; si le contenu OpenCoach change, l'élément existant est mis à jour via son identifiant COROS ;
- `failed` : le serveur COROS a explicitement refusé la requête, une nouvelle tentative est autorisée ;
- `pending` : un envoi est en cours. Une seconde requête est bloquée pendant cinq minutes.
- `unknown` ou `pending` bloqué depuis plus de cinq minutes : le résultat est incertain. Pour une création sans identifiant COROS, notamment lorsque l'outil ne retourne pas `idInPlan` malgré une réponse de création, OpenCoach ne déclare pas la séance synchronisée : l'utilisateur doit vérifier le calendrier et confirmer l'absence avant de retenter. Pour une mise à jour disposant déjà d'un identifiant, OpenCoach relit les détails de cette même séance et reprend par `updateScheduledWorkout`, jamais par une nouvelle création.

Les identifiants COROS ne sont jamais affichés dans l'interface.

## API

- `POST /api/integrations/coros/workouts/{session_id}/push`
- Le corps accepte `confirmed_no_duplicate: true` uniquement pour autoriser une nouvelle tentative après un résultat incertain et vérification manuelle.

Le serveur vérifie dynamiquement les outils MCP et leurs schémas :
- création : `createScheduledWorkout` ;
- mise à jour : `queryScheduledWorkoutDetails` puis `updateScheduledWorkout`.

## Validation

Les tests couvrent :

- la conversion d'une séance continue avec échauffement, complément facile et retour au calme ;
- la conservation et la validation des phases et prescriptions individuelles version 2, avec compatibilité du format version 1 ;
- la conversion des répétitions, distances, allures, récupérations et découpage des séries de plus de 20 répétitions ;
- l'affichage dans la description des temps de passage exacts et de la plage d'allure calculée à partir de la VMA, en complément des cibles exécutables transmises aux étapes COROS ;
- les plages de fréquence cardiaque et les allures issues de la VMA ;
- le refus des cibles RPE seules, des séances terminées et des sports/structures non compatibles ;
- la lecture préalable du calendrier à la date cible et l'extraction des séances déjà présentes ;
- l'extraction de l'identifiant de la séance planifiée et le filtrage des autres séances du jour ;
- la distinction entre refus explicite de l'outil COROS et résultat réseau incertain ;
- la lecture de l'éditabilité d'une séance existante, la mise à jour sans création d'un doublon et la réservation SQL atomique ;
- le déplacement d'une séance déjà envoyée, la recherche par ancienne date et la réconciliation d'une mise à jour incertaine à la nouvelle date ;
- l'unicité de la tête Alembic après migration.

Aucun envoi réel à COROS n'est exécuté par les tests automatisés.
