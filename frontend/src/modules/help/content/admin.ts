import { Database, Globe, HeartPulse, LayoutDashboard, ListChecks, Mail, MailPlus, MessagesSquare, Radar, Scale, ScrollText, Users } from 'lucide-react'

import type { HelpTopic } from '../types'


const shared = { group: 'Administration', adminOnly: true }

export const ADMIN_TOPICS: HelpTopic[] = [
  {
    ...shared,
    id: 'admin-overview',
    label: 'Vue d’ensemble',
    description: 'Le serveur, ce qui attend une action et les athlètes.',
    icon: LayoutDashboard,
    path: '/admin?section=overview',
    intro: 'La première rubrique de l’Administration : tout ce qu’il faut regarder en un coup d’œil. Chaque élément ouvre la rubrique où agir.',
    see: [
      ['Le serveur', 'Son état en une phrase, la version en service et le disque, la mémoire et le processeur. « Détail » ouvre Santé du serveur.'],
      ['À traiter', 'Messages à lire, demandes d’invitation, problèmes du journal et contrôles à vérifier. « Rien » quand tout est à jour.'],
      ['Pastilles', 'Messages, invitations et problèmes du journal en attente s’affichent aussi sur ta photo et sur « Administration » dans le panneau du profil : tu les vois sans ouvrir l’Administration.'],
      ['Les athlètes', 'Comptes actifs, venus cette semaine, montre reliée et jamais venus, puis la liste : dernière visite et montre reliée ou non. Une montre reliée qui ne se synchronise plus depuis 48 h passe en tête, en orange : l’athlète doit sans doute la relier de nouveau.'],
      ['Pastilles du menu', 'À côté de Messages, Invitations et Journal, le nombre de choses qui attendent.'],
    ],
    tips: [
      'Rien de personnel n’est affiché : ni marque ni modèle de montre, ni donnée d’entraînement. La dernière visite est notée une fois par jour.',
    ],
    related: ['admin-accounts', 'admin-messages', 'admin-health'],
  },
  {
    ...shared,
    id: 'admin-accounts',
    label: 'Comptes',
    description: 'Créer et gérer les comptes.',
    icon: Users,
    path: '/admin?section=accounts',
    intro: 'Chaque personne a son compte, son profil, son plan et ses données. Un compte se crée sur invitation (rubrique Invitations), ou directement ici par un administrateur.',
    guides: [
      {
        title: 'Créer un compte',
        steps: [
          'Remplis le prénom, le nom, l’e-mail et un PIN provisoire à 6 chiffres.',
          'Touche « Créer le compte » et note l’identifiant affiché.',
          'Transmets l’identifiant et le PIN. La personne pourra changer son PIN dans son profil.',
          'Invite-la à lire « Bien démarrer » dans cette documentation.',
        ],
      },
      {
        title: 'Dépanner une personne qui a oublié son PIN',
        steps: ['Touche « ⋯ » sur son compte, puis « Nouveau PIN », saisis 6 chiffres et transmets-les de vive voix.'],
      },
    ],
    see: [
      ['Menu « ⋯ » d’un compte', 'Modifier, Nouveau PIN, Désactiver (bloque l’accès et garde les données, réversible), Nommer ou retirer admin, Supprimer.'],
      ['Supprimer', 'Efface le compte et toutes ses données. Irréversible.'],
      ['Nommer admin', 'Donne accès à toute l’administration, y compris aux sauvegardes qui contiennent les données de tout le monde.'],
    ],
    tips: ['Tu ne peux pas retirer ton propre droit d’administrateur : il en reste toujours un.'],
    related: ['admin-invitations', 'admin-mail', 'start'],
  },
  {
    ...shared,
    id: 'admin-invitations',
    label: 'Invitations',
    description: 'Demandes d’invitation et liens à envoyer.',
    icon: MailPlus,
    path: '/admin?section=invitations',
    intro: 'Les inscriptions se font sur invitation. Sur la page de connexion, « Demander une invitation » permet à quelqu’un de laisser son nom et son adresse : tu reçois une notification et la demande arrive ici.',
    guides: [
      {
        title: 'Répondre à une demande',
        steps: [
          'Touche la demande dans « Demandes en attente » pour lire son message.',
          'Touche « Envoyer l’invitation » : la personne reçoit un e-mail avec son lien. Ou « Refuser » : la demande est rangée, sans message.',
        ],
      },
      {
        title: 'Inviter quelqu’un toi-même',
        steps: [
          'Touche « Envoyer une invitation », saisis son adresse (prénom et nom facultatifs).',
          'Le lien part par e-mail si un serveur d’e-mails est réglé (en arrière-plan : tu es prévenu s’il ne part pas). Sinon, copie-le et envoie-le toi-même : il n’est affiché qu’une fois.',
        ],
      },
    ],
    see: [
      ['Lien d’invitation', 'Valable 7 jours, une seule fois, et seulement pour l’adresse invitée. La personne choisit son PIN et reçoit son identifiant.'],
      ['Invitations envoyées', 'En attente, Compte créé, Expirée ou Retirée. Touche une invitation pour la retirer ou renvoyer un nouveau lien (l’ancien ne marche plus).'],
    ],
    tips: [
      'Le type de notification « Demandes d’invitation » se coupe dans Réglages → Notifications.',
      'Une demande faite avec une adresse qui a déjà un compte est ignorée, sans le dire à la personne.',
    ],
    related: ['admin-accounts', 'admin-mail'],
  },
  {
    ...shared,
    id: 'admin-messages',
    label: 'Messages',
    description: 'Problèmes et idées envoyés par les athlètes.',
    icon: MessagesSquare,
    path: '/admin?section=messages',
    intro: 'Les athlètes t’écrivent depuis le panneau de leur photo, « Signaler un problème ou une idée ». Tu reçois une notification et le message arrive ici, avec la page où ils étaient et la version d’OpenCoach.',
    guides: [
      {
        title: 'Répondre à un message',
        steps: [
          'Touche le message : il s’ouvre et passe en « lu ».',
          'Écris ta réponse et touche « Envoyer la réponse » : l’athlète la reçoit en notification et la retrouve sous « Tes messages ».',
        ],
      },
    ],
    see: [
      ['Filtres', 'Tous, Non lus, Problèmes ou Idées. « Nouveau » signale un message pas encore ouvert, « Répondu » un message auquel tu as répondu.'],
      ['Options du message', 'Marquer comme non lu, pour y revenir plus tard, ou supprimer le message (il disparaît aussi du panneau de l’athlète).'],
    ],
    tips: [
      'Le type de notification « Messages des athlètes » se coupe dans Réglages → Notifications.',
      'Un problème technique est souvent déjà noté dans Journal, à la même heure.',
    ],
    related: ['admin-journal', 'admin-accounts'],
  },
  {
    ...shared,
    id: 'admin-legal',
    label: 'Confidentialité',
    description: 'Responsable des données, textes publics et registre.',
    icon: Scale,
    path: '/admin?section=legal',
    intro: 'OpenCoach a deux pages publiques, lisibles sans compte : Confidentialité et Conditions d’utilisation. Chaque athlète les accepte à la création de son compte, avec son accord explicite pour ses données de santé. Ici, tu indiques qui est responsable des données de ce serveur.',
    guides: [
      {
        title: 'Avant d’accueillir d’autres athlètes',
        steps: [
          'Renseigne ton nom (ou celui de l’association) et une adresse de contact, puis touche « Enregistrer » : ils apparaissent dans les deux pages.',
          'Relis les deux pages avec les boutons « Confidentialité » et « Conditions d’utilisation ».',
          'Touche « Télécharger » sous « Registre des traitements », complète les passages entre crochets et garde-le.',
        ],
      },
    ],
    see: [
      ['Responsable des données', 'Nom et e-mail affichés dans les pages publiques ; sans eux, elles disent « l’administrateur de ce serveur ».'],
      ['Les textes', 'Leur version ; un compte qui ne les a pas encore acceptés (créé avant, ou depuis Comptes) les accepte à sa prochaine ouverture.'],
      ['Registre des traitements', 'Le registre demandé par le RGPD, prérempli pour OpenCoach.'],
    ],
    tips: [
      'Héberger les données de santé d’autres personnes peut relever de l’hébergement de données de santé (HDS) : fais relire les textes par un juriste avant d’ouvrir au public.',
      'Les liens vers les deux pages sont aussi en bas de l’écran de connexion.',
      'Les conditions disent que le serveur est personnel et sans garantie : chaque athlète y met ses données en connaissance de cause, et tu t’engages à ne pas les utiliser. Une clause ne couvre pas une faute lourde : garde le serveur à jour et sauvegardé.',
    ],
    related: ['admin-accounts', 'admin-invitations'],
  },
  {
    ...shared,
    id: 'admin-mail',
    label: 'E-mail',
    description: 'Le serveur qui envoie les e-mails.',
    icon: Mail,
    path: '/admin?section=mail',
    intro: 'Facultatif. Sert à envoyer les invitations et l’e-mail de bienvenue d’un nouveau compte.',
    guides: [
      {
        title: 'Configurer l’envoi',
        steps: [
          'Recopie les informations SMTP de ton fournisseur : serveur, sécurité, port, identifiant et mot de passe ou clé.',
          'Indique l’adresse et le nom d’expéditeur, puis touche « Enregistrer ».',
          'Envoie un e-mail de test. Rien reçu ? Regarde dans les indésirables.',
        ],
      },
    ],
    tips: [
      'Le port se choisit selon la sécurité : 587 pour STARTTLS, 465 pour SSL/TLS.',
      'Le mot de passe est chiffré et jamais réaffiché. Laisse le champ vide pour le garder.',
    ],
    related: ['admin-accounts'],
  },
  {
    ...shared,
    id: 'admin-health',
    label: 'Santé du serveur',
    description: 'Tout ce qui fait tourner OpenCoach, d’un coup d’œil.',
    icon: HeartPulse,
    path: '/admin?section=health',
    intro: 'Une seule page pour savoir si tout va bien : la machine, tes données et les services. Elle ne change rien, elle regarde.',
    see: [
      ['L’état général', 'En tête : « Tout fonctionne », ou ce qui est à surveiller (orange) et à régler (rouge).'],
      ['Disque, mémoire, processeur', 'Leur remplissage. Orange dès 85 %, rouge dès 95 %.'],
      ['Tes données', 'Taille de la base, dernière sauvegarde (attendue chaque nuit, « Vérifiée » quand elle a été relue sans erreur) et copie vers le NAS.'],
      ['Les services', 'Tâches automatiques, synchros des montres, erreurs du Journal, accès internet et calcul des parcours.'],
      ['Exercice de restauration', 'Chaque semaine, après la sauvegarde de la nuit, OpenCoach la restaure pour de vrai dans un dossier temporaire, la met à niveau comme une vraie restauration et relit toutes ses tables. En rouge, la sauvegarde ne se serait pas restaurée : une notification part aussi aux administrateurs.'],
      ['Code en service', 'La version figée qui tourne (dossier opencoach-prod) : chaque mise à jour en crée une nouvelle et garde les précédentes pour revenir en arrière. En orange, le serveur exécute encore le dossier de développement.'],
    ],
    tips: [
      'Une ligne en orange ou en rouge mène à la rubrique où la régler : touche-la.',
      'La page se revérifie seule chaque minute tant qu’elle est ouverte.',
      'Disque à surveiller ou presque plein, mémoire ou processeur saturés, accès internet coupé : les administrateurs reçoivent une notification « Santé du serveur », une fois par jour au plus (tout de suite si ça s’aggrave).',
      'Une synchro en retard alors que la montre a bien enregistré ? Regarde le Journal : il donne la raison.',
    ],
    related: ['admin-tasks', 'admin-journal', 'admin-backup'],
  },
  {
    ...shared,
    id: 'admin-tasks',
    label: 'Tâches',
    description: 'Ce qu’OpenCoach fait tout seul.',
    icon: ListChecks,
    path: '/admin?section=tasks',
    intro: 'La liste des actions automatiques, avec leur dernier et leur prochain passage.',
    see: [
      ['Synchronisation COROS et Intervals.icu', 'Toutes les 15 minutes.'],
      ['Données santé et briefing du matin', 'Entre 8 h et 10 h.'],
      ['Rappel de la séance du lendemain', 'À 20 h, du lundi au samedi. Envoie aussi la séance à COROS et à Intervals.icu (le dimanche, c’est le débrief qui envoie celle du lundi), puis relit le calendrier COROS des 7 prochains jours pour signaler un écart à l’athlète.'],
      ['Débrief et programme du dimanche', 'Le dimanche, de 20 h à 22 h au plus tard.'],
      ['Sauvegarde de la nuit', 'Vers 3 h 30.'],
    ],
    tips: ['Une tâche en erreur ? Ouvre le Journal pour en connaître la raison.'],
    related: ['admin-journal', 'admin-backup'],
  },
  {
    ...shared,
    id: 'admin-journal',
    label: 'Journal',
    description: 'Les problèmes rencontrés.',
    icon: ScrollText,
    path: '/admin?section=journal',
    intro: 'Les erreurs du serveur, des tâches et de l’interface, regroupées. Tu n’as rien à surveiller : une notification te prévient des nouvelles.',
    guides: [
      {
        title: 'Traiter un problème',
        steps: [
          'Lis le message. « 1 fois » et ancien : souvent un simple raté de réseau.',
          'Touche « Détail technique » pour en savoir plus.',
          'S’il revient, touche « Copier pour Claude » et colle le texte dans ta conversation.',
          'Une fois réglé, touche « Marquer traité ».',
        ],
      },
    ],
    tips: [
      'Un problème traité qui revient repasse dans « À traiter ».',
      'Mots de passe, clés et e-mails sont masqués. Tout est effacé après 60 jours sans nouvelle apparition.',
    ],
    related: ['admin-tasks'],
  },
  {
    ...shared,
    id: 'admin-monitoring',
    label: 'Surveillance',
    description: 'Être prévenu si OpenCoach s’arrête.',
    icon: Radar,
    path: '/admin?section=monitoring',
    intro: 'Les alertes d’OpenCoach partent de la machine elle-même : si elle s’éteint, plus rien ne part. Un service externe attend des pulsations régulières d’OpenCoach et te prévient quand elles s’arrêtent.',
    guides: [
      {
        title: 'Brancher la surveillance',
        steps: [
          'Crée un compte gratuit chez un service de surveillance par pulsation (healthchecks.io, ou Uptime Kuma hébergé ailleurs que sur cette machine).',
          'Crée un contrôle « serveur » (période 15 min, marge 30 min) et un contrôle « sauvegarde » (période 1 jour, marge 2 h), et choisis comment être prévenu.',
          'Colle leurs adresses de pulsation dans Administration → Surveillance, touche « Enregistrer », puis « Tester » dans le menu de chaque pulsation.',
        ],
      },
    ],
    see: [
      ['Pulsation du serveur', 'Toutes les 15 minutes, seulement si le serveur répond et lit sa base : machine éteinte, disque plein, serveur planté ou tâches arrêtées l’interrompent.'],
      ['Pulsation de la sauvegarde', 'Après chaque sauvegarde de la nuit réussie et relue sans erreur.'],
    ],
    tips: [
      'Les adresses contiennent un identifiant secret : elles sont chiffrées et affichées seulement en partie.',
      'Santé du serveur affiche « Surveillance externe » en orange tant qu’aucune pulsation n’est réglée.',
      'Tu peux aussi faire surveiller l’adresse publique d’OpenCoach par le même service.',
    ],
    related: ['admin-health', 'admin-backup'],
  },
  {
    ...shared,
    id: 'admin-backup',
    label: 'Sauvegardes',
    description: 'Protéger et restaurer les données.',
    icon: Database,
    path: '/admin?section=backup',
    intro: 'Une sauvegarde est faite chaque nuit et gardée 7 jours sur le serveur.',
    guides: [
      {
        title: 'Garder une copie ailleurs',
        steps: [
          'Touche « Sauvegarder » pour en créer une maintenant.',
          'Touche « Télécharger » et range le fichier ZIP sur un autre appareil. Fais-le de temps en temps : si le serveur tombe en panne, c’est cette copie qui te sauve.',
        ],
      },
      {
        title: 'Copier chaque nuit sur ton NAS',
        steps: [
          'Sur ton NAS, quel qu’il soit, choisis le dossier qui recevra les sauvegardes et active son partage réseau en SMB (parfois appelé « partage Windows » ou « Samba ») : sans lui, OpenCoach ne voit pas le dossier.',
          'Toujours sur le NAS, configure un utilisateur avec un mot de passe qui a le droit d’écrire dans ce partage. L’accès invité, sans mot de passe, ne marche pas.',
          'Note l’adresse IP du NAS et le nom du partage.',
          'Ici, dans « Copie vers le NAS », touche « Régler le NAS » puis choisis « Partage du NAS ».',
          'Remplis l’adresse, le nom du dossier partagé seul (par exemple « opencoach-backup », pas « Volume/Backup/opencoach-backup »), un sous-dossier si tu veux (créé s’il manque, laisse vide pour écrire directement dedans), l’utilisateur et le mot de passe, puis touche « Tester ».',
          'Si le test est bon, touche « Enregistrer », puis « Copier la dernière sauvegarde maintenant » pour vérifier.',
        ],
      },
      {
        title: 'Chiffrer les copies du NAS',
        steps: [
          'Dans « Copie vers le NAS », touche « Chiffrer les copies ».',
          'Choisis une phrase secrète de 12 caractères au moins, tape-la deux fois et note-la ailleurs que sur cette machine (gestionnaire de mots de passe, papier rangé).',
          'Les copies suivantes arrivent sur le NAS en « .zip.enc » : illisibles sans la phrase. Les sauvegardes de la VM restent en ZIP.',
          'Pour restaurer une copie chiffrée, envoie le fichier .zip.enc dans « Importer » ou sur le premier écran d’une nouvelle installation : la phrase secrète est demandée.',
        ],
      },
      {
        title: 'Restaurer',
        steps: [
          'Choisis une sauvegarde de la liste, ou « Importer » pour un fichier ZIP ou une copie chiffrée du NAS (.zip.enc, avec sa phrase secrète).',
          'Touche « Restaurer » et confirme. Les données actuelles sont remplacées, pour tous les comptes.',
          'Une sauvegarde de sécurité est créée juste avant.',
          'Une sauvegarde faite avec une version plus ancienne d’OpenCoach est mise à niveau pendant la restauration. Une sauvegarde d’une version plus récente est refusée : mets d’abord OpenCoach à jour.',
        ],
      },
    ],
    settings: [
      ['Copie vers le NAS', 'Partage réseau du NAS (OpenCoach y écrit lui-même, rien à installer sur la VM) ou dossier déjà monté sur la VM. Le mot de passe est chiffré et n’est jamais réaffiché : laisse-le vide pour le garder.'],
      ['Chiffrer les copies', 'Une sauvegarde contient les données de tous les comptes et la clé secrète d’OpenCoach. Chiffrée par ta phrase (AES-256), la copie du NAS ne se lit qu’avec elle. Sans la phrase, une copie chiffrée est perdue : personne ne peut l’ouvrir, pas même OpenCoach.'],
      ['Durée de conservation', 'Les archives OpenCoach plus anciennes sont effacées du NAS ; tes autres fichiers n’y sont jamais touchés.'],
      ['Copier chaque sauvegarde de nuit', 'Décoche pour couper la copie sans perdre le réglage.'],
    ],
    tips: [
      'Une fois par semaine, la sauvegarde est restaurée pour de vrai dans un dossier temporaire (« Exercice de restauration » dans Santé du serveur) : la base en service n’est jamais touchée.',
      'Chaque sauvegarde de nuit est relue juste après sa création, comme pour une restauration (archive, base, tables). Une sauvegarde qui ne se relit pas est effacée et signalée : notification et Santé du serveur en rouge.',
      'Le fichier contient les données de tous les comptes : garde-le en lieu sûr.',
      'Une copie qui échoue (NAS éteint, partage SMB coupé, mot de passe changé) ne bloque pas la sauvegarde : tu reçois une notification et la VM garde ses 7 jours.',
    ],
    related: ['admin-tasks'],
  },
  {
    ...shared,
    id: 'admin-tunnel',
    label: 'Accès internet',
    description: 'Rendre OpenCoach joignable hors de chez toi.',
    icon: Globe,
    path: '/admin?section=tunnel',
    intro: 'OpenCoach passe par un tunnel Cloudflare : ton domaine mène à la VM sans ouvrir de port sur ta box. Il se branche ici, avec son seul jeton.',
    guides: [
      {
        title: 'Brancher le tunnel',
        steps: [
          'Il te faut un compte Cloudflare (gratuit) et ton nom de domaine géré par Cloudflare.',
          'Sur le site de Cloudflare, ouvre Zero Trust → Réseaux → Tunnels et crée un tunnel « Cloudflared » (ou ouvre le tien et touche « Configurer »).',
          'Copie la commande d’installation affichée, sans la lancer : elle contient le jeton.',
          'Dans « Nom d’hôte public » (ou « Routes d’application publiées »), relie un sous-domaine au service HTTP localhost:80.',
          'Ici, colle la commande ou le jeton, puis touche « Essayer et enregistrer ».',
        ],
      },
      {
        title: 'Si le tunnel ne répond plus',
        steps: [
          'Chez toi, ouvre OpenCoach par l’adresse locale de la VM (http:// suivi de son adresse IP).',
          'Touche « Relancer ». Si Cloudflare refuse le jeton, recopie-le depuis le site de Cloudflare.',
        ],
      },
    ],
    settings: [
      ['Jeton du tunnel', 'Essayé à côté du tunnel en place (30 s au plus) et gardé seulement s’il se connecte : un jeton faux ne coupe jamais l’accès. Il n’est jamais réaffiché.'],
      ['Relancer', 'Redémarre le tunnel, par exemple après une coupure de réseau.'],
      ['Couper', 'Arrête le tunnel : OpenCoach n’est plus joignable que sur ton réseau local.'],
    ],
    tips: [
      'cloudflared s’installe avec la mise à jour d’OpenCoach, sans sudo.',
      'Un ancien tunnel installé avec sudo peut tourner à côté sans gêne ; une fois le nouveau connecté, la page donne la commande pour le retirer.',
    ],
    related: ['admin-backup'],
  },
]
