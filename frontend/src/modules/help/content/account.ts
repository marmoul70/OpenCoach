import { Activity, Bell, CalendarDays, FileArchive, HeartPulse, Link2, Map, MapPin, UserRound } from 'lucide-react'

import type { HelpTopic } from '../types'


const profile = 'Ton profil'
const settings = 'Réglages'

export const ACCOUNT_TOPICS: HelpTopic[] = [
  {
    id: 'profile',
    label: 'Profil',
    description: 'Identité, photo, e-mail et code PIN.',
    group: profile,
    icon: UserRound,
    path: '/profile',
    intro: 'Tes informations personnelles et l’accès à ton compte.',
    guides: [
      {
        title: 'Changer ton code PIN',
        steps: [
          'Dans « Sécurité », saisis ton code actuel.',
          'Saisis deux fois le nouveau code, à 6 chiffres.',
          'Touche « Modifier mon PIN ».',
        ],
      },
    ],
    settings: [
      ['Identité', 'Prénom, nom, date de naissance, sexe et photo (JPG, PNG ou WebP, 2 Mo au plus). L’âge sert à certains conseils.'],
      ['Adresse e-mail', 'Touche le crayon pour la modifier.'],
      ['Déconnecter tous les appareils', 'Utile si tu as perdu un téléphone. Tu devras te reconnecter partout, ici compris.'],
    ],
    tips: ['Ton identifiant de connexion ne change jamais : note-le.'],
    related: ['sport', 'app'],
  },
  {
    id: 'sport',
    label: 'Profil sportif',
    description: 'VMA, zones cardiaques, jours et volume.',
    group: profile,
    icon: HeartPulse,
    path: '/profile/sport',
    intro: 'La page la plus importante à bien remplir : toutes tes allures, tes zones et tes semaines en dépendent.',
    see: [
      ['Tes repères', 'Ta VMA en grand, puis les quatre allures de travail qu’elle donne (endurance, seuil 1, seuil, VMA) avec leur part de VMA et ta FC de seuil, puis FC max, FC repos et niveau.'],
      ['Tes zones cardiaques', 'Une barre de Z1 à Z5 avec tes seuils SV1 et SV2 posés dessus, puis les bpm de chaque zone.'],
      ['Ta semaine type', 'Séances, temps et distance moyens, tes jours disponibles, route ou trail et la fatigue maximale.'],
      ['Ton corps', 'Taille et poids.'],
    ],
    settings: [
      ['Taille et poids', 'Le poids sert aux portions des repas d’avant-course.'],
      ['VMA', 'En km/h, virgule acceptée. Elle fixe tes allures. Elle sert aussi à estimer tes temps de course tant que tu as peu d’efforts comparables.'],
      ['FC max et FC repos', 'Tes vraies valeurs, si possible mesurées, plutôt qu’une formule.'],
      ['SV1 et SV2', 'Tes deux seuils. Si SV1 est vide, OpenCoach l’estime.'],
      ['Zones cardiaques', 'La limite haute de chaque zone, de Z1 à Z5.'],
      ['Séances, temps et distance', 'Ta semaine habituelle, le temps en heures (5,5 pour 5 h 30). Le volume est une moyenne, pas un maximum : pour progresser, certaines semaines le dépassent.'],
      ['Jours disponibles', 'Le coach ne place des séances que ces jours-là.'],
      ['Disciplines et niveau', 'Route, trail, et ton expérience.'],
    ],
    guides: [
      {
        title: 'Modifier une valeur',
        steps: [
          'Touche « Modifier » sur la carte concernée : le formulaire s’ouvre dans un panneau.',
          'Change la valeur, puis touche « Enregistrer ».',
        ],
      },
      {
        title: 'Répondre à « Seuil lactique à mettre à jour »',
        steps: [
          'Cette carte apparaît quand ta montre mesure un seuil différent du tien.',
          'Compare tes zones actuelles et les zones proposées.',
          'Touche « Appliquer… » pour les prendre, ou « Garder mes valeurs ».',
        ],
      },
      {
        title: 'Faire suivre tes allures à ta forme',
        steps: [
          'Quand ta montre mesure une allure au seuil différente de ton programme depuis trois semaines, une carte te propose une nouvelle VMA, ici et sur l’accueil.',
          'Compare les allures actuelles et proposées.',
          'Touche « Mettre à jour mes allures », ou « Garder les miennes ».',
        ],
      },
    ],
    tips: [
      'Déclare tes vrais jours libres, pas ceux que tu espères : un programme tenable est un programme suivi.',
      'Tes séances faciles te paraissent dures ? Tes zones sont peut-être trop hautes.',
      'Les changements comptent pour les prochaines semaines créées.',
    ],
    related: ['glossary', 'plan', 'coros'],
  },
  {
    id: 'location',
    label: 'Localisation',
    description: 'Ta ville, pour la météo.',
    group: settings,
    icon: MapPin,
    path: '/settings?section=location',
    intro: 'Ta ville sert à la météo, au briefing du matin et aux alertes.',
    guides: [
      {
        title: 'Choisir ta ville',
        steps: ['Tape son nom dans « Changer de ville ».', 'Touche la bonne ville dans la liste.'],
      },
    ],
    tips: [
      'Pense à la changer en vacances.',
      'La météo d’une course est prise au départ de son parcours GPX, pas dans ta ville.',
    ],
    related: ['weather'],
  },
  {
    id: 'maps',
    label: 'Cartes',
    description: 'Ton fond de carte préféré.',
    group: settings,
    icon: Map,
    path: '/settings?section=maps',
    intro: 'Le fond choisi ici est utilisé par toutes tes cartes : navigation, sorties et courses.',
    settings: [
      ['Sentiers', 'Chemins en rouge et courbes de niveau : le plus pratique en trail.'],
      ['Relief', 'Les montagnes ombrées.'],
      ['Plan IGN', 'La carte officielle, très lisible, en France.'],
      ['Photo', 'La vue aérienne, en France.'],
      ['OpenStreetMap', 'Les rues et les lieux, pour courir en ville.'],
      ['Afficher les sentiers balisés', 'GR et circuits locaux, sur les cartes de la page Navigation.'],
    ],
    tips: ['Un autre fond choisi directement sur une carte de Navigation ne vaut que jusqu’à la fermeture de l’application.'],
    related: ['navigation'],
  },
  {
    id: 'coros',
    label: 'COROS',
    description: 'Connecter ta montre.',
    group: settings,
    icon: Activity,
    path: '/settings?section=coros',
    intro: 'La source principale d’OpenCoach : tes sorties, ton sommeil, ta VFC, ta charge. C’est aussi par là que les séances partent vers ta montre.',
    guides: [
      {
        title: 'Connecter ton compte',
        steps: [
          'Touche « Connecter mon compte COROS » et autorise les fenêtres qui s’ouvrent.',
          'Connecte-toi sur le site de COROS et accepte.',
          'Reviens dans OpenCoach et touche « Lancer l’import » : 6 mois d’historique arrivent en quelques minutes.',
        ],
      },
      {
        title: 'Si plus rien n’arrive',
        steps: [
          'Ouvre l’application COROS et synchronise ta montre.',
          'Attends 15 minutes, ou touche « Synchro COROS » dans la page Forme.',
          'Toujours rien : touche « Reconnecter COROS » dans ce réglage.',
        ],
      },
    ],
    settings: [
      ['Données à importer', 'Coupe ce que tu ne veux pas. « Fichiers FIT » est nécessaire pour les courbes et les cartes.'],
      ['Fréquence santé', 'Le rythme de mise à jour du sommeil, de la VFC et de la charge. Les sorties, elles, sont vérifiées toutes les 15 minutes.'],
    ],
    tips: [
      'OpenCoach ne connaît jamais ton mot de passe COROS.',
      'Touche « Enregistrer les préférences » après un changement.',
    ],
    related: ['activities', 'health', 'session'],
  },
  {
    id: 'intervals',
    label: 'Intervals.icu',
    description: 'Une autre source de données, facultative.',
    group: settings,
    icon: Link2,
    path: '/settings?section=intervals',
    intro: 'Utile si tu utilises déjà Intervals.icu, par exemple avec une montre d’une autre marque. Avec COROS seul, tu peux t’en passer.',
    guides: [
      {
        title: 'Connecter Intervals.icu',
        steps: [
          'Sur intervals.icu, ouvre les réglages de ton compte : tu y trouves ton Athlete ID et ta clé API.',
          'Dans OpenCoach, touche « Configuration » et recopie les deux.',
          'Active l’intégration, teste la connexion, puis enregistre.',
          'Touche « Synchroniser ».',
        ],
      },
    ],
    settings: [
      ['Intégration active', 'Coupe-la pour arrêter les échanges sans effacer ta clé.'],
      ['Cookie de session partenaire', 'Facultatif et réservé à un usage avancé. Laisse vide dans le doute.'],
    ],
    tips: [
      'Une sortie présente dans COROS et Intervals.icu n’est comptée qu’une fois.',
      'Ta clé API est un secret : ne la partage pas.',
    ],
    related: ['coros', 'activities'],
  },
  {
    id: 'strava',
    label: 'Strava',
    description: 'Importer ton historique.',
    group: settings,
    icon: FileArchive,
    path: '/settings?section=strava',
    intro: 'Pour récupérer tes anciennes sorties en une fois. Ce n’est pas une connexion permanente : c’est un import de fichiers.',
    guides: [
      {
        title: 'Importer tout ton historique',
        steps: [
          'Sur strava.com : Paramètres → Mon compte → « Télécharger ou supprimer votre compte » → « Demander une archive ».',
          'Strava t’envoie un lien par e-mail. Télécharge le fichier ZIP, sans l’ouvrir.',
          'Dans OpenCoach, touche « Choisir des fichiers ZIP ou FIT », choisis l’archive, puis « Importer ».',
          'Garde la page ouverte jusqu’à la fin.',
        ],
      },
    ],
    tips: [
      'À l’étape de Strava, demande seulement l’archive : ne supprime pas ton compte.',
      'Les sorties déjà présentes sont ignorées. Si l’import s’arrête, relance-le sans risque.',
      'Fais-le plutôt sur un ordinateur : le fichier peut être lourd.',
    ],
    related: ['activities', 'season'],
  },
  {
    id: 'notification-settings',
    label: 'Notifications',
    description: 'Ce que tu reçois, et sur quel appareil.',
    group: settings,
    icon: Bell,
    path: '/settings?section=notifications',
    intro: 'Active les notifications sur chaque appareil, puis choisis les messages que tu veux.',
    guides: [
      {
        title: 'Activer sur ton téléphone',
        steps: [
          'Sur iPhone, installe d’abord OpenCoach sur l’écran d’accueil et ouvre-le depuis son icône.',
          'Dans « Cet appareil », touche « Activer » et accepte.',
          'Touche « Envoyer une notification de test ».',
        ],
      },
      {
        title: 'Si l’écran indique « Bloquées »',
        steps: [
          'Ouvre les réglages de ton téléphone, puis les notifications d’OpenCoach (ou du navigateur).',
          'Autorise-les, puis reviens toucher « Activer ».',
        ],
      },
    ],
    settings: [
      ['Briefing du matin', 'Forme, séance et météo, entre 8 h et 10 h.'],
      ['Séance de demain', 'La veille à 20 h, sauf le dimanche.'],
      ['Sortie à associer', 'Quand une nouvelle sortie peut correspondre à une séance.'],
      ['Rappel du ressenti', 'Le matin, seulement si la nuit a été mauvaise et la séance exigeante.'],
      ['Ressenti oublié à midi', 'Si tu n’as encore rien noté.'],
      ['Programme de la semaine', 'Le dimanche soir.'],
      ['Bilan du mois', 'En tout début de mois.'],
      ['Souvenir de l’année', 'Ton année par e-mail et en notification, le 31 décembre au soir.'],
      ['Produits bientôt périmés', '30 jours avant la date, puis une fois périmés.'],
      ['Problèmes de synchronisation', 'Quand COROS ou Intervals.icu ne répond plus.'],
      ['Alertes météo', 'Neige, orage, vent… un seul message par jour.'],
    ],
    tips: [
      'Ces choix valent pour tous tes appareils.',
      'Un message coupé n’apparaît pas non plus dans le centre de notifications.',
      'Ancien téléphone ? Supprime-le dans « Appareils connectés ».',
    ],
    related: ['notifications', 'app'],
  },
  {
    id: 'calendar',
    label: 'Agenda des courses',
    description: 'Tes courses dans l’agenda du téléphone.',
    group: settings,
    icon: CalendarDays,
    path: '/settings?section=calendar',
    intro: 'Un lien d’abonnement qui ajoute tes courses à ton agenda, avec un rappel la veille.',
    guides: [
      {
        title: 'Sur iPhone',
        steps: ['Touche « Créer mon lien d’agenda ».', 'Touche « Ajouter à l’agenda », puis « S’abonner ».'],
      },
      {
        title: 'Sur Android',
        steps: [
          'Touche « Créer mon lien d’agenda », puis « Google Agenda » depuis un navigateur.',
          'Autre méthode, sur ordinateur : copie le lien et colle-le dans Google Agenda → Autres agendas → À partir de l’URL.',
        ],
      },
    ],
    tips: [
      'L’agenda se met à jour tout seul, environ deux fois par jour. Seules les courses y sont, pas les séances.',
      'Garde ce lien pour toi. En cas de partage par erreur, « Nouveau lien » rend l’ancien inutilisable.',
    ],
    related: ['races'],
  },
]
