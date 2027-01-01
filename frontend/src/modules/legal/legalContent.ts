/**
 * Textes de la confidentialité et des conditions d'utilisation.
 *
 * Écrits pour une instance auto-hébergée : le responsable est la personne qui
 * administre ce serveur (nom et contact réglés dans Administration →
 * Confidentialité). Toute modification de fond doit augmenter `TERMS_VERSION`
 * côté serveur (`services/legal.py`) : chaque athlète les acceptera de nouveau.
 */

export interface LegalInfo {
  controller_name: string
  contact_email: string
  version: number
  updated_on: string
}

export interface LegalSection {
  title: string
  paragraphs?: string[]
  items?: string[]
}

const who = (info: LegalInfo) => info.controller_name.trim() || 'l’administrateur de ce serveur'
const contact = (info: LegalInfo) => info.contact_email.trim() || 'l’administrateur qui t’a invité'

export function privacySections(info: LegalInfo): LegalSection[] {
  return [
    {
      title: 'Qui s’occupe de tes données',
      paragraphs: [
        `OpenCoach est un logiciel libre que chacun installe sur son propre serveur. Sur ce serveur, le responsable de tes données est ${who(info)}. Pour toute question ou demande : ${contact(info)}.`,
        'Il n’y a ni publicité, ni revente, ni pistage : aucun cookie à part celui qui garde ta session ouverte.',
      ],
    },
    {
      title: 'Ce qui est enregistré',
      items: [
        'Ton compte : prénom, nom, adresse e-mail, identifiant et code PIN (gardé sous forme d’empreinte, jamais en clair).',
        'Ton profil : date de naissance, sexe, poids, taille, fréquences cardiaques, VMA, jours d’entraînement.',
        'Des données de santé : fréquence cardiaque, variabilité cardiaque, sommeil, récupération, ressenti du jour, gênes et douleurs, maladie, arrêts et reprises.',
        'Tes sorties, avec leur trace GPS, et ton programme d’entraînement.',
        'Si tu les ajoutes : ton domicile, ton matériel, tes produits, ton budget, tes parcours, tes rappels, tes documents (pièce d’identité, licence, PPS, personne à prévenir) et tes conversations avec CoachIA.',
      ],
    },
    {
      title: 'Pourquoi',
      paragraphs: [
        'Uniquement pour te proposer un programme d’entraînement, suivre ta forme et t’aider à préparer tes courses. Le coach applique des règles fixes : ce n’est pas un avis médical.',
        'Tes données de santé ne sont traitées qu’avec ton accord explicite, donné à la création du compte. Tu peux le retirer à tout moment en supprimant ton compte.',
      ],
    },
    {
      title: 'Où elles sont gardées',
      paragraphs: [
        'Sur ce serveur. Les secrets (accès aux services reliés) et tes documents sont chiffrés. Une sauvegarde est faite chaque nuit ; elle peut être copiée, chiffrée, sur un stockage du responsable.',
        'Le responsable du serveur peut techniquement accéder aux données, notamment par les sauvegardes. Il s’engage à ne pas les utiliser et à n’y accéder que pour faire fonctionner, sauvegarder ou réparer le service.',
        'Ce serveur est personnel, sans garantie : tu y mets tes données en connaissance de cause (voir les conditions d’utilisation).',
      ],
    },
    {
      title: 'Ce qui part ailleurs',
      paragraphs: ['Seulement ce qui est nécessaire, et seulement si tu utilises la fonction :'],
      items: [
        'COROS et Intervals.icu, si tu les relies : tes sorties et mesures en viennent, tes séances et parcours y partent.',
        'Open-Meteo (météo), la Géoplateforme de l’IGN (recherche d’adresse et altitudes), BRouter (calcul des chemins), OpenStreetMap et l’IGN (fonds de carte), Overpass (routes et chemins d’OpenStreetMap autour d’un point, pour « Trouver une pente ») : des coordonnées ou le texte tapé, jamais ton nom.',
        'Open Food Facts (produits de course), UPCitemdb et Open Products Facts (matériel) : le seul code-barres scanné.',
        'CoachIA, s’il est installé et si tu y branches ton compte Claude : un résumé de ta situation et tes messages partent chez Anthropic, avec ton propre compte.',
        'Les notifications passent par le service de ton téléphone ou de ton navigateur (Apple, Google, Mozilla), leur contenu est chiffré.',
        'Les e-mails passent par le serveur d’e-mails choisi par le responsable.',
      ],
    },
    {
      title: 'Combien de temps',
      items: [
        'Tant que ton compte existe.',
        'Quand tu le supprimes, tout est effacé tout de suite. Les sauvegardes en gardent une copie quelques jours (7 jours sur ce serveur, plus selon les copies externes réglées par le responsable), puis elle disparaît.',
        'Le journal des problèmes du serveur garde 60 jours au plus, sans valeurs ni adresses e-mail.',
      ],
    },
    {
      title: 'Tes droits',
      items: [
        'Accès et portabilité : Profil → « Tes données » → « Télécharger » te donne tout, dans une archive.',
        'Rectification : chaque information se modifie dans l’application.',
        'Effacement et retrait du consentement : Profil → « Tes données » → « Supprimer ».',
        `Pour toute autre demande : ${contact(info)}. Tu peux aussi saisir la CNIL (cnil.fr).`,
      ],
    },
  ]
}

export function termsSections(info: LegalInfo): LegalSection[] {
  return [
    {
      title: 'Le service',
      paragraphs: [
        `Ce serveur OpenCoach est mis à ta disposition par ${who(info)}, gratuitement et sans garantie : il peut être interrompu, modifié ou arrêté. En cas d’arrêt prévu, tu seras prévenu au moins 30 jours avant, le temps de télécharger tes données.`,
      ],
    },
    {
      title: 'Pas un avis médical',
      paragraphs: [
        'OpenCoach propose des séances selon des règles fixes. Il ne remplace ni un médecin, ni un entraîneur diplômé. Avant de reprendre le sport, en cas de douleur, de malaise ou de doute, consulte un médecin. Tu restes seul juge de ce que tu fais.',
      ],
    },
    {
      title: 'Ton compte',
      items: [
        'Il est personnel : ne partage pas ton code PIN.',
        'N’y mets que tes propres données, ou celles que la personne concernée t’a autorisé à mettre (personne à prévenir).',
        'Un usage qui gêne le service ou les autres athlètes (envois en masse, tentative d’accès aux données d’autrui) peut entraîner la suspension ou la suppression du compte.',
      ],
    },
    {
      title: 'Services reliés',
      paragraphs: [
        'COROS, Intervals.icu, Claude (CoachIA) et les autres services gardent leurs propres conditions. Tu les relies et les débranches toi-même.',
      ],
    },
    {
      title: 'Tes données, en connaissance de cause',
      paragraphs: [
        `Ce serveur est un serveur personnel, administré bénévolement par ${who(info)}, sans hébergeur professionnel ni garantie. En y mettant tes données, tu acceptes qu’elles soient gardées dans ces conditions.`,
      ],
      items: [
        'Le responsable prend des mesures de sécurité raisonnables (code PIN haché, documents et secrets chiffrés, sauvegardes chiffrées et vérifiées, comptes séparés), mais aucun système n’est sûr à 100 %.',
        'Dans toute la mesure permise par la loi, il ne peut être tenu pour responsable d’une perte, d’une altération, d’un vol ou d’un accès non autorisé à tes données, ni d’une indisponibilité du service.',
        'Garde toi-même une copie de ce qui compte pour toi : Profil → « Tes données » → « Télécharger ».',
        'N’y mets pas ce que tu ne voudrais pas risquer : les documents (pièce d’identité, licence…) sont facultatifs.',
      ],
    },
    {
      title: 'L’engagement du responsable',
      items: [
        'Ne pas utiliser tes données, ni les consulter, ni les vendre, ni les transmettre à qui que ce soit.',
        'N’y accéder que si c’est nécessaire pour faire fonctionner, sauvegarder ou réparer le service.',
        'Te prévenir sans tarder s’il apprend une fuite qui te concerne, et la déclarer à la CNIL quand la loi l’exige.',
        'Effacer tes données quand tu supprimes ton compte, et te prévenir au moins 30 jours avant un arrêt du service.',
      ],
    },
    {
      title: 'Responsabilité',
      paragraphs: [
        'Le responsable ne peut pas non plus être tenu pour responsable des suites d’un entraînement. Ces conditions sont régies par le droit français ; si une clause était jugée sans effet, les autres restent valables.',
      ],
    },
  ]
}
