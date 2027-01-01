/**
 * Motifs des cartes foncées : des lignes propres à chaque page, calculées une fois.
 * Cadre de 400 × 200, dessin à droite. `bottom` : le motif repose sur le bas de la carte.
 */

export type NightMotif =
  | 'coach' | 'week' | 'trace' | 'pulse' | 'smile' | 'contours' | 'weights' | 'weather' | 'drop'
  | 'tread' | 'steps' | 'papers' | 'progress' | 'route' | 'shelves' | 'signal' | 'track' | 'network'

export interface MotifLine { d: string, width: number, opacity: number, fill?: number, dash?: boolean }
type Point = [number, number]

const round = (value: number) => Math.round(value * 10) / 10
const range = <T>(count: number, make: (index: number) => T): T[] => Array.from({ length: count }, (_, index) => make(index))

/** Courbe lisse qui passe par tous les points. */
function smooth(points: Point[]): string {
  let d = `M${round(points[0][0])} ${round(points[0][1])}`
  for (let index = 0; index < points.length - 1; index++) {
    const before = points[Math.max(index - 1, 0)]
    const from = points[index]
    const to = points[index + 1]
    const after = points[Math.min(index + 2, points.length - 1)]
    d += `C${round(from[0] + (to[0] - before[0]) / 6)} ${round(from[1] + (to[1] - before[1]) / 6)} ${round(to[0] - (after[0] - from[0]) / 6)} ${round(to[1] - (after[1] - from[1]) / 6)} ${round(to[0])} ${round(to[1])}`
  }
  return d
}

const circle = (x: number, y: number, r: number) => `M${round(x - r)} ${round(y)}a${r} ${r} 0 1 0 ${2 * r} 0a${r} ${r} 0 1 0 ${-2 * r} 0Z`
const pill = (x: number, y: number, w: number, h: number, r: number) =>
  `M${round(x + r)} ${round(y)}h${round(w - 2 * r)}a${r} ${r} 0 0 1 ${r} ${r}v${round(h - 2 * r)}a${r} ${r} 0 0 1 ${-r} ${r}h${round(2 * r - w)}a${r} ${r} 0 0 1 ${-r} ${-r}v${round(2 * r - h)}a${r} ${r} 0 0 1 ${r} ${-r}Z`
const line = (d: string, width = 1.1, opacity = 1): MotifLine => ({ d, width, opacity })
const dot = (x: number, y: number, r: number, opacity = 1): MotifLine => ({ d: circle(x, y, r), width: 0, opacity, fill: 1 })

function contours(): MotifLine[] {
  return range(9, (ring) => {
    const size = 12 + ring * 17
    return line(smooth(range(25, (step): Point => {
      const angle = step / 24 * 2 * Math.PI
      const radius = size * (1 + 0.17 * Math.sin(2 * angle + 0.6 + ring * 0.1) + 0.1 * Math.sin(3 * angle + 1 + ring * 0.22) + 0.05 * Math.sin(5 * angle))
      return [320 + radius * 1.25 * Math.cos(angle), 96 + radius * 0.82 * Math.sin(angle)]
    })), ring % 4 === 0 ? 2 : 1, 1 - ring * 0.07)
  })
}

const MAKERS: Record<NightMotif, () => MotifLine[]> = {
  /** Analyse du coach : une cible et ses repères. */
  coach: () => [
    ...range(6, (ring): MotifLine => ({ d: circle(335, 100, 22 + ring * 26), width: 1.2, opacity: 1 - ring * 0.13, dash: ring % 2 === 1 })),
    ...([[1, -40], [2, 150], [3, -120], [4, 195]] as Point[]).map(([ring, degrees]) => {
      const angle = degrees * Math.PI / 180
      return dot(335 + (22 + ring * 26) * Math.cos(angle), 100 + (22 + ring * 26) * Math.sin(angle), 5)
    }),
    dot(335, 100, 7),
  ],
  /** Plan : les sept jours en barres. */
  week: () => [70, 118, 46, 140, 88, 60, 165].map((height, day) => ({
    d: pill(182 + day * 31, 212 - height, 20, height + 20, 10), width: 1.3, opacity: 1, fill: day === 3 || day === 6 ? 0.28 : undefined,
  })),
  /** Activités et séances : une trace et ses échos. */
  trace: () => range(7, echo => line(
    smooth(range(15, (step): Point => [140 + step * 20, 100 + 52 * Math.sin(step * 0.62 + 0.4) + 18 * Math.sin(step * 1.3) + (echo - 3) * 11])),
    echo === 3 ? 2.6 : 1, echo === 3 ? 1 : 0.5 - Math.abs(echo - 3) * 0.1,
  )),
  /** Forme : un pouls. */
  pulse: () => range(6, (echo) => {
    const y = 70 + echo * 19
    const s = 1 - echo * 0.13
    return line(`M120 ${y}H220l9 ${round(-10 * s)}l9 ${round(10 * s)}h12l7 ${round(12 * s)}l13 ${round(-62 * s)}l14 ${round(78 * s)}l9 ${round(-28 * s)}h16l10 ${round(-14 * s)}l11 ${round(14 * s)}H420`, echo ? 1 : 2.4, echo ? 0.62 - echo * 0.09 : 1)
  }),
  /** Ressenti : un sourire. */
  smile: () => [
    ...range(8, echo => line(`M${250 - echo * 17} ${84 - echo * 3}Q325 ${150 + echo * 18} ${400 + echo * 17} ${84 - echo * 3}`, echo ? 1.1 : 2.6, echo ? 0.75 - echo * 0.08 : 1)),
    dot(290, 52, 6),
    dot(360, 52, 6),
  ],
  /** Courses : des courbes de niveau. */
  contours,
  /** Renfo : les disques d'une barre. */
  weights: () => [
    ...[26, 58, 86, 74, 44].map((half, disc): MotifLine => ({ d: pill(226 + disc * 25, 100 - half, 18, half * 2, 8), width: 1.4, opacity: 1, fill: disc === 2 ? 0.25 : undefined })),
    line('M130 94H226M130 106H226M344 94H410M344 106H410', 1.4),
  ],
  /** Météo : le soleil et le vent. */
  weather: () => [
    ...range(7, ring => line(circle(345, 52, 24 + ring * 17), ring ? 1.1 : 2.2, 1 - ring * 0.13)),
    ...range(5, gust => line(smooth(range(13, (step): Point => [130 + step * 24, 150 + gust * 12 + 9 * Math.sin(step * 0.9 + gust * 0.5)])), 1.2, 0.75 - gust * 0.1)),
  ],
  /** Nutrition : une goutte. */
  drop: () => range(8, (echo) => {
    const s = 0.32 + echo * 0.2
    const at = (x: number, y: number) => `${round(325 + x * s)} ${round(92 + echo * 2 + y * s)}`
    const r = round(44 * s)
    return line(`M${at(0, -62)}C${at(26, -26)} ${at(44, -4)} ${at(44, 20)}A${r} ${r} 0 0 1 ${at(-44, 20)}C${at(-44, -4)} ${at(-26, -26)} ${at(0, -62)}Z`, echo ? 1.1 : 2.2, 1 - echo * 0.1)
  }),
  /** Matériel : les crampons d'une semelle. */
  tread: () => range(7, row => range(8, (stud) => {
    const strong = (stud + row) % 3 === 0
    return line(`M${190 + stud * 30 + (row % 2) * 15 - 11} ${19 + row * 30}l11 -12l11 12`, strong ? 2.6 : 1.3, strong ? 1 : 0.55)
  })).flat(),
  /** Budget : la dépense qui monte, mois par mois. */
  steps: () => {
    const heights = [18, 26, 40, 44, 62, 70, 94, 102, 128, 150]
    return [
      ...range(3, echo => line(`M150 ${196 + echo * 13}${heights.map((height, month) => `H${176 + month * 25}V${196 - height + echo * 13}`).join('')}H420`, echo ? 1 : 2.4, echo ? 0.55 - echo * 0.15 : 1)),
      ...heights.map((height, month) => line(`M${176 + month * 25} ${196 - height}V210`, 1, 0.3)),
    ]
  },
  /** Mes documents : des feuilles empilées en éventail. */
  papers: () => range(6, (sheet) => {
    const angle = (9 - sheet * 7) * Math.PI / 180
    const at = (x: number, y: number) => `${round(345 - sheet * 9 + x * Math.cos(angle) - y * Math.sin(angle))} ${round(106 + x * Math.sin(angle) + y * Math.cos(angle))}`
    const frame = `M${at(-44, -73)}L${at(44, -73)}Q${at(56, -73)} ${at(56, -61)}L${at(56, 61)}Q${at(56, 73)} ${at(44, 73)}L${at(-44, 73)}Q${at(-56, 73)} ${at(-56, 61)}L${at(-56, -61)}Q${at(-56, -73)} ${at(-44, -73)}Z`
    const text = sheet ? '' : `M${at(-32, -32)}L${at(32, -32)}M${at(-32, -10)}L${at(32, -10)}M${at(-32, 12)}L${at(8, 12)}`
    return line(frame + text, sheet ? 1.1 : 2, 1 - sheet * 0.14)
  }),
  /** Progression : des courbes qui montent. */
  progress: () => range(8, echo => line(
    smooth(range(12, (step): Point => [150 + step * 24, 186 + echo * 9 - 13 * step - 1.1 * step * step * (1 - echo * 0.08) + 7 * Math.sin(step * 1.4)])),
    echo ? 1 : 2.6, echo ? 0.7 - echo * 0.07 : 1,
  )),
  /** Navigation : un parcours entre deux points, sur les courbes de niveau. */
  route: () => [
    ...contours().map(item => ({ ...item, width: 1, opacity: item.opacity * 0.45 })),
    { d: smooth([[214, 160], [248, 128], [284, 138], [306, 96], [346, 92], [362, 46]]), width: 2.6, opacity: 1, dash: true },
    line(circle(214, 160, 7), 2.4),
    dot(362, 46, 8),
  ],
  /** Bibliothèque : des livres sur leurs étagères. */
  shelves: () => [
    ...[[200, 62], [219, 74], [238, 54], [262, 80], [281, 66], [300, 74], [330, 58], [349, 78], [368, 68]].map(([x, height], book): MotifLine => ({ d: pill(x, 96 - height, 15, height, 3), width: 1.2, opacity: 0.9, fill: book % 4 === 1 ? 0.28 : undefined })),
    ...[[212, 64], [231, 76], [255, 58], [274, 70], [304, 78], [323, 60], [342, 72], [372, 66]].map(([x, height], book): MotifLine => ({ d: pill(x, 192 - height, 15, height, 3), width: 1.2, opacity: 0.7, fill: book % 4 === 2 ? 0.28 : undefined })),
    line('M170 96H420M170 192H420', 2),
  ],
  /** Notifications : des ondes qui partent d'un point. */
  signal: () => [
    ...range(8, wave => line(`M${round(372 - 0.94 * (26 + wave * 23))} ${round(40 + 0.34 * (26 + wave * 23) * -1)}A${26 + wave * 23} ${26 + wave * 23} 0 0 0 ${round(372 + 0.34 * (26 + wave * 23))} ${round(40 + 0.94 * (26 + wave * 23))}`, wave ? 1.3 : 2.4, 1 - wave * 0.1)),
    dot(372, 40, 8),
  ],
  /** Profils : les couloirs d'une piste. */
  track: () => range(7, lane => line(pill(262 - lane * 15, 74 - lane * 15, 200 + lane * 30, 52 + lane * 30, 26 + lane * 15), lane % 3 === 0 ? 2 : 1.1, 1 - lane * 0.1)),
  /** Administration : des machines reliées. */
  network: () => {
    const nodes: Point[] = [[226, 128], [262, 54], [300, 148], [322, 84], [378, 38], [376, 128], [330, 190]]
    const links = [[0, 1], [0, 2], [1, 3], [2, 3], [3, 4], [3, 5], [4, 5], [2, 6], [5, 6], [1, 4]]
    return [
      ...links.map(([from, to]) => line(`M${nodes[from].join(' ')}L${nodes[to].join(' ')}`, 1.1, 0.6)),
      ...nodes.map(([x, y], index) => dot(x, y, index === 3 ? 9 : 5)),
      line(circle(322, 84, 20), 1.3),
    ]
  },
}

const ON_FLOOR = new Set<NightMotif>(['week', 'steps', 'progress'])
const cache = new Map<NightMotif, MotifLine[]>()

export const NIGHT_MOTIFS = Object.keys(MAKERS) as NightMotif[]
export const restsOnFloor = (motif: NightMotif) => ON_FLOOR.has(motif)

export function motifLines(motif: NightMotif): MotifLine[] {
  const known = cache.get(motif)
  if (known) return known
  const lines = MAKERS[motif]()
  cache.set(motif, lines)
  return lines
}
