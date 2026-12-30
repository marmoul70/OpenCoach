import { Flag, Medal } from 'lucide-react'

import type { HelpTopic } from '../types'


const group = 'Courses'

export const RACE_TOPICS: HelpTopic[] = [
  {
    id: 'races',
    label: 'Courses',
    description: 'Tes objectifs et tes courses de préparation.',
    group,
    icon: Flag,
    path: '/races',
    intro: 'Le coach construit ton plan autour de tes courses. Ajoute-les dès que tu les connais.',
    guides: [
      {
        title: 'Ajouter une course',
        steps: [
          'Touche « Ajouter » en haut de la page.',
          'Remplis le nom, le type, la date, le lieu, la distance et le dénivelé : l’aperçu en haut se complète au fur et à mesure.',
          'Choisis son rôle : « Objectif principal » ou « Préparation ». Pour une course de préparation, dis comment tu la cours : course de préparation, course d’entraînement ou répétition générale.',
          'Si tu les as, ajoute l’heure de départ, ton objectif de temps (heures et minutes) et le fichier GPX.',
        ],
      },
    ],
    see: [
      ['Objectif principal', 'La course pour laquelle tu veux être au mieux : le plan monte jusqu’à elle.'],
      ['Course de préparation', 'Elle a sa propre préparation : développement puis séances spécifiques. Le travail continue jusqu’à la semaine d’avant (sortie longue raccourcie), seule la semaine de la course est allégée, puis une semaine de récupération. Le niveau est gardé d’une course à l’autre. Pas de semaine allégée en plus dans les trois semaines avant une course : la semaine d’avant-course et la course en tiennent lieu.'],
      ['Course d’entraînement', 'Courue comme une grosse sortie longue, à l’effort d’endurance : elle remplace la sortie longue de la semaine. Pas d’affûtage, pas de semaine de récupération, elle ne change pas la phase du plan : seulement deux jours faciles avant et deux après.'],
      ['Répétition générale', 'Préparée comme une course de préparation, mais à l’allure et avec tout le matériel de l’objectif : le plan de course te dit quoi tester.'],
      ['Affûtage de l’objectif', 'Deux semaines avant ton objectif, environ 30 % de volume en moins, puis 60 % la semaine de la course. Tu gardes le même nombre de séances, plus courtes, avec un rappel de seuil : moins de fatigue sans perdre la forme.'],
      ['La carte du haut', 'Ta prochaine course : jours restants, distance, dénivelé, objectif et vrai profil si tu as importé son GPX. Touche-la pour ouvrir sa page.'],
      ['Ta saison', 'Tes courses sur une ligne qui monte jusqu’à ton objectif principal.'],
      ['Ensuite', 'Les courses suivantes, dans l’ordre. L’objectif principal est entouré en bleu.'],
      ['À venir et Passées', 'Deux onglets en haut de la page : « À venir » (prochaine course, ta saison, ensuite) et « Passées ».'],
      ['Courses passées', 'Dans l’onglet « Passées » : tes résultats. « À compléter » : la course est passée, il reste à noter ton résultat.'],
    ],
    tips: [
      'Même pour un trail, chaque semaine de travail à deux séances de qualité contient du seuil en courant, sur terrain roulant. L’autre séance travaille la montée ou la descente.',
      'Le coach avance vers chaque course à tour de rôle. Pour une course longue, les séances se rapprochent d’elle environ sept semaines avant ; pour une course courte, quatre semaines avant.',
      'La sortie longue s’allonge d’environ 10 % à la fois. Si le délai est trop court pour la durée idéale, le coach vise ce qui est atteignable sans brûler d’étape.',
      'Le message « préparation trop courte » signale que la course est proche : elle est gardée, mais le coach a peu de temps pour te préparer.',
      'Une course ajoutée ou modifiée compte pour les prochaines semaines créées. Si elle a lieu dans les deux semaines, ta semaine en cours est refaite tout de suite : pas de séance le jour de la course, et des veilles légères.',
    ],
    related: ['race', 'calendar', 'plan'],
  },
  {
    id: 'race',
    label: 'Page d’une course',
    description: 'Parcours, temps de passage, ravitaillement, matériel et bilan.',
    group,
    icon: Medal,
    path: '/races',
    intro: 'Touche une course pour ouvrir sa page : tout ce qu’il faut pour la préparer, puis pour en tirer les leçons.',
    see: [
      ['Tes trois dernières nuits', 'Pour l’objectif principal, de J-5 au jour J : 30 min de sommeil en plus les deux nuits d’avant, puis l’heure du coucher de la veille, calée sur ton réveil (30 min avant le premier repas) et ta durée habituelle (médiane des 30 dernières nuits de ta montre, 8 h sinon). Chaque nuit passée affiche ce que ta montre a mesuré.'],
      ['Chaleur et altitude', 'Sur la page d’une course à venir. Chaleur : dans le dernier mois, si la maximale prévue (dès J-16) ou habituelle à cette période atteint 24 °C, le coach propose de s’y habituer de J-14 à J-3 (sorties faciles aux heures chaudes ou plus couvert, bain chaud, boire et saler), puis, les derniers jours, comment courir prudemment. Altitude : si le parcours GPX monte à 2 000 m ou plus, ou passe 30 % de sa distance au-dessus de 1 500 m : quand arriver, allure à régler au souffle et au cœur, signes qui doivent faire redescendre. Touche une ligne pour le détail. Des conseils seulement : ton programme ne change pas.'],
      ['L’horaire de la course', 'Sur la page d’une course à venir dont l’heure de départ est donnée, dès 10 semaines avant. De nuit (45 min ou plus entre le coucher et le lever du soleil) : 2 ou 3 sorties longues en partie de nuit à la frontale, de J-56 à J-10, en citant tes prochaines sorties longues prévues ; partir une fois à l’heure de la course après ton repas d’avant-course ; régler sa frontale ; puis, les derniers jours, sommeil, sieste et repas. Départ avant 7 h 30 : sorties longues tôt le matin après le petit-déjeuner de course. Départ entre 11 h et 15 h de mai à septembre : sorties longues à l’heure de la course. Une sortie longue de la fenêtre d’essai d’une course de nuit affiche aussi « Un essai de nuit ». Des conseils seulement : ton programme ne change pas.'],
      ['La veille', 'Deux jours avant, la carte « Demain, ta course » ouvre la check-list : dossard, papiers, montre, réveil, ton matériel conseillé et tes ravitos à cocher, puis tes repas du soir et du matin. Les cases restent cochées sur l’appareil. La veille entre 18 h et 21 h, une notification te la rappelle avec l’heure de départ et du dîner (Réglages → Notifications, « Veille de course »).'],
      ['Le jour J', 'Six tuiles à lire d’un coup d’œil. Touche une tuile pour voir tout le détail.'],
      ['Passages', 'Le découpage en montées et descentes, le temps de passage de chaque tronçon, les ravitaillements et leurs consignes.'],
      ['Stratégie', 'Comment gérer ta course, les fréquences cardiaques à ne pas dépasser, les derniers jours et ce qu’il faut tester avant.'],
      ['Ravitaillement', 'Les glucides par heure et les quantités à emporter, calculées avec tes produits.'],
      ['Matériel', 'Ce qui est prêt et, en orange, ce qui te manque. Ce que tu possèdes est coché d’après ta page Matériel.'],
      ['Météo', 'La météo habituelle à cette période, puis les vraies prévisions à partir de 16 jours avant.'],
      ['Dernier repas', 'Son heure, calée sur ton départ. Touche la tuile pour le menu simple des 48 heures avant, avec les quantités selon ton poids.'],
      ['Ton temps', 'Le temps estimé par le coach et ton objectif, en orange, sur la même règle. L’estimation repose sur tes meilleurs efforts comparables des 12 derniers mois, et sur ta VMA tant qu’il y en a moins de trois. Si tes sorties longues récentes sont courtes, la fourchette est plus large. Touche la carte pour voir les sorties retenues.'],
      ['Ta forme le jour J', 'Ta forme de fond, ta fatigue et ta fraîcheur prévues au matin de la course, avec l’avis du coach. Pour une course de préparation, arriver avec un peu de fatigue est normal ; si la fraîcheur prévue atteint +5, le coach te dit que tu arriveras frais.'],
      ['Ta préparation', 'Ta sortie longue semaine par semaine jusqu’à la course, colorée selon la phase. Touche la carte pour le détail de chaque semaine.'],
      ['Parcours', 'La carte et le profil du GPX : montées en orange, descentes en bleu. Touche un tronçon du profil pour le repérer sur la carte.'],
      ['Édition précédente', 'Ton résultat de l’année d’avant, si tu as déjà couru cette course.'],
      ['Bilan de course', 'Après l’arrivée : objectif tenu ou non, ta course face au plan (avance ou retard cumulé au fil des kilomètres, avec un GPX), le temps gagné ou perdu en montée, en descente et sur le roulant, le temps arrêté à chaque ravito du GPX, gestion de l’allure, tronçons, ce que dit ta sortie et récupération. Il est gardé, et refait seulement si tu changes le résultat, la sortie ou le parcours.'],
      ['Ta sortie', 'Avec une sortie associée, la page d’une course courue montre la carte, les courbes, les montées, ton ressenti, la météo et le matériel. « Voir toute la sortie » ouvre sa page complète, qui renvoie aussi vers la course.'],
      ['Résultat', 'Temps, distance et dénivelé, prévus et réalisés. Ces chiffres restent sur la course même si tu dissocies la sortie.'],
    ],
    guides: [
      {
        title: 'Ajouter le parcours',
        steps: [
          'Tu as déjà le fichier ? Dans « Parcours », touche « Importer un GPX ».',
          'Sinon, touche « Trouver le parcours » : les recherches sont déjà remplies avec le nom de ta course. Télécharge le GPX, puis importe-le.',
          'Un message te prévient si la distance ou le D+ ne correspond pas à ta course.',
          'Pour changer de fichier ou le supprimer, touche « ⋯ » à droite de « Parcours ».',
          'Touche « COROS » pour avoir le parcours sur ta montre (dans « Parcours » de l’application COROS).',
        ],
      },
      {
        title: 'Préparer ta fiche de course',
        steps: [
          'Indique l’heure de départ pour obtenir les heures de passage.',
          'Touche « Fiche » en haut de la page : ravitaillements, temps de passage, météo et matériel à cocher.',
          'Touche « PDF » pour la garder ou la partager. Sur ordinateur, tu peux aussi l’imprimer.',
        ],
      },
      {
        title: 'Modifier ou supprimer une course',
        steps: [
          'Touche « ⋯ » en haut de sa page.',
          '« Modifier » : date, heure de départ, rôle, distance, dénivelé et objectif.',
          '« Tarif » : inscription, trajet et hébergement. « Supprimer la course » demande une confirmation.',
        ],
      },
      {
        title: 'Enregistrer ton résultat',
        steps: [
          'À partir du jour de la course, la carte « Alors, cette course ? » apparaît sur sa page. Choisis « Terminée », « Abandon » (DNF) ou « Pas de départ » (DNS).',
          'Terminée ou abandon : choisis ta sortie du jour. Si une seule ressemble à la course, elle est déjà cochée.',
          'Elle manque ? Touche « Synchroniser » ou « Importer un FIT ». Sans sortie, note la distance et le temps à la main.',
          'Touche « Enregistrer ». Tu peux corriger plus tard avec « Modifier », ou « ⋯ » puis « Résultat ».',
        ],
      },
    ],
    settings: [
      ['Heure de départ', 'Dans « ⋯ » puis « Modifier ». Elle cale les heures de passage et tes repas. Sans elle, OpenCoach suppose un départ à 8 h.'],
      ['Tes produits', 'Ajoute tes gels et boissons dans Nutrition : le plan calcule combien en prendre.'],
      ['Tarif', 'Dans « ⋯ » : inscription, trajet, hébergement : repris dans la page Budget.'],
    ],
    tips: [
      'Tu sais déjà que tu ne prendras pas le départ ? « ⋯ » puis « Résultat » : le coach ne prévoit plus cette course et refait ta semaine.',
      'Dans le plan de course, la FC à ne pas dépasser en montée reste sous ton seuil (haut de la zone 3) dès que la course dure plus de 3 h, objectif compris : des montées au seuil répétées pendant des heures vident les réserves.',
      'Les temps de passage se calent sur ta vraie allure en montée et en descente dès 3 sorties en relief avec le détail de la montre.',
      'Sur une course d’au moins 2 h 30, ils tiennent aussi compte de ton ralentissement habituel en deuxième moitié, mesuré dès 3 sorties d’au moins 2 h 30.',
      'Pour le matériel obligatoire, seul le règlement de la course fait foi.',
    ],
    related: ['races', 'nutrition', 'equipment', 'budget'],
  },
]
