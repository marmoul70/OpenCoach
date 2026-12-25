import { BookOpen, CalendarDays, Dumbbell, Footprints, Map, PersonStanding, Timer, Wind } from 'lucide-react'

import type { HelpTopic } from '../types'


const group = 'Entraînement'

export const TRAINING_TOPICS: HelpTopic[] = [
  {
    id: 'plan',
    label: 'Plan',
    description: 'Ta semaine d’entraînement.',
    group,
    icon: CalendarDays,
    path: '/training',
    intro: 'Ta semaine d’un coup d’œil, la séance du jour en grand et le chemin jusqu’à ta prochaine course. Le coach crée la semaine suivante le dimanche soir.',
    see: [
      ['Flèches', 'Passer à la semaine d’avant ou d’après. « Revenir à cette semaine » te ramène à aujourd’hui.'],
      ['Semaine, Jusqu’à la course', 'Sur téléphone, deux vues : les séances de la semaine, ou toutes les semaines jusqu’à ta prochaine course avec leur phase, leur charge et la sortie longue visée. Sur PC, ces semaines sont dans la carte de la course, en haut à droite. Touche une semaine pour l’ouvrir. La semaine en cours est celle de ton programme ; les suivantes tiennent compte de tes courses (pas de semaine allégée juste avant, récupération juste après).'],
      ['Aujourd’hui', 'La séance du jour et son profil : un bloc par étape, plus haut quand l’intensité monte. Une séance sans cardio (renfo, musculation, proprioception, souplesse, yoga) est en gris : une case par tour (« 3 × 5 exercices » = 3 cases), ou une barre grise sans exercices détaillés. Les trois points ouvrent les options (réalisée, déplacer, changer, montre…).'],
      ['Temps et séances', 'Ce que tu as fait par rapport à ce qui était prévu, et si ta charge est dans la cible. Tes séances en plus sont comptées à part (« + 1 en plus ») et leur durée s’ajoute au temps réalisé.'],
      ['D+ prévus', 'En préparation trail, le dénivelé total des séances de la semaine. Il monte de phase en phase vers celui de ta course : sortie longue, séance de côte, et footing sur sentier vallonné (jamais plus de 200 m par heure, il reste facile).'],
      ['Les 7 jours', 'Sur téléphone, chaque bloc a la couleur de l’intensité du jour : coché quand c’est fait, croix si c’est manqué. Touche un jour pour voir ses séances ou en ajouter une. Sur PC, les 7 jours sont côte à côte.'],
      ['Faite, À faire, Manquée, Annulée', 'L’état de chaque séance. « En plus » : une sortie hors du programme.'],
      ['Souplesse', 'Sous le jour conseillé, facultative : elle ne compte ni dans la charge ni dans les séances.'],
      ['Petit nuage', 'Nuage bleu coché : la séance est déjà sur ta montre COROS ou dans ton calendrier Intervals.icu. Nuage gris clair : pas encore envoyée.'],
      ['Le mot du coach', 'Touche la ligne pour tout lire : la séance clé de la semaine, la sortie longue et la place des autres sports.'],
      ['Absences prévues', 'Tes vacances, déplacements ou jours de travail chargés à venir. Touche une absence pour la modifier ou la supprimer.'],
    ],
    guides: [
      {
        title: 'Créer mon programme',
        steps: [
          'La carte « Tu n’as pas encore de programme » apparaît seulement quand tu n’en as pas.',
          'Touche « Créer mon programme » : la semaine se remplit tout de suite.',
          'Si la semaine est presque finie, c’est la semaine prochaine qui est créée.',
        ],
      },
      {
        title: 'Ajouter une sortie faite en plus',
        steps: [
          'Touche « + » sur le jour concerné. Sur téléphone, touche le jour dans la carte du haut, puis « Ajouter une séance ».',
          'Choisis COROS ou Intervals.icu pour prendre une sortie synchronisée, ou « Saisie manuelle ».',
          'Enregistre : elle compte dans ta semaine.',
        ],
      },
      {
        title: 'Prévenir le coach d’une absence',
        steps: [
          'Dans la carte « Absences prévues », touche « Ajouter ».',
          'Choisis les dates, le motif, puis « Pas d’entraînement » ou « Un peu de temps » (le temps maximum par jour).',
          'Enregistre : aucune séance ces jours-là, ou des séances courtes. La sortie longue et les séances clés passent avant ton départ ou après ton retour.',
          'Si la semaine en cours est touchée, elle est refaite à partir de demain : la séance du jour ne bouge pas. Une séance annulée qui était déjà sur ta montre est signalée : supprime-la dans l’application COROS.',
          'Une semaine allégée le reste quand elle est refaite.',
          'Tu supprimes ou raccourcis l’absence ? Les séances qu’elle avait annulées reviennent, sauf celles déjà sur ta montre (tu as dû les retirer de COROS).',
        ],
      },
      {
        title: 'Dire que tu n’as pas le temps cette semaine',
        steps: [
          'Une grosse semaine est normale : le coach n’attend aucune validation.',
          'Si le temps manque, touche « Moins de temps ? » et choisis ta durée : la sortie longue et une séance de qualité sont gardées en premier. Une séance que tu as déplacée garde son jour si le coach n’en a pas besoin pour une autre séance ; elle peut être raccourcie ou retirée. Une séance déjà sur ta montre est mise à jour, ou annulée si elle est retirée : supprime-la alors de ta montre. « Remettre le programme complet » rend la semaine entière.',
          'Tu changes d’avis ? Touche « Remettre le programme complet ».',
        ],
      },
    ],
    settings: [
      ['Jours, séances et volume', 'Dans Profil sportif → Ta semaine type. Le changement compte pour la prochaine semaine créée.'],
      ['Absences', 'Dans la carte « Absences prévues » du Plan : sans entraînement, ou avec un peu de temps chaque jour.'],
      ['Courses', 'Les dates et le type de tes courses fixent les phases du plan.'],
    ],
    tips: [
      'Le coach enchaîne deux ou trois semaines de charge, puis une semaine plus légère. La semaine d’après une course est toujours plus légère.',
      'Deux séances dures par semaine au plus (seuil 2, VMA, côtes, descentes). En trail aussi, la séance « en courant » change chaque semaine sur trois : VMA, seuil 2, puis sortie rythme au seuil 1, à côté de la séance de relief.',
      'En semaine de travail, un footing finit par 6 lignes droites de 20 s : de la vitesse sans fatigue, pour la foulée.',
      'Dans les dernières semaines avant ton objectif, les semaines alternent : « intensité » (deux séances dures, sortie longue un peu plus courte) et « volume » (une seule séance dure, sortie longue complète). La semaine du pic garde toujours sa sortie longue.',
      'Le week-end choc (deux sorties longues de suite) n’est proposé que si tu cours le samedi et le dimanche : ajoute le samedi à tes jours disponibles pour en avoir avant un long trail.',
      'Renforcement plus long en hiver (35 à 45 min, plus lourd), puis 20 à 30 min d’entretien à l’approche des courses, et rien la semaine de la course.',
      'Des séances manquées ne font pas baisser le programme : tu restes au même niveau, sans rien rattraper. Après une semaine vide, il reprend un peu plus léger.',
      'Aucune séance n’est placée pendant un arrêt ou une indisponibilité que tu as déclarés.',
      'S’il reste une séance à régler le dimanche, le coach attend, au plus tard jusqu’à 22 h.',
      'Les séances que tu déplaces, annules ou remplaces gardent ton choix si la semaine est refaite.',
    ],
    related: ['session', 'sport', 'races', 'library'],
  },
  {
    id: 'session',
    label: 'Page d’une séance',
    description: 'Consignes, envoi à la montre, validation et débrief.',
    group,
    icon: Timer,
    path: '/training',
    intro: 'Touche une séance dans le Plan pour l’ouvrir. Avant : quoi faire et comment. Après : ce que tu as réussi.',
    see: [
      ['Nuage de synchro', 'En haut de la séance à faire : nuage bleu coché si la séance est déjà sur ta montre ou dans ton calendrier Intervals.icu, gris clair sinon. Touche-le pour voir où la séance est envoyée (ta montre COROS, ton calendrier Intervals.icu) et à quelle heure. La séance part la veille au soir, avec le rappel de 20 h, sur ta montre et dans ton calendrier Intervals.icu (le lundi part dès la clôture du dimanche) ; une séance déjà envoyée est mise à jour quand elle change. Pour l’envoyer tout de suite sur ta montre, menu « Options ».'],
      ['Entraînement prévu', 'Le dessin de la séance avec ses temps de passage, puis une ligne par étape avec le seul repère à suivre. Touche une étape pour voir les autres repères (FC, vitesse, part de ta VMA, effort) et comment faire. L’échauffement dure au moins 20 min et le retour au calme au moins 10 min ; leur déroulé est détaillé ligne par ligne (footing, montée d’allure, gammes, accélérations). Une séance de renforcement montre aussi son échauffement guidé. Une endurance facile se court d’une traite, sans l’un ni l’autre. Pour les blocs de travail, l’allure visée est précise (une dizaine de secondes au km) ; les allures faciles restent larges. Dans une même semaine, deux séances n’ont jamais la même durée de répétition.'],
      ['Cible sur la montre', 'Seuil 1, seuil, VMA et vitesse : chaque répétition est guidée à l’allure, la FC est rappelée dans les consignes. Échauffement, récupérations, retour au calme et sorties faciles restent guidés à la FC.'],
      ['Déroulé du fractionné', 'Nombre de répétitions, durée de chaque effort, repos entre deux et temps d’effort total. Les mêmes étapes partent sur ta montre. La chaise y apparaît comme une récupération sans cible : les consignes le rappellent.'],
      ['Progression', 'Le nombre de répétitions augmente avec les séances du même type que tu as vraiment faites. Une séance manquée ne fait pas monter d’un cran, et une longue coupure fait redescendre. La veille d’une grosse sortie longue reste facile.'],
      ['La consigne à retenir', 'Une seule phrase, à côté de l’ampoule. Si tu as signalé une maladie, une douleur ou de la fatigue, elle le dit à la place.'],
      ['Avant de partir', 'Eau et prises, chaussures, météo et terrain. Touche une case pour le détail ; celle du terrain peut te proposer un parcours. L’eau et le sel suivent la température prévue. Avant une course longue, les glucides par heure montent un peu à chaque sortie longue (entraînement de l’estomac), de 50 g/h jusqu’à la valeur de course ; si tu as noté ta propre valeur dans Nutrition, c’est elle qui compte.'],
      ['Prises d’une sortie longue', 'Dès 1 h 15 de séance, des gouttes placent les prises sous le dessin. Les quantités viennent de tes produits en stock ; s’il en manque, la case le dit.'],
      ['Renforcement', 'Les exercices et leur dose, un par ligne. Touche un exercice pour voir le geste, l’erreur à éviter et le souffle.'],
      ['Comprendre la séance', 'D’abord pourquoi cette séance tombe ce jour-là : semaine allégée ou de travail, lendemain de sortie longue, veille d’une séance clé, sortie longue plus courte ou plus longue que la précédente. Puis l’objectif, les conseils pour toi (course, allure, forme), le souffle, le terrain et les erreurs à éviter. À droite sur ordinateur, en bas sur téléphone.'],
      ['Une gêne qui revient', 'Dans les conseils pour toi d’une séance de course du jour ou du lendemain : si tu as signalé la même zone, du même côté, au moins trois jours en trois semaines dans le Ressenti (et encore dans les 7 derniers jours). Quand la plupart de ces jours suivent un même genre de séance la veille (descente, côte, sortie longue, fractionné rapide, seuil), le coach le dit et donne un geste simple. Une piste, pas un diagnostic : ton programme ne change pas, et si la gêne dure plus d’une semaine, montre-la à un kiné ou à un médecin.'],
      ['Débrief du coach', 'Après validation, une carte courte : en une phrase, si la séance a fait son travail ; « À retenir », deux points au plus qui expliquent (relief, froid, réserve, progrès, fatigue) sans répéter les chiffres de la page ; « Pour la suite », une seule chose à faire, avec la prochaine séance à toucher. Le tableau des répétitions reste dessous. Les séances validées avant la version 1.47.0 gardent leur ancien débrief.'],
      ['Ce que tu as pris', 'Compotes, gels et doses de poudre de la séance, retirés de ton stock, et tes glucides par heure.'],
      ['Tes répétitions', 'Pour le seuil 1, le seuil, la VMA et la vitesse : l’allure de chaque répétition face à la cible. Le relief et la chaleur sont pris en compte. Il faut avoir suivi la séance envoyée à la montre (ou appuyé sur « tour » à chaque étape).'],
      ['Prévu et réalisé', 'La comparaison entre le programme et ta sortie.'],
      ['Options', 'Toutes les actions de la séance, en trois groupes : suivi (réalisée ou non), organiser (déplacer, inverser, annuler, changer la séance), montre et parcours. Sur téléphone, le bouton « Options » est dans la carte « Ta séance » ; sur ordinateur, en haut à droite de la séance, à côté de « Réalisée ». La ligne sous le bouton dit si la séance est sur ta montre.'],
    ],
    guides: [
      {
        title: 'Envoyer la séance à ta montre',
        steps: [
          'Touche « Options », puis « Envoyer vers COROS », et confirme.',
          'Ouvre l’application COROS pour que la montre la reçoive.',
          'Si la séance change ensuite, choisis « Mettre à jour dans COROS » dans le même menu.',
        ],
      },
      {
        title: 'Valider une séance faite',
        steps: [
          'Attends que ta sortie soit synchronisée (toutes les 15 minutes environ).',
          'Ouvre la séance : ta sortie est proposée dans « Sortie réalisée ».',
          'Choisis la sortie, vérifie les chaussures, puis touche « Valider la séance ».',
          'Le débrief s’affiche.',
        ],
      },
      {
        title: 'Déplacer, inverser ou annuler',
        steps: [
          'Touche « Options », puis « Déplacer, inverser ou annuler ».',
          'Regarde le pourcentage de chaque jour : il dit si la séance y est bien placée. L’étiquette montre ce qui est déjà prévu. Une sortie longue posée à moins de cinq jours d’une autre est signalée.',
          'Choisis un jour libre, un échange avec une autre séance ou l’annulation, puis confirme.',
        ],
      },
      {
        title: 'Faire une autre séance du même genre',
        steps: [
          'Touche « Options », puis « Changer la séance ».',
          'Choisis une autre forme de la même séance, ou une séance proche, jamais plus dure.',
        ],
      },
      {
        title: 'Trouver où courir',
        steps: [
          'Touche « Options », puis « Proposer un parcours » : la distance et le dénivelé de la séance sont déjà remplis.',
        ],
      },
      {
        title: 'Associer un parcours (GPX) à la séance',
        steps: [
          'Sur une séance de course dehors, touche « Choisir un parcours » dans la carte « Parcours », ou « Options » puis « Associer un parcours ».',
          'Prends un de tes parcours, importe un GPX (il est rangé dans Navigation au passage), dessine-le ou laisse le coach proposer une boucle : un parcours créé depuis la séance s’y associe dès son enregistrement.',
          'La carte, la distance, le dénivelé et le profil s’affichent sur la page de la séance ; le « ⋯ » de la carte l’ouvre dans Navigation, en change ou le retire.',
          'Avec COROS connecté, le parcours part dans « Parcours » de l’application COROS la veille au soir, avec la séance. Synchronise ta montre pour l’avoir.',
        ],
      },
    ],
    tips: [
      'La séance du lendemain part toute seule la veille à 20 h, vers ta montre COROS et ton calendrier Intervals.icu s’ils sont connectés. Le dimanche, celle du lundi part avec le bilan de la semaine.',
      'COROS n’accepte pas les séances de renforcement : lance-les dans OpenCoach.',
      'Un parcours déjà envoyé à COROS n’est pas renvoyé tant que tu ne le modifies pas : COROS refuse les doublons.',
      'Une séance ajoutée à la main n’a pas d’étapes : « Envoyer vers COROS » est grisé dans « Options ».',
      'Les séances de côte et de descente partent sans cible de fréquence cardiaque : cours-les à la sensation.',
      'Séance pas faite ? Touche « Options », puis « Non réalisée », pour que le coach en tienne compte.',
    ],
    related: ['plan', 'strength', 'navigation', 'activities'],
  },
  {
    id: 'strength',
    label: 'Renforcement guidé',
    description: 'Les exercices un par un, avec chronomètre.',
    group,
    icon: Dumbbell,
    path: '/training',
    intro: 'Sur la page d’une séance de renforcement, « Lancer la séance guidée » t’accompagne en plein écran, exercice après exercice.',
    guides: [
      {
        title: 'Faire la séance',
        steps: [
          'Ouvre la séance dans le Plan et touche « Lancer la séance guidée ».',
          'L’échauffement vient d’abord : cinq exercices sans matériel, enchaînés avec 10 secondes pour passer au suivant (environ 4 minutes). « Passer l’échauffement » si tu es déjà chaud.',
          'Fais ta série puis touche le grand bouton « Série 1 sur 3 faite » : la récupération se lance, puis la série suivante du même exercice.',
          'Pour les exercices tenus, touche « Démarrer le chrono », un côté après l’autre.',
          'La récupération se lance entre les séries ; tu peux l’allonger de 15 secondes ou reprendre tout de suite.',
          'À la fin : le résumé (durée, séries faites, exercices, carte des muscles travaillés), puis « Marquer comme faite », ou ferme l’écran et associe la sortie enregistrée avec ta montre.',
        ],
      },
      {
        title: 'Partager ta séance',
        steps: [
          'À la fin de la séance, touche « Partager l’image ».',
          'Sur téléphone, le menu de partage s’ouvre : Strava, messages, photos… Sur ordinateur, l’image est téléchargée.',
        ],
      },
    ],
    see: [
      ['Dessin', 'La position à prendre ou le mouvement en boucle. En orange : la zone qui travaille ou qui tire ; les flèches montrent le geste. Le texte fait foi si un détail n’est pas clair.'],
      ['À éviter', 'L’erreur la plus fréquente de l’exercice en cours.'],
      ['Souffle', 'Quand inspirer et quand souffler pendant l’exercice.'],
      ['En haut', 'La série en cours sur toutes celles de la séance (« Série 4 sur 15 »), et une case par série dans la barre.'],
      ['Carte des muscles', 'À la fin, le corps de face et de dos : plus l’orange est vif, plus le muscle a travaillé (séries faites seulement). Elle est aussi sur l’image à partager.'],
      ['Passer l’exercice', 'Saute les séries restantes de l’exercice en cours : à ne toucher que si tu ne veux pas le faire. Il apparaît « Passé » dans le résumé.'],
      ['Haut-parleur', 'Coupe ou remet les bips.'],
    ],
    tips: [
      'L’écran reste allumé pendant la séance.',
      'Tu fermes par erreur ? Tu peux reprendre où tu en étais pendant 6 heures.',
      'Une séance prévue plus tard ne peut pas être marquée comme faite à l’avance.',
      'Séance faite : sa page garde la carte des muscles travaillés et « Partager l’image ». Faite avec la séance guidée sur cet appareil, elle reprend tes séries réelles ; sinon toutes les séries prévues.',
    ],
    related: ['session', 'mobility', 'library'],
  },
  {
    id: 'mobility',
    label: 'Souplesse',
    description: 'Des étirements guidés, quand tu en as envie.',
    group,
    icon: PersonStanding,
    path: '/library',
    intro: 'Quatre séances d’étirements de 5 à 10 minutes environ, sans matériel. Le coach en propose une ou deux par semaine, les jours sans séance ou de footing facile.',
    see: [
      ['Ligne « Souplesse »', 'Sous le jour concerné dans le Plan, et sous la séance du jour sur Aujourd’hui.'],
      ['Jambes, Hanches et dos, Corps entier', 'Elles tournent d’une fois à l’autre.'],
      ['Détente', 'La plus douce, proposée le lendemain d’une sortie longue.'],
    ],
    guides: [
      {
        title: 'Faire une séance',
        steps: [
          'Touche la ligne « Souplesse », ou choisis une séance dans la Bibliothèque, famille Souplesse.',
          'Touche « Commencer », mets-toi en place puis « Démarrer le chrono ».',
          'Ensuite tout s’enchaîne : 10 secondes pour changer de côté ou de position, puis le chrono repart seul.',
          'À la fin, « Marquer comme faite ».',
        ],
      },
    ],
    settings: [
      ['Cœur et interdit', 'Dans la Bibliothèque : une séance favorite revient plus souvent, une séance « à éviter » n’est plus proposée. Mets les quatre « à éviter » pour ne plus avoir de proposition.'],
    ],
    tips: [
      'C’est facultatif : ignorée, elle n’est ni manquée ni reportée, et ne compte pas dans ta charge.',
      'Étire-toi muscles chauds, sans à-coups : ça doit tirer, jamais faire mal.',
      'Pas de proposition les jours de grosse séance, autour d’une course, pendant un arrêt ou si tu as signalé une douleur.',
    ],
    related: ['library', 'strength', 'plan'],
  },
  {
    id: 'drills',
    label: 'Gammes d’échauffement',
    description: 'Les éducatifs de course, guidés.',
    group,
    icon: Footprints,
    path: '/library',
    intro: 'Trois séries d’éducatifs de 3 à 5 minutes (classiques, trail, courtes) à faire à la fin de l’échauffement, avant le travail rapide.',
    see: [
      ['« Gammes de fin d’échauffement »', 'Sur la page d’une séance de seuil, de VMA, de vitesse, de côtes ou d’une activation d’avant-course. Les gammes trail pour une séance de trail ou de côtes.'],
      ['Dessin', 'Le geste en boucle, avec la zone qui travaille en orange.'],
    ],
    guides: [
      {
        title: 'Faire les gammes',
        steps: [
          'Après au moins 10 minutes de footing facile, trouve une ligne droite plate de 20 à 30 m.',
          'Touche « Gammes de fin d’échauffement » puis « Commencer ».',
          'Fais chaque gamme sur la distance, puis reviens en marchant : le chrono de 20 secondes te laisse le temps.',
          'Les accélérations finales montent jusqu’à 90 % de ta vitesse, jamais à fond. Enchaîne ensuite sur ta séance.',
        ],
      },
    ],
    tips: [
      'Elles sont aussi dans la Bibliothèque, famille Gammes, pour les faire quand tu veux.',
      'Elles ne comptent pas à part : elles font partie de l’échauffement.',
    ],
    related: ['session', 'breathing', 'library'],
  },
  {
    id: 'proprioception',
    label: 'Proprioception',
    description: 'Équilibre et appuis, pour des chevilles solides.',
    group,
    icon: PersonStanding,
    path: '/library',
    intro: 'Trois séances guidées de 9 à 11 minutes, sans matériel, pour des chevilles qui encaissent les terrains variés et moins d’entorses : équilibre sur une jambe, coussin, yeux fermés, petits sauts et réceptions.',
    see: [
      ['Équilibre de base', 'Pour commencer, ou en reprise après une entorse quand la marche ne fait plus mal.'],
      ['Chevilles de trail', 'Coussin, étoile, arabesque, sauts latéraux et réceptions : pierres et racines.'],
      ['Proprioception avancée', 'Yeux fermés sur coussin, mini-squat et sauts dans toutes les directions, quand la base est facile.'],
      ['Dessin', 'Chaque exercice dessiné, avec la cheville qui travaille en orange.'],
    ],
    guides: [
      {
        title: 'Faire une séance',
        steps: [
          'Ouvre la Bibliothèque, famille PR (Proprio), puis la séance de ton choix.',
          'Touche « Faire cette séance » puis « Commencer ». Pieds nus, près d’un mur ou d’une chaise.',
          'Chaque exercice se fait d’un côté puis de l’autre ; le chrono laisse 15 secondes pour changer de jambe.',
          'Un coussin de canapé ou une serviette pliée en quatre suffit pour les exercices sur coussin.',
        ],
      },
    ],
    tips: [
      'Deux à trois fois par semaine suffisent, un jour calme ou après un footing.',
      'Facultatif : rien n’est enregistré, ni charge ni programme.',
      'Une douleur à la cheville, pas seulement une fatigue ? Arrête et reprends avec l’équilibre de base.',
    ],
    related: ['drills', 'mobility', 'library'],
  },
  {
    id: 'gym',
    label: 'Musculation',
    description: 'Bras, pectoraux, haut du corps, corps entier, à la carte.',
    group,
    icon: Dumbbell,
    path: '/library',
    intro: 'Cinq séances de musculation d’une demi-heure environ, à lancer quand tu veux, avec le même écran guidé que le renforcement du programme.',
    see: [
      ['Bras', 'Curl, curl marteau, extension triceps, dips et pompes serrées. Deux haltères et une chaise.'],
      ['Pectoraux', 'Pompes (classiques, inclinées, déclinées), développé et écarté au sol. Deux haltères et un banc ou une chaise.'],
      ['Haut du corps', 'Pousser, tirer, épaules et dos : pompes, rowing, développé, élévations latérales, Y-T-W.'],
      ['Corps entier', 'Squat + développé, soulevé de terre roumain, rowing renegade, fentes, swing.'],
      ['Corps entier sans matériel', 'Ton poids du corps seulement, à la maison ou en voyage.'],
    ],
    guides: [
      {
        title: 'Faire une séance',
        steps: [
          'Ouvre la Bibliothèque, famille MU (Muscu), puis la séance de ton choix.',
          'Touche « Lancer la séance guidée » : série après série, avec la récupération chronométrée.',
          'À la fin, le résumé de la séance et « Partager l’image » (Strava, messages…).',
        ],
      },
    ],
    tips: [
      'Facultatives : elles ne comptent ni dans ta charge ni dans ton programme, et le coach ne les propose pas.',
      'Évite-les la veille d’une grosse séance de course ou d’une sortie longue.',
      'Prends une charge qui te laisse deux ou trois répétitions en réserve : le geste avant le poids.',
    ],
    related: ['strength', 'library', 'proprioception'],
  },
  {
    id: 'breathing',
    label: 'Respiration',
    description: 'Exercices guidés et repères de souffle.',
    group,
    icon: Wind,
    path: '/library',
    intro: 'Quatre exercices de 2 à 5 minutes et des repères pour respirer en courant. Chaque exercice de renforcement et de souplesse dit aussi comment respirer.',
    see: [
      ['Cohérence cardiaque', 'Inspire 5 secondes, expire 5 secondes : pour te calmer, le soir ou quand le stress monte.'],
      ['Respiration ventrale', 'Pour apprendre à respirer avec le ventre.'],
      ['Récupérer après l’effort', 'Expiration longue pour faire redescendre le souffle.'],
      ['Avant le départ', 'Respiration carrée en quatre temps contre le trac.'],
      ['Souffle', 'Sous chaque exercice de la séance guidée : quand inspirer et quand souffler.'],
      ['Respiration (consignes)', 'Dans « Comprendre la séance » d’une séance de course : le rythme de souffle qui va avec l’allure.'],
    ],
    guides: [
      {
        title: 'Faire un exercice',
        steps: [
          'Dans la Bibliothèque, famille Respiration, touche « Faire cet exercice ».',
          'Choisis-en un et touche « Commencer ».',
          'Suis le cercle : il gonfle quand tu inspires, se vide quand tu expires. Un bip marque chaque changement.',
        ],
      },
    ],
    tips: [
      'Point de côté : ralentis et expire longuement en appuyant sur le côté douloureux.',
      'L’écran reste allumé pendant l’exercice.',
    ],
    related: ['drills', 'mobility', 'library'],
  },
  {
    id: 'library',
    label: 'Bibliothèque de séances',
    description: 'Toutes les séances et exercices possibles.',
    group,
    icon: BookOpen,
    path: '/library',
    intro: 'Le catalogue dans lequel le coach pioche : endurance, seuil, VMA, côtes, descentes, sorties longues, renforcement et souplesse, plus les gammes d’échauffement et la respiration.',
    see: [
      ['Carte du haut', 'Le nombre de séances, de familles, de favorites et de séances « à éviter ».'],
      ['Recherche', 'Cherche dans toutes les familles : nom de la séance, exemple ou exercice (« gainage », « côtes », « 30/30 »…).'],
      ['Familles', 'EF, SV1, SV2, VMA, D+, D−, SL, renforcement, musculation, HIIT, souplesse, gammes, proprioception, respiration, tests : sur PC, touche une tuile ; sur téléphone, choisis-la dans la liste en haut.'],
      ['Tests de terrain', 'Demi-Cooper (6 min à fond, pour ta VMA) et test de seuil (30 min, pour ta FC au seuil). Choisis le jour et touche « Programmer ce test » : la séance s’ajoute au Plan en plus du programme, envoyable à la montre sans cible. Après le test, associe la sortie : la carte « Résultat du test » de la séance montre la valeur lue et « Mettre à jour » l’enregistre dans ton profil. Rien n’est changé sans toi. Un test tous les deux ou trois mois, reposé, suffit.'],
      ['HIIT', 'Circuits au poids du corps : 40/20, Tabata (20/10), EMOM, pliométrie trail, sans saut. La séance guidée enchaîne les tours, relance le chrono seule et laisse une minute entre deux tours. Facultatif, hors charge et hors programme : pas la veille d’une grosse séance.'],
      ['Petit dessin', 'La forme de la séance : échauffement, répétitions (en bleu), récupérations et retour au calme.'],
      ['Séance touchée', 'S’ouvre dans un panneau : phases où elle peut être proposée, puis l’échauffement détaillé étape par étape, la séance (exemple ou exercices, et comment la courir) et le retour au calme. Endurance facile et récupération : pas d’échauffement à part, tu pars doucement.'],
      ['Exercice touché', 'Sa fiche : dessin, à faire, à éviter.'],
    ],
    settings: [
      ['Cœur (favori)', 'Le coach proposera cette séance plus souvent.'],
      ['Interdit (à éviter)', 'Le coach ne la proposera plus. Touche à nouveau pour annuler.'],
    ],
    tips: [
      'Tes choix comptent pour les prochaines semaines créées, pas pour celle en cours.',
      'Un exercice te fait mal ou demande du matériel que tu n’as pas ? Mets-le « à éviter ».',
    ],
    related: ['session', 'plan', 'strength', 'gym', 'mobility', 'drills', 'proprioception', 'breathing'],
  },
  {
    id: 'navigation',
    label: 'Navigation',
    description: 'Dessiner un parcours ou recevoir des idées de boucles.',
    group,
    icon: Map,
    path: '/navigation',
    intro: 'Prépare tes parcours sur une carte, puis envoie-les sur ta montre COROS ou exporte-les en GPX.',
    guides: [
      {
        title: 'Dessiner un parcours',
        steps: [
          'Touche « Dessiner » (sur téléphone : « Nouveau parcours », puis « Dessiner » ; « Proposer une boucle » et « Ouvrir un GPX » sont dans le même menu), puis cherche un lieu ou utilise ta position.',
          'Touche la carte pour poser le départ, puis les points suivants. Le tracé suit les chemins.',
          'Pour corriger : glisse un point pour le déplacer, touche le tracé pour en ajouter un, touche un point pour le supprimer.',
          'Donne un nom et touche « Enregistrer ».',
        ],
      },
      {
        title: 'Recevoir des propositions de boucles',
        steps: [
          'Touche « Proposer une boucle » et choisis une séance, ou « Sortie libre ».',
          'Indique le départ : une adresse, ta position ou « Choisir sur la carte » (un parking, une entrée de sentier…).',
          'Vérifie la distance, le dénivelé, le terrain et l’écart accepté, puis touche « Chercher des boucles ».',
          'Touche « Voir sur la carte » sur celle qui te plaît, pour la modifier ou l’enregistrer.',
        ],
      },
      {
        title: 'Partager un parcours',
        steps: [
          'Ouvre le parcours et touche « Partager le parcours ».',
          'Une image est préparée : la carte avec le tracé, la distance, le dénivelé s’il y en a, et la météo prévue au départ. Choisis le jour et l’heure, la météo est connue 7 jours à l’avance.',
          'Touche « Partager… » pour choisir une application du téléphone ou de l’ordinateur, ou directement WhatsApp, E-mail, SMS ou Messenger (ces deux derniers sur téléphone). Seul le lien part.',
          'En touchant le lien, la personne voit l’image complète et touche « Télécharger le GPX », sans compte OpenCoach.',
        ],
      },
      {
        title: 'Mettre le parcours sur ta montre COROS',
        steps: [
          'Ouvre le parcours, touche « ⋯ » à côté de « Partager le parcours », puis « Envoyer vers COROS » (COROS doit être connecté dans les Réglages).',
          'Le parcours arrive dans « Parcours » de l’application COROS d’ici quelques minutes.',
          'Synchronise la montre. Les indications de direction sont ajoutées par COROS.',
          'Sans COROS, touche « ⋯ » à côté de « Partager le parcours », puis « Exporter le GPX » et importe le fichier dans l’application de ta montre.',
        ],
      },
    ],
    see: [
      ['Chemins, Route, Tout droit', 'La façon de relier deux points : par les sentiers, par la route, ou en ligne droite.'],
      ['Fermer la boucle, Aller-retour, Inverser le sens', 'Pour finir le parcours en une touche.'],
      ['% de route, % de chemins', 'La part goudronnée et non goudronnée de la boucle.'],
      ['Parcours d’une course', 'Utilise ce tracé à la place du GPX d’une de tes courses.'],
      ['Partager le parcours', 'Image de la carte et lien vers le GPX, à envoyer par message ou par e-mail.'],
    ],
    settings: [
      ['Fond de carte', 'Sentiers, Relief, Plan IGN, Photo ou OpenStreetMap. Le choix par défaut se fait dans Réglages → Cartes.'],
      ['Calques', 'Le bouton « Calques » de la carte affiche ou cache trois calques : « Mes passages » (toutes tes sorties en orange, plus tu passes souvent, plus le trait brille), « Traces OSM » (traces GPS publiques des contributeurs d’OpenStreetMap, en bleu-violet, pour repérer les chemins fréquentés) et « Balisage » (GR et circuits balisés). Avec « Mes passages » ou les traces OSM, le fond passe en gris pour qu’elles ressortent. Une légende rappelle les couleurs. Le choix par défaut se fait dans Réglages → Cartes.'],
      ['Domicile', 'Si ton adresse est dans le Profil perso, une petite maison apparaît sur tes cartes. Dans l’éditeur, le bouton maison place un point à ton domicile (le départ, ou un retour) ; dans « Proposer une boucle », le départ est ton domicile d’office (bouton « Domicile » pour y revenir).'],
      ['Terrain', '« Route et chemins » ou « Route uniquement ».'],
      ['Écart accepté', '10, 15 ou 20 %. Plus il est large, plus tu as de chances d’obtenir trois boucles.'],
    ],
    tips: [
      'Tu peux quitter la page pendant la recherche, elle continue.',
      'Le calcul ne connaît pas les fermetures, la chasse ou la boue : vérifie sur place.',
      '« Mes passages » est calculé sur OpenCoach à partir de tes sorties à pied (doublons écartés) : rien n’est envoyé ailleurs. Les traces OSM sont clairsemées hors des chemins fréquentés.',
      '« Ouvrir un GPX » permet de modifier un parcours reçu ou téléchargé.',
      'Pour refaire une sortie, ouvre-la dans Activités et touche « GPX » : elle arrive dans « Mes parcours ». Son D+ est recalculé sur le tracé, il peut être plus bas que celui de la montre.',
      'Le lien d’un parcours partagé reste actif tant que tu ne le retires pas (« Retirer le lien », dans le panneau de partage). Il est mis à jour si tu modifies le parcours puis le partages de nouveau.',
      'Un parcours modifié se renvoie à COROS : supprime d’abord l’ancien dans l’application COROS, elle refuse les doublons.',
    ],
    related: ['maps', 'session', 'races'],
  },
]
