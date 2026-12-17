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
          'Touche « Ajouter une course ».',
          'Remplis le nom, la date, le lieu, le type, la distance et le dénivelé.',
          'Choisis son rôle : « Objectif principal » ou « Course de préparation ».',
          'Si tu les as, ajoute l’heure de départ, ton objectif de temps et le fichier GPX.',
        ],
      },
    ],
    see: [
      ['Objectif principal (A)', 'La course pour laquelle tu veux être au mieux : le plan monte jusqu’à elle.'],
      ['Course de préparation (B)', 'Elle a sa propre préparation : développement, séances spécifiques, semaine allégée avant, récupération après. Le but reste de la finir sans trop de fatigue.'],
      ['Chemin vers l’objectif', 'Tes courses à venir, dans l’ordre.'],
      ['Courses passées', 'Tes résultats et leurs bilans.'],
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
      ['Parcours', 'Profil et carte du fichier GPX, avec le découpage en montées et descentes et le temps de passage de chaque tronçon.'],
      ['Ta préparation', 'Les semaines jusqu’à la course, avec la sortie longue visée.'],
      ['Plan de course', 'Temps estimé, avis sur ton objectif, stratégie, fréquences cardiaques à ne pas dépasser, alimentation et derniers jours.'],
      ['Tes repas avant la course', 'Un menu simple pour les 48 heures avant (pâtes, riz, poulet…), avec les heures calées sur ton départ et les quantités selon ton poids. Touche la carte pour l’ouvrir.'],
      ['Météo', 'La météo habituelle à cette période, puis les vraies prévisions à partir de 16 jours avant.'],
      ['Matériel conseillé', 'Ce qu’il faut emporter. Ce que tu possèdes déjà est coché d’après ta page Matériel.'],
      ['Édition précédente', 'Ton résultat de l’année d’avant, si tu as déjà couru cette course.'],
      ['Bilan de course', 'Après l’arrivée : objectif tenu ou non, gestion de l’allure, tronçons et leçons pour la suite.'],
    ],
    guides: [
      {
        title: 'Ajouter le parcours',
        steps: [
          'Tu as déjà le fichier ? Dans « Parcours », touche « Importer un GPX ».',
          'Sinon, touche « Trouver le parcours » : les recherches sont déjà remplies avec le nom de ta course. Télécharge le GPX, puis importe-le.',
          'Un message te prévient si la distance ou le D+ ne correspond pas à ta course.',
          'Touche un tronçon pour le repérer sur le profil et la carte.',
          'Touche « Envoyer vers COROS » pour avoir le parcours sur ta montre (dans « Parcours » de l’application COROS).',
        ],
      },
      {
        title: 'Préparer ta fiche de course',
        steps: [
          'Indique l’heure de départ pour obtenir les heures de passage.',
          'Touche « Fiche de course » : ravitaillements, temps de passage, météo et matériel à cocher.',
          'Touche « PDF » pour la garder ou la partager. Sur ordinateur, tu peux aussi l’imprimer.',
        ],
      },
      {
        title: 'Enregistrer ton résultat',
        steps: [
          'Après la course, associe ta sortie dans « Activité réelle ».',
          'Si elle manque, importe son fichier FIT.',
          'Complète le statut, le classement et tes notes, puis touche « Enregistrer ».',
        ],
      },
    ],
    settings: [
      ['Heure de départ', 'Elle cale les heures de passage et tes repas. Sans elle, OpenCoach suppose un départ à 8 h.'],
      ['Tes produits', 'Ajoute tes gels et boissons dans Nutrition : le plan calcule combien en prendre.'],
      ['Tarif', 'Inscription, trajet, hébergement : repris dans la page Budget.'],
    ],
    tips: [
      'Les temps de passage se calent sur ta vraie allure en montée et en descente dès 3 sorties en relief avec le détail de la montre.',
      'Sur une course d’au moins 2 h 30, ils tiennent aussi compte de ton ralentissement habituel en deuxième moitié, mesuré dès 3 sorties d’au moins 2 h 30.',
      'Pour le matériel obligatoire, seul le règlement de la course fait foi.',
    ],
    related: ['races', 'nutrition', 'equipment', 'budget'],
  },
]
