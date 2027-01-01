import { Activity, Bell, CalendarDays, FileArchive, FolderLock, HeartPulse, Link2, Map, MapPin, MessageCircle, SunMoon, UserRound } from 'lucide-react'

import type { HelpTopic } from '../types'


const profile = 'Ton profil'
const settings = 'Réglages'

export const ACCOUNT_TOPICS: HelpTopic[] = [
  {
    id: 'profile',
    label: 'Profil',
    description: 'Identité, photo, e-mail, code PIN et tes données.',
    group: profile,
    icon: UserRound,
    path: '/profile',
    intro: 'Tes informations personnelles et l’accès à ton compte.',
    see: [
      ['Ta carte', 'Ta photo, ton nom, ton âge et depuis quand tes sorties sont suivies ; ton prochain anniversaire ; tes sorties, kilomètres et courses depuis le début.'],
      ['Toi', 'Prénom, nom, date de naissance et sexe.'],
      ['Ton domicile', 'Facultatif : ton adresse, choisie dans la liste. Elle met une petite maison sur tes cartes et sert de départ dans Navigation (« Partir du domicile »). La recherche n’envoie que le texte tapé à la Géoplateforme de l’IGN ; « Retirer mon adresse » l’efface.'],
      ['Ton compte', 'Ton identifiant de connexion, en lecture seule, et ton adresse e-mail.'],
      ['Sécurité', 'Ton code PIN et la déconnexion de tous les appareils.'],
      ['Confidentialité', 'Les pages « Confidentialité » et « Conditions d’utilisation », lisibles sans compte (liens en bas de l’écran de connexion), disent ce qui est gardé, pourquoi, où ça part et comment tout reprendre. Tu les acceptes à la création du compte, et de nouveau si elles changent.'],
      ['Tes données', '« Télécharger » : une archive ZIP de tout ce que tu as dans OpenCoach (un fichier par sorte de données, photos de tes documents), sans ton code PIN ni les jetons des services reliés. Elle se prépare en arrière-plan : tu peux continuer à naviguer, le téléchargement part tout seul. « Supprimer » : efface ton compte et toutes tes données.'],
      ['Aller plus loin', 'Profil sportif, Notifications, Réglages et Documentation.'],
    ],
    guides: [
      {
        title: 'Changer ton code PIN',
        steps: [
          'Dans « Sécurité », touche « Changer » : le panneau rappelle ton identifiant de connexion.',
          'Saisis ton code actuel, puis deux fois le nouveau, à 6 chiffres.',
          'Touche « Changer le PIN ».',
        ],
      },
      {
        title: 'Supprimer ton compte',
        steps: [
          'Télécharge d’abord tes données si tu veux les garder : « Tes données » → « Télécharger ».',
          'Touche « Supprimer », saisis ton code PIN et coche la case.',
          'Touche « Supprimer définitivement » : tout est effacé tout de suite et tu reviens à l’écran de connexion.',
          'Les sauvegardes du serveur gardent une copie quelques jours, puis elle disparaît. Les séances déjà sur ta montre y restent : retire-les dans l’application COROS.',
        ],
      },
      {
        title: 'Recevoir un mot pour ton anniversaire',
        steps: [
          'Touche « Modifier » sur ta carte et renseigne ta date de naissance.',
          'Le jour venu, une notification part à partir de 9 h, une seule fois, et ta carte te le souhaite.',
          'Pour la couper : Réglages → Notifications, « Anniversaire et fêtes ».',
        ],
      },
    ],
    settings: [
      ['Identité', 'Prénom, nom, date de naissance, sexe et photo (JPG, PNG ou WebP, 2 Mo au plus), dans un panneau.'],
      ['Adresse e-mail', 'Touche « Modifier » à côté. Elle sert aux e-mails d’OpenCoach, pas à te connecter.'],
      ['Déconnecter tous les appareils', 'Utile si tu as perdu un téléphone. Tu devras te reconnecter partout, ici compris.'],
    ],
    tips: ['Ton identifiant de connexion ne change jamais : note-le. Un 29 février se fête le 28 les années non bissextiles.'],
    related: ['sport', 'app'],
  },
  {
    id: 'documents',
    label: 'Mes documents',
    description: 'PPS, pièce d’identité, licence, personne à prévenir, factures.',
    group: profile,
    icon: FolderLock,
    path: '/profile/documents',
    intro: 'Tout ce qu’une inscription demande, au même endroit et prêt à copier. Informations et fichiers sont chiffrés dans OpenCoach, visibles par toi seul, jamais envoyés ailleurs, et gardés dans les sauvegardes.',
    guides: [
      {
        title: 'Remplir une inscription',
        steps: [
          'Ouvre Mes documents (panneau du profil, sous Profil sportif).',
          'Touche « Copier » à côté d’un numéro (PPS, pièce d’identité, licence, téléphone) puis colle-le dans le formulaire de la course.',
          'Un justificatif demandé ? « Options » → « Télécharger » donne le fichier.',
        ],
      },
      {
        title: 'Ajouter un document',
        steps: [
          'Touche « Ajouter » sur la carte, remplis ce que tu veux (tout est facultatif sauf le nom et le téléphone de la personne à prévenir), puis « Enregistrer ».',
          'Pour une photo ou un PDF : touche la case « Ajouter le recto » (ou le verso) dans la carte, même avant d’avoir rempli les informations. Une photo touchée s’ouvre en grand, avec « Remplacer » et « Télécharger ».',
        ],
      },
    ],
    see: [
      ['PPS', 'Ton Pass Prévention Santé : jusqu’à quand il est valable, combien de jours il reste, son numéro en grand avec « Copier » (pour remplir une inscription), ton certificat à ouvrir ou télécharger, et les courses inscrites qui tombent après la fin.'],
      ['Pièce d’identité', 'Type (carte d’identité, passeport, titre de séjour, permis), numéro à copier, nom, prénoms, date de fin, photos du recto et du verso.'],
      ['Licence', 'Fédération, club, numéro à copier, date de fin et une photo. Une licence remplace souvent le PPS.'],
      ['Personne à prévenir', 'Nom, lien et téléphone (« Appeler » d’un toucher), une deuxième personne, et des informations de santé facultatives (groupe sanguin, allergies, traitement) utiles aux secours.'],
      ['Factures de matériel', 'Les factures et tickets ajoutés à tes chaussures, montres et autres objets, le plus récent d’abord : utile pour une garantie ou un échange. Touche une ligne pour la voir, la télécharger ou la supprimer. On les ajoute depuis l’objet, dans Matériel (PDF, PNG, JPEG ou WebP, 8 Mo au plus).'],
      ['Options', 'Sur chaque carte, un seul menu réunit les actions : modifier, ajouter ou remplacer une photo, télécharger, retirer.'],
    ],
    settings: [
      ['Ajouter le PPS', 'Date de délivrance et numéro (facultatif). Il vaut un an à compter de sa délivrance (règle de la FFA depuis le 15 janvier 2026) et doit être valable le jour de la course. Ajouter un PPS ou « J’ai mon nouveau PPS » ajoute 5 € à Budget, dans Courses ; corriger la date déplace la dépense sans en créer une autre. Notification « PPS » un mois puis une semaine avant la fin, à l’expiration, et quand une course approche après la fin.'],
      ['Certificat PPS', 'Un PDF ou une photo (PNG, JPEG, WebP, 8 Mo au plus), gardé dans OpenCoach et dans ses sauvegardes. Touche-le pour l’ouvrir ; « Options » pour le télécharger ou le remplacer. Déjà ouvert une fois, il reste lisible sans réseau. Retirer le PPS retire aussi son certificat.'],
      ['Notification « Mes documents »', 'Un mois puis une semaine avant la fin de ta pièce d’identité ou de ta licence, puis à l’expiration. Dans Réglages → Notifications.'],
    ],
    tips: [
      'Les délais pour refaire une pièce d’identité peuvent être de plusieurs semaines : le rappel d’un mois sert à anticiper.',
      'Tout reste dans OpenCoach : rien n’est envoyé à un site extérieur.',
    ],
    related: ['sport', 'races', 'budget'],
  },
  {
    id: 'sport',
    label: 'Profil sportif',
    description: 'VMA, zones cardiaques, jours, volume et niveau.',
    group: profile,
    icon: HeartPulse,
    path: '/profile/sport',
    intro: 'La page la plus importante à bien remplir : toutes tes allures, tes zones et tes semaines en dépendent.',
    see: [
      ['Tes repères', 'Ta VMA en grand, puis les quatre allures de travail qu’elle donne (endurance, seuil 1, seuil, VMA) avec leur part de VMA et ta FC de seuil, puis FC max et FC repos.'],
      ['Tes zones cardiaques', 'Une barre de Z1 à Z5 avec tes seuils SV1 et SV2 posés dessus, puis les bpm de chaque zone.'],
      ['Ta semaine type', 'Séances, temps et distance moyens, tes jours disponibles, route ou trail, ton niveau et ta tolérance à la fatigue.'],
      ['Ton corps', 'Taille et poids.'],
    ],
    settings: [
      ['Taille et poids', 'Le poids sert aux portions des repas d’avant-course.'],
      ['Valeurs estimées', 'Le premier réglage estime FC max (208 − 0,7 × âge, à 10 bpm près), seuil (90 % de la FC max, ou 85 % de la réserve si ta FC de repos est connue) et zones, et la VMA d’après un temps de course. Ta montre et les tests de terrain les affinent ensuite.'],
      ['VMA', 'En km/h, virgule acceptée. Elle fixe tes allures. Elle sert aussi à estimer tes temps de course tant que tu as peu d’efforts comparables.'],
      ['FC max et FC repos', 'Tes vraies valeurs, si possible mesurées, plutôt qu’une formule.'],
      ['SV1 et SV2', 'Tes deux seuils. Si SV1 est vide, OpenCoach l’estime.'],
      ['Zones cardiaques', 'La limite haute de chaque zone, de Z1 à Z5.'],
      ['Séances, temps et distance', 'Ta semaine habituelle, le temps en heures (5,5 pour 5 h 30). Le volume est une moyenne, pas un maximum : pour progresser, certaines semaines le dépassent.'],
      ['Jours disponibles', 'Le coach ne place des séances que ces jours-là.'],
      ['Disciplines', 'Route, trail, ou les deux.'],
      ['Ton niveau', 'Débutant (moins de 2 h de course par semaine), Intermédiaire (2 à 5 h), Avancé (5 à 8 h) ou Expert (plus de 8 h). Il sert de point de départ au coach tant qu’il ne te connaît pas encore, environ six semaines : nombre de séances dures, longueur des premières séances de seuil et de VMA, difficulté du renfo. Ensuite, ce sont tes séances faites qui décident ; un débutant garde une seule séance dure par semaine tant qu’il reste à ce niveau.'],
      ['Ta tolérance à la fatigue', 'Prudent : une semaine allégée toutes les 3 semaines et une alerte plus tôt. Normal : toutes les 3 à 4 semaines. Endurci : toutes les 4 semaines et une alerte plus tard. Les limites contre les blessures ne changent pas. Si tu hésites, garde Normal.'],
      ['Propositions du coach', 'Quand tes semaines le montrent, le coach te propose un autre niveau (temps de course, régularité, séances rapides tenues) ou une autre tolérance (ressenti, VFC et FC de repos pendant tes semaines de charge). La carte arrive sur Aujourd’hui et ici ; rien ne change sans ton accord, et un refus est respecté deux mois.'],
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
    intro: 'Ta ville sert à la météo, au briefing du matin et aux alertes, sauf si ton domicile est renseigné dans le Profil perso : c’est alors lui qui compte.',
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
    id: 'appearance',
    label: 'Apparence',
    description: 'Thème clair, sombre ou automatique.',
    group: settings,
    icon: SunMoon,
    path: '/settings?section=appearance',
    intro: 'Choisis l’allure de l’application sur cet appareil.',
    settings: [
      ['Clair', 'Toujours en clair.'],
      ['Sombre', 'Toujours en sombre.'],
      ['Automatique', 'Comme le téléphone : en sombre le soir s’il le fait.'],
    ],
    tips: ['Le choix est gardé sur cet appareil seulement. Le même réglage est aussi dans le panneau du profil.'],
    related: ['profile'],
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
      ['Afficher mes passages', 'Ta carte de chaleur : toutes tes sorties en orange, sur les cartes de la page Navigation.'],
      ['Afficher les traces OSM', 'Les traces GPS publiques d’OpenStreetMap, en bleu-violet, sur les cartes de la page Navigation.'],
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
          'Attends 15 minutes, ou touche « Synchro » dans la page Forme : OpenCoach interroge tous tes comptes reliés.',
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
    intro: 'Pour une montre d’une autre marque (Garmin, Suunto, Polar…) : tes sorties avec leur trace GPS, tes nuits et ta récupération arrivent par Intervals.icu, et tes séances repartent vers ta montre par le même chemin. Avec COROS seul, tu peux t’en passer.',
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
      'Les boutons ne nomment aucun service : « Synchro » et « Envoyer sur ta montre » passent par COROS ou par Intervals.icu selon ce qui est relié.',
      'Restent propres à COROS : prédictions de temps, niveau de course, records de la montre, FC de récupération et envoi des parcours.',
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
    id: 'coachia',
    label: 'CoachIA',
    description: 'Discuter avec une IA qui connaît ton entraînement.',
    group: settings,
    icon: MessageCircle,
    path: '/settings?section=coachia',
    intro: 'CoachIA est une discussion facultative avec Claude, l’IA d’Anthropic, branchée sur ton propre compte. Il connaît ton profil, ta forme, tes séances, tes sorties et tes courses, explique et conseille. Ton plan reste celui du coach d’OpenCoach.',
    see: [
      ['Bouton « CoachIA »', 'Sur ordinateur, « CoachIA » en bas du menu, juste au-dessus de « Rechercher » ; sur téléphone, la bulle en haut, à côté de ta photo. Il ouvre la discussion dans un panneau.'],
      ['Page ouverte', 'Depuis une séance, une sortie ou une course, CoachIA sait de laquelle tu parles.'],
      ['« Demander à CoachIA »', 'Sous le débrief d’une séance, l’analyse d’une sortie, les conseils d’une séance à venir, le bilan de la semaine et sur la page d’une course : la question est déjà posée. Une séance, une sortie ou une course garde sa discussion : la rouvrir la reprend là où tu l’as laissée, et une question déjà posée n’est pas renvoyée.'],
      ['Mémoire', 'Demande-lui de retenir quelque chose (« retiens que mon genou coince en descente ») : une carte « Retenir » s’affiche. Les notes validées lui sont rappelées à chaque conversation. Tu les relis, ajoutes ou effaces dans Réglages → CoachIA.'],
      ['Ce que CoachIA voit', 'Sur une séance ou une sortie, il lit ce que tu vois : la consigne, le débrief du coach, chaque étape face au programme et les tours de ta montre (durée, allure, cœur moyen et maximal).'],
      ['Mes conversations', 'Reprends ou efface une ancienne conversation. Chacune prend un titre qui résume son sujet ; le champ en haut cherche un mot dans les titres et tous les messages.'],
      ['Cartes de proposition', 'CoachIA peut proposer de déplacer, inverser, annuler ou remplacer une séance, d’associer un de tes parcours à une séance de course dehors (ou de le retirer), de noter ton ressenti du jour d’après ce que tu lui dis, et de créer, modifier ou supprimer un rappel à la date que tu lui donnes. « Appliquer » fait le changement, « Non merci » ne change rien.'],
    ],
    guides: [
      {
        title: 'Brancher ton abonnement Claude',
        steps: [
          'Dans Réglages → CoachIA, choisis « Abonnement Claude », puis touche « Me connecter à Claude ».',
          'Touche « Ouvrir la connexion Claude » et connecte-toi à ton compte Claude.',
          'Copie le code que Claude affiche, colle-le dans OpenCoach et touche « Valider ». Le lien reste valable 10 minutes. Le navigateur ne peut pas remplir ce champ tout seul : touche-le, puis colle le code.',
          'Touche « Options » → « Tester la connexion » pour vérifier.',
        ],
      },
      {
        title: 'Autre méthode : coller un jeton',
        steps: [
          'Sur un ordinateur où Claude Code est installé, lance « claude setup-token » et connecte-toi.',
          'Colle le jeton affiché (il commence par sk-ant-oat) dans « Ou colle un jeton d’abonnement », puis « Enregistrer ».',
        ],
      },
      {
        title: 'Brancher une clé API',
        steps: [
          'Crée une clé dans la console Anthropic, rubrique « API keys ».',
          'Dans Réglages → CoachIA, choisis « Clé API Anthropic », colle la clé, puis « Enregistrer » et « Options » → « Tester la connexion ».',
        ],
      },
    ],
    settings: [
      ['Mode', 'Abonnement Claude (dans tes limites d’usage) ou clé API (payée à l’usage).'],
      ['Modèle', 'Opus, le plus fin ; Sonnet, rapide ; Haiku, le plus léger.'],
      ['Ton du coach', 'Équilibré, Bienveillant, Exigeant (coach sévère), Motivant, Direct ou Pédagogue. Seule la façon de dire change : les conseils et la prudence restent les mêmes. Aussi changeable dans la discussion, sous le champ de message.'],
      ['Propositions d’actions', 'Permet à CoachIA de proposer en cartes des changements de séance, un parcours, ton ressenti du jour et tes rappels. Coupé, il explique seulement comment faire.'],
      ['Ce que CoachIA retient', 'Tes notes : effaçables une par une, 30 au plus. Rien n’est retenu sans ton accord.'],
      ['Options', '« Tester la connexion » pose une petite question à ton compte IA ; « Débrancher » efface ton jeton ou ta clé du serveur, tes conversations restent.'],
      ['Effacer mes conversations', 'Efface toutes tes conversations pour de bon.'],
    ],
    tips: [
      'CoachIA n’existe que si le serveur a été installé avec l’option --ia. Sans compte branché, le bouton t’amène ici.',
      'Chaque athlète branche son propre compte, s’il le veut. Ton jeton est chiffré et jamais réaffiché.',
      'CoachIA ne change rien tout seul et ne touche jamais au code, aux réglages ni aux comptes.',
      'Ses propositions viennent des choix que le coach d’OpenCoach autorise déjà pour tes séances des 7 prochains jours, avec les mêmes avertissements que le menu « Options ». Une séance déjà envoyée à COROS y est mise à jour, comme d’habitude.',
      'Il ne propose que tes parcours déjà enregistrés dans Navigation. Pour le ressenti, il ne garde que ce que tu lui as dit : tes zones de douleur et ta note écrite restent telles quelles, elles se notent dans la page Ressenti.',
      'Tes conversations sont gardées sur le serveur et dans ses sauvegardes.',
    ],
    related: ['coach'],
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
      ['E-mail en secours', 'Si aucun de tes appareils ne reçoit les notifications (appli pas installée, notifications refusées), les messages importants arrivent par e-mail : séance de demain, programme de la semaine, veille de course, rappels, documents, réponses de l’admin. Proposé seulement si l’instance sait envoyer des e-mails ; activé par défaut.'],
      ['Briefing du matin', 'Forme, séance et météo, entre 8 h et 10 h.'],
      ['Séance de demain', 'La veille à 20 h, sauf le dimanche.'],
      ['Sortie à associer', 'Quand une nouvelle sortie peut correspondre à une séance. Une sortie encore en cours attend d’être finie : le message part avec sa vraie distance.'],
      ['Rappel du ressenti', 'Le matin, seulement si la nuit a été mauvaise et la séance exigeante.'],
      ['Ressenti oublié à midi', 'Si tu n’as encore rien noté.'],
      ['Programme de la semaine', 'Le dimanche soir.'],
      ['Bilan du mois', 'En tout début de mois.'],
      ['Souvenir de l’année', 'Ton année par e-mail et en notification, le 31 décembre au soir.'],
      ['Anniversaire et fêtes', 'Un petit mot le jour de ton anniversaire, à partir de 9 h, si ta date de naissance est dans ton profil perso. Aussi à Noël et au Nouvel An : des vœux avec une phrase pour ne pas trop abuser de la table, qui change chaque année, et la sortie facile proposée en option.'],
      ['Produits bientôt périmés', '30 jours avant la date, puis une fois périmés.'],
      ['Problèmes de synchronisation', 'Quand COROS ou Intervals.icu ne répond plus.'],
      ['Alertes météo', 'Neige, orage, vent… un seul message par jour.'],
    ],
    tips: [
      'Messages du jour (briefing du matin, rappels du ressenti, séance de demain, alertes météo ou de synchro) : le nouveau remplace l’ancien sur ton écran au lieu de s’empiler. Les rappels datés restent chacun à part.',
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
          'Touche « Créer mon lien d’agenda », puis « ⋯ » → « Google Agenda » depuis un navigateur.',
          'Autre méthode, sur ordinateur : « ⋯ » → « Copier le lien », puis colle-le dans Google Agenda → Autres agendas → À partir de l’URL.',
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
