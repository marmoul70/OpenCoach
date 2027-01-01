/**
 * Petit personnage articulé : une pose donne le bassin, le buste, les pieds
 * et les mains ; genoux et coudes sont calculés à longueur de membre fixe,
 * les proportions ne bougent donc jamais pendant un mouvement.
 */

export type Point = [number, number]
/** Cheville, puis direction de la pointe du pied en degrés (0 = à droite, 90 = vers le bas). */
export type Foot = [number, number, number]

export interface Pose {
  /** Bassin. */
  h: Point
  /** Inclinaison du buste et de la tête (0 = droit, 90 = couché vers la droite). */
  t: number
  hd: number
  /** Pied proche et pied éloigné (de face : gauche et droit du dessin). */
  n: Foot
  f: Foot
  /** Mains, depuis l'épaule (`rel`) ou à une place fixe. */
  a: Point
  b: Point
  /** Genoux imposés, sinon calculés. */
  kn?: Point
  kf?: Point
  /** Coudes imposés (avant-bras qui vient vers nous, donc raccourci), sinon calculés. */
  ea?: Point
  eb?: Point
  /** Longueur du buste quand il se penche vers nous. */
  tl?: number
}

type Segment = 'thigh' | 'shin' | 'torso' | 'upper' | 'fore' | 'farThigh' | 'farShin' | 'farUpper'
/** Zone qui tire ou travaille : portion d'un segment, décalée, et son épaisseur. */
export type Zone = [Segment, number, number, number?, number?, number?]
export type Load = 'dumbbells' | 'dumbbell' | 'kettlebell' | 'bar' | 'hipBar' | 'ball'

export interface Drawing {
  /** Une pose : image fixe ; plusieurs : aller-retour animé. */
  poses: Pose[]
  view?: 'side' | 'front'
  rel?: boolean
  /** Sens des coudes ; -1 : vers le bas ou l'arrière. */
  elbows?: [number, number]
  hot?: Zone[]
  arrows?: [number, number, number, number][]
  boxes?: [number, number, number, number][]
  cushion?: [number, number, number, number]
  /** Tapis vu de dessus : pas de ligne de sol. */
  above?: boolean
  load?: Load
  /** Point d'attache de l'élastique, « foot » sous le pied, « hands » tendu entre les mains, « knees » en boucle au-dessus des genoux. */
  band?: Point | 'foot' | 'hands' | 'knees'
  /** Tapis en perspective, de cette hauteur au bas du dessin : corps couché sur le côté, face à nous. */
  mat?: number
  /** De face : genoux franchement ouverts (sumo, cosaque), sinon ils viennent vers nous et s'écartent à peine. */
  open?: boolean
  /** Personnage de dos ou à plat ventre : pas de visage. */
  back?: boolean
  /** Geste rapide et enchaîné (gammes de course, jacks) ; la valeur = rebond en l'air entre deux appuis. */
  quick?: number
  eyesClosed?: boolean
}

export interface Shape {
  d?: string
  circle?: [number, number, number]
  color: string
  width?: number
  opacity?: number
  /** Forme pleine sans contour (membres, buste, chaussures, ombre). */
  fill?: boolean
  /** Ombre au sol (pas une partie du corps). */
  shadow?: boolean
  /** Zone qui travaille : son intensité suit le mouvement. */
  hot?: boolean
  /** Ombre, lumière ou finition : inutile sur une vignette. */
  detail?: boolean
}

/** Où en est le mouvement : 0 à la première pose, 1 à la dernière. */
export interface Motion {
  pose: Pose
  progress: number
  /** Vrai pendant l'aller (de la première pose vers la dernière). */
  forward: boolean
  /** Le corps est en train de bouger (pas à l'arrêt sur une pose). */
  moving: boolean
}

export const GROUND = 137
const THIGH = 34
const SHIN = 34
const TORSO = 38
const ARM = 21

const rad = (degrees: number) => degrees * Math.PI / 180
const between = (a: Point, b: Point, t: number): Point => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t]
const path = (...points: Point[]) => `M${points.map(p => `${p[0].toFixed(1)} ${p[1].toFixed(1)}`).join('L')}`

/** Articulation entre deux points, à longueurs fixes. */
function joint(a: Point, b: Point, first: number, second: number, side: number): Point {
  const dx = b[0] - a[0]
  const dy = b[1] - a[1]
  const real = Math.hypot(dx, dy) || 1
  const distance = Math.min(Math.max(real, 1), first + second - 0.01)
  const along = (first * first - second * second + distance * distance) / (2 * distance)
  const height = Math.sqrt(Math.max(0, first * first - along * along)) * side
  return [a[0] + (dx * along + dy * height) / real, a[1] + (dy * along - dx * height) / real]
}

/** Contour fermé lissé passant près des points (courbes Q entre milieux). */
function smooth(points: Point[]): string {
  const f = (p: Point) => `${p[0].toFixed(1)} ${p[1].toFixed(1)}`
  const last = points[points.length - 1]
  return `M${f(between(last, points[0], 0.5))}`
    + points.map((point, index) => `Q${f(point)} ${f(between(point, points[(index + 1) % points.length], 0.5))}`).join('')
    + 'Z'
}

/**
 * Silhouette d'un segment du corps : demi-largeurs de chaque côté, du début (0) à la fin (1).
 * Premier côté = dos de la jambe et du bras, devant du buste (personnage tourné vers la droite).
 */
type Profile = [number, number, number][]
interface Frame { at: (along: number, side: number) => Point; normal: Point }

function frameOf(a: Point, b: Point): Frame {
  const length = Math.hypot(b[0] - a[0], b[1] - a[1])
  const u: Point = length < 0.01 ? [0, -1] : [(b[0] - a[0]) / length, (b[1] - a[1]) / length]
  const normal: Point = [-u[1], u[0]]
  return { normal, at: (along, side) => [a[0] + u[0] * along * length + normal[0] * side, a[1] + u[1] * along * length + normal[1] * side] }
}

/** `caps` : arrondi au début et à la fin, en part de la demi-largeur (0 = coupé net, comme un ourlet). */
function limb(a: Point, b: Point, profile: Profile, caps: [number, number] = [1, 1]): string {
  const { at } = frameOf(a, b)
  const length = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1
  const first = profile[0]
  const end = profile[profile.length - 1]
  const cap = ([t, plus, minus]: [number, number, number], round: number, way: 1 | -1): Point[] => {
    const reach = (round * (plus + minus) / 2) / length * way
    const points: Point[] = [at(t + reach * 0.75, plus * 0.8), at(t + reach * 1.15, (plus - minus) / 2), at(t + reach * 0.75, -minus * 0.8)]
    return way > 0 ? points : points.reverse()
  }
  return smooth([
    ...profile.map(([t, plus]) => at(t, plus)),
    ...(caps[1] ? cap(end, caps[1], 1) : [at(end[0], end[1]), at(end[0], -end[2])]),
    ...[...profile].reverse().map(([t, , minus]) => at(t, -minus)),
    ...(caps[0] ? cap(first, caps[0], -1) : [at(first[0], -first[2]), at(first[0], first[1])]),
  ])
}

/** Lumière venue d'en haut à gauche. */
const LIGHT: Point = [-0.5, -0.87]

/**
 * Volume : un croissant clair du côté éclairé, un croissant d'ombre de l'autre. Leur force suit
 * l'orientation du segment, donc rien ne saute quand il tourne.
 */
function volume(a: Point, b: Point, profile: Profile): Shape[] {
  const { at, normal } = frameOf(a, b)
  const lit = normal[0] * LIGHT[0] + normal[1] * LIGHT[1]
  const crescent = (sign: 1 | -1, outer: number, inner: number): string => {
    const edge = profile.map(([t, plus, minus]) => [t, sign > 0 ? plus : minus] as const)
    const size = (t: number) => Math.sin(Math.PI * Math.min(1, Math.max(0, (t - edge[0][0]) / (edge[edge.length - 1][0] - edge[0][0]))))
    return smooth([
      ...edge.map(([t, half]) => at(t, sign * half * outer)),
      ...[...edge].reverse().map(([t, half]) => at(t, sign * half * (outer - (outer - inner) * size(t)))),
    ])
  }
  const side = lit >= 0 ? 1 : -1
  const strength = Math.min(1, Math.abs(lit) * 1.3)
  return [
    { d: crescent(side === 1 ? -1 : 1, 0.98, 0.15), color: 'shade', fill: true, opacity: 0.17 * strength, detail: true },
    { d: crescent(side, 0.82, 0.3), color: 'light', fill: true, opacity: 0.15 * strength, detail: true },
  ]
}

const THIGH_SHAPE: Profile = [[0, 8.6, 7.4], [0.3, 8.2, 8], [0.65, 6.6, 7], [0.88, 5.4, 5.8], [1, 5.1, 5.4]]
const SHORT_SHAPE: Profile = [[0, 9.2, 8.2], [0.25, 9.1, 8.8], [0.52, 8.1, 8.4]]
const SHIN_SHAPE: Profile = [[0, 5, 5.2], [0.14, 5.9, 5], [0.32, 6.9, 4.5], [0.6, 4.9, 3.9], [0.85, 3.3, 3.2], [1, 3.2, 3]]
const SHIN_FRONT: Profile = [[0, 5, 5], [0.14, 5.5, 5.5], [0.32, 6, 6], [0.6, 4.5, 4.5], [0.85, 3.2, 3.2], [1, 3, 3]]
const UPPER_SHAPE: Profile = [[0, 5.2, 5.2], [0.35, 4.7, 4.9], [0.7, 4, 4.5], [1, 3.6, 3.6]]
const SLEEVE_SHAPE: Profile = [[0, 6, 6], [0.25, 5.9, 6], [0.52, 5.3, 5.6]]
const FORE_SHAPE: Profile = [[0, 3.6, 3.6], [0.25, 4.3, 4], [0.6, 3.4, 3.2], [1, 2.5, 2.5]]
/** Buste de profil : devant (poitrine), puis dos. */
const TRUNK_SHAPE: Profile = [[0, 7.4, 7.6], [0.22, 6.9, 6.6], [0.45, 7.3, 6.9], [0.7, 9.6, 8.4], [0.88, 8.6, 8.4], [0.98, 5.6, 6.6]]
const TRUNK_FRONT: Profile = [[0.02, 10.8, 10.8], [0.25, 10.3, 10.3], [0.5, 12.2, 12.2], [0.75, 14.6, 14.6], [0.95, 14.2, 14.2], [1.05, 7, 7]]

/** Corps aligné des épaules aux chevilles (planches, pompes). */
export function aligned(shoulder: Point, ankle: Point): Pick<Pose, 'h' | 't'> {
  const length = Math.hypot(shoulder[0] - ankle[0], shoulder[1] - ankle[1])
  const x = (shoulder[0] - ankle[0]) / length
  const y = (shoulder[1] - ankle[1]) / length
  return { h: [shoulder[0] - TORSO * x, shoulder[1] - TORSO * y], t: Math.atan2(x, -y) * 180 / Math.PI }
}

/** Bassin déduit d'une épaule qui ne bouge pas (pont, hip thrust). */
export function fromShoulder(shoulder: Point, t: number): Pick<Pose, 'h' | 't'> {
  return { h: [shoulder[0] - TORSO * Math.sin(rad(t)), shoulder[1] + TORSO * Math.cos(rad(t))], t }
}

/** Main relative à l'épaule : elle tourne autour (angle et distance), au lieu d'aller en ligne droite. */
function turnOf(a: Point, b: Point, front: boolean): number {
  const from = Math.atan2(a[1], a[0])
  let turn = Math.atan2(b[1], b[0]) - from
  if (turn > Math.PI) turn -= 2 * Math.PI
  if (turn < -Math.PI) turn += 2 * Math.PI
  // De profil, un grand geste (bras qui passent du bas au-dessus de la tête) passe par l'avant.
  if (!front && Math.abs(turn) > 2.4) {
    const viaFront = (angle: number) => Math.cos(angle) > 0
    const mid = from + turn / 2
    if (!viaFront(mid)) turn = turn > 0 ? turn - 2 * Math.PI : turn + 2 * Math.PI
  }
  return turn
}

function arc(a: Point, b: Point, t: number, turn: number): Point {
  const ra = Math.hypot(a[0], a[1])
  const rb = Math.hypot(b[0], b[1])
  if (ra < 4 || rb < 4) return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t]
  const from = Math.atan2(a[1], a[0])
  const angle = from + turn * t
  const radius = ra + (rb - ra) * t
  return [radius * Math.cos(angle), radius * Math.sin(angle)]
}

/** Pied posé qui change de place : il se soulève en chemin (un pas), au lieu de glisser au sol. */
function step(a: Foot, b: Foot, t: number): Foot {
  const foot = a.map((value, index) => value + (b[index] - value) * t) as Foot
  const onGround = a[1] > GROUND - 12 && b[1] > GROUND - 12
  const distance = Math.abs(b[0] - a[0])
  if (onGround && distance > 8) foot[1] -= Math.sin(Math.PI * t) * Math.min(14, distance * 0.3)
  return foot
}

export function blend(from: Pose, to: Pose, t: number, { rel = false, front = false }: { rel?: boolean; front?: boolean } = {}): Pose {
  const mix = (a: number[], b: number[]) => a.map((value, index) => value + (b[index] - value) * t)
  const pose = { ...from }
  for (const key of ['h', 'kn', 'kf', 'ea', 'eb'] as const) {
    const a = from[key]
    const b = to[key]
    if (a && b) (pose as Record<string, unknown>)[key] = mix(a, b)
  }
  pose.n = step(from.n, to.n, t)
  pose.f = step(from.f, to.f, t)
  if (rel) {
    // De profil, deux bras qui font le même geste tournent dans le même sens (sinon l'un passe devant,
    // l'autre derrière) ; un balancier (course, bâtons, fentes) garde des sens opposés.
    const turnA = turnOf(from.a, to.a, front)
    const turnB = turnOf(from.b, to.b, front)
    const together = Math.hypot(from.a[0] - from.b[0], from.a[1] - from.b[1]) < 12 && Math.hypot(to.a[0] - to.b[0], to.a[1] - to.b[1]) < 12
    const same = !front && together && Math.sign(turnA) !== Math.sign(turnB)
      ? turnB - Math.sign(turnB) * 2 * Math.PI
      : turnB
    pose.a = arc(from.a, to.a, t, turnA)
    pose.b = arc(from.b, to.b, t, Math.abs(same) < 2 * Math.PI ? same : turnB)
  } else {
    pose.a = mix(from.a, to.a) as Point
    pose.b = mix(from.b, to.b) as Point
  }
  pose.t = from.t + (to.t - from.t) * t
  // La tête suit le buste avec un léger retard, comme dans un vrai geste.
  const late = ease(Math.min(1, Math.max(0, (t - 0.1) / 0.9)))
  pose.hd = from.hd + (to.hd - from.hd) * (t <= 0 || t >= 1 ? t : 0.65 * t + 0.35 * late)
  if (from.tl !== undefined || to.tl !== undefined) pose.tl = (from.tl ?? TORSO) + ((to.tl ?? TORSO) - (from.tl ?? TORSO)) * t
  return pose
}

const MOVE = 1.15
/** On descend en retenant (plus lent), on remonte plus franchement : le tempo d'un vrai squat ou d'une pompe. */
const DOWN = 1.2
const UP = 0.85
/** Arrêt sur la position de départ, et un peu plus long sur la position d'effort. */
const HOLD = 0.4
const HOLD_EFFORT = 0.7

/** Sauts : élan bref au sol, puis l'aller-retour en l'air. */
const HOLD_JUMP = 0.22
const MOVE_JUMP = 0.42
/** Gammes de course : on rebondit d'un appui à l'autre. */
const HOLD_QUICK = 0.06
const MOVE_QUICK = 0.46
/** Les pieds quittent le sol entre deux poses, alors qu'ils y sont sur une autre. */
const isJump = (poses: Pose[]) => {
  const off = (pose: Pose) => Math.max(pose.n[1], pose.f[1]) < GROUND - 9
  const shift = (a: Pose, b: Pose) => Math.abs(Math.max(a.n[1], a.f[1]) - Math.max(b.n[1], b.f[1]))
  return poses.some(off) && poses.some(pose => !off(pose)) && poses.every(pose => pose.t > -45 && pose.t < 60)
    && poses.some(a => poses.some(b => shift(a, b) > 6))
}

/** Accélération et freinage doux, comme un geste réel (départ et arrivée sans à-coup, milieu plus franc). */
const ease = (t: number) => t * t * t * (t * (t * 6 - 15) + 10)

/** Tout le corps décolle de quelques pixels (les mains suivent : elles sont relatives aux épaules). */
function lifted(pose: Pose, height: number): Pose {
  const up = <T extends number[]>(point: T) => point.map((value, index) => (index === 1 ? value - height : value)) as T
  return { ...pose, h: up(pose.h), n: up(pose.n), f: up(pose.f), ...(pose.kn && { kn: up(pose.kn) }), ...(pose.kf && { kf: up(pose.kf) }) }
}

/** Pose à l'instant `seconds` : aller-retour, avec un arrêt à chaque position. */
export function motionAt(poses: Pose[], seconds: number, drawing?: Pick<Drawing, 'rel' | 'view' | 'quick'>): Motion {
  if (poses.length < 2) return { pose: poses[0], progress: 1, forward: true, moving: false }
  const path = [...poses, ...poses.slice(1, -1).reverse()]
  const last = poses.length - 1
  // Durée de chaque étape : arrêt sur la pose de départ de l'étape, puis le geste.
  // Un saut : en l'air on ne s'arrête pas, et le geste est vif.
  const airborne = path.map(pose => pose.n[1] < GROUND - 9 && pose.f[1] < GROUND - 9 && isJump(poses))
  const quick = drawing?.quick !== undefined
  const holds: number[] = path.map((_, index) => (quick ? HOLD_QUICK : airborne[index] ? 0 : isJump(poses) ? HOLD_JUMP : index === last ? HOLD_EFFORT : HOLD))
  const moves = path.map((pose, index) => {
    if (quick) return MOVE_QUICK
    if (airborne[index] || airborne[(index + 1) % path.length]) return MOVE_JUMP
    const drop = path[(index + 1) % path.length].h[1] - pose.h[1]
    return MOVE * (drop > 6 ? DOWN : drop < -6 ? UP : 1)
  })
  const total = holds.reduce((sum, hold, index) => sum + hold + moves[index], 0)
  let time = seconds % total
  let index = 0
  while (index < path.length - 1 && time >= holds[index] + moves[index]) {
    time -= holds[index] + moves[index]
    index += 1
  }
  const t = Math.min(1, Math.max(0, (time - holds[index]) / moves[index]))
  // Gravité : on ralentit en montant vers le sommet du saut, on accélère en retombant.
  const landing = airborne[index] && !airborne[(index + 1) % path.length]
  const takeoff = !airborne[index] && airborne[(index + 1) % path.length]
  const eased = takeoff ? 1 - (1 - t) ** 2 : landing ? t * t : ease(t)
  const forward = index < last
  // Rang dans la liste des poses : 0 … last à l'aller, last … 0 au retour.
  const from = forward ? index : path.length - index
  const to = forward ? from + 1 : from - 1
  const pose = blend(path[index], path[(index + 1) % path.length], eased, { rel: drawing?.rel, front: drawing?.view === 'front' })
  return {
    pose: drawing?.quick ? lifted(pose, drawing.quick * Math.sin(Math.PI * t)) : pose,
    progress: (from + (to - from) * eased) / last,
    forward,
    moving: t > 0 && t < 1,
  }
}

/** `breath` : quelques dixièmes de pixel de buste en plus ou en moins (respiration) ; `effort` : 0 à 1, le muscle gonfle. */
export function figureShapes(drawing: Drawing, pose: Pose, { breath = 0, effort = 1 }: { breath?: number; effort?: number } = {}): Shape[] {
  const front = drawing.view === 'front'
  const t = rad(pose.t)
  const torso = (pose.tl ?? TORSO) + breath
  const hip = pose.h
  const shoulder: Point = [hip[0] + torso * Math.sin(t), hip[1] - torso * Math.cos(t)]
  const head: Point = [shoulder[0] + 19 * Math.sin(rad(pose.hd)), shoulder[1] - 19 * Math.cos(rad(pose.hd))]
  // De face, hanches et épaules sont écartées ; de profil, superposées.
  const offset = (from: Point, size: number): Point => (front ? [from[0] + size * Math.cos(t), from[1] + size * Math.sin(t)] : from)
  const hips: [Point, Point] = [offset(hip, -6), offset(hip, 6)]
  const shoulders: [Point, Point] = [offset(shoulder, -11), offset(shoulder, 11)]
  const ankles: [Point, Point] = [[pose.n[0], pose.n[1]], [pose.f[0], pose.f[1]]]
  // De face, un genou plié vient surtout vers nous : on n'en voit qu'un léger écart.
  const knee = (i: 0 | 1): Point => {
    const bent = joint(hips[i], ankles[i], THIGH, SHIN, front && i === 0 ? -1 : 1)
    return front && !drawing.open ? between(between(hips[i], ankles[i], 0.5), bent, 0.35) : bent
  }
  const knees: [Point, Point] = [pose.kn ?? knee(0), pose.kf ?? knee(1)]
  const hand = (value: Point, from: Point): Point => (drawing.rel ? [from[0] + value[0], from[1] + value[1]] : value)
  const hands: [Point, Point] = [hand(pose.a, shoulders[0]), hand(pose.b, shoulders[1])]
  const elbow = (i: 0 | 1): Point => {
    const side = drawing.elbows?.[i]
    if (side || !front) return joint(shoulders[i], hands[i], ARM, ARM, side ?? -1)
    // De face, un coude s'écarte du corps ; et il pend plutôt qu’il ne monte.
    const away = (point: Point) => (i === 0 ? -1 : 1) * ((point[0] - hip[0]) * Math.cos(t) + (point[1] - hip[1]) * Math.sin(t)) + point[1]
    const [one, two] = [joint(shoulders[i], hands[i], ARM, ARM, 1), joint(shoulders[i], hands[i], ARM, ARM, -1)]
    return away(one) > away(two) ? one : two
  }
  const elbows: [Point, Point] = [pose.ea ?? elbow(0), pose.eb ?? elbow(1)]

  const line = (color: string, width: number, ...points: Point[]): Shape => ({ d: path(...points), color, width })
  const solid = (color: string, d: string): Shape => ({ d, color, fill: true })
  const fine = (shape: Shape): Shape => ({ ...shape, detail: true })
  const shoe = (i: 0 | 1): Shape[] => {
    const foot = i === 0 ? pose.n : pose.f
    const angle = rad(foot[2])
    const c = Math.cos(angle)
    const s = Math.sin(angle)
    const at = (x: number, y: number): Point => [ankles[i][0] + x * c - y * s, ankles[i][1] + x * s + y * c]
    if (front) {
      // De face, la pointe vient vers nous : bout rond dans l'axe du tibia, à plat quand le pied est posé.
      const shin = [ankles[i][0] - knees[i][0], ankles[i][1] - knees[i][1]]
      const length = Math.hypot(shin[0], shin[1]) || 1
      const flat = Math.abs(pose.t) > 45 ? 0 : Math.min(1, Math.max(0, (ankles[i][1] - GROUND + 20) / 12))
      const down = [shin[0] / length * (1 - flat), shin[1] / length * (1 - flat) + flat]
      const size = Math.hypot(down[0], down[1]) || 1
      const [dx, dy] = [down[0] / size, down[1] / size]
      const cap = (x: number, y: number): Point => [ankles[i][0] + x * dy + y * dx, ankles[i][1] - x * dx + y * dy]
      // Pointe un peu tournée vers l'extérieur.
      const out = Math.abs(pose.t) > 45 ? 0 : c * 5
      const [left, right] = [Math.min(0, out), Math.max(0, out)]
      return [
        solid('shoe', smooth([cap(-4, -3), cap(4, -3), cap(5.6 + right, 1), cap(6 + right, 6), cap(3, 7), cap(-3, 7), cap(-6 + left, 6), cap(-5.6 + left, 1)])),
        fine(line('sole', 1.6, cap(-4.6 + left, 6.4), cap(4.6 + right, 6.4))),
      ]
    }
    return [
      solid('shoe', smooth([at(-4.6, -3.6), at(-1, -2.6), at(2.6, -4.2), at(6, -1.8), at(11.4, -0.4), at(13.2, 2.4), at(11, 3.8), at(-4, 3.8), at(-6.2, 2.6), at(-5.8, -1)])),
      solid('sole', smooth([at(-5.8, 2.1), at(4, 2.5), at(12.6, 1.9), at(12.8, 3.9), at(10, 4.4), at(-4, 4.4), at(-6, 3.8)])),
    ]
  }
  const leg = (i: 0 | 1): Shape[] => {
    const back = i === 1 && !front
    const far = back ? '-far' : ''
    const shin = front ? SHIN_FRONT : SHIN_SHAPE
    const [a, k, e] = [hips[i], knees[i], ankles[i]]
    return [
      solid(`skin${far}`, limb(k, e, shin)),
      ...(back ? [] : volume(k, e, shin)),
      solid(`skin${far}`, limb(a, k, THIGH_SHAPE)),
      ...(back ? [] : volume(a, k, THIGH_SHAPE)),
      fine(solid(`sock${far}`, limb(between(k, e, 0.83), between(k, e, 0.98), [[0, 3.5, 3.4], [1, 3.4, 3.3]], [0, 0.4]))),
      solid(`short${far}`, limb(a, k, SHORT_SHAPE, [1, 0])),
      ...(back ? [] : volume(a, k, SHORT_SHAPE)),
      ...shoe(i),
    ]
  }
  const arm = (i: 0 | 1): Shape[] => {
    const back = i === 1 && !front
    const far = back ? '-far' : ''
    const fore: Point = [hands[i][0] - elbows[i][0], hands[i][1] - elbows[i][1]]
    const length = Math.hypot(fore[0], fore[1]) || 1
    const fist: Point = [hands[i][0] + (fore[0] / length) * 4, hands[i][1] + (fore[1] / length) * 4]
    return [
      solid(`skin${far}`, limb(shoulders[i], elbows[i], UPPER_SHAPE)),
      ...(back ? [] : volume(shoulders[i], elbows[i], UPPER_SHAPE)),
      solid(`skin${far}`, limb(elbows[i], hands[i], FORE_SHAPE)),
      ...(back ? [] : volume(elbows[i], hands[i], FORE_SHAPE)),
      solid(`skin${far}`, limb(hands[i], fist, [[0, 2.9, 2.9], [0.6, 3.6, 3.4], [1, 3.3, 3.1]])),
      solid(`shirt${far}`, limb(shoulders[i], elbows[i], SLEEVE_SHAPE, [1, 0])),
      ...(back ? [] : volume(shoulders[i], elbows[i], SLEEVE_SHAPE)),
    ]
  }
  const turn = (x: number, y: number): Point => {
    const angle = rad(pose.hd)
    return [head[0] + x * Math.cos(angle) - y * Math.sin(angle), head[1] + x * Math.sin(angle) + y * Math.cos(angle)]
  }
  const outline = (color: string, ...points: Point[]): Shape => solid(color, smooth(points.map(([x, y]) => turn(x, y))))
  const dot = (x: number, y: number, r: number, color: string): Shape => ({ circle: [...turn(x, y), r], color })
  const headShapes: Shape[] = drawing.back
    ? [
        dot(-9.2, 1, 2.2, 'skin'), dot(9.2, 1, 2.2, 'skin'),
        outline('hair', [-9.6, -3], [-7, -10.5], [0, -13], [7, -10.5], [9.6, -3], [8, 5], [4, 9], [-4, 9], [-8, 5]),
      ]
    : front
      ? [
          dot(-9, 0.5, 2.3, 'skin'), dot(9, 0.5, 2.3, 'skin'),
          outline('skin', [-9, -5], [-5, -11], [5, -11], [9, -5], [9, 2], [6.4, 8], [0, 11.6], [-6.4, 8], [-9, 2]),
          outline('hair', [-10.4, 0], [-10.4, -8], [-5, -13.4], [5, -13.6], [10.4, -8], [10.4, 0], [8, -4.6], [2, -7.4], [-5, -6.2], [-8.4, -3.6]),
          dot(-3.6, 0.4, 1.15, 'eye'), dot(3.6, 0.4, 1.15, 'eye'),
          fine(line('hair', 1.1, turn(-5.4, -2.4), turn(-2.2, -2.7))), fine(line('hair', 1.1, turn(2.2, -2.7), turn(5.4, -2.4))),
          fine({ ...line('eye', 1, turn(-2.4, 5.8), turn(0, 6.7), turn(2.4, 5.8)), opacity: 0.55 }),
        ]
      : [
          // Visage de profil : front, nez, menton, mâchoire, puis l'arrière du crâne.
          outline('skin', [7, -8], [9.2, -3.4], [9, -1], [12.2, 2.2], [9.2, 3.8], [9.6, 6], [8, 10.4], [3.4, 10.4], [-2, 6.4], [-8, 4], [-9.6, -3], [-5, -10.6], [2, -11.6]),
          outline('hair', [8.8, -5.6], [8.6, -10.4], [2, -13.6], [-6, -12.6], [-11.4, -6], [-10.6, 2], [-7.4, 6.6], [-4.4, 5.6], [-3.6, 0.6], [-0.6, -0.6], [0.6, 2.4], [1.8, -2], [5, -6]),
          dot(-1.6, 2, 2.2, 'skin'),
          drawing.eyesClosed ? line('eye', 1.1, turn(5, -0.4), turn(6.6, 0.3), turn(8, -0.3)) : dot(6.6, -0.6, 1.15, 'eye'),
          fine(line('hair', 1.1, turn(5, -3.4), turn(8, -3.3))),
          fine({ ...line('eye', 0.9, turn(7, 6.2), turn(9, 5.8)), opacity: 0.5 }),
        ]

  const ends: Record<Segment, [Point, Point]> = {
    thigh: [hips[0], knees[0]], shin: [knees[0], ankles[0]], torso: [hip, shoulder],
    upper: [shoulders[0], elbows[0]], fore: [elbows[0], hands[0]],
    farThigh: [hips[1], knees[1]], farShin: [knees[1], ankles[1]],
    farUpper: [shoulders[1], elbows[1]],
  }
  const hot = drawing.hot ?? []
  // Zones du bras proche : dessinées par-dessus le bras, sinon il les cache.
  const onArm = (zone: Zone) => zone[0] === 'upper' || zone[0] === 'fore' || zone[0] === 'farUpper'
  // Un muscle : fuseau bombé au milieu, qui gonfle avec l'effort, entouré d'un halo qui s'efface.
  const zoneShape = ([segment, from, to, dx = 0, dy = 0, width = 7]: Zone): Shape[] => {
    const move = (p: Point): Point => [p[0] + dx, p[1] + dy]
    const a = move(between(...ends[segment], from))
    const b = move(between(...ends[segment], to))
    const half = (width / 2) * (0.95 + 0.25 * effort)
    // Zone courte (fessier, épaule) : une pastille ronde, un fuseau y serait tout en pointes.
    if (Math.hypot(b[0] - a[0], b[1] - a[1]) < width) {
      const center = between(a, b, 0.5)
      const disc = (size: number, opacity: number): Shape => ({ circle: [...center, size], color: 'hot', hot: true, opacity })
      return [fine(disc(half + 4, 0.16)), fine(disc(half + 2, 0.3)), disc(half + 0.3, 1), { ...fine({ circle: [center[0] - half * 0.25, center[1] - half * 0.3, half * 0.5], color: 'hot-light' }), hot: true, opacity: 0.4 }]
    }
    const spindle = (size: number): string => limb(a, b, [[0, size * 0.62, size * 0.62], [0.28, size, size], [0.6, size * 1.05, size * 1.05], [1, size * 0.5, size * 0.5]])
    return [
      { ...fine(solid('hot', spindle(half + 3.6))), hot: true, opacity: 0.16 },
      { ...fine(solid('hot', spindle(half + 1.7))), hot: true, opacity: 0.3 },
      { ...solid('hot', spindle(half)), hot: true },
      { ...fine(solid('hot-light', limb(between(a, b, 0.2), between(a, b, 0.72), [[0, half * 0.55, 0], [0.5, half * 0.72, -half * 0.1], [1, half * 0.45, 0]], [0.6, 0.6]))), hot: true, opacity: 0.38 },
    ]
  }
  const zones = hot.filter(zone => !onArm(zone)).flatMap(zoneShape)
  const armZones = hot.filter(onArm).flatMap(zoneShape)

  const loads: Shape[] = []
  const plate = (x: number, y: number, w: number, h: number): Shape[] => [
    solid('metal', smooth([[x - w, y - h], [x + w, y - h], [x + w, y], [x + w, y + h], [x - w, y + h], [x - w, y]])),
    { ...fine(solid('light', smooth([[x - w * 0.7, y - h * 0.85], [x + w * 0.7, y - h * 0.85], [x + w * 0.7, y - h * 0.35], [x - w * 0.7, y - h * 0.35]]))), opacity: 0.35 },
  ]
  const dumbbell = ([x, y]: Point) => loads.push(
    line('metal', 2.6, [x - 8, y], [x + 8, y]),
    ...plate(x - 8, y, 3, 6), ...plate(x + 8, y, 3, 6), ...plate(x - 11.4, y, 1.8, 4.2), ...plate(x + 11.4, y, 1.8, 4.2),
  )
  const disc = ([x, y]: Point, r: number) => loads.push(
    { circle: [x, y, r], color: 'metal' },
    fine({ circle: [x, y, r * 0.72], color: 'metal-in' }),
    { circle: [x, y, r * 0.26], color: 'prop' },
  )
  const middle = between(hands[0], hands[1], 0.5)
  if (drawing.load === 'dumbbells') hands.forEach(dumbbell)
  if (drawing.load === 'dumbbell') dumbbell(hands[0])
  if (drawing.load === 'bar') disc(middle, 10.5)
  if (drawing.load === 'hipBar') disc([hip[0], hip[1] - 16], 9.5)
  if (drawing.load === 'kettlebell') {
    // Bras levés, la charge passe au-dessus des mains.
    const way = middle[1] < head[1] ? -1 : 1
    const [x, y] = middle
    loads.push(
      line('metal', 2.8, [x - 5, y + 7 * way], [x - 4, y + way], [x - 2, y - way], [x + 2, y - way], [x + 4, y + way], [x + 5, y + 7 * way]),
      solid('metal', smooth([[x - 5, y + 4.6 * way], [x + 5, y + 4.6 * way], [x + 9, y + 11 * way], [x + 7, y + 18 * way], [x - 7, y + 18 * way], [x - 9, y + 11 * way]])),
      { ...fine({ circle: [x - 2.6, y + 11 * way - 2, 2.4], color: 'light' }), opacity: 0.3 },
    )
  }
  if (drawing.load === 'ball') {
    loads.push({ circle: [...middle, 8.5], color: 'metal' }, { ...fine({ circle: [middle[0] - 2.6, middle[1] - 3, 2.8], color: 'light' }), opacity: 0.3 })
  }

  const bands: Shape[] = []
  // Tendu entre les mains, il passe devant les bras.
  if (drawing.band === 'hands') loads.push(line('band', 2.8, hands[0], hands[1]))
  else if (drawing.band === 'knees') {
    const [left, right] = [between(hips[0], knees[0], 0.84), between(hips[1], knees[1], 0.84)]
    if (front) bands.push(line('band', 4, [left[0] - 5, left[1]], [right[0] + 5, right[1]]))
    else {
      const { at } = frameOf(hips[0], knees[0])
      bands.push(line('band', 4, at(0.84, 5.4), at(0.84, -5.8)))
    }
  } else if (drawing.band) {
    const anchor: Point = drawing.band === 'foot' ? [ankles[0][0] + 4, ankles[0][1] + 6] : drawing.band
    bands.push(line('band', 2.5, hands[0], anchor))
    if (Math.hypot(hands[0][0] - hands[1][0], hands[0][1] - hands[1][1]) > 4) bands.push(line('band', 2.5, hands[1], anchor))
  }

  // Ombre au sol sous ce qui touche le sol (pieds, mains, genoux, bassin allongé) ; en l'air (saut),
  // elle reste sous les pieds, plus petite et plus claire à mesure qu'ils s'éloignent du sol.
  const touching = [...ankles, ...hands, ...knees, hip].filter(point => point[1] > GROUND - 14)
  const lift = touching.length ? 0 : Math.max(0, GROUND - 14 - Math.max(ankles[0][1], ankles[1][1]))
  const grounded = (touching.length ? touching : ankles).map(point => point[0])
  const shadows: Shape[] = []
  if (!drawing.above && grounded.length && lift < 60) {
    const shrink = 1 - lift / 90
    const left = Math.max(6, Math.min(...grounded) - 10)
    const right = Math.min(204, Math.max(...grounded) + 10)
    const rx = Math.max(10, ((right - left) / 2) * shrink)
    const ry = 3.5 * shrink
    const cx = (left + right) / 2
    shadows.push({ d: `M${(cx - rx).toFixed(1)} ${GROUND + 1}a${rx.toFixed(1)} ${ry.toFixed(1)} 0 1 0 ${(2 * rx).toFixed(1)} 0a${rx.toFixed(1)} ${ry.toFixed(1)} 0 1 0 ${(-2 * rx).toFixed(1)} 0z`, color: 'prop', fill: true, shadow: true, opacity: 0.55 * shrink })
  }

  // Buste : en V de face ; de profil, poitrine bombée devant et dos légèrement arrondi.
  const trunkShape = front ? TRUNK_FRONT : TRUNK_SHAPE
  const top = between(hip, shoulder, 1)
  const trunk = [solid('shirt', limb(hip, top, trunkShape, [0.6, 0.5])), ...volume(hip, top, trunkShape)]
  const neck = [
    solid('skin', limb(between(hip, shoulder, 0.94), between(shoulder, head, 0.7), [[0, 4.6, 4.6], [0.5, 3.8, 3.8], [1, 3.9, 3.9]])),
  ]
  const waist: Profile = front ? [[0, 12, 12], [0.6, 11.6, 11.6], [1, 11, 11]] : [[0, 8.2, 9], [0.6, 7.9, 8.2], [1, 7.5, 7.4]]
  const pelvis = solid('short', limb(between(hip, shoulder, front ? -0.06 : 0), between(hip, shoulder, 0.18), waist, [front ? 0.5 : 0.95, 0]))
  return front
    ? [...shadows, ...neck, ...leg(1), ...leg(0), ...trunk, pelvis, ...headShapes, ...zones, ...bands, ...arm(1), ...arm(0), ...armZones, ...loads]
    : [...shadows, ...arm(1), ...leg(1), ...neck, ...trunk, pelvis, ...leg(0), ...headShapes, ...zones, ...bands, ...arm(0), ...armZones, ...loads]
}

/** Pointe pleine au bout d'une flèche. */
export function arrowHead([x1, y1, x2, y2]: [number, number, number, number]): string {
  const angle = Math.atan2(y2 - y1, x2 - x1)
  const at = (along: number, side: number): Point => [
    x2 + along * Math.cos(angle) - side * Math.sin(angle),
    y2 + along * Math.sin(angle) + side * Math.cos(angle),
  ]
  return `${path(at(3, 0), at(-5, 5), at(-5, -5))}Z`
}

/** Exercice au sol (allongé, en planche, à quatre pattes) : un tapis à la place de la ligne de sol. */
export function needsMat(drawing: Drawing): boolean {
  if (drawing.above || drawing.mat || drawing.boxes?.length || drawing.cushion) return false
  return drawing.poses.every(pose => Math.abs(pose.t) > 45 && (pose.h[1] > 88 || pose.a[1] > 125) || pose.h[1] > 118)
}

/** Cadre le plus bas : un exercice au sol ne laisse pas un grand vide au-dessus de lui. */
const LOWEST_TOP = 26

/** Haut du cadre : au plus près du geste (tête, mains, pieds, décor, flèches), rien n'est coupé. */
export function topOf(drawing: Drawing): number {
  const highest = drawing.poses.map(pose => {
    const shoulder = pose.h[1] - (pose.tl ?? TORSO) * Math.cos(rad(pose.t))
    const crown = shoulder - 19 * Math.cos(rad(pose.hd)) - 14
    const hands = [pose.a, pose.b].map(hand => (drawing.rel ? shoulder + hand[1] : hand[1]) - (drawing.load ? 18 : 9))
    return Math.min(crown, ...hands, pose.n[1] - 14, pose.f[1] - 14, pose.h[1] - 24, ...[pose.kn, pose.kf].map(knee => (knee ? knee[1] - 10 : 200)))
  })
  const around = [
    ...(drawing.boxes ?? []).map(box => box[1] - 2),
    ...(drawing.arrows ?? []).flatMap(arrow => [arrow[1] - 7, arrow[3] - 7]),
  ]
  return Math.min(LOWEST_TOP, Math.floor(Math.min(...highest, ...around) - (drawing.quick ?? 0)) - 4, drawing.above ? -14 : LOWEST_TOP)
}
