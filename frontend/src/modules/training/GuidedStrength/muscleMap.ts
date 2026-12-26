/**
 * Carte des muscles travaillés par une séance de renforcement : chaque
 * exercice sollicite des muscles (principal 1, secondaire moins), pondérés par
 * les séries faites. Silhouettes de face et de dos dans une boîte de 100 × 190,
 * en chemins SVG : les mêmes servent à l'écran (SVG) et à l'image (canvas).
 * Règles pures.
 */

export type Muscle =
  | 'pecs' | 'epaules' | 'biceps' | 'triceps' | 'avantBras' | 'abdos' | 'obliques'
  | 'dos' | 'trapezes' | 'lombaires' | 'fessiers' | 'quadriceps' | 'ischios' | 'mollets'

export const MUSCLE_LABELS: Record<Muscle, string> = {
  pecs: 'Pectoraux',
  epaules: 'Épaules',
  biceps: 'Biceps',
  triceps: 'Triceps',
  avantBras: 'Avant-bras',
  abdos: 'Abdominaux',
  obliques: 'Obliques',
  dos: 'Dos',
  trapezes: 'Trapèzes',
  lombaires: 'Lombaires',
  fessiers: 'Fessiers',
  quadriceps: 'Quadriceps',
  ischios: 'Ischios',
  mollets: 'Mollets',
}

type Load = Partial<Record<Muscle, number>>

/** Du plus précis au plus général : la première règle qui reconnaît le nom l'emporte. */
const RULES: [RegExp, Load][] = [
  [/curl biceps \+ extension/, { biceps: 1, triceps: 1, avantBras: 0.4 }],
  [/gainage (avec toucher|dynamique)/, { abdos: 1, epaules: 0.6, triceps: 0.3 }],
  [/pompes piquées/, { epaules: 1, triceps: 0.6, trapezes: 0.3 }],
  [/pompes serrées/, { triceps: 1, pecs: 0.6, epaules: 0.4, abdos: 0.3 }],
  [/pompe/, { pecs: 1, triceps: 0.6, epaules: 0.5, abdos: 0.3 }],
  [/dips/, { triceps: 1, pecs: 0.5, epaules: 0.4 }],
  [/développé élastique/, { pecs: 1, triceps: 0.5, epaules: 0.4 }],
  [/développé couché/, { pecs: 1, triceps: 0.6, epaules: 0.4 }],
  [/écartés à l'élastique/, { trapezes: 1, epaules: 0.6, dos: 0.5 }],
  [/écarté/, { pecs: 1, epaules: 0.4 }],
  [/thruster|\+ développé/, { quadriceps: 1, fessiers: 0.7, epaules: 0.8, triceps: 0.4 }],
  [/développé/, { epaules: 1, triceps: 0.6, trapezes: 0.3 }],
  [/élévation/, { epaules: 1, trapezes: 0.4 }],
  [/leg curl/, { ischios: 1, fessiers: 0.5 }],
  [/curl marteau/, { biceps: 1, avantBras: 0.8 }],
  [/curl/, { biceps: 1, avantBras: 0.5 }],
  [/extension triceps/, { triceps: 1 }],
  [/renegade/, { dos: 1, abdos: 0.8, biceps: 0.4, epaules: 0.4 }],
  [/fente arrière \+ rowing/, { quadriceps: 1, fessiers: 0.8, dos: 0.7, biceps: 0.3 }],
  [/traction/, { dos: 1, biceps: 0.7, avantBras: 0.4 }],
  [/face pull/, { epaules: 1, trapezes: 0.7, dos: 0.4 }],
  [/rowing|tirage/, { dos: 1, biceps: 0.5, trapezes: 0.5 }],
  [/y-t-w/, { trapezes: 1, dos: 0.6, epaules: 0.5 }],
  [/swing/, { fessiers: 1, ischios: 0.8, lombaires: 0.5, epaules: 0.3 }],
  [/burpee/, { quadriceps: 0.7, pecs: 0.6, abdos: 0.5, epaules: 0.4 }],
  [/mountain/, { abdos: 1, epaules: 0.5, quadriceps: 0.3 }],
  [/jumping jack/, { mollets: 0.8, quadriceps: 0.5, epaules: 0.5 }],
  [/squat jack/, { quadriceps: 1, fessiers: 0.8, mollets: 0.5 }],
  [/patineur/, { fessiers: 1, quadriceps: 0.8, mollets: 0.5 }],
  [/pogo/, { mollets: 1, quadriceps: 0.3 }],
  [/sauté|saut|bond/, { quadriceps: 1, fessiers: 0.8, mollets: 0.6 }],
  [/reverse nordic/, { quadriceps: 1, abdos: 0.3 }],
  [/nordic/, { ischios: 1 }],
  [/soulevé de terre|good morning/, { ischios: 1, fessiers: 0.8, lombaires: 0.6 }],
  [/ruade/, { fessiers: 1, ischios: 0.4, lombaires: 0.2 }],
  [/pont fessier élastique/, { fessiers: 1, ischios: 0.5 }],
  [/abduction|coquillage/, { fessiers: 1 }],
  [/marche latérale/, { fessiers: 1, quadriceps: 0.3 }],
  [/pont|hip thrust/, { fessiers: 1, ischios: 0.6 }],
  [/mollet/, { mollets: 1 }],
  [/pistol/, { quadriceps: 1, fessiers: 0.9, mollets: 0.3 }],
  [/assis-debout/, { quadriceps: 1, fessiers: 0.8, ischios: 0.3 }],
  [/squat bulgare|cosaque/, { quadriceps: 1, fessiers: 0.9, ischios: 0.4 }],
  [/montée de genou/, { quadriceps: 1, fessiers: 1, mollets: 0.3 }],
  [/fente isométrique/, { quadriceps: 1, fessiers: 0.6 }],
  [/chaise|descente de marche/, { quadriceps: 1, fessiers: 0.4 }],
  [/squat/, { quadriceps: 1, fessiers: 0.8, ischios: 0.3 }],
  [/fente|step|montée|marche/, { quadriceps: 1, fessiers: 0.9, ischios: 0.4 }],
  [/creuse/, { abdos: 1, lombaires: 0.2 }],
  [/crunch/, { obliques: 1, abdos: 0.8 }],
  [/nage au sol/, { lombaires: 1, dos: 0.5, fessiers: 0.4, epaules: 0.3 }],
  [/gainage latéral/, { obliques: 1, abdos: 0.5, epaules: 0.3 }],
  [/gainage/, { abdos: 1, epaules: 0.3, lombaires: 0.3 }],
  [/rotation|pallof/, { obliques: 1, abdos: 0.6 }],
  [/dead bug/, { abdos: 1 }],
  [/bird dog/, { lombaires: 1, fessiers: 0.6, abdos: 0.4 }],
  [/superman/, { lombaires: 1, fessiers: 0.5, trapezes: 0.3 }],
]

export function musclesFor(name: string): Load {
  const lowered = name.toLowerCase()
  return RULES.find(([pattern]) => pattern.test(lowered))?.[1] ?? {}
}

/** Intensité de 0 à 1 par muscle : poids × séries faites, rapporté au muscle le plus sollicité. */
export function workedMuscles(items: { name: string; sets: number }[]): Partial<Record<Muscle, number>> {
  const totals: Partial<Record<Muscle, number>> = {}
  for (const item of items) {
    if (item.sets <= 0) continue
    for (const [muscle, weight] of Object.entries(musclesFor(item.name)) as [Muscle, number][]) {
      totals[muscle] = (totals[muscle] ?? 0) + weight * item.sets
    }
  }
  const top = Math.max(0, ...Object.values(totals))
  if (top === 0) return {}
  return Object.fromEntries(Object.entries(totals).map(([muscle, value]) => [muscle, value / top]))
}

/** Les muscles les plus travaillés (au moins la moitié du plus sollicité), quatre au plus. */
export function mainMuscles(worked: Partial<Record<Muscle, number>>): Muscle[] {
  return (Object.entries(worked) as [Muscle, number][])
    .filter(([, value]) => value >= 0.5)
    .sort((a, b) => b[1] - a[1])
    .slice(0, 4)
    .map(([muscle]) => muscle)
}


// --- Silhouettes ------------------------------------------------------------

export interface Region {
  d: string
  /** Absent : partie du corps sans muscle à colorer (tête, mains, genoux…). */
  muscle?: Muscle
}

export const BODY_WIDTH = 100
export const BODY_HEIGHT = 190

const ellipse = (cx: number, cy: number, rx: number, ry: number) =>
  `M${cx - rx} ${cy}a${rx} ${ry} 0 1 0 ${2 * rx} 0a${rx} ${ry} 0 1 0 ${-2 * rx} 0z`

/** Paire symétrique autour de l'axe du corps (x = 50). */
const pair = (cx: number, cy: number, rx: number, ry: number, muscle?: Muscle): Region[] =>
  [{ d: ellipse(cx, cy, rx, ry), muscle }, { d: ellipse(BODY_WIDTH - cx, cy, rx, ry), muscle }]

/** Chemin et son miroir (coordonnées absolues M/L/C/Q uniquement). */
const mirrored = (d: string, muscle?: Muscle): Region[] => [
  { d, muscle },
  { d: d.replace(/(-?\d+(?:\.\d+)?) (-?\d+(?:\.\d+)?)/g, (_, x, y) => `${BODY_WIDTH - Number(x)} ${y}`), muscle },
]

const COMMON_TOP: Region[] = [
  { d: ellipse(50, 13, 9, 11) },
  { d: 'M46 23L54 23L54 30L46 30Z' },
  ...pair(19, 93, 3.5, 4.5),
  ...pair(42, 141, 5, 4),
  ...pair(41, 182, 5.5, 3.2),
]

export const BODY_FRONT: Region[] = [
  ...COMMON_TOP,
  ...pair(31, 39, 8, 8, 'epaules'),
  ...mirrored('M49 33C42 31 36 33 35 39L36 50C40 55 46 55 49 53Z', 'pecs'),
  { d: 'M42 56L58 56L58 84Q58 88 54 88L46 88Q42 88 42 84Z', muscle: 'abdos' },
  ...mirrored('M35 55L40 57L40 85L37 87Q34 70 35 55Z', 'obliques'),
  ...pair(25, 57, 5, 10, 'biceps'),
  ...pair(21, 78, 4.5, 11, 'avantBras'),
  { d: 'M37 90L63 90L61 100L39 100Z' },
  ...pair(42, 120, 7.5, 18, 'quadriceps'),
  ...pair(42, 162, 4.5, 15),
]

export const BODY_BACK: Region[] = [
  ...COMMON_TOP,
  { d: 'M40 29L60 29L56 44L50 50L44 44Z', muscle: 'trapezes' },
  ...pair(31, 39, 8, 8, 'epaules'),
  ...mirrored('M36 45L44 47L49 53L49 70L40 72Q35 58 36 45Z', 'dos'),
  { d: 'M42 74L58 74L58 87L42 87Z', muscle: 'lombaires' },
  ...pair(25, 57, 5, 10, 'triceps'),
  ...pair(21, 78, 4.5, 11, 'avantBras'),
  ...pair(43, 98, 7.5, 8.5, 'fessiers'),
  ...pair(42, 124, 6.5, 16, 'ischios'),
  ...pair(42, 160, 5, 13, 'mollets'),
]
