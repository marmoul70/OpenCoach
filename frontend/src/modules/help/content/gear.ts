import { Backpack, Utensils, Wallet } from 'lucide-react'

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
          'Touche « Ajouter » en haut de la page.',
          'Choisis le type : Chaussures, Vélos, Montres ou Autre matériel.',
          'Remplis la marque et le modèle. Pour une paire : la catégorie (Route, Trail ou Mixte), les kilomètres déjà faits, le seuil d’alerte et la durée de vie (800 km si tu la laisses vide).',
          'Tu peux noter le prix et la date d’achat : la dépense part dans Budget. Touche « Ajouter ».',
        ],
      },
      {
        title: 'Retrouver un objet',
        steps: [
          'Tape une marque, un modèle, une catégorie ou un mot de la note dans la recherche.',
          'Touche un type (Chaussures, Vélos…) pour ne voir que lui. Le chiffre indique combien tu en as.',
          'Choisis « par usure » dans Trier pour voir d’abord ce qui arrive en fin de vie ou à l’entretien.',
        ],
      },
      {
        title: 'Modifier, préférer, ranger ou supprimer',
        steps: [
          'Touche le nom d’un objet pour le modifier dans un panneau.',
          'Le bouton « … » au bout de la ligne propose : Modifier, Préférer (chaussures et vélos), Ranger ou Remettre en service, Supprimer.',
        ],
      },
    ],
    see: [
      ['Résumé', 'Ce qui est en service, ce qui est à surveiller (touche la case pour trier par usure), les kilomètres de tes chaussures et ta dépense en matériel.'],
      ['Pastille', 'Les initiales de la marque, avec l’icône du type en coin. Les vrais logos des marques ne sont pas repris.'],
      ['Barre d’usure', 'Kilomètres faits face à la durée de vie (chaussures) ou à l’entretien (vélos). Bleue, puis orange quand il faut surveiller, rouge quand la paire est à remplacer.'],
      ['Préféré', 'Proposé en premier pour les nouvelles sorties de sa catégorie. Un seul par catégorie.'],
      ['Rangé', 'Un objet que tu n’utilises plus, gardé avec son historique. Coche « Afficher le matériel rangé » pour le revoir.'],
    ],
    tips: [
      'Les nouvelles sorties sont rattachées toutes seules à une paire. Tu peux la changer sur la page de la sortie.',
      'Les kilomètres que tu saisis couvrent le passé : les anciennes sorties ne sont pas recomptées.',
      'Supprimer efface l’objet. Pour garder son historique, range-le plutôt.',
    ],
    related: ['race', 'budget', 'activities'],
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
          'Dans « Mes produits de course », touche « Scanner » et place le code-barres dans le cadre. Tu peux aussi prendre le code en photo ou taper ses chiffres.',
          'Produit connu : la boîte et le dernier prix sont déjà remplis. Ajoute la date d’expiration, puis « Ajouter au stock ».',
          'Code inconnu : touche le produit de ta liste auquel il correspond, ou crée une nouvelle fiche. Il sera reconnu la fois suivante.',
        ],
      },
      {
        title: 'Racheter sans scanner',
        steps: [
          'Sur la ligne du produit, touche « J’en ai racheté ».',
          'Choisis le nombre de boîtes ou de sachets, vérifie le prix et la date. Le stock augmente et l’ancien achat reste dans ton budget.',
        ],
      },
      {
        title: 'Ajouter un nouveau produit',
        steps: [
          'Touche « Ajouter » et choisis le type : gel, compote, barre, poudre…',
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
      ['Pour ta prochaine course', 'Combien de gels, de compotes et de doses emporter, et à quel rythme.'],
      ['Tes repas avant la course', 'Le menu des 48 heures avant ta prochaine course. Touche la carte pour l’ouvrir.'],
      ['Stock', 'Ce qu’il te reste, toutes boîtes réunies. En orange à partir de deux portions. Pour une poudre, le poids restant est estimé.'],
      ['Bouton « … »', 'Corriger ou commencer à compter le stock, modifier la fiche, ranger ou supprimer le produit.'],
      ['Réunir les deux fiches', 'Proposé quand un produit est deux fois dans ta liste. Tous les achats sont gardés.'],
      ['Périmés ou bientôt', 'Les produits à finir ou à jeter. Touche « Je n’en ai plus » dans sa fiche pour arrêter l’alerte.'],
    ],
    settings: [
      ['Objectifs par heure', 'Glucides, eau et sodium que tu supportes bien. Touche « Modifier » pour les changer.'],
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
          'Touche « Ajouter » et choisis le type : chaussures, course, nutrition, autre dépense…',
          'Choisis un élément existant, ou « Nouveau ».',
          'Indique le montant et la date d’achat.',
        ],
      },
      {
        title: 'Compléter un tarif manquant',
        steps: [
          'Filtre sur « Sans tarif » quand ce choix apparaît.',
          'Touche la ligne et saisis son prix. Tu peux noter plusieurs achats pour le même élément.',
        ],
      },
    ],
    see: [
      ['Année', 'Touche une barre pour voir une autre année.'],
      ['Prix par km', 'Ce que te coûte chaque kilomètre avec une paire de chaussures.'],
    ],
    tips: [
      'Un nouvel élément créé ici est rangé tout seul dans Matériel ou Nutrition.',
      'Sans date d’achat, une dépense compte dans le total mais pas dans les années. Une course compte à sa date.',
      'Tu peux supprimer un objet sans perdre ses dépenses.',
    ],
    related: ['equipment', 'nutrition', 'races'],
  },
]
