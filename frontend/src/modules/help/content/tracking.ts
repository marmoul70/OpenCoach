import { Activity, CloudSun, HeartPulse, TrendingUp, Trophy } from 'lucide-react'

import type { HelpTopic } from '../types'


const group = 'Suivi'

export const TRACKING_TOPICS: HelpTopic[] = [
  {
    id: 'activities',
    label: 'Activités',
    description: 'Tes sorties et leur analyse.',
    group,
    icon: Activity,
    path: '/activities',
    intro: 'Toutes tes sorties, importées automatiquement de ta montre. Touche une sortie pour voir son analyse complète.',
    see: [
      ['Comparer deux sorties', 'Sur la page d’une sortie, le bouton aux deux flèches (en haut, à côté des flèches précédente / suivante) ne propose que des sorties comparables : même trace (au moins 70 % du parcours en commun) et longueur proche, à 25 % près. Comparer 5 km et 2 h sur un autre parcours ne dirait rien. Choisis-en une : une phrase dit qui est plus rapide et à quel prix cardiaque, les chiffres sont côte à côte, l’allure et le cœur sont superposés au fil des kilomètres (touche une courbe pour lire les deux valeurs), l’avance ou le retard cumulé s’affiche sur le même parcours, et chaque montée ou descente commune donne le temps gagné ou perdu. Les arrêts ne comptent pas, comme le temps de la montre.'],
      ['Volume de la période', 'Tes kilomètres en grand, l’écart avec la période d’avant et une barre par jour, semaine, mois ou année. La page montre les 7 derniers jours au départ. Touche une barre pour voir son détail.'],
      ['Sports', 'Touche un sport pour ne voir que lui : les chiffres et les barres suivent. Sans distance (renforcement), c’est le temps qui s’affiche.'],
      ['Recherche et ordre', 'Sur téléphone, la loupe ouvre un champ à la place du titre ; « Chercher partout » étend la recherche à toutes tes sorties. Cherche par nom, sport ou date, sans te soucier des accents : « 23/12 », « 23 décembre », « décembre 2025 », « mardi », « hier ». Plusieurs mots : chacun doit se retrouver. Les deux flèches changent l’ordre. Sur PC, tout est à côté des sports.'],
      ['En-tête d’une sortie', 'Date, nom, sport et montre, puis distance, durée, allure et FC en grand, les autres chiffres sur une ligne et le relief de la sortie en fond. Sur téléphone, le verdict du coach y est rappelé : touche-le pour l’analyse complète.'],
      ['Carte et courbes', 'Glisse sur les courbes : le point correspondant se déplace sur la carte. Le tracé se colore selon ta zone ou ton allure. Les pastilles au-dessus des courbes choisissent celles qui s’affichent ; ton choix est gardé pour les autres sorties.'],
      ['Temps par zone', 'La part de ta sortie passée dans chaque zone cardiaque ; les zones où tu n’es pas allé sont grisées.'],
      ['Partager une sortie', 'Le bouton de partage en haut de la page d’une sortie avec trace GPS dessine une image (carte et tracé sur ton fond de carte, nom, date, distance, durée, allure, FC, relief et dénivelés). « Partager l’image » ouvre le menu de partage du téléphone (Strava, Instagram, WhatsApp…) ; sur PC, l’image est téléchargée. Rien ne part sur internet sans toi.'],
      ['Records', 'Sous le nom de la sortie, une ligne par record battu : record personnel ou meilleur temps de l’année sur 1 km, 5 km, 10 km, semi ou marathon, et plus longue sortie de l’année (dès 10 km, après 5 sorties à pied dans l’année). La première fois qu’une distance est courue, ce n’est pas un record. Une notification te l’annonce aussi (Réglages → Notifications, « Records »).'],
      ['Tuiles', 'Tours, meilleurs efforts, montées et descentes, même boucle et bilan de la montre : chaque tuile ouvre son détail dans un panneau. Touche une montée ou une distance : le panneau se ferme et le tronçon est surligné sur la carte et les courbes (« Tout le parcours » pour revenir). Sur une sortie COROS de plus de trois mois, dont le détail n’est plus disponible, la tuile Tours reprend les tours gardés par ta montre.'],
      ['Tes passages', 'Ton classement sur la même montée ou la même boucle, comparé à tes autres sorties.'],
      ['Analyse du coach', 'Ce que la sortie montre, et des conseils pour la suite. Avec COROS, elle dit aussi l’effet de la sortie mesuré par la montre (aérobie et anaérobie, de 0 à 5) et s’il correspond à la séance prévue : une sortie facile trop dure, un fractionné trop mou. Sur PC, en haut de la colonne de droite.'],
      ['Autour de la sortie', 'Ton ressenti, la météo, tes chaussures (modifiables) et ce que tu as pris, réunis dans une carte ; chaque ligne ouvre son détail.'],
    ],
    guides: [
      {
        title: 'Ajouter une sortie qui manque',
        steps: [
          'Touche le bouton d’import en haut à droite (« Importer un FIT » sur PC) et choisis le fichier de la sortie (depuis Strava, par exemple).',
          'Si elle existe déjà, elle n’est pas ajoutée en double.',
          'Elle prend le nom inscrit dans le fichier (traduit : « Morning Run » devient « Course du matin »), sinon un nom d’après le sport et l’heure. Le crayon à côté du nom le change.',
          'Pour tout un historique, passe plutôt par Réglages → Strava.',
        ],
      },
      {
        title: 'Corriger une sortie',
        steps: [
          'Ouvre la sortie.',
          'Touche le crayon à côté du nom pour la renommer : ton nom est gardé, même quand la montre renvoie la sortie.',
          'Change le sport dans la liste sous le titre, par exemple Trail au lieu de Course extérieure.',
          'Change la paire dans « Matériel utilisé » : son kilométrage suit.',
          'Si c’était une compétition, touche « C’était une course » : elle est ajoutée à tes courses avec son bilan.',
        ],
      },
      {
        title: 'Garder le parcours d’une sortie (GPX)',
        steps: [
          'Ouvre la sortie et touche « GPX », en haut à droite.',
          'Le parcours est rangé dans Navigation → « Mes parcours », une seule fois, avec la date de la sortie.',
          'Le fichier GPX complet t’est aussi proposé : tracé, altitude, heure, et selon ta montre FC, cadence et puissance.',
          'Le bouton n’apparaît que si la sortie a une trace GPS. Pour une ancienne sortie COROS, récupère d’abord son détail.',
        ],
      },
      {
        title: 'Récupérer les courbes d’une ancienne sortie COROS',
        steps: [
          'Les courbes sont téléchargées seules pour les 3 derniers jours.',
          'Pour une sortie plus ancienne, ouvre-la et touche « Récupérer le détail ».',
          'Au-delà de trois mois environ, COROS ne fournit plus le fichier : exporte-le au format FIT depuis l’application COROS, puis touche « Importer le fichier » sur la page de la sortie. Il complète la sortie sans en créer une autre.',
          'Un fichier d’une autre sortie (heure de départ ou distance différente) est refusé.',
        ],
      },
    ],
    tips: [
      'Les sorties arrivent environ toutes les 15 minutes, une fois la montre synchronisée avec l’application COROS.',
      'Le ressenti que tu notes sur la montre à la fin d’une sortie est repris dans l’analyse.',
      'Une sortie n’est jamais reliée toute seule à une séance : c’est toi qui la valides.',
    ],
    related: ['session', 'coros', 'strava', 'equipment'],
  },
  {
    id: 'health',
    label: 'Forme',
    description: 'Récupération et charge au quotidien.',
    group,
    icon: HeartPulse,
    path: '/health',
    intro: 'Comment ton corps récupère et encaisse la charge, jour après jour. Ton niveau de course (allures, temps, progression) a sa propre page : « Progression ».',
    see: [
      ['Raccourcis', 'Sous le titre : Aujourd’hui, Tendances, Charge. Touche-en un pour descendre à la section.'],
      ['Voir ma progression', 'En bas de la page : ouvre « Progression » (allures, temps, endurance, montée, régularité, progression).'],
      ['Ressenti du jour', 'Un visage qui suit tes notes du matin, ton énergie et ton bien-être sur 5, et tes 7 derniers jours. Un visage orange signale un jour à surveiller : note de 1 ou 2, ou maladie. Un rond en pointillés : jour non noté.'],
      ['Tendances', 'VFC, FC de repos, sommeil, forme et fatigue sur 7, 14 ou 30 jours. La bande grise montre la plage où se trouvent la moitié de tes mesures, la pastille l’écart du jour à ta moyenne. Une mesure que le coach juge hors de ta plage ce jour-là passe en orange, ici comme dans son panneau. Touche une mesure pour son détail.'],
      ['En orange', 'Partout dans l’application, une mesure qui sort de sa plage habituelle s’affiche en orange : tuile bordée d’orange, valeur en orange, message du coach sur fond orange pâle. Dans la plage, elle reste en bleu. Les seuils sont ceux du coach, les mêmes que pour la note du jour.'],
      ['Forme COROS (ou « Forme de ta montre »)', 'Récupération, VO2max et allure seuil (les temps estimés sont dans « Tes temps » → « Prédits »). Avec une autre montre reliée à Intervals.icu (Garmin, Suunto…), récupération et VO2max s’affichent si elle les transmet.'],
      ['Ressenti et charge', 'Ta charge et tes notes du matin, jour par jour, sur 8 semaines.'],
      ['Ta forme jusqu’au jour J', 'Ta forme de fond (moyenne de ta charge sur 42 jours) et ta fatigue (sur 7 jours), réelles sur six semaines puis prévues en pointillé jusqu’à ta prochaine course, d’après les séances du programme et le temps prévu par le coach. L’écart des deux est ta fraîcheur : pour un objectif, entre +5 et +25 (jusqu’à +35 pour une course de 3 h et plus), tu arrives reposé et en forme. Une absence (zone grisée) ou une séance manquée change la prévision. Même échelle que ta montre COROS.'],
      ['Rythme de la charge', 'Ta charge des 7 derniers jours divisée par ton habitude des 6 dernières semaines (ACWR). Entre 0,8 et 1,3, c’est ton rythme habituel ; au-delà de 1,5, la charge monte vite. C’est un repère, pas une prédiction de blessure : le programme, lui, ne prévoit jamais une sortie plus de 15 % au-dessus de ta plus longue des 30 derniers jours. La monotonie dit si tes jours se ressemblent trop : au-dessus de 2, il manque de vrais jours faciles. Le coach ne prévoit jamais une semaine de plus de 1,3 fois ta moyenne des 4 dernières semaines (reprise après une coupure).'],
      ['Récupération après l’effort', 'De combien ton cœur redescend dans les deux minutes après l’arrêt, relevé par ta montre COROS après chaque sortie. Plus c’est haut, mieux tu récupères. Le coach compare tes 10 derniers jours à ton habitude et te prévient dans « Pour toi » si ton cœur redescend nettement moins vite (signe possible de fatigue).'],
      ['Ta nuit', 'Dans le panneau Sommeil (touche la tuile du score ou de la durée de sommeil) : heure du coucher et du réveil, phases de la nuit au fil des heures (éveil, paradoxal, léger, profond), temps et part de chacune, et tes siestes. Les flèches remontent jusqu’à 30 nuits. Données de ta montre COROS ; une nuit est rangée au jour où tu te réveilles. Une nuit hachée (45 min d’éveil ou plus au milieu de la nuit) ou avec très peu de sommeil profond est signalée en une phrase, ici et dans le briefing du matin ; ta note de forme ne change pas.'],
      ['Tes horaires', 'Sous « Ta nuit », dans le panneau Sommeil : une barre par nuit (14 dernières nuits), du coucher au lever, et tes heures habituelles en pointillé. Le coach dit si tes horaires sont réguliers (± 30 min), assez réguliers (± 1 h) ou s’ils changent beaucoup, et signale un week-end décalé d’une heure ou plus. Se lever à heure fixe aide autant à récupérer que dormir longtemps. Données de ta montre COROS, dès 7 nuits ; ta note de forme ne change pas.'],
    ],
    guides: [
      {
        title: 'Mettre à jour les données',
        steps: [
          'Synchronise d’abord ta montre avec l’application COROS.',
          'Touche « Synchro » en haut de la page : OpenCoach interroge chaque compte relié (COROS, Intervals.icu). L’heure de la dernière synchro est écrite dans le bouton.',
        ],
      },
    ],
    tips: [
      'Chaque carte a un « Comment lire ? » : ce que mesure le chiffre, les bons signes, ce qui doit alerter et quoi faire. Dans le panneau d’une mesure (VFC, FC au repos, sommeil), « Comment lire tes chiffres » ajoute une phrase sur TES valeurs du moment.',
      'Regarde la tendance plutôt qu’une seule journée : une mauvaise nuit ne veut rien dire toute seule.',
      'Une valeur absente s’affiche « — », jamais zéro.',
      'Ces chiffres ne sont pas un diagnostic médical.',
    ],
    related: ['glossary', 'feeling', 'level', 'coros'],
  },
  {
    id: 'level',
    label: 'Progression',
    description: 'Allures, temps et progression en course.',
    group,
    icon: TrendingUp,
    path: '/progression',
    intro: 'Ce que tu sais faire en course à pied et ce qui progresse : tes allures, tes temps, ton endurance, ta montée et ta régularité, sur quelques semaines comme sur plusieurs années.',
    see: [
      ['Niveau de course à pied', 'Tes allures d’endurance, de seuil, de vitesse et de sprint, et le temps passé dans chacune.'],
      ['Régularité', 'Une case par jour sur 16 semaines, plus foncée quand la journée a été chargée (par rapport à tes journées habituelles). Une semaine compte comme régulière à partir de 3 jours actifs ; la pastille donne la série en cours.'],
      ['Tes temps', 'Trois pastilles pour passer d’une carte à l’autre : « Meilleurs temps » (calculés par OpenCoach), « Records » (ceux de ta montre COROS) et « Prédits » (prédictions COROS). Ton choix est gardé.'],
      ['Tes meilleurs temps', 'Ton meilleur passage de l’année sur 1 km, 5 km, 10 km, semi et marathon, pris dans tes sorties de course à pied, avec sa progression mois par mois. Touche une ligne pour ouvrir la sortie.'],
      ['Endurance en sortie longue', 'Les battements en plus qu’il te faut en deuxième moitié. Plus c’est bas, mieux tu tiens.'],
      ['Ta montée', 'À quelle vitesse tu prends du dénivelé (m/h) sur 5, 8 et 12 % au haut de tes zones 2, 3 et 4, appris sur tes montées de l’année, et si tu montes plus vite qu’avant à cœur égal (au moins 3 sorties vallonnées en 6 semaines).'],
      ['Tes records', 'Les records de course que garde ta montre COROS : temps sur 1, 3, 5, 10, 15 km (semi et marathon quand tu en auras couru), plus longue sortie et plus gros dénivelé, avec leur date. Touche un record pour ouvrir la sortie quand elle est dans OpenCoach. Ils ne couvrent que la période où tu as ta montre COROS ; les records d’OpenCoach (page d’une sortie) comptent aussi ton historique importé.'],
      ['Tes temps prédits', 'Les temps que ta montre COROS prédit chaque jour sur 5 km, 10 km, semi et marathon, relevés depuis le 8 décembre 2026 (COROS n’en garde pas l’historique). Touche une distance pour voir sa courbe : plus rapide = plus haut. L’écart depuis le premier relevé passe en bleu quand c’est un vrai progrès (10 s sur 5 km, 20 s sur 10 km, 45 s sur semi, 1 min 30 sur marathon) ; en dessous, c’est le bruit de la montre.'],
      ['Sur plusieurs mois', 'Forme, volume, efficacité, FC de repos, VFC et VO2max, semaine par semaine. À la première synchro, OpenCoach reprend l’historique gardé par COROS (VO2max, allure seuil, forme) : les courbes commencent avant la date où tu as connecté ta montre. Les temps estimés (5 km, 10 km…) ne sont relevés que depuis la connexion.'],
      ['Ta forme au quotidien', 'En bas de la page : revient à « Ta forme » (récupération, sommeil, charge).'],
    ],
    tips: [
      'Chaque carte a un « Comment lire ? » : ce que mesure le chiffre, les bons signes et ce qui doit alerter.',
      'La carte Endurance demande au moins 3 sorties d’1 h 15 ou plus. Les sorties par forte chaleur sont mises à part.',
      'Un progrès se voit sur plusieurs semaines : une sortie plus lente un jour de fatigue ne dit rien de ton niveau.',
    ],
    related: ['health', 'season', 'sport', 'glossary'],
  },
  {
    id: 'season',
    label: 'Bilan de l’année',
    description: 'Ton année en chiffres.',
    group,
    icon: Trophy,
    path: '/season',
    intro: 'Tes kilomètres dessinés en relief, tes temps forts, tes courses et le mot du coach, année par année.',
    see: [
      ['Ton année en relief', 'Tes kilomètres semaine par semaine. Les drapeaux marquent tes courses, ou tes temps forts si tu n’en as pas noté. Les flèches changent d’année.'],
      ['Face à l’année d’avant', 'Les kilomètres cumulés des deux années. Une année en cours est comparée à la même date, pas à l’année entière.'],
      ['Mois par mois', 'Touche un mois pour ses chiffres, sa plus longue sortie et « Le bilan du coach » : l’essentiel du mois, le programme suivi (séances faites, manquées, en plus), ta récupération (FC de repos, VFC, sommeil, charge de fond) et des conseils pour la suite. Le 1er du mois, la notification du bilan ouvre directement le mois écoulé.'],
      ['Tes temps forts', 'Plus longue sortie, plus gros dénivelé et 10 km le plus rapide. Touche une carte pour ouvrir la sortie.'],
      ['Régularité', 'Une case par semaine, plus foncée quand tu as plus couru que d’habitude, et ta plus longue série.'],
      ['Tes heures', 'Ton temps de sport réparti par discipline.'],
      ['Tes courses', 'Tes résultats de l’année. Touche une course pour ouvrir son bilan.'],
    ],
    guides: [
      {
        title: 'Ajouter une course déjà courue',
        steps: [
          'Dans Activités, ouvre la sortie de la course.',
          'Sous son nom, touche « C’était une course ».',
          'Vérifie le nom, ajoute ton objectif ou ton classement si tu veux, puis touche « Ajouter à mes courses ».',
        ],
      },
      {
        title: 'Garder ou partager le bilan d’un mois en PDF',
        steps: [
          'Dans « Mois par mois », touche le mois.',
          'En bas du panneau, touche « Télécharger le bilan en PDF ».',
          'Sur téléphone, le menu de partage s’ouvre : enregistre-le dans Fichiers, imprime-le ou envoie-le (à un coach, un médecin…).',
        ],
      },
      {
        title: 'Recevoir ton année par e-mail',
        steps: [
          'Le 31 décembre au soir, ton année arrive toute seule dans ta boîte mail, écran par écran : kilomètres, dénivelé, régularité, plus longue sortie, courses et le mot du coach.',
          'Pour la recevoir avant, touche l’enveloppe en haut de la carte : l’année affichée part tout de suite.',
          'L’envoi automatique se coupe dans Réglages → Notifications, « Souvenir de l’année ».',
        ],
      },
      {
        title: 'Partager ton année',
        steps: ['Touche l’icône de partage en haut de la carte : l’image de ton année s’ouvre dans le menu de partage du téléphone, ou se télécharge sur PC.'],
      },
    ],
    tips: ['Importe ton historique Strava pour retrouver tes années passées.'],
    related: ['strava', 'health'],
  },
  {
    id: 'weather',
    label: 'Météo',
    description: 'Les prévisions pour t’entraîner.',
    group,
    icon: CloudSun,
    path: '/weather',
    intro: 'La météo de chez toi (ou de ta ville), lue pour la course à pied : meilleur moment pour sortir, pluie, vent et vigilances.',
    see: [
      ['La carte du haut', 'Le temps qu’il fait, le ressenti, le minimum et le maximum du jour ; à droite (dessous sur téléphone), l’avis pour courir dehors et le meilleur créneau pour ta séance du jour, d’après sa durée (une heure s’il n’y a pas de séance).'],
      ['Prochaines heures', 'Les 12 prochaines heures : température, risque de pluie et vent. Fais glisser sur téléphone.'],
      ['Pluie aujourd’hui', 'Le risque heure par heure, le pic et les prochaines heures au sec (jamais un créneau déjà passé). La courbe orange par-dessus suit le soleil : au-dessus du pointillé entre le lever et le coucher, heures écrites dessous. Touche une barre pour l’heure exacte.'],
      ['Conditions du jour', 'Vent, rafales, humidité, UV, cumul de pluie, ressenti.'],
      ['7 prochains jours', 'Le temps, la pluie et l’écart de température de chaque jour.'],
    ],
    settings: [
      ['Lieu', 'La météo est celle de ton domicile s’il est renseigné dans le Profil perso, sinon celle de ta ville (Réglages → Localisation). « Changer » en haut de la page mène au bon endroit.'],
      ['Alertes', 'Seules les heures à venir comptent : une pluie annoncée à 1 h du matin n’est plus signalée une fois l’heure passée. Pour les couper : Réglages → Notifications → Alertes météo.'],
    ],
    tips: ['La météo d’une course est sur la page de la course, calculée à l’endroit du départ.'],
    related: ['location', 'race'],
  },
]
