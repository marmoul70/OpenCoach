import { Bell, Gauge, MessageSquareQuote, Sunrise } from 'lucide-react'

import type { HelpTopic } from '../types'


const group = 'Au quotidien'

export const DAILY_TOPICS: HelpTopic[] = [
  {
    id: 'today',
    label: 'Coach (accueil)',
    description: 'Ta journée en un coup d’œil.',
    group,
    icon: Sunrise,
    path: '/',
    intro: 'La première page d’OpenCoach : ta forme, ta séance et ce qui demande ton attention aujourd’hui.',
    see: [
      ['Rechercher', 'Sur téléphone, la loupe de l’en-tête (à côté de CoachIA et de ton avatar, sur toutes les pages) ; sur ordinateur, « Rechercher » en bas du menu ou Ctrl+K depuis n’importe quelle page. La recherche s’ouvre dans un volet qui monte du bas sur téléphone, un panneau sur ordinateur. Tape un mot ou une date : tes documents (« pps », « licence », « carte d’identité »), sorties, séances, courses, parcours, matériel, nutrition, rappels, dépenses, bibliothèque, exercices (par leur nom ou un autre nom : « pull-up », « fente bulgare »), pages et documentation sont cherchés en même temps et rangés par catégorie. Une date s’écrit comme tu veux : « 23/12 », « 23 décembre », « décembre 2026 », « mardi », « hier ». Les catégories les plus pertinentes viennent en premier (un mot trouvé dans le titre compte plus), le mot tapé est surligné, une faute de frappe est tolérée (« trial » trouve « trail ») et tes dernières recherches reviennent quand le champ est vide. Touche un résultat pour ouvrir sa page ; « Voir les … résultats » montre toute une catégorie.'],
      ['Remonter', 'Sur une page longue (Forme, une sortie, une course…), une flèche ronde apparaît en bas à droite dès que tu es descendu : touche-la pour revenir en haut.'],
      ['Forme du jour', 'Une note en %, calculée avec ta récupération COROS, ta VFC, ta FC de repos et ton sommeil, comparés à tes valeurs habituelles. La VFC est jugée sur la moyenne de tes 7 dernières nuits : une seule nuit basse dans une bonne semaine reste un simple point à surveiller. Sous chaque mesure, la bande claire montre ta plage habituelle et le trait la valeur du jour. Une mesure hors de sa plage passe en orange ; si c’est ta charge des derniers jours, une tuile « Fraîcheur » s’ajoute. Touche la carte pour ouvrir la page Forme.'],
      ['Séance du jour', 'Ce qui est prévu, avec sa durée et sa zone. En fond, le dessin de son sport (course, trail, vélo, renfo). « Voir la séance » donne tout le détail.'],
      ['Meilleur créneau', 'Quand une séance de course reste à faire, le moment le plus agréable de la journée d’après la météo heure par heure (pluie, vent, froid ou chaleur ressentis), avant la nuit.'],
      ['Cette semaine', 'L’anneau extérieur montre le temps déjà fait, l’anneau intérieur les séances validées ; dessous, la durée de chaque jour (« 45′ », « 1h20 »). Touche la carte pour ouvrir le Plan.'],
      ['Le mot du coach', 'La décision du coach pour aujourd’hui, en une phrase, comme sur sa page : garder la séance, écouter tes sensations, récupérer… Dessous, ta forme du jour et les mesures à surveiller (en orange). Touche la carte pour lire l’analyse complète. Une charge élevée voulue par le programme n’est pas signalée comme de la fatigue tant que ta nuit, ta montre et ton ressenti vont bien.'],
      ['Bilan de la semaine', 'Du dimanche soir au mercredi, la semaine écoulée en une phrase (« Bilan de ta semaine » le dimanche soir, « Bilan de la semaine dernière » ensuite). Touche la carte pour lire le bilan complet sur la page du coach.'],
      ['Bilan de ton dernier bloc', 'Les trois jours qui suivent une semaine allégée : ce que les semaines d’avant ont apporté. Il reste ensuite sur la page du coach.'],
      ['Objectif principal', 'Ta course la plus importante, les jours qu’il reste et la frise des phases de ta préparation jusqu’au jour J, avec la phase en cours et la sortie longue visée.'],
      ['Météo', 'Le temps du moment. Touche la carte pour les prévisions complètes. Sans domicile ni ville choisis, la carte t’invite à en renseigner un.'],
      ['Tes chaussures', 'Un anneau par paire : kilomètres faits sur sa durée de vie (800 km si tu ne l’as pas indiquée). Il passe en orange quand la paire arrive en fin de vie. Touche la carte pour ouvrir Matériel.'],
      ['À régler', 'Cet encart apparaît quand une séance passée n’est ni validée ni marquée comme non réalisée.'],
      ['Tes allures peuvent monter', 'Cette carte apparaît quand ta montre mesure, depuis trois semaines, une allure au seuil différente de ton programme. Compare les allures, puis accepte ou garde les tiennes : rien ne change sans toi.'],
    ],
    guides: [
      {
        title: 'Si tu n’es pas en forme',
        steps: [
          'Quand tes mesures sont mauvaises, touche « Pas en forme ? Inverser ou annuler » sous la séance. Sinon, note ton ressenti.',
          'Choisis d’inverser avec une séance plus facile, ou d’annuler.',
          'Sinon, garde ta séance : c’est toujours toi qui décides.',
        ],
      },
    ],
    tips: [
      'Une séance facile (endurance, récupération) reste conseillée quand une mesure de la nuit est un peu basse : elle aide à récupérer. Le coach n’alerte que si tu signales une gêne, de la fatigue ou une maladie, ou si ta forme est vraiment basse.',
      'La note apparaît quand les mesures de la nuit sont arrivées : synchronise ta montre avec l’application COROS au réveil.',
      'Pas de mesure depuis plusieurs jours ? Un message te l’indique et la note perd de sa valeur.',
    ],
    related: ['feeling', 'coach', 'plan', 'health'],
  },
  {
    id: 'feeling',
    label: 'Ressenti',
    description: 'Dire comment tu te sens et adapter ta journée.',
    group,
    icon: Gauge,
    path: '/feeling',
    intro: 'Quelques secondes chaque matin pour dire au coach comment tu vas. Si ça ne va pas, tu changes ta séance au même endroit.',
    see: [
      ['Le visage du jour', 'En haut, sur fond nuit : ton état en un mot (en forme, correct, à surveiller…) et, dès trois jours notés, la comparaison avec le reste de ta semaine.'],
      ['Énergie', 'De 1 (à plat) à 5 (plein d’énergie). Touche directement le chiffre.'],
      ['Bien-être', 'De 1 (forte gêne) à 5 (aucune gêne). En cas de gêne, « Préciser où tu as mal ».'],
      ['Ta séance du jour', 'Ce que le coach en fait. Si ça ne va pas : « La garder » ou « Inverser ou annuler ».'],
      ['Quelque chose à signaler ?', 'Une gêne (la zone se choisit dans le panneau), « Je suis malade », « Pas dispo aujourd’hui ».'],
      ['Ta semaine', 'Un visage par jour, tes deux notes dessous, et une phrase si un creux apparaît.'],
    ],
    guides: [
      {
        title: 'Changer ta séance du jour',
        steps: [
          'Note ton état. Le panneau s’ouvre tout seul si tu signales une maladie ou une gêne, ou si tu n’es pas disponible. Sinon, touche « Inverser ou annuler » sous ta séance du jour.',
          'Choisis : l’inverser avec une plus facile, l’annuler ou la garder. « La déplacer » est proposé quand tu n’es pas disponible.',
          'Valide. Si la séance était déjà sur ta montre COROS, elle y est ajoutée au nouveau jour : COROS ne sait pas déplacer une séance, supprime l’ancienne dans l’application COROS (une notification te le rappelle). Si tu l’as déjà déplacée toi-même dans l’application, elle est simplement mise à jour.',
        ],
      },
      {
        title: 'Arrêt de plusieurs jours, puis reprise',
        steps: [
          'Signale une maladie ou une forte gêne : le panneau propose de « mettre le plan en pause ».',
          'Choisis la date de fin prévue. Tu pourras la changer.',
          'Quand ça va mieux, touche « Je me sens rétabli, je reprends ».',
          'Le coach te fait revenir par paliers d’environ une semaine. Valide chaque palier passé sans douleur ; après une rechute, tu redescends d’un palier.',
          'Réponds aux dernières questions pour retrouver le plan complet.',
        ],
      },
    ],
    tips: [
      'Pas de réseau ? Note quand même : ton ressenti est gardé sur le téléphone et part tout seul dès que le réseau revient (le jour même seulement).',
      'Tes réponses sont enregistrées automatiquement, tu peux les corriger toute la journée.',
      'Le coach ne modifie jamais ta séance à ta place.',
      'Une séance annulée déjà envoyée à la montre est à retirer à la main dans l’application COROS.',
    ],
    related: ['today', 'session', 'health', 'notification-settings'],
  },
  {
    id: 'coach',
    label: 'Analyse du coach',
    description: 'La décision du jour et ses raisons.',
    group,
    icon: MessageSquareQuote,
    path: '/coach',
    intro: 'Le détail du raisonnement : pourquoi garder ta séance, où en est ta charge et comment s’est passée la semaine dernière.',
    see: [
      ['Décision du jour', 'La carte du haut : garder la séance, la faire en restant à l’écoute, ou repos si rien n’est prévu. Une fois la séance faite, le coach ne parle plus de fatigue : la récupération baisse forcément après l’effort, c’est celle d’avant ta séance qui compte pour la forme du jour. Si une seule mesure de la nuit est hors norme (FC de repos, VFC ou sommeil) alors que ta récupération est bonne et que tu as noté au moins 4/5 en énergie et en bien-être, ton ressenti compte : le coach garde la séance et te demande de rester attentif. Touche la séance pour l’ouvrir.'],
      ['Forme du jour', 'Ton score en %, dans l’anneau. Si les mesures du jour ne sont pas encore arrivées, le coach le dit et s’appuie sur celles de la veille.'],
      ['Pourquoi cette décision ?', 'Une tuile par mesure, avec sa valeur et ta norme : coche si elle est bonne, « ! » orange si elle est à surveiller. Touche une tuile pour lire ce qu’en dit le coach.'],
      ['Cette semaine', 'Séances faites sur le programme, les sept jours (fait, manqué, aujourd’hui, à venir), le temps fait sur le temps prévu et la consigne du coach.'],
      ['Ta priorité', 'Ce qui te limite le plus pour ta prochaine course (montée, descente, endurance longue, seuil ou VMA), la mesure qui le montre et ce que ça change dans ton plan. « Bilan de ton dernier bloc » s’ouvre d’une touche : ce qui progresse, ce qui stagne, et la suite.'],
      ['Bilan de la semaine', 'La semaine écoulée en une phrase et sa place dans la préparation ; « Ce qui progresse » et « À travailler », reliés à ta prochaine course ; « Sur 4 semaines » (ton temps de course semaine par semaine, ce que la tendance veut dire, ta plus longue sortie qui s’allonge) ; « Face à ta course » (ta plus longue sortie face à celle que demande ta prochaine course longue, la prochaine sortie longue, les glucides par heure) ; « Ton corps » (ressenti et récupération) ; puis « La semaine prochaine » : ce qui change, pourquoi, et une consigne propre à chaque séance qui compte. Une semaine allégée est dite comme telle ; une sortie écourtée ou allongée est rappelée avec sa vraie durée ; « sorties faciles trop rapides » seulement si ça se répète. Quand des jours manquent (fête, absence, arrêt), « Comment j’ai construit ta semaine » explique ce que le coach a gardé et ce qui saute. Du dimanche soir au mercredi, il passe juste sous la décision du jour. La notification du dimanche l’ouvre.'],
    ],
    tips: [
      'Tu ne valides pas une séance faite ? Elle manque dans le bilan. Pense à associer tes sorties.',
      'Une séance en plus compte dans ton temps et ta charge, et s’affiche à part, avec son temps : « 3/5 · + 1 en plus · 45 min ». Une sortie facile d’une durée proche remplace une séance facile manquée dans ton score.',
    ],
    related: ['today', 'plan', 'glossary', 'method'],
  },
  {
    id: 'notifications',
    label: 'Centre de notifications',
    description: 'Tous les messages reçus.',
    group,
    icon: Bell,
    path: '/notifications',
    intro: 'L’historique de tes notifications, même celles que tu as effacées de ton téléphone. Touche ta photo pour voir les non lues, puis ouvre le centre pour tout revoir.',
    see: [
      ['Carte « À lire »', 'Le nombre de messages non lus, ou « Tout est lu ».'],
      ['Toutes, Non lues, Coach, Entraînement, Système', 'Pour ne voir qu’un type de messages (une liste sur téléphone).'],
      ['Aujourd’hui, Hier, Cette semaine, puis par mois', 'Les messages rangés par jour, deux lignes chacun. Le point bleu signale un message non lu.'],
      ['Options → Tout marquer comme lu', 'Remet à zéro la pastille sur ta photo et sur l’icône de l’application.'],
      ['Options → Tout effacer', 'Supprime tous les messages d’OpenCoach, après confirmation. Ceux du téléphone ne changent pas.'],
    ],
    tips: [
      'Touche un message pour le lire en entier : il monte du bas de l’écran sur téléphone, il s’ouvre à droite sur PC. Il est alors marqué comme lu.',
      'Le bouton du message mène où il faut : la séance, la forme du jour, le journal…',
      'Pour supprimer un seul message, ouvre-le puis touche « Supprimer ce message ».',
    ],
    related: ['notification-settings'],
  },
]
