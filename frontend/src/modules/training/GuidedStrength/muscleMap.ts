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

// Corps d'un seul bloc (tête, cou, tronc, bassin, mains, genoux, pieds) sous les muscles,
// qui s'y posent avec un fin espace entre eux : une planche d'anatomie simplifiée.
const COMMON_BASE: Region[] = [
  { d: ellipse(50, 12, 8, 10) },
  { d: 'M45.5 20 Q50 24 54.5 20 L55.5 28 Q50 31 44.5 28 Z' },
  ...pair(21.5, 92.5, 2.8, 4.4),
  ...pair(42, 141.5, 4.2, 3.4),
  ...mirrored('M38.6 178 L45.4 178 Q47.4 181.5 46.4 184.5 L37.2 184.5 Q36.6 180 38.6 178 Z'),
]

/** Épaule (deltoïde), bras et avant-bras : même place devant et derrière. */
const ARMS = (upper: Muscle): Region[] => [
  ...mirrored('M37 29.5 C30 29 25.6 32.6 24.6 39.6 C24.3 43.6 25 46.6 26.6 48.4 C28.6 43 32 38.6 37.6 35.6 Z', 'epaules'),
  ...mirrored('M26.4 50 C24.4 54 23.6 59.4 24.4 64.2 C25.2 67 27.8 67.4 29.4 64.6 C31 59 30.8 53.2 28.8 49.2 Z', upper),
  ...mirrored('M23.8 67.6 C21.6 72.6 20.2 79.6 19.8 86.6 L23.4 87.6 C25.8 80.6 27.8 74.6 28.6 68.6 Z', 'avantBras'),
]

export const BODY_FRONT: Region[] = [
  ...COMMON_BASE,
  { d: 'M50 26 C46 28 40 29.6 37.8 31.6 L49.2 32.4 L50.8 32.4 L62.2 31.6 C60 29.6 54 28 50 26 Z' },
  ...ARMS('biceps'),
  ...mirrored('M49.2 33.4 C44 32.4 39 33.2 37.4 36.4 C35.6 40.4 35.8 45.6 37.2 49 C41 51.8 45.8 52 49.2 50.4 Z', 'pecs'),
  ...mirrored('M43.2 53.2 L49.2 53 L49.2 61 L43.6 61.4 Q42.6 57.2 43.2 53.2 Z', 'abdos'),
  ...mirrored('M43.6 62.8 L49.2 62.6 L49.2 70.8 L43.8 71.2 Q43.2 67 43.6 62.8 Z', 'abdos'),
  ...mirrored('M43.8 72.6 L49.2 72.4 L49.2 81.2 L44 81.6 Q43.4 77 43.8 72.6 Z', 'abdos'),
  ...mirrored('M44.2 83 L49.2 82.8 L49.2 92.4 Q46.2 90.8 44.6 87.4 Z', 'abdos'),
  ...mirrored('M37.4 50.6 C38.8 52.4 40.8 53.2 41.8 54 L42.4 85.4 C40.2 83.4 38 79 37.2 72.6 C36.4 64.6 36.4 56.4 37.4 50.6 Z', 'obliques'),
  { d: 'M37.6 88.6 C40 93 44.6 96.6 50 97.8 C55.4 96.6 60 93 62.4 88.6 L63.6 100 Q50 106.6 36.4 100 Z' },
  ...mirrored('M36.8 102 C35 113 35.4 126.4 38 137 C40.2 139.6 44 139.6 46 137 C48.2 126 48.6 113 48 104 C45 105 39.8 104.4 36.8 102 Z', 'quadriceps'),
  ...mirrored('M38.4 146.4 C37.4 155.4 38.4 166.4 40 176.4 L44.6 176.4 C46.2 166.4 46.6 155.4 45.6 146.4 Z'),
]

export const BODY_BACK: Region[] = [
  ...COMMON_BASE,
  { d: 'M50 22.4 C47.4 27 41.4 29.4 35.6 31.6 C40.4 34.4 45.2 40.4 50 52.4 C54.8 40.4 59.6 34.4 64.4 31.6 C58.6 29.4 52.6 27 50 22.4 Z', muscle: 'trapezes' },
  ...ARMS('triceps'),
  ...mirrored('M37.8 37.4 C36.2 45.4 37.2 55.4 40.6 64.2 C43 70 46.8 72.4 49.2 73.2 L49.2 55 C46 47.4 42.2 41.6 37.8 37.4 Z', 'dos'),
  ...mirrored('M42.4 74 Q45.8 75.8 49.2 76.6 L49.2 88 L43.2 88 Q41.8 80.6 42.4 74 Z', 'lombaires'),
  ...mirrored('M37.6 89.6 C36 95.6 37 102.4 40.6 106.2 C44 108.4 47.6 107.6 49.4 104.6 L49.4 90.6 Q43.2 92.4 37.6 89.6 Z', 'fessiers'),
  ...mirrored('M37.2 108.6 C35.4 118.4 35.8 128.4 38.4 138 C40.8 140 44.4 140 46.4 137.2 C48.6 128.2 48.6 118.4 48 109.4 C45 110.6 40 110.4 37.2 108.6 Z', 'ischios'),
  ...mirrored('M38.2 146.4 C36.6 153.4 37 160.4 39.4 167.2 C41 172.2 43.8 172.2 45 167.2 C46.8 160.2 46.8 153.4 45.6 146.4 Z', 'mollets'),
  ...mirrored('M40.2 170.4 L44.6 170.4 L44.4 177.4 L40.6 177.4 Z'),
]
