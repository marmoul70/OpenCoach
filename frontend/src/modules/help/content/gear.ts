import { Backpack, BellRing, Utensils, Wallet } from 'lucide-react'

import type { HelpTopic } from '../types'


const group = 'Équipement'

export const GEAR_TOPICS: HelpTopic[] = [
  {
    id: 'equipment',
    label: 'Matériel',
    description: 'Chaussures, vélos, montres et accessoires.',
    group,
    icon: Backpack,
    path: '/equipment',
    intro: 'Ce que tu possèdes. Le coach suit l’usure de tes chaussures et te dit quoi emporter pour chaque course.',
    guides: [
      {
        title: 'Ajouter du matériel',
        steps: [
          'Touche « Ajouter » (le « + » sur téléphone), à côté de la recherche.',
          'Choisis le type : Chaussures, Vélos, Montres ou Autre matériel.',
          'Remplis la marque et le modèle. Pour une paire : la catégorie (Route, Trail ou Mixte), les kilomètres déjà faits, le seuil d’alerte et la durée de vie (800 km si tu la laisses vide).',
          'Tu peux noter le prix et la date d’achat : la dépense part dans Budget. Touche « Ajouter ».',
        ],
      },
      {
        title: 'Scanner un article que tu viens d’acheter',
        steps: [
          'Touche « Ajouter », puis « Scanner le code-barres » et place le code de la boîte ou de l’étiquette dans le cadre. Tu peux aussi le prendre en photo ou taper ses chiffres.',
          'Si l’article est connu, le type, la marque, le modèle et la catégorie se remplissent. Vérifie-les : les fiches publiques sont parfois incomplètes, et la pointure n’est remplie que si elle est sûre.',
          'Article inconnu ? Remplis les champs : OpenCoach retient le code et les remplira tout seul à ton prochain achat du même article.',
        ],
      },
      {
        title: 'Garder une facture',
        steps: [
          'À l’ajout, touche « Photo ou PDF » sous « Facture ou preuve d’achat ».',
          'Plus tard : touche l’objet, puis « Ajouter » à côté de « Factures et preuves d’achat ». Tu peux en mettre plusieurs.',
          'Retrouve-les toutes dans Mes documents → « Factures de matériel », même si l’objet est supprimé.',
        ],
      },
      {
        title: 'Retrouver un objet',
        steps: [
          'Tape une marque, un modèle, une catégorie ou un mot de la note dans la recherche.',
          'Touche un usage (Chaussures, Porter, Emporter, Renfo, Montres, Vélos…) pour ne voir que lui. Le chiffre indique combien tu en as.',
          'Pendant une recherche, tes paires préférées apparaissent aussi dans la liste.',
        ],
      },
      {
        title: 'Modifier, préférer, ranger ou supprimer',
        steps: [
          'Touche un objet pour le modifier dans un panneau. Ses achats y sont aussi, avec l’étiquette de prix.',
          'Le bouton « … » au bout de la ligne propose : Modifier, Préférer (chaussures et vélos), Ranger ou Remettre en service, Supprimer.',
          'Pour revoir le matériel rangé, touche « Matériel rangé » en bas de la page.',
        ],
      },
    ],
    see: [
      ['Tes chaussures', 'En haut, tes deux paires préférées : kilomètres, usure et ce qu’il leur reste. Tes autres paires sont dans « Chaussures », plus bas.'],
      ['Prochaine course', 'Le matériel conseillé pour ta prochaine course que tu as déjà, et ce qui manque, souvent obligatoire d’abord. Touche « Voir le matériel de la course » pour le détail.'],
      ['Groupes par usage', 'Porter (vêtements), Emporter (sac, flasques, lampe…), Renfo (élastique, haltères, kettlebell, barre de traction, abonnement à la salle, tapis), Montres, Vélos, Autre : rangés d’après la catégorie de chaque objet, avec son icône. Le matériel de renfo en service est celui dont le coach se sert pour composer tes séances ; ses dépenses vont dans la catégorie « Renfo » du Budget. Pour des haltères ou une kettlebell, note le poids ; pour un élastique, sa résistance (légère à très forte) : le coach te dit lequel prendre dans chaque exercice.'],
      ['Tailles', 'Pointure d’une paire et taille d’un vêtement, d’un gilet ou de gants dans sa fiche (« Modifier »), affichée sur sa ligne. La carte « Tes tailles » garde tes tailles habituelles (pointure, haut, bas, veste, gants, chaussettes, casquette, gilet) et reprend celles de tes chaussures et vêtements en service, par marque (un sac ou des bâtons gardent leur taille sur leur ligne) : pratique pour commander ou t’inscrire.'],
      ['Fiche d’une montre', 'Touche une montre : ses sorties, kilomètres et heures dans OpenCoach, puis ce que COROS en dit (modèle, numéro de série, fin de garantie, en orange deux mois avant). Les sorties COROS sans nom d’appareil reviennent à ta seule montre COROS. COROS ne transmet pas la batterie. « Modifier » ouvre le formulaire.'],
      ['Barre d’usure', 'Kilomètres faits face à la durée de vie (chaussures) ou à l’entretien (vélos). Bleue, puis orange quand il faut surveiller ou remplacer.'],
      ['Préférée', 'L’étoile : proposée en premier pour les nouvelles sorties de sa catégorie. Un seul par catégorie.'],
      ['En bas', '« Matériel rangé » (ce que tu n’utilises plus, gardé avec son historique) et ta dépense en matériel, qui ouvre Budget.'],
    ],
    tips: [
      'Les nouvelles sorties sont rattachées toutes seules à une paire. Tu peux la changer sur la page de la sortie.',
      'Les kilomètres que tu saisis couvrent le passé : les anciennes sorties ne sont pas recomptées.',
      'Supprimer efface l’objet. Pour garder son historique, range-le plutôt.',
      'Quand tu scannes un article, seul son code-barres part vers deux bases publiques (UPCitemdb et Open Products Facts). Elles connaissent surtout les chaussures et les grandes marques. Le prix n’est jamais rempli : note le tien.',
    ],
    related: ['race', 'budget', 'documents'],
  },
  {
    id: 'nutrition',
    label: 'Nutrition',
    description: 'Tes produits et tes besoins par heure.',
    group,
    icon: Utensils,
    path: '/nutrition',
    intro: 'Ce que tu prends pendant l’effort. Le coach calcule ensuite les quantités pour chaque course.',
    guides: [
      {
        title: 'Racheter un produit en scannant',
        steps: [
          'Dans « Ton stock », touche « Scanner » (l’icône de code-barres sur téléphone) et place le code-barres dans le cadre. Tu peux aussi prendre le code en photo ou taper ses chiffres.',
          'Produit connu : la boîte et le dernier prix sont déjà remplis. Ajoute la date d’expiration, puis « Ajouter au stock ».',
          'Code inconnu : touche le produit de ta liste auquel il correspond, ou crée une nouvelle fiche. Il sera reconnu la fois suivante.',
        ],
      },
      {
        title: 'Racheter sans scanner',
        steps: [
          'Sur la carte du produit, touche « Racheté ».',
          'Choisis le nombre de boîtes ou de sachets, vérifie le prix et la date. Le stock augmente et l’ancien achat reste dans ton budget.',
        ],
      },
      {
        title: 'Ajouter un nouveau produit',
        steps: [
          'Dans « Ton stock », touche « Ajouter » (le « + » sur téléphone) et choisis le type : gel, compote, barre, poudre…',
          'Recopie l’étiquette : glucides, sodium et caféine par portion. Pour une poudre, indique aussi l’eau d’une dose.',
          'Indique le contenu de la boîte. Pour une poudre : le poids du sachet et celui d’une dose, par exemple 3000 g et 90 g. Le nombre de doses est calculé.',
        ],
      },
      {
        title: 'Noter ce que tu as pris pendant une séance',
        steps: [
          'Ouvre la séance faite, ou la sortie dans Activités.',
          'Sous le débrief, touche « Noter ce que tu as pris » et règle le nombre de compotes, de gels ou de doses (par demi-dose pour une poudre).',
          'Enregistre : le stock baisse et tu vois tes glucides par heure. Si tu corriges, le stock est corrigé aussi.',
        ],
      },
    ],
    see: [
      ['Prochaine course', 'La carte du haut : glucides, eau et sodium par heure face à tes objectifs, puis ce qu’il faut emporter, gel de secours compris.'],
      ['Tes prises, heure par heure', 'La frise de la course : gels en haut (en orange les caféinés, en seconde moitié), compotes et barres dessous, et un trait pour chaque flasque de boisson. « Le détail du plan » donne tout par écrit, heure par heure.'],
      ['Tes repas avant la course', 'Le dernier repas, la collation, puis le départ. Touche la carte pour le menu complet des 48 heures.'],
      ['Stock', 'Une carte par produit : ce qu’il te reste, toutes boîtes réunies, et une barre face à ce qu’il faut pour la prochaine course (orange s’il en manque). Un produit périmé ne compte pas. Pour une poudre, le poids restant est estimé.'],
      ['Bouton « … »', 'Corriger ou commencer à compter le stock, modifier la fiche, ranger ou supprimer le produit.'],
      ['Réunir les deux fiches', 'Proposé quand un produit est deux fois dans ta liste. Tous les achats sont gardés.'],
      ['Périmés ou bientôt', 'Les produits à finir ou à jeter. Touche « Je n’en ai plus » dans sa fiche pour arrêter l’alerte.'],
    ],
    settings: [
      ['Tes repères par heure', 'Glucides, eau et sodium que tu supportes bien. Touche « Modifier » pour les changer. Laissé vide, le coach prend 70 g, 600 ml et 500 mg par heure.'],
    ],
    tips: [
      'Ce que tu prends est retiré de la boîte qui expire en premier. Une boîte vide ne déclenche plus d’alerte.',
      'Tu n’es pas obligé de tout noter : « Corriger le stock » remet le compte juste, sans changer ton budget.',
      'Quand un code-barres est inconnu, seul ce code est envoyé à Open Food Facts pour préremplir la fiche. La photo reste sur ton appareil.',
      'Commence bas et augmente petit à petit à l’entraînement : le ventre s’habitue aussi.',
      'Ne découvre jamais un produit le jour de la course.',
    ],
    related: ['race', 'budget'],
  },
  {
    id: 'budget',
    label: 'Budget',
    description: 'Ce que coûte ton sport.',
    group,
    icon: Wallet,
    path: '/budget',
    intro: 'Toutes tes dépenses réunies, année par année : matériel, courses, nutrition et le reste.',
    guides: [
      {
        title: 'Ajouter une dépense',
        steps: [
          'Touche « Ajouter » en haut de la page (le « + » sur téléphone) et choisis le type : chaussures, course, nutrition, autre dépense…',
          'Choisis un élément existant, ou « Nouveau ».',
          'Indique le montant et la date d’achat.',
        ],
      },
      {
        title: 'Compléter un tarif manquant',
        steps: [
          'Dans « Tes achats », touche le filtre « Sans tarif » quand il apparaît.',
          'Touche la ligne et saisis son prix. Tu peux noter plusieurs achats pour le même élément.',
          'Une course à venir sans tarif propose aussi « Ajouter » dans « Tes inscriptions ».',
        ],
      },
    ],
    see: [
      ['L’année', 'Ce que tu as dépensé, par mois en moyenne, et l’écart avec l’année d’avant (à la même date pour l’année en cours). La courbe cumule les dépenses mois par mois, l’année d’avant en pointillé. Touche une année en haut de la carte pour la changer.'],
      ['Où part l’argent', 'La part de chaque catégorie dans l’année choisie.'],
      ['Tes achats', 'Les achats de l’année, du plus récent au plus ancien, rangés par mois avec leur total. Filtre par catégorie ; touche une ligne pour la modifier.'],
      ['Tes inscriptions', 'Les courses à venir et ce que tu as payé pour t’y inscrire.'],
      ['Le prix du kilomètre', 'Ce que te coûte chaque kilomètre avec une paire de chaussures : il baisse à chaque sortie.'],
    ],
    tips: [
      'Un nouvel élément créé ici est rangé tout seul dans Matériel ou Nutrition.',
      'Sans date d’achat, une dépense compte dans le total mais pas dans les années. Une course compte à sa date.',
      'Tu peux supprimer un objet sans perdre ses dépenses.',
    ],
    related: ['equipment', 'nutrition', 'races'],
  },
  {
    id: 'reminders',
    label: 'Rappels',
    description: 'Ce que tu ne veux pas oublier, au jour et à l’heure choisis.',
    group,
    icon: BellRing,
    path: '/reminders',
    intro: 'Ouverture des inscriptions d’une course, matériel à commander, visite médicale : OpenCoach te prévient le moment venu.',
    guides: [
      {
        title: 'Ajouter un rappel',
        steps: [
          'Touche « Nouveau rappel » (le « + » sur téléphone).',
          'Écris ce qu’il ne faut pas oublier, puis choisis le jour et l’heure. Tu peux relier le rappel à une course et ajouter une note : lien du site, prix, code promo…',
          'Touche « Enregistrer » : la notification arrivera à ce moment-là, à un quart d’heure près.',
        ],
      },
      {
        title: 'Depuis la page d’une course',
        steps: [
          'Ouvre la course, touche « ⋯ » puis « Rappel ».',
          'Le rappel est déjà relié à la course : choisis le jour et l’heure, par exemple l’ouverture des inscriptions.',
          'La notification ouvrira directement la page de la course.',
        ],
      },
      {
        title: 'En le demandant à CoachIA',
        steps: [
          'Si CoachIA est installé, demande-lui par exemple « rappelle-moi le 7 février à 9 h l’ouverture des inscriptions », ou de décaler ou supprimer un rappel.',
          'Il te montre une carte : rien ne change tant que tu n’as pas touché « Appliquer ».',
          'S’il lui manque la date, il te la demande. Une modification garde la note et la course du rappel.',
        ],
      },
    ],
    see: [
      ['Pastille du menu', 'Un rappel qui a sonné met une pastille orange sur « Rappels » tant que tu n’as pas ouvert la page. L’ouvrir le marque lu, sa notification aussi.'],
      ['Vient de sonner', 'En tête de la page, les rappels qui viennent de partir, avec l’étiquette « Nouveau ». À ta prochaine visite, ils rejoignent « Passés ».'],
      ['À venir', 'Tes rappels du plus proche au plus lointain, avec le temps qu’il reste. Touche une ligne pour la modifier ou la supprimer.'],
      ['Passés', 'Dans leur onglet, dès qu’il y en a : ceux dont la notification est partie, pendant trois mois.'],
    ],
    settings: [
      ['Notification « Mes rappels »', 'Dans Réglages → Notifications. Coupée, le rappel ne s’affiche ni sur tes appareils ni dans le centre de notifications.'],
    ],
    tips: [
      'Un rappel déplacé à une autre date repartira à ce nouveau moment, même s’il était déjà passé.',
      'Supprimer la course ne supprime pas ses rappels.',
    ],
    related: ['races', 'notifications', 'budget'],
  },
]
