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
        title: 'Ajouter une paire de chaussures',
        steps: [
          'Dans « Chaussures, vélos et montres », touche « Modifier ».',
          'Dans Chaussures, remplis la marque, le modèle et la catégorie : Route, Trail ou Mixte.',
          'Indique les kilomètres déjà faits, le seuil d’alerte et le maximum.',
          'Touche « Ajouter », puis « Enregistrer ».',
        ],
      },
      {
        title: 'Ajouter un autre équipement',
        steps: [
          'Dans « Autre matériel », touche « Ajouter ».',
          'Choisis la catégorie (bâtons, sac, frontale, veste…), puis donne un nom.',
        ],
      },
    ],
    see: [
      ['Étoile', 'Ta paire préférée : proposée en premier pour sa catégorie.'],
      ['OK, À surveiller, À remplacer', 'L’usure de la paire, selon tes seuils.'],
      ['Ranger', 'Pour un objet que tu n’utilises plus, sans perdre son historique.'],
    ],
    tips: [
      'Les nouvelles sorties sont rattachées toutes seules à une paire. Tu peux la changer sur la page de la sortie.',
      'Les kilomètres que tu saisis couvrent le passé : les anciennes sorties ne sont pas recomptées.',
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
        title: 'Ajouter un produit',
        steps: [
          'Dans « Mes produits de course », touche « Ajouter ».',
          'Choisis le type : gel, compote, barre, poudre…',
          'Recopie l’étiquette : glucides, sodium et caféine par portion. Pour une poudre, indique aussi l’eau d’une dose.',
          'Ajoute le prix et la date d’expiration si tu veux les suivre.',
        ],
      },
    ],
    see: [
      ['Pour ta prochaine course', 'Combien de gels, de compotes et de doses emporter, et à quel rythme.'],
      ['Tes repas avant la course', 'Le menu des 48 heures avant ta prochaine course. Touche « Voir le menu » pour l’ouvrir.'],
      ['Périmés ou bientôt', 'Les produits à finir ou à jeter. Touche « Je n’en ai plus » dans sa fiche pour arrêter l’alerte.'],
    ],
    settings: [
      ['Objectifs par heure', 'Glucides, eau et sodium que tu supportes bien. Touche « Modifier » pour les changer.'],
    ],
    tips: [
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
