import { Ban, BookMarked, CalendarRange, Flag, Gauge, HeartPulse, ShieldCheck } from 'lucide-react'

import type { HelpTopic } from '../types'


/**
 * « La méthode du coach » : comment le moteur décide, écrit pour l'athlète.
 * Chaque chiffre vient du moteur (voir CLAUDE.md) : à garder cohérent si une règle change.
 */
const group = 'La méthode du coach'

export const METHOD_TOPICS: HelpTopic[] = [
  {
    id: 'method',
    label: 'En bref',
    description: 'Les principes, sur une page.',
    group,
    icon: BookMarked,
    intro: 'Le coach d’OpenCoach applique des règles fixes, tirées de la recherche en entraînement d’endurance et de la pratique des entraîneurs. Il ne devine rien et n’utilise aucune intelligence artificielle : à situation égale, il décide pareil, et chaque décision s’explique.',
    see: [
      ['Progressif', 'Le volume monte par paliers, avec une semaine plus légère toutes les 3 à 4 semaines pour assimiler, selon ta tolérance à la fatigue.'],
      ['Surtout facile', 'La plupart du temps se court en endurance facile ; deux séances dures par semaine au plus.'],
      ['Tourné vers la course', 'Le programme se construit jusqu’à ta course principale, en phases : base, développement, spécifique, affûtage. Les autres courses sont préparées aussi.'],
      ['À l’écoute', 'Ta nuit, ta récupération et ton ressenti du jour sont lus chaque matin. Le coach te conseille ; c’est toi qui décides de déplacer, inverser ou annuler.'],
      ['Basé sur ce que tu fais vraiment', 'Chaque dimanche, la semaine suivante tient compte des séances réellement faites, pas du calendrier.'],
    ],
    related: ['method-season', 'method-intensity', 'method-load', 'method-day', 'method-races', 'method-never'],
  },
  {
    id: 'method-season',
    label: 'La saison',
    description: 'Phases, cycles et progression.',
    group,
    icon: CalendarRange,
    intro: 'Le coach compte les semaines depuis le début de ta préparation et jusqu’à ta course principale, et choisit pour chaque semaine une phase et une charge.',
    guides: [
      {
        title: 'Les quatre phases',
        steps: [
          'Base : construire le moteur aérobie et le corps (endurance, renforcement 35 à 45 min, premières séances de qualité).',
          'Renforcement : une séance au programme chaque semaine (sauf la semaine de course), et une seconde de 20 min proposée en option, jamais imposée : deux séances font mieux qu’une pour l’économie de course (Balsalobre-Fernández 2016, Blagrove 2018), mais c’est beaucoup pour débuter.',
          'Développement : plus d’intensité, la sortie longue s’allonge.',
          'Spécifique : séances à l’allure et sur le terrain de la course (côtes, descentes et D+ en trail) ; avant l’objectif, une semaine « intensité » et une semaine « volume » alternent.',
          'Semi ou marathon sur route : en spécifique, la séance de seuil devient « Allure semi » ou « Allure marathon », des blocs de 8 à 25 min à l’allure du jour J (temps visé, sinon temps estimé par le coach), guidés à l’allure sur la montre. Avec une seule séance de qualité dans la semaine, elle alterne avec le seuil (Daniels, Pfitzinger).',
          'Affûtage : deux semaines avant l’objectif, le volume baisse (environ 70 % puis 40 % du pic), l’intensité et le nombre de séances restent, pour arriver frais sans perdre le rythme. Pour un 5 ou un 10 km, une seule semaine suffit, à la moitié du volume.',
          'Course de 10 km ou moins : le seuil en développement, puis la VMA (l’allure de course) en spécifique.',
        ],
      },
      {
        title: 'Les cycles',
        steps: [
          'Deux à trois semaines de charge, puis une semaine allégée (deux si tu as choisi « Prudent », trois si tu as choisi « Endurci »), sauf dans les trois semaines avant une course : la semaine d’avant-course et la course jouent ce rôle.',
          'Récupération la semaine après une course, deux semaines après l’objectif.',
          'Aucune sortie prévue ne dépasse de plus de 15 % ta plus longue sortie des 30 derniers jours (courses comprises) : chez les coureurs, c’est une sortie bien plus longue que d’habitude qui blesse, plus que le volume de la semaine (Nielsen, BJSM 2025).',
          'En plus, une semaine prévue ne dépasse jamais 1,3 fois la moyenne de tes quatre dernières semaines.',
          'Reprendre le sport, Remise en forme, Partir de zéro : on passe à l’étape suivante après une semaine faite (au moins deux jours de course) ; sinon, la même semaine est refaite.',
          'Avant une course, la sortie longue monte vers une durée « pic » (environ les deux tiers de la durée de l’objectif, 4 h 30 au plus ; un peu plus de la moitié pour une course de préparation, 3 h 30 au plus), deux à trois semaines avant ; si le délai est trop court pour y arriver sans brûler d’étape, le coach vise moins et te le dit. Le débrief, le bilan et le mot du coach annoncent tous la durée que le programme a vraiment prévue.',
          'La sortie longue reste la plus longue séance de sa semaine : un footing s’arrête 10 minutes avant elle, quitte à raccourcir un peu la semaine.',
          'Séances manquées : la semaine suivante reste au même niveau, sans progresser ; une semaine trop courte est refaite 10 % plus bas.',
        ],
      },
      {
        title: 'Ton point faible',
        steps: [
          'Pour ta prochaine course (à partir de trois semaines avant), le coach compare quatre choses : tes montées (face au coût théorique de la pente, Minetti 2002), tes descentes, ta tenue en fin de sortie longue et ton allure au seuil par rapport à ta VMA. Celle qui te coûte le plus de temps devient ta priorité.',
          'Il ne regarde que ce qui compte pour cette course : les pentes pour un trail, la tenue pour une course de 2 h ou plus, la VMA jusqu’au semi. Sans mesure fiable, il ne dit rien ; si rien ne ressort, le plan reste équilibré.',
          'La priorité change la nature des séances, jamais leur nombre ni la charge : celle qui la travaille revient plus souvent, les autres qualités restent entretenues, et un trail garde toujours du travail en courant.',
          'Elle est choisie au début d’un bloc et gardée jusqu’à la semaine allégée (six semaines au plus). À la fin, le bilan compare tes mesures à celles d’avant, puis la priorité est revue.',
        ],
      },
      {
        title: 'Sans course prévue',
        steps: [
          'Le programme tourne autour de ton volume habituel, en cycles de quatre semaines (modérée, plus chargée, modérée, allégée), sans pic ni affûtage.',
          'Garder la forme : une séance de qualité par semaine, deux les semaines plus chargées.',
          'Gagner en vitesse : VMA et seuil chaque semaine de charge (deux séances dures au plus, jamais la semaine allégée), pendant huit semaines ; un demi-Cooper est proposé dans les deux dernières pour mesurer le progrès.',
          'Préparer un 5 km ou un 10 km : un chrono en solo à la fin du bloc (8 ou 10 semaines, date au choix), préparé comme une vraie course. Ton temps estime ta VMA ; tu choisis de la garder.',
          'Reprendre le sport, Remise en forme, Partir de zéro : endurance facile et renfo, sans séance dure (la remise en forme retrouve une séance de qualité après quatre semaines). Le volume part de la moitié de ton habitude pour une reprise ; partir de zéro, c’est de la marche-course jusqu’à 30 minutes de course continue. Aucun test pendant ces blocs.',
          'Un nouvel objectif commence le lundi suivant, ta semaine en cours ne bouge pas. Une course principale ajoutée passe devant l’objectif.',
        ],
      },
    ],
    tips: [
      'Le volume de ton profil est une moyenne, pas un plafond : le coach peut le dépasser et te prévient d’une grosse semaine. Pas le temps ? « Pas le temps de tout faire ? » retire des séances plutôt que de les raccourcir.',
      'Affûtage : Mujika et Padilla (2003), Bosquet et coll. (2007).',
      'Renforcement : général en base, force en développement, explosivité des jambes en spécifique, entretien sans sauts en affûtage et en récupération. Les exercices tournent d’une semaine à l’autre, s’adaptent à ton matériel et à tes gênes, et progressent vers une version plus dure quand tu les maîtrises.',
    ],
    related: ['method', 'method-intensity', 'plan'],
  },
  {
    id: 'method-intensity',
    label: 'L’intensité',
    description: 'Zones, allures et séances dures.',
    group,
    icon: Gauge,
    intro: 'Tes allures viennent de ta VMA, tes zones cardiaques de ton seuil. Le coach dose l’intensité pour progresser sans t’user.',
    see: [
      ['Endurance facile', '67 à 73 % de la VMA, sous le haut de la zone 2, d’une traite, sans échauffement : la base de tout. Courir plus doucement n’est jamais une faute.'],
      ['Seuil 1 (SV1)', 'Autour de 75 % de la VMA : l’allure « confortablement soutenue » des sorties rythme. Ce n’est pas une séance dure.'],
      ['Seuil (SV2)', 'Autour de 84,5 % de la VMA, en blocs : la séance dure la plus rentable pour le semi, le marathon et le trail.'],
      ['VMA et vitesse', 'Fractions de 30 s à 4 min, de 93 à 105 % de la VMA : plus la fraction est longue, plus l’allure baisse. Courtes en base, longues à l’approche de la course.'],
      ['Côtes et descentes', 'En trail, guidées au ressenti : la montre ne peut pas tenir une allure dans une pente.'],
    ],
    guides: [
      {
        title: 'Les règles',
        steps: [
          'Deux séances dures par semaine au plus (seuil, VMA, côtes, descentes), jamais le lendemain d’une sortie longue, et la veille d’une grosse sortie longue reste facile.',
          'À partir de 50 ans (d’après la date de naissance de ton profil), on récupère plus lentement d’une séance intense (Tanaka et Seals 2008) : 72 h au moins entre deux séances dures, et aucune la veille ni le lendemain de la sortie longue. Une séance trop proche est échangée avec un footing, sinon elle devient une séance au seuil 1, qui ne compte pas comme dure. Le volume ne change pas. Quand tu déplaces une séance toi-même, un jour trop proche est seulement signalé et moins bien noté : tu gardes le choix.',
          'Niveau débutant : une seule séance dure par semaine, les autres deviennent des footings. En trail, le travail en courant et celui en côte ou en descente alternent d’une semaine à l’autre.',
          'Chaque séance dure démarre par 20 minutes d’échauffement au moins et finit par 10 minutes de retour au calme.',
          'Le nombre de répétitions monte sur trois séances du même type réellement faites (un nouvel athlète avancé part à mi-chemin, un expert au volume complet, seulement ses six premières semaines) ; deux séances de la même semaine n’ont jamais la même durée de répétition.',
          'À moins de deux mois de la course, plus de fractions sous 2 minutes : les intervalles de 2 à 4 minutes font passer plus de temps près de ta VO2max. À partir de 4 minutes, la récupération dure 3 minutes.',
          'Après trois séances de seuil ou de VMA faites en dix semaines, la séance peut s’allonger un peu (10 min pour le seuil, 5 pour la VMA), seulement une semaine de charge et si ta journée le permet.',
          'Sur la montre, les étapes de travail sont guidées à l’allure (± 5 s/km), le reste à la fréquence cardiaque.',
        ],
      },
    ],
    tips: [
      'Répartition de l’intensité : Seiler (2010), Stöggl et Sperlich (2014). Intervalles : Buchheit et Laursen (2013), Wen (2019), Fleckenstein (2024). Zones : Friel. Seuil 1 estimé au haut de la zone 2 quand aucune mesure ne le donne.',
    ],
    related: ['method', 'method-season', 'library'],
  },
  {
    id: 'method-load',
    label: 'La charge',
    description: 'Mesurer la fatigue sans s’affoler.',
    group,
    icon: HeartPulse,
    intro: 'La charge de chaque sortie vient de ta montre. Le coach la compare à tes habitudes pour repérer une montée trop rapide ou une fatigue qui s’installe.',
    see: [
      ['Forme (CTL − ATL)', 'Ta charge des six dernières semaines moins celle de la dernière. Très négative = fatigue ; mais si ta nuit, ta récupération et ta VFC vont bien, le coach considère que tu l’encaisses (récupération de la montre à 70 % au moins ; 80 % si tu as choisi « Prudent », 60 % si tu as choisi « Endurci »). Le conseil du jour la lit telle qu’au matin, avant ta séance : le soir d’une sortie longue, elle chute à cause de la séance elle-même, et ça ne compte que pour le lendemain.'],
      ['Rythme de la charge', 'Charge récente sur charge habituelle : de 0,8 à 1,3, ton rythme habituel ; au-delà de 1,5, ça monte vite (Gabbett, 2016). Un repère seulement : son lien avec les blessures est contesté (Impellizzeri), le coach s’appuie d’abord sur la règle sortie par sortie.'],
      ['Monotonie', 'Des jours trop semblables usent plus que des jours variés (Foster, 1998) : au-delà de 2, le coach le signale.'],
      ['VFC sur 7 jours', 'La variabilité cardiaque se juge sur la moyenne de la semaine, pas sur une seule nuit (Plews et coll., 2013).'],
    ],
    tips: [
      'La charge prévue d’une séance est recalée sur ce que ta montre a vraiment mesuré pour des séances semblables.',
      'Une mesure isolée hors norme ne change rien si tu te sens bien : ton ressenti compte.',
    ],
    related: ['method', 'method-day', 'health'],
  },
  {
    id: 'method-day',
    label: 'Le conseil du jour',
    description: 'Garder, faire attention, ou se reposer.',
    group,
    icon: ShieldCheck,
    intro: 'Chaque matin, le coach lit ta nuit (FC de repos, VFC, sommeil), la récupération de ta montre et ton ressenti, et donne un seul conseil.',
    see: [
      ['La garder', 'Tout va bien, ou une seule mesure est hors norme alors que tu te sens bien.'],
      ['Fais attention', 'Plusieurs signaux en baisse : le coach nomme la mesure en cause. Pars doucement, ou inverse avec une séance plus facile.'],
      ['Repos', 'Pas de séance prévue, ou malade : annuler est conseillé.'],
    ],
    tips: [
      'Le coach ne raccourcit et n’allège jamais une séance tout seul : tu déplaces, inverses, annules ou gardes.',
      'Une séance facile (endurance, récupération) se garde même un jour moyen : il n’y a rien de plus facile à proposer.',
      'Une gêne qui revient trois jours sur trois semaines au même endroit est signalée, avec un renvoi vers un kiné ou un médecin.',
    ],
    related: ['method', 'feeling', 'today'],
  },
  {
    id: 'method-races',
    label: 'Les courses',
    description: 'Objectif, préparation, entraînement.',
    group,
    icon: Flag,
    intro: 'Ta course principale fixe la saison. Les autres courses sont préparées selon ce que tu en fais.',
    see: [
      ['Objectif principal', 'Les phases et l’affûtage (deux semaines, une pour un 5 ou 10 km) se calent sur lui ; les trois derniers jours restent légers.'],
      ['Course de préparation', 'Phase avancée si elle est longue, affûtage seulement la semaine de la course, récupération la semaine d’après.'],
      ['Course d’entraînement', 'Elle remplace la sortie longue de sa semaine : deux jours faciles avant et après, pas d’affûtage.'],
      ['Répétition générale', 'Préparée comme une course de préparation, avec un plan de course pour tester l’allure et le ravitaillement.'],
      ['Temps estimé', 'Moyenne de tes trois meilleurs efforts comparables des douze derniers mois ; la VMA ne complète que s’il en manque.'],
    ],
    related: ['method', 'races'],
  },
  {
    id: 'method-never',
    label: 'Ce qu’il ne fait jamais',
    description: 'Les limites, voulues.',
    group,
    icon: Ban,
    intro: 'Certaines décisions restent toujours les tiennes.',
    see: [
      ['Pas d’avis médical', 'En cas de douleur, de malaise ou de doute, consulte. Le coach ne pose aucun diagnostic.'],
      ['Rien sans toi', 'Un test de VMA ou de seuil proposé la semaine allégée, une nouvelle VMA, un nouveau seuil, un autre niveau ou une autre tolérance à la fatigue, une séance allégée pour la chaleur, une sortie associée à une séance : tout est proposé, rien n’est appliqué sans ton accord.'],
      ['Pas d’intelligence artificielle', 'Le programme vient de règles fixes. CoachIA, s’il est installé, discute et explique avec ton propre compte, mais ne décide rien.'],
      ['Pas de saisie fastidieuse', 'Ta montre fournit les données ; seul le ressenti du jour se note.'],
    ],
    related: ['method'],
  },
]
