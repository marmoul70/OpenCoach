import { Activity, CloudSun, HeartPulse, Trophy } from 'lucide-react'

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
      ['Volume de la période', 'Tes kilomètres en grand, l’écart avec la période d’avant et une barre par jour, semaine, mois ou année. La page montre les 7 derniers jours au départ. Touche une barre pour voir son détail.'],
      ['Sports', 'Touche un sport pour ne voir que lui : les chiffres et les barres suivent. Sans distance (renforcement), c’est le temps qui s’affiche.'],
      ['Recherche et ordre', 'Sur téléphone, la loupe ouvre un champ à la place du titre ; « Chercher partout » étend la recherche à toutes tes sorties. Les deux flèches changent l’ordre. Sur PC, tout est à côté des sports.'],
      ['Carte et courbes', 'Glisse sur les courbes : le point correspondant se déplace sur la carte. Le tracé se colore selon ta zone ou ton allure.'],
      ['Temps par zone', 'La part de ta sortie passée dans chaque zone cardiaque.'],
      ['Montées et descentes', 'Pente, temps et vitesse de chaque relief. Touche-en une pour la voir sur la carte, ou « Tout voir » pour la liste complète.'],
      ['Tes passages', 'Ton classement sur la même montée ou la même boucle, comparé à tes autres sorties.'],
      ['Meilleurs efforts', 'Tes meilleurs temps sur 400 m, 1 km, 5 km… pendant cette sortie.'],
      ['Analyse du coach', 'Ce que la sortie montre, et des conseils pour la suite.'],
    ],
    guides: [
      {
        title: 'Ajouter une sortie qui manque',
        steps: [
          'Touche le bouton d’import en haut à droite (« Importer un FIT » sur PC) et choisis le fichier de la sortie (depuis Strava, par exemple).',
          'Si elle existe déjà, elle n’est pas ajoutée en double.',
          'Pour tout un historique, passe plutôt par Réglages → Strava.',
        ],
      },
      {
        title: 'Corriger une sortie',
        steps: [
          'Ouvre la sortie.',
          'Change le sport dans la liste sous le titre, par exemple Trail au lieu de Course extérieure.',
          'Change la paire dans « Matériel utilisé » : son kilométrage suit.',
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
    description: 'Récupération, niveau et progression.',
    group,
    icon: HeartPulse,
    path: '/health',
    intro: 'Comment ton corps récupère et comment tu progresses, sur quelques jours comme sur plusieurs années.',
    see: [
      ['Ressenti du jour', 'Un visage qui suit tes notes du matin, ton énergie et ton bien-être sur 5, et tes 7 derniers jours. Un visage orange signale un jour à surveiller : note de 1 ou 2, ou maladie. Un rond en pointillés : jour non noté.'],
      ['Tendances', 'VFC, FC de repos, sommeil, forme et fatigue sur 7, 14 ou 30 jours. La bande grise montre la plage où se trouvent la moitié de tes mesures, la pastille l’écart du jour à ta moyenne. Touche une mesure pour son détail.'],
      ['Niveau de course à pied', 'Tes allures d’endurance, de seuil, de vitesse et de sprint, et le temps passé dans chacune.'],
      ['Forme COROS', 'Récupération, VO2max, allure seuil et temps estimés sur 5 km, 10 km, semi et marathon.'],
      ['Régularité', 'Une case par jour sur 16 semaines, plus foncée quand la journée a été chargée (par rapport à tes journées habituelles). Une semaine compte comme régulière à partir de 3 jours actifs ; la pastille donne la série en cours.'],
      ['Tes meilleurs temps', 'Ton meilleur passage de l’année sur 1 km, 5 km, 10 km, semi et marathon, pris dans tes sorties de course à pied, avec sa progression mois par mois. Touche une ligne pour ouvrir la sortie.'],
      ['Ressenti et charge', 'Ta charge et tes notes du matin, jour par jour, sur 8 semaines.'],
      ['Endurance en sortie longue', 'Les battements en plus qu’il te faut en deuxième moitié. Plus c’est bas, mieux tu tiens.'],
      ['Progression', 'Forme, volume, efficacité, FC de repos, VFC et VO2max, semaine par semaine. À la première synchro, OpenCoach reprend l’historique gardé par COROS (VO2max, allure seuil, forme) : les courbes commencent avant la date où tu as connecté ta montre. Les temps estimés (5 km, 10 km…) ne sont relevés que depuis la connexion.'],
    ],
    guides: [
      {
        title: 'Mettre à jour les données',
        steps: [
          'Synchronise d’abord ta montre avec l’application COROS.',
          'Touche « Synchro COROS » en haut de la page.',
        ],
      },
    ],
    tips: [
      'Regarde la tendance plutôt qu’une seule journée : une mauvaise nuit ne veut rien dire toute seule.',
      'La carte Endurance demande au moins 3 sorties d’1 h 15 ou plus. Les sorties par forte chaleur sont mises à part.',
      'Une valeur absente s’affiche « — », jamais zéro.',
      'Ces chiffres ne sont pas un diagnostic médical.',
    ],
    related: ['glossary', 'feeling', 'coros', 'season'],
  },
  {
    id: 'season',
    label: 'Bilan de saison',
    description: 'Ton année en chiffres.',
    group,
    icon: Trophy,
    path: '/season',
    intro: 'Distance, dénivelé, temps et records de l’année, comparés à l’année d’avant.',
    see: [
      ['Saison', 'La liste en haut de la page pour changer d’année.'],
      ['Mois par mois', 'Touche un mois pour ses chiffres.'],
      ['Ce qu’il faut retenir', 'Ta régularité, ton mois le plus chargé, la part de séances du coach réalisées.'],
      ['Pour la saison prochaine', 'Des pistes tirées de ton année.'],
      ['Records de l’année', 'Ta plus longue sortie, ton plus gros dénivelé, ta plus longue durée.'],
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
    intro: 'La météo de ta ville, lue pour la course à pied : meilleur moment pour sortir, pluie, vent et vigilances.',
    see: [
      ['Conditions pour l’entraînement', 'Si la journée est favorable, et le meilleur créneau.'],
      ['Pluie aujourd’hui', 'Le risque heure par heure, et les heures au sec. Touche une barre pour l’heure exacte.'],
      ['Prochaines heures et 7 prochains jours', 'Température, pluie et vent.'],
    ],
    settings: [
      ['Ville', 'Touche « Changer » en haut de la page, ou passe par Réglages → Localisation.'],
      ['Alertes', 'Réglages → Notifications → Alertes météo.'],
    ],
    tips: ['La météo d’une course est sur la page de la course, calculée à l’endroit du départ.'],
    related: ['location', 'race'],
  },
]
