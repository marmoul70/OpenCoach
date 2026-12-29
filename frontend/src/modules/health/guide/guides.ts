/**
 * Fiches « Comment lire ? » de la page Forme : ce qu'est la mesure, comment la
 * lire, les bons signes, ce qui doit alerter et quoi faire. Textes simples, au
 * « tu », sans jargon (ou expliqué). Règles cohérentes avec le coach
 * (`thresholds.toml`, `coaching/decision.py`, `training/load_monitoring.py`).
 */

export type Guide = {
  title: string
  /** En une phrase : ce que c'est. */
  what: string
  /** Comment la lire. */
  read: string[]
  good: string[]
  watch: string[]
  /** Quoi faire. */
  todo: string[]
  /** Exemple concret pour fixer les idées. */
  example?: string
}

export type GuideKey =
  | 'readiness' | 'hrv' | 'resting_hr' | 'sleep' | 'stress' | 'ctl' | 'atl' | 'form'
  | 'load_ratio' | 'form_projection' | 'endurance' | 'recovery_hr' | 'feeling_load'
  | 'device_fitness' | 'trends' | 'predictions' | 'climb'

export const GUIDES: Record<GuideKey, Guide> = {
  readiness: {
    title: 'Forme du jour',
    what: 'Une note sur 100 qui résume ta nuit et ta récupération : VFC, FC au repos, sommeil, récupération de la montre et ton ressenti.',
    read: [
      'Chaque mesure est comparée à TA norme (tes dernières semaines), jamais à celle des autres.',
      'Une seule mesure un peu hors norme ne veut pas dire grand-chose ; plusieurs le même jour, oui.',
    ],
    good: ['70 et plus : feu vert, la séance prévue se fait comme prévu.', '85 et plus : très en forme.'],
    watch: ['50 à 70 : le coach te met en garde ; une séance facile se garde sans souci.', 'Sous 50 : ton corps récupère encore.', 'Plusieurs jours de suite en baisse, même légère.'],
    todo: [
      'Sous 70 et séance dure : inverse-la avec une plus facile ou annule-la (le coach te le propose) ; facile, garde-la.',
      'Ton ressenti compte : si tu te sens très bien et qu’une seule mesure coince, le coach garde la séance.',
    ],
  },
  hrv: {
    title: 'VFC (variabilité de la fréquence cardiaque)',
    what: 'Les petites variations de temps entre deux battements pendant la nuit, en millisecondes. Elles montrent si ton système nerveux est reposé.',
    read: [
      'Plus la VFC est haute par rapport à TA norme, plus tu es récupéré. Le chiffre seul ne se compare pas d’une personne à l’autre (30 ms peut être très bien pour toi, 80 ms normal pour un autre).',
      'Regarde la moyenne des 7 dernières nuits plutôt qu’une seule nuit : une nuit basse isolée (repas tardif, alcool, chaleur) arrive à tout le monde.',
    ],
    good: ['Dans ta norme ou au-dessus.', 'Stable ou qui remonte doucement sur plusieurs semaines : tu encaisses bien l’entraînement.'],
    watch: [
      'Moyenne de la semaine 10 % sous ta norme : à surveiller ; 20 % sous : fatigue nette, stress ou maladie qui couve.',
      'Une VFC anormalement haute avec une FC de repos basse et beaucoup de fatigue : signe possible de surmenage, rare.',
    ],
    todo: [
      'Une nuit basse : rien à changer, regarde comment tu te sens.',
      'Plusieurs nuits basses : dors plus, allège le stress, et privilégie les séances faciles quelques jours.',
    ],
    example: 'Ta norme est 45 ms. Une nuit à 36 ms dans une semaine à 44 ms de moyenne : pas d’inquiétude. Une semaine à 36 ms de moyenne : lève le pied.',
  },
  resting_hr: {
    title: 'FC au repos',
    what: 'Ton nombre de battements par minute quand tu es au calme, mesuré la nuit par ta montre.',
    read: [
      'Plus elle est basse, plus ton cœur est efficace. Elle baisse en général avec l’entraînement, sur des mois.',
      'Ce qui compte, c’est l’écart avec TA norme : environ 7 % de plus que d’habitude (4 bpm pour une norme de 55), c’est un signal.',
    ],
    good: ['Dans ta norme ou un peu en dessous.', 'Qui baisse doucement au fil des mois.'],
    watch: [
      '7 % ou plus au-dessus de ta norme : fatigue, manque de sommeil, chaleur, alcool, déshydratation ou maladie qui commence ; 12 % : signal fort.',
      'Haute plusieurs jours de suite, surtout avec une gorge qui gratte : prends-le au sérieux.',
    ],
    todo: ['Un jour haut : échauffe-toi bien et vois tes sensations.', 'Plusieurs jours hauts ou signes de maladie : repos, et déclare-le dans le Ressenti.'],
  },
  sleep: {
    title: 'Sommeil',
    what: 'La durée de ta nuit et une note de qualité donnée par la montre (phases profond, léger, paradoxal, réveils).',
    read: [
      'La durée compte plus que la note : c’est en dormant que le corps répare les fibres et fixe les progrès.',
      'Les phases données par une montre sont des estimations : regarde la tendance, pas une nuit.',
    ],
    good: ['7 à 9 h la plupart des nuits.', 'Une note de 65 % ou plus.'],
    watch: ['Moins de 6 h, ou une note sous 65 % (sous 50 % : vraie mauvaise nuit).', 'Plusieurs courtes nuits de suite.', 'Beaucoup de réveils pendant une période d’entraînement chargée.'],
    todo: [
      'Après une mauvaise nuit, une séance facile passe très bien ; une séance très dure se décale si tu peux.',
      'Heure de coucher régulière, chambre fraîche, écrans coupés avant de dormir.',
    ],
  },
  stress: {
    title: 'Stress moyen',
    what: 'Une note de 0 à 100 calculée par la montre à partir de ta FC et de ta VFC dans la journée.',
    read: ['Elle mélange stress physique (entraînement, maladie) et stress de la vie (travail, soucis).', 'Compare-la à ta moyenne, pas à un chiffre fixe.'],
    good: ['Dans ta moyenne ou en dessous.'],
    watch: ['Plus haute que d’habitude plusieurs jours de suite.'],
    todo: ['Une période chargée au travail compte aussi : sois indulgent sur l’entraînement ces jours-là.'],
  },
  ctl: {
    title: 'Forme de fond (CTL)',
    what: 'Ta charge d’entraînement moyenne des 6 dernières semaines environ. C’est ton « niveau de fond », ce que ton corps a l’habitude d’encaisser.',
    read: [
      'Elle monte lentement quand tu t’entraînes régulièrement, et baisse quand tu arrêtes.',
      'Le chiffre dépend de la montre ou du site (COROS et Intervals n’ont pas la même échelle) : compare-le à lui-même dans le temps.',
    ],
    good: ['Qui monte doucement pendant la préparation.', 'Qui se maintient en fin de préparation.'],
    watch: ['Qui grimpe très vite en quelques semaines : risque de blessure.', 'Qui baisse longtemps sans raison (pas de pause voulue).'],
    todo: ['La régularité fait monter la CTL plus sûrement que de grosses semaines isolées.'],
  },
  atl: {
    title: 'Fatigue (ATL)',
    what: 'Ta charge d’entraînement des 7 derniers jours environ. Elle montre la fatigue récente.',
    read: ['Elle bouge vite : elle monte après une grosse semaine et redescend en quelques jours de calme.', 'Elle est normalement un peu au-dessus de la CTL quand tu travailles : c’est le principe de l’entraînement.'],
    good: ['Un peu au-dessus de la CTL en période de travail.', 'Qui redescend pendant une semaine allégée.'],
    watch: ['Très au-dessus de la CTL plusieurs semaines sans semaine allégée.'],
    todo: ['Les semaines allégées du programme sont là pour la faire redescendre : respecte-les.'],
  },
  form: {
    title: 'Fraîcheur (CTL − ATL)',
    what: 'La différence entre ta forme de fond et ta fatigue récente. Négative = tu es en train de travailler ; positive = tu es reposé.',
    read: [
      'Entre 0 et −10 : fatigue légère, normale.',
      'Entre −10 et −20 : tu travailles dur ; sous −20, le coach la compte comme une vraie fatigue, sauf si ta nuit, ta VFC et ta montre vont bien (le corps encaisse).',
      'Entre +5 et +25 : frais, c’est ce qu’on vise le jour d’une course importante (affûtage).',
    ],
    good: ['Négative en préparation, positive le jour de la course.'],
    watch: ['Très négative plusieurs semaines, avec nuits et VFC qui se dégradent.', 'Très positive longtemps hors course : tu perds de la forme de fond.'],
    todo: ['Le coach lit déjà ce chiffre avec ta nuit et ta montre : une fraîcheur basse avec un corps qui va bien n’est pas un problème.'],
    example: 'CTL 50 et ATL 65 : fraîcheur −15, semaine de travail normale. Après l’affûtage, CTL 48 et ATL 35 : +13, prêt pour la course.',
  },
  load_ratio: {
    title: 'Rythme de la charge',
    what: 'Ta charge des 7 derniers jours divisée par ton habitude des 6 dernières semaines (on l’appelle aussi ACWR).',
    read: [
      '1 = tu fais pareil que d’habitude. 1,2 = 20 % de plus.',
      'La monotonie dit si tes jours se ressemblent trop (tout à la même intensité, sans vrai repos).',
    ],
    good: ['Entre 0,8 et 1,3 : ton rythme habituel.', 'Monotonie sous 2 : tes jours alternent facile et dur.'],
    watch: ['Au-dessus de 1,5 : la charge monte vite, écoute ta fatigue et tes gênes.', 'Sous 0,8 longtemps : tu perds un peu de forme (normal en affûtage ou en pause).', 'C’est un repère, pas une prédiction : chez les coureurs, le risque vient surtout d’une sortie bien plus longue que d’habitude, pas de la semaine.'],
    todo: ['Le programme ne prévoit jamais une sortie plus de 15 % au-dessus de ta plus longue des 30 derniers jours.', 'Garde de vrais jours faciles entre les séances dures.'],
  },
  form_projection: {
    title: 'Ta forme le jour J',
    what: 'Une projection de ta fraîcheur (CTL − ATL) jusqu’à ta prochaine course, en suivant les séances prévues.',
    read: [
      'La courbe descend pendant le travail et remonte pendant l’affûtage.',
      'Le repère à viser le jour d’un objectif : entre +5 et +25 (jusqu’à +35 pour une course de plus de 3 h).',
      'Pour une course de préparation, un peu de fatigue est normal : on ne s’affûte pas pour chaque course.',
    ],
    good: ['Une arrivée dans la zone visée le jour J.'],
    watch: ['Une arrivée très négative : tu risques d’arriver fatigué.'],
    todo: ['C’est une prévision : si tu sautes ou ajoutes des séances, elle change. Le coach ajuste l’affûtage tout seul.'],
  },
  endurance: {
    title: 'Endurance en sortie longue',
    what: 'De combien ta FC monte en deuxième moitié d’une sortie longue pour la même vitesse (pentes corrigées). On l’appelle aussi dérive cardiaque.',
    read: ['Plus le chiffre est bas, mieux ton moteur tient la durée.', 'La chaleur fait monter la dérive : les sorties à 24 °C ou plus sont mises à part.'],
    good: ['Sous 5 % : très bonne tenue.', 'Qui baisse au fil des semaines de sorties longues.'],
    watch: ['Au-dessus de 10 % de façon régulière : l’endurance de fond est à travailler.'],
    todo: ['Sorties longues vraiment faciles, bien hydraté et bien alimenté : c’est ce qui fait baisser la dérive.'],
  },
  climb: {
    title: 'Ta montée',
    what: 'La vitesse à laquelle tu prends du dénivelé (mètres par heure) selon la pente et ton cœur, apprise sur tes montées des 12 derniers mois.',
    read: [
      'Le tableau dit à quelle vitesse tu montes une pente de 5, 8 ou 12 % au haut de tes zones 2, 3 et 4 : un repère pour régler une côte ou une course.',
      'L’évolution compare tes montées des 6 dernières semaines à celles d’avant, à pente et cœur égaux. Une sortie varie d’environ 5 % d’une fois à l’autre : il en faut au moins 3 récentes.',
    ],
    good: ['Monter plus vite au même cœur : tu progresses en côte.'],
    watch: ['Monter moins vite au même cœur plusieurs semaines de suite : fatigue, chaleur ou manque de côtes.', 'La température compte : au chaud, le cœur monte plus pour le même effort.'],
    todo: ['Des séances de côte et des sorties vallonnées régulières font progresser ; à ton terrain plat, des escaliers ou un tapis incliné aident aussi.'],
  },
  recovery_hr: {
    title: 'Récupération après l’effort',
    what: 'De combien de battements ton cœur redescend dans les 2 minutes après l’arrêt d’une séance.',
    read: ['Plus le cœur redescend vite, mieux tu récupères.', 'Comparée à tes propres relevés des 90 derniers jours.'],
    good: ['Une baisse stable ou plus grande que d’habitude.'],
    watch: ['6 battements de moins que d’habitude sur plusieurs séances : fatigue possible.'],
    todo: ['Arrête-toi vraiment (pas en trottinant) à la fin pour que la mesure soit juste.'],
  },
  feeling_load: {
    title: 'Ressenti et charge',
    what: 'Ta charge jour par jour en barres, et sous chaque jour tes notes d’énergie et de bien-être du Ressenti.',
    read: ['On cherche un lien : est-ce que tes notes baissent quand la charge monte ?', 'Une baisse d’énergie un lendemain de grosse séance est normale ; sur plusieurs jours, non.'],
    good: ['Notes stables même pendant les semaines chargées.'],
    watch: ['Énergie ou bien-être en baisse sur 5 jours alors que la charge a monté de 20 % ou plus.'],
    todo: ['Note ton ressenti chaque jour : c’est la mesure la plus fiable, et le coach la prend en compte.'],
  },
  predictions: {
    title: 'Tes temps prédits',
    what: 'Le temps que ta montre pense que tu ferais aujourd’hui sur 5 km, 10 km, semi et marathon, relevé chaque jour.',
    read: [
      'Regarde la tendance sur plusieurs semaines, pas l’écart d’un jour.',
      'La montre suppose un entraînement adapté à la distance et une course à plat dans de bonnes conditions : en trail, c’est un repère de forme, pas un objectif.',
    ],
    good: ['Des temps qui baissent doucement pendant une préparation.'],
    watch: ['Des temps qui remontent plusieurs semaines de suite sans coupure ni période plus légère.'],
    todo: ['Les séances rapides (seuil, VMA) font le plus bouger les prédictions. Le coach se sert de ton historique pour estimer tes courses, pas de ces chiffres.'],
  },
  device_fitness: {
    title: 'Forme de ta montre',
    what: 'Les chiffres calculés par ta montre : récupération, VO2max estimée, seuil. Les temps prédits ont leur propre carte.',
    read: [
      'La récupération en % dit si la montre te juge prêt à un effort dur (100 % = complètement récupéré).',
      'La VO2max estimée bouge peu : regarde-la sur des semaines.',
      'Les prédictions supposent un entraînement adapté à la distance et des conditions idéales.',
    ],
    good: ['Récupération à 80 % ou plus avant une séance dure.', 'VO2max qui monte doucement.'],
    watch: ['Récupération basse plusieurs jours, avec une VFC basse.'],
    todo: ['Le coach regarde la récupération d’AVANT ta séance du jour : la baisse juste après un effort est normale.'],
  },
  trends: {
    title: 'Progression',
    what: 'Tes mesures sur plusieurs mois : volume, forme de fond, VO2max, VFC, FC au repos.',
    read: ['Regarde la direction générale, pas les creux d’une semaine.', 'Une saison normale alterne montée (préparation), pic (course) et creux (repos).'],
    good: ['Volume et forme de fond qui montent par paliers.', 'FC au repos qui baisse sur l’année.'],
    watch: ['Une forme de fond qui stagne malgré beaucoup de volume : plus de variété ou de repos aide souvent.'],
    todo: ['Compare la même période d’une année à l’autre pour voir tes vrais progrès.'],
  },
}

/** Une phrase sur TON chiffre du moment face à ta moyenne. */
export function personalReading(key: GuideKey, current: number | null | undefined, average: number | null | undefined): string | null {
  if (current == null || average == null || average === 0) return null
  const gap = (current - average) / average * 100
  const near = Math.abs(gap) < 5
  switch (key) {
    case 'hrv':
      if (near) return 'Ta VFC est dans ta moyenne : rien à signaler.'
      return gap > 0 ? `Ta VFC est ${Math.round(gap)} % au-dessus de ta moyenne : bonne récupération.` : `Ta VFC est ${Math.round(-gap)} % sous ta moyenne : regarde si ça dure plusieurs nuits.`
    case 'resting_hr': {
      const diff = Math.round(current - average)
      if (Math.abs(diff) < 3) return 'Ta FC au repos est dans ta moyenne : rien à signaler.'
      return diff > 0 ? `Ta FC au repos est ${diff} bpm au-dessus de ta moyenne${gap >= 7 ? ' : signe de fatigue ou de maladie qui couve' : ''}.` : `Ta FC au repos est ${-diff} bpm sous ta moyenne : bon signe.`
    }
    case 'sleep':
      if (near) return 'Ton sommeil est dans ta moyenne.'
      return gap > 0 ? 'Tu dors plus ou mieux que d’habitude : bon pour la récupération.' : `Ton sommeil est ${Math.round(-gap)} % sous ta moyenne : pense à te coucher plus tôt.`
    case 'stress':
      if (near) return 'Ton stress est dans ta moyenne.'
      return gap > 0 ? 'Ton stress est plus haut que d’habitude : sois indulgent sur l’entraînement.' : 'Ton stress est plus bas que d’habitude.'
    default:
      return null
  }
}

/** Fraîcheur expliquée en une phrase à partir de CTL et ATL. */
export function freshnessReading(ctl: number | null | undefined, atl: number | null | undefined): { value: number, text: string } | null {
  if (ctl == null || atl == null) return null
  const value = Math.round(ctl - atl)
  const text = value > 25 ? 'Très frais : bien avant une course, mais longtemps comme ça tu perds de la forme de fond.'
    : value >= 5 ? 'Frais et reposé : idéal pour une course.'
      : value > -10 ? 'Équilibré : ni fatigué ni vraiment reposé.'
        : value >= -20 ? 'En plein travail : c’est normal en préparation, tu progresses.'
          : 'Grosse fatigue d’entraînement : surveille ton sommeil et ta VFC.'
  return { value, text }
}
