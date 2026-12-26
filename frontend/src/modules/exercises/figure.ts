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
  /** Longueur du buste quand il se penche vers nous. */
  tl?: number
}

type Segment = 'thigh' | 'shin' | 'torso' | 'upper' | 'fore' | 'farThigh' | 'farShin'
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
  /** Point d'attache de l'élastique, ou « foot » s'il est sous le pied. */
  band?: Point | 'foot'
  /** Personnage de dos ou à plat ventre : pas de visage. */
  back?: boolean
  /** Hauteur ajoutée au-dessus (bras levés, saut). */
  tall?: boolean
}

export interface Shape {
  d?: string
  circle?: [number, number, number]
  color: string
  width?: number
  opacity?: number
  /** Forme pleine sans contour (ombre au sol). */
  fill?: boolean
  /** Zone qui travaille : son intensité suit le mouvement. */
  hot?: boolean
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

export function blend(from: Pose, to: Pose, t: number): Pose {
  const mix = (a: number[], b: number[]) => a.map((value, index) => value + (b[index] - value) * t)
  const pose = { ...from }
  for (const key of ['h', 'n', 'f', 'a', 'b', 'kn', 'kf'] as const) {
    const a = from[key]
    const b = to[key]
    if (a && b) (pose as Record<string, unknown>)[key] = mix(a, b)
  }
  pose.t = from.t + (to.t - from.t) * t
  pose.hd = from.hd + (to.hd - from.hd) * t
  return pose
}

const MOVE = 1.15
/** Arrêt sur la position de départ, et un peu plus long sur la position d'effort. */
const HOLD = 0.4
const HOLD_EFFORT = 0.7

/** Accélération et freinage doux, comme un geste réel (départ et arrivée sans à-coup, milieu plus franc). */
const ease = (t: number) => t * t * t * (t * (t * 6 - 15) + 10)

/** Pose à l'instant `seconds` : aller-retour, avec un arrêt à chaque position. */
export function poseAt(poses: Pose[], seconds: number): Pose {
  return motionAt(poses, seconds).pose
}

export function motionAt(poses: Pose[], seconds: number): Motion {
  if (poses.length < 2) return { pose: poses[0], progress: 1, forward: true, moving: false }
  const path = [...poses, ...poses.slice(1, -1).reverse()]
  const last = poses.length - 1
  // Durée de chaque étape : arrêt sur la pose de départ de l'étape, puis le geste.
  const holds = path.map((_, index) => (index === last ? HOLD_EFFORT : HOLD))
  const total = holds.reduce((sum, hold) => sum + hold + MOVE, 0)
  let time = seconds % total
  let index = 0
  while (index < path.length - 1 && time >= holds[index] + MOVE) {
    time -= holds[index] + MOVE
    index += 1
  }
  const t = Math.min(1, Math.max(0, (time - holds[index]) / MOVE))
  const eased = ease(t)
  const forward = index < last
  // Rang dans la liste des poses : 0 … last à l'aller, last … 0 au retour.
  const from = forward ? index : path.length - index
  const to = forward ? from + 1 : from - 1
  return {
    pose: blend(path[index], path[(index + 1) % path.length], eased),
    progress: (from + (to - from) * eased) / last,
    forward,
    moving: t > 0 && t < 1,
  }
}

/** `breath` : quelques dixièmes de pixel de buste en plus ou en moins (respiration d'une position tenue). */
export function figureShapes(drawing: Drawing, pose: Pose, { breath = 0 }: { breath?: number } = {}): Shape[] {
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
  const knees: [Point, Point] = [
    pose.kn ?? joint(hips[0], ankles[0], THIGH, SHIN, front ? -1 : 1),
    pose.kf ?? joint(hips[1], ankles[1], THIGH, SHIN, 1),
  ]
  const hand = (value: Point, from: Point): Point => (drawing.rel ? [from[0] + value[0], from[1] + value[1]] : value)
  const hands: [Point, Point] = [hand(pose.a, shoulders[0]), hand(pose.b, shoulders[1])]
  const sides = drawing.elbows ?? (front ? [1, -1] : [-1, -1])
  const elbows: [Point, Point] = [
    joint(shoulders[0], hands[0], ARM, ARM, sides[0]),
    joint(shoulders[1], hands[1], ARM, ARM, sides[1]),
  ]

  const line = (color: string, width: number, ...points: Point[]): Shape => ({ d: path(...points), color, width })
  const leg = (i: 0 | 1): Shape[] => {
    const far = i === 1 && !front ? '-far' : ''
    const foot = i === 0 ? pose.n : pose.f
    const angle = rad(foot[2])
    const sole = (length: number): Point => [
      ankles[i][0] + length * Math.cos(angle) - 2 * Math.sin(angle),
      ankles[i][1] + length * Math.sin(angle) + 2 * Math.cos(angle),
    ]
    const hem = between(hips[i], knees[i], 0.55)
    return [
      line(`skin${far}`, 10, knees[i], ankles[i]),
      line(`skin${far}`, 12, hem, knees[i]),
      line(`short${far}`, 15, hips[i], hem),
      line('shoe', 8, sole(front ? -1 : -3), sole(front ? 5 : 10)),
    ]
  }
  const arm = (i: 0 | 1): Shape[] => {
    const far = i === 1 && !front ? '-far' : ''
    return [
      line(`skin${far}`, 7, elbows[i], hands[i]),
      line(`skin${far}`, 8, shoulders[i], elbows[i]),
      line(`shirt${far}`, 10, shoulders[i], between(shoulders[i], elbows[i], 0.5)),
    ]
  }
  const turn = (x: number, y: number): Point => {
    const angle = rad(pose.hd)
    return [head[0] + x * Math.cos(angle) - y * Math.sin(angle), head[1] + x * Math.sin(angle) + y * Math.cos(angle)]
  }
  const dot = (x: number, y: number, r: number, color: string): Shape => ({ circle: [...turn(x, y), r], color })
  const headShapes: Shape[] = drawing.back
    ? [{ circle: [...head, 10], color: 'hair' }]
    : front
      ? [
          { circle: [...head, 10], color: 'skin' },
          line('hair', 6, turn(-7, -5), turn(-3, -8), turn(3, -8), turn(7, -5)),
          dot(-3.5, 1, 1.2, 'eye'), dot(3.5, 1, 1.2, 'eye'),
        ]
      : [
          { circle: [...head, 10], color: 'skin' },
          dot(10, 1, 1.8, 'skin'),
          line('hair', 6, turn(-7.5, 0), turn(-6, -5), turn(0, -7.5), turn(5, -6.5)),
          dot(5.5, -1, 1.2, 'eye'),
        ]

  const ends: Record<Segment, [Point, Point]> = {
    thigh: [hips[0], knees[0]], shin: [knees[0], ankles[0]], torso: [hip, shoulder],
    upper: [shoulders[0], elbows[0]], fore: [elbows[0], hands[0]],
    farThigh: [hips[1], knees[1]], farShin: [knees[1], ankles[1]],
  }
  const hot = drawing.hot ?? []
  // Zones du bras proche : dessinées par-dessus le bras, sinon il les cache.
  const onArm = (zone: Zone) => zone[0] === 'upper' || zone[0] === 'fore'
  const zoneShape = ([segment, from, to, dx = 0, dy = 0, width = 7]: Zone): Shape => {
    const move = (p: Point): Point => [p[0] + dx, p[1] + dy]
    return { ...line('hot', width, move(between(...ends[segment], from)), move(between(...ends[segment], to))), hot: true }
  }
  const zones = hot.filter(zone => !onArm(zone)).map(zoneShape)
  const armZones = hot.filter(onArm).map(zoneShape)

  const loads: Shape[] = []
  const dumbbell = ([x, y]: Point) => loads.push(
    line('metal', 3, [x - 6, y], [x + 6, y]), line('metal', 9, [x - 7, y - 1], [x - 7, y + 1]), line('metal', 9, [x + 7, y - 1], [x + 7, y + 1]),
  )
  const middle = between(hands[0], hands[1], 0.5)
  if (drawing.load === 'dumbbells') hands.forEach(dumbbell)
  if (drawing.load === 'dumbbell') dumbbell(hands[0])
  if (drawing.load === 'bar') loads.push({ circle: [...middle, 10], color: 'metal' }, { circle: [...middle, 3], color: 'prop' })
  if (drawing.load === 'hipBar') loads.push({ circle: [hip[0], hip[1] - 16, 9], color: 'metal' }, { circle: [hip[0], hip[1] - 16, 3], color: 'prop' })
  if (drawing.load === 'kettlebell') {
    // Bras levés, la charge passe au-dessus des mains.
    const way = middle[1] < head[1] ? -1 : 1
    loads.push(
      line('metal', 3, [middle[0] - 4, middle[1] + 6 * way], [middle[0] - 3, middle[1]], [middle[0] + 3, middle[1]], [middle[0] + 4, middle[1] + 6 * way]),
      { circle: [middle[0], middle[1] + 11 * way, 8], color: 'metal' },
    )
  }
  if (drawing.load === 'ball') loads.push({ circle: [...middle, 8], color: 'metal' })

  const bands: Shape[] = []
  if (drawing.band) {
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
    shadows.push({ d: `M${(cx - rx).toFixed(1)} ${GROUND + 1}a${rx.toFixed(1)} ${ry.toFixed(1)} 0 1 0 ${(2 * rx).toFixed(1)} 0a${rx.toFixed(1)} ${ry.toFixed(1)} 0 1 0 ${(-2 * rx).toFixed(1)} 0z`, color: 'prop', fill: true, opacity: 0.55 * shrink })
  }

  const trunk = front
    ? [line('shirt', 20, between(shoulders[0], shoulders[1], 0.25), between(shoulders[0], shoulders[1], 0.75)), line('shirt', 25, between(hip, shoulder, 0.2), between(hip, shoulder, 0.78))]
    : [line('shirt', 17, between(hip, shoulder, 0.12), between(hip, shoulder, 0.9))]
  const neck = line('skin', 7, shoulder, between(shoulder, head, 0.6))
  return front
    ? [...shadows, neck, ...leg(1), ...leg(0), ...trunk, ...headShapes, ...zones, ...bands, ...arm(1), ...arm(0), ...armZones, ...loads]
    : [...shadows, ...arm(1), ...leg(1), neck, ...trunk, ...leg(0), ...headShapes, ...zones, ...bands, ...arm(0), ...armZones, ...loads]
}

export function arrowPath([x1, y1, x2, y2]: [number, number, number, number]): string {
  const angle = Math.atan2(y2 - y1, x2 - x1)
  const wing = (side: number): Point => [x2 - 8 * Math.cos(angle + side), y2 - 8 * Math.sin(angle + side)]
  return path([x1, y1], [x2, y2]) + path(wing(0.6), [x2, y2], wing(-0.6))
}
