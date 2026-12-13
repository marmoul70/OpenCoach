import { Database, ListChecks, Mail, ScrollText, Users } from 'lucide-react'

import type { HelpTopic } from '../types'


const shared = { group: 'Administration', adminOnly: true }

export const ADMIN_TOPICS: HelpTopic[] = [
  {
    ...shared,
    id: 'admin-accounts',
    label: 'Comptes',
    description: 'Créer et gérer les comptes.',
    icon: Users,
    path: '/admin?section=accounts',
    intro: 'Chaque personne a son compte, son profil, son plan et ses données. Seul un administrateur peut en créer.',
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
        steps: ['Touche « Nouveau PIN » sur son compte, saisis 6 chiffres et transmets-les de vive voix.'],
      },
    ],
    see: [
      ['Désactiver', 'Bloque l’accès et garde les données. Réversible.'],
      ['Supprimer', 'Efface le compte et toutes ses données. Irréversible.'],
      ['Nommer admin', 'Donne accès à toute l’administration, y compris aux sauvegardes qui contiennent les données de tout le monde.'],
    ],
    tips: ['Tu ne peux pas retirer ton propre droit d’administrateur : il en reste toujours un.'],
    related: ['admin-mail', 'start'],
  },
  {
    ...shared,
    id: 'admin-mail',
    label: 'E-mail',
    description: 'Le serveur qui envoie les e-mails.',
    icon: Mail,
    path: '/admin?section=mail',
    intro: 'Facultatif. Sert à envoyer l’e-mail de bienvenue d’un nouveau compte.',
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
    id: 'admin-tasks',
    label: 'Tâches',
    description: 'Ce qu’OpenCoach fait tout seul.',
    icon: ListChecks,
    path: '/admin?section=tasks',
    intro: 'La liste des actions automatiques, avec leur dernier et leur prochain passage.',
    see: [
      ['Synchronisation COROS et Intervals.icu', 'Toutes les 15 minutes.'],
      ['Données santé et briefing du matin', 'Entre 8 h et 10 h.'],
      ['Rappel de la séance du lendemain', 'À 20 h, du lundi au samedi. Envoie aussi la séance à COROS.'],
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
        title: 'Restaurer',
        steps: [
          'Choisis une sauvegarde de la liste, ou « Importer » pour un fichier ZIP.',
          'Touche « Restaurer » et confirme. Les données actuelles sont remplacées, pour tous les comptes.',
          'Une sauvegarde de sécurité est créée juste avant.',
        ],
      },
    ],
    settings: [
      ['Copie vers un dossier externe', 'Copie chaque sauvegarde de nuit vers un NAS, une fois le dossier configuré sur le serveur.'],
    ],
    tips: ['Le fichier contient les données de tous les comptes : garde-le en lieu sûr.'],
    related: ['admin-tasks'],
  },
]
