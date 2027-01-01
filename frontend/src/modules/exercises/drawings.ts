/**
 * Poses des exercices, clés = noms du moteur (`prescription/strength.py`,
 * `coaching/mobility.py`). Un exercice sans dessin garde seulement son texte.
 */

import { aligned, fromShoulder, type Drawing, type Foot, type Point, type Pose, type Zone } from './figure'

// --- Positions de départ ---------------------------------------------

const STAND: Pose = { h: [95, 64.4], t: 2, hd: 4, n: [95, 132, 0], f: [101, 132, 0], a: [6, 41], b: [9, 40] }
const SQUAT: Pose = { ...STAND, h: [67, 104], t: 36, hd: 22, a: [38, 4], b: [40, 6] }
const LUNGE: Pose = { ...STAND, h: [86, 98], t: 4, n: [104, 132, 0], f: [48, 125, 55] }
const LUNGE_START: Pose = { ...STAND, h: [100, 64.6], n: [104, 132, 0], f: [98, 132, 0] }
const FRONT: Pose = { h: [105, 64.5], t: 0, hd: 0, n: [97, 132, 120], f: [113, 132, 60], a: [-5, 41], b: [5, 41] }

/** Traction vue de face : mains plus larges que les épaules sur la barre, pieds décollés. */
const PULL_UP_HANG: Pose = { ...FRONT, h: [105, 52], n: [101, 117, 100], f: [109, 117, 80], a: [72, -30], b: [138, -30] }
const PULL_UP_TOP: Pose = { ...FRONT, h: [105, 24], n: [101, 89, 100], f: [109, 89, 80], a: [72, -30], b: [138, -30] }
/** Grands dorsaux, de chaque côté du dos. */
const LATS: Drawing['hot'] = [['torso', 0.45, 0.85, -9], ['torso', 0.45, 0.85, 9]]

/** Hauteur du corps allongé au sol. */
const FLOOR = 131

/** Planche bras tendus, mains au sol sous les épaules. */
const plank = (shoulder: Point, extra: Partial<Pose> = {}): Pose => {
  const feet: Foot = [40, 126, 80]
  return { ...aligned(shoulder, [40, 126]), hd: 78, n: feet, f: feet, a: [142, 134], b: [146, 134], ...extra }
}
const HIGH = plank([140, 92.5])
const LOW = plank([145, 118], { hd: 80 })
const FOREARM: Pose = { ...aligned([140, 112], [36, 127]), hd: 84, n: [36, 127, 80], f: [36, 127, 80], a: [160, 134], b: [163, 134] }

const SUPINE: Pose = { h: [92, FLOOR], t: -90, hd: -90, n: [121, 133, 0], f: [126, 133, 0], a: [91, 134], b: [91, 134] }
const bridge = (t: number, extra: Partial<Pose> = {}): Pose => ({ ...SUPINE, ...fromShoulder([54, FLOOR], t), ...extra })
const thrust = (t: number, hd: number, extra: Partial<Pose> = {}): Pose => ({
  ...SUPINE, ...fromShoulder([62, 99], t), hd, n: [128, 132, 0], f: [133, 132, 0], a: [80, 104], b: [80, 104], ...extra,
})

const QUADS: Zone[] = [['thigh', 0.25, 0.85]]
const GLUTES: Zone[] = [['torso', 0, 0.05, -3, 5, 9]]
const CALF: Zone[] = [['shin', 0.12, 0.6, -2]]
const HAMSTRINGS: Zone[] = [['thigh', 0.2, 0.85, -4]]
const BELLY: Zone[] = [['torso', 0.25, 0.7, 0, 5]]
const SHOULDERS: Zone[] = [['upper', 0, 0.3, 0, 0, 10]]
/** De face, les deux côtés travaillent. */
const SHOULDERS_FRONT: Zone[] = [...SHOULDERS, ['farUpper', 0, 0.3, 0, 0, 10]]
const CALF_FRONT: Zone[] = [['shin', 0.12, 0.6], ['farShin', 0.12, 0.6]]
const BICEPS: Zone[] = [['upper', 0.35, 0.8, 0, 0, 6]]
const CHEST: Zone[] = [['torso', 0.7, 0.9, 1, 5, 8]]
const BACK: Zone[] = [['torso', 0.5, 0.9, -4, -4]]

// --- Mouvements partagés par plusieurs exercices ---------------------

const HOLD_CHEST: Pick<Pose, 'a' | 'b'> = { a: [17, 9], b: [19, 9] }
const DOWN_SIDES: Pick<Pose, 'a' | 'b'> = { a: [1, 41], b: [4, 41] }
const OVERHEAD: Pick<Pose, 'a' | 'b'> = { a: [3, -41], b: [6, -41] }

const squat: Drawing = {
  rel: true, hot: QUADS, arrows: [[44, 74, 44, 100]],
  poses: [{ ...STAND }, SQUAT],
}
const thruster = (load: Drawing['load']): Drawing => ({
  rel: true, load, hot: [...QUADS, ...SHOULDERS], arrows: [[134, 16, 134, -12]],
  poses: [{ ...SQUAT, t: 26, hd: 10, ...HOLD_CHEST }, { ...STAND, ...HOLD_CHEST }, { ...STAND, ...OVERHEAD }],
})
const press: Drawing = {
  rel: true, load: 'dumbbells', hot: SHOULDERS, arrows: [[134, 16, 134, -12]],
  poses: [{ ...STAND, a: [13, 2], b: [15, 2] }, { ...STAND, ...OVERHEAD }],
}
const lunge: Drawing = {
  rel: true, hot: QUADS, arrows: [[70, 92, 50, 92]],
  poses: [{ ...LUNGE_START, ...DOWN_SIDES }, { ...LUNGE, ...DOWN_SIDES }],
}
const walkingLunge: Drawing = {
  rel: true, hot: QUADS, arrows: [[130, 84, 154, 84]],
  poses: [
    { ...STAND, h: [64, 64.6], n: [66, 132, 0], f: [58, 132, 0], ...DOWN_SIDES },
    { ...LUNGE, h: [92, 98], n: [110, 132, 0], f: [54, 125, 55], ...DOWN_SIDES },
  ],
}
const stepUp: Drawing = {
  rel: true, hot: QUADS, boxes: [[106, 119, 58, 22]], arrows: [[60, 70, 60, 42]],
  poses: [
    { ...STAND, h: [93, 70], t: 14, hd: 8, n: [120, 113, 0], f: [84, 132, 0], ...DOWN_SIDES },
    { ...STAND, h: [121, 45.6], n: [121, 113, 0], f: [127, 113, 0], ...DOWN_SIDES },
  ],
}
const CALF_DOWN: Pose = { ...STAND, h: [87, 57], n: [87, 124, -22], f: [91, 124, -22], a: [1, 41], b: [32, 22] }
const CALF_UP: Pose = { ...STAND, h: [92, 43.5], n: [92, 111, 48], f: [96, 111, 48], a: [1, 41], b: [27, 28] }
const calfRaise: Drawing = {
  rel: true, hot: CALF, boxes: [[93, 124, 38, 17], [124, 20, 5, 104]], arrows: [[62, 112, 62, 88]],
  poses: [CALF_DOWN, CALF_UP],
}
const HINGE: Pose = { ...STAND, h: [72, 69], t: 76, hd: 66, a: [-9, 40], b: [-6, 40] }
const singleLegHinge: Drawing = {
  rel: true, hot: HAMSTRINGS, load: 'dumbbells', arrows: [[30, 30, 30, 48]],
  poses: [
    { ...STAND, h: [95, 64.4], f: [90, 130, 10], ...DOWN_SIDES },
    { ...STAND, h: [88, 65], t: 78, hd: 68, f: [22, 56, 80], a: [-6, 41], b: [-3, 41] },
  ],
}
const pushUp: Drawing = { hot: CHEST, arrows: [[188, 92, 188, 114]], poses: [HIGH, LOW] }
/** Sur le côté, face à nous : coude sous l'épaule, avant-bras posé vers nous. */
const SIDE_ARM: Pick<Pose, 'b' | 'eb'> = { eb: [139, 132], b: [153, 138] }
const sidePlank: Pose = {
  ...aligned([136, 101], [33, 129]), hd: 72, n: [32, 123, 90], f: [34, 134, 90], a: [131, 50], ...SIDE_ARM,
}
/** Couché sur le côté, face à nous : tête dans la main, l'autre main posée devant soi. */
const SIDE_LYING: Pick<Pose, 'h' | 't' | 'hd' | 'a' | 'ea' | 'b' | 'eb'> = {
  h: [100, 121], t: 86, hd: 62, a: [119, 137], ea: [125, 120], b: [164, 117], eb: [157, 135],
}
/** Moyen fessier, sur le côté de la hanche. */
const SIDE_GLUTE: Zone[] = [['torso', 0, 0.05, -3, -6, 9]]
const SIDE_GLUTES_FRONT: Zone[] = [['torso', 0, 0.05, -10, 1, 8], ['torso', 0, 0.05, 10, 1, 8]]

// Proprioception : debout sur la jambe proche, l'autre pied levé derrière, genou fléchi.
const ONE_LEG: Pose = { ...STAND, h: [95, 64.4], t: 3, hd: 3, n: [95, 132, 0], f: [84, 98, 120], a: [14, 34], b: [-8, 36] }
const ANKLE: Zone[] = [['shin', 0.7, 0.98, 0, 0, 7]]
const CUSHION: [number, number, number, number] = [74, 130, 44, 8]
const ON_CUSHION: Pose = { ...ONE_LEG, h: [95, 58.4], n: [95, 126, 0], f: [84, 92, 120] }
const ARMS_OUT_FRONT: Pick<Pose, 'a' | 'b'> = { a: [-30, 26], b: [32, 26] }

// --- Catalogue --------------------------------------------------------

const DRAWINGS: Record<string, Drawing> = {
  // Étirements
  "Mollet, jambe tendue": {
    boxes: [[154, -10, 9, 151]], hot: CALF, arrows: [[66, 72, 84, 72], [42, 112, 42, 130]],
    poses: [{ h: [101.5, 81.5], t: 20, hd: 20, n: [57, 132, 0], f: [122, 132, 0], a: [150, 44], b: [149, 53] }],
  },
  "Mollet, genou plié": {
    boxes: [[142, -10, 9, 151]], hot: [['shin', 0.45, 0.9, -2]], arrows: [[58, 110, 58, 128], [58, 92, 76, 92]],
    poses: [{ h: [91, 84], t: 12, hd: 12, n: [73, 132, 0], f: [113, 132, 0], a: [137, 44], b: [137, 53] }],
  },
  "Arrière de cuisse": {
    boxes: [[134, 119, 46, 22]], hot: [['thigh', 0.2, 0.9, 0, 3]], arrows: [[70, 60, 50, 60]],
    poses: [{ h: [89, 72], t: 48, hd: 44, n: [144, 111, -72], f: [84, 132, 0], a: [118, 84], b: [120, 86] }],
  },
  "Avant de cuisse": {
    boxes: [[136, -10, 9, 151]], hot: [['thigh', 0.15, 0.9, 4]], arrows: [[58, 92, 58, 72]],
    poses: [{ h: [95, 64.4], t: 0, hd: 2, n: [81, 68, -105], f: [95, 132, 0], kn: [96, 98], a: [77, 60], b: [132, 34] }],
  },
  "Avant de hanche, en fente": {
    cushion: [50, 134, 36, 8], hot: [['thigh', 0.05, 0.6, 4, -2]], arrows: [[54, 90, 72, 90]],
    poses: [{ h: [86, 100], t: 0, hd: 4, n: [33.5, 131, 172], f: [123, 132, 0], kn: [67, 128], a: [112, 92], b: [114, 94] }],
  },
  "Fessier, sur le dos": {
    hot: GLUTES, arrows: [[138, 74, 118, 74]],
    poses: [{ h: [92, FLOOR], t: -90, hd: -86, n: [98, 93, -60], f: [134, 92, -60], kn: [121, 113], kf: [101, 98], a: [94, 112], b: [95, 110] }],
  },
  "Intérieur de cuisse, assis": {
    view: 'front', hot: [['thigh', 0.35, 0.95], ['farThigh', 0.35, 0.95]], arrows: [[54, 92, 54, 110], [156, 92, 156, 110]],
    poses: [{ h: [105, 116], t: 0, hd: 0, tl: 32, n: [100, 133, 0], f: [110, 133, 180], kn: [68, 126], kf: [142, 126], a: [101, 126], b: [109, 126] }],
  },
  "Dos, position de l'enfant": {
    hot: [['torso', 0.2, 0.85, 1, -6]], arrows: [[150, 112, 172, 112]],
    poses: [{ h: [60, 112], t: 102, hd: 106, n: [54, 132, 180], f: [54, 132, 180], kn: [88, 131], kf: [88, 131], a: [138, 134], b: [140, 134] }],
  },
  "Rotation du dos, allongé": {
    view: 'front', above: true, hot: [['torso', 0.15, 0.6, -7]], arrows: [[150, 74, 168, 84]],
    poses: [{ h: [98, 86], t: 0, hd: -12, n: [118, 128, 60], f: [128, 120, 60], kn: [128, 98], kf: [135, 90], a: [46, 50], b: [150, 50] }],
  },
  "Poitrine et épaule": {
    view: 'front', boxes: [[143, -10, 9, 151]], hot: [['torso', 0.82, 0.9, 10, 0, 9]], arrows: [[76, 34, 58, 34]],
    elbows: [1, -1],
    poses: [{ ...FRONT, a: [85, 66], b: [138, 7] }],
  },
  "Côté du buste, debout": {
    view: 'front', hot: [['torso', 0.1, 0.85, -10, -2]], arrows: [[152, 10, 168, 24]], elbows: [-1, -1],
    poses: [{ ...FRONT, t: 20, hd: 26, n: [93, 132, 120], f: [117, 132, 60], a: [134, -8], b: [114, 66] }],
  },
  "Jambes contre le mur": {
    boxes: [[144, -10, 9, 151]], hot: [['thigh', 0.2, 0.9, -4]], elbows: [1, 1],
    poses: [{ h: [128, 128], t: -92, hd: -90, n: [136, 62, 190], f: [136, 62, 190], a: [112, 122], b: [112, 122] }],
  },
  "Cheville, genou vers le mur": {
    boxes: [[150, -10, 9, 151]], hot: [['shin', 0.6, 0.95, 2]], arrows: [[104, 112, 123, 112]],
    poses: [{ h: [113, 93], t: 10, hd: 10, n: [122, 132, 0], f: [60, 130, 12], kn: [143, 106], a: [146, 46], b: [146, 54] }],
  },

  // Jambes
  "Squat au poids du corps": squat,
  "Squat gobelet": { ...squat, load: 'kettlebell', poses: [{ ...STAND, ...HOLD_CHEST }, { ...SQUAT, t: 26, hd: 10, ...HOLD_CHEST }] },
  "Squat sumo chargé": {
    view: 'front', open: true, load: 'kettlebell', hot: [['thigh', 0.3, 0.9], ['farThigh', 0.3, 0.9]], arrows: [[160, 62, 160, 88]], elbows: [1, -1],
    poses: [
      { ...FRONT, h: [105, 70], n: [76, 132, 150], f: [134, 132, 30], a: [102, 73], b: [108, 73] },
      { ...FRONT, h: [105, 98], n: [76, 132, 150], f: [134, 132, 30], a: [102, 101], b: [108, 101] },
    ],
  },
  "Squats sautés": {
    rel: true, hot: QUADS, arrows: [[44, 60, 44, 30]],
    poses: [{ ...SQUAT, a: [-14, 36], b: [-11, 37] }, { ...STAND, h: [95, 46], n: [95, 114, 40], f: [101, 114, 40], a: [8, -38], b: [12, -38] }],
  },
  "Squat jacks": {
    quick: 5, view: 'front', open: true, rel: true, hot: [['thigh', 0.3, 0.9], ['farThigh', 0.3, 0.9]], arrows: [[30, 100, 30, 76]],
    poses: [
      { ...FRONT, h: [105, 66], n: [99, 132, 120], f: [111, 132, 60], a: [-6, 40], b: [6, 40] },
      { ...FRONT, h: [105, 94], t: 0, hd: 0, n: [74, 132, 150], f: [136, 132, 30], a: [12, 20], b: [-12, 20] },
    ],
  },
  "Jumping jacks": {
    quick: 5, view: 'front', rel: true, hot: [...CALF_FRONT, ...SHOULDERS_FRONT], arrows: [[30, 40, 30, 6]],
    poses: [
      { ...FRONT, h: [105, 64.5], n: [99, 132, 120], f: [111, 132, 60], a: [-6, 40], b: [6, 40] },
      { ...FRONT, h: [105, 70], n: [80, 132, 150], f: [130, 132, 30], a: [-18, -37], b: [18, -37] },
    ],
  },
  "Patineur": {
    view: 'front', open: true, rel: true, hot: [['thigh', 0.3, 0.9], ['farThigh', 0.3, 0.9]], arrows: [[66, -30, 144, -30]],
    poses: [
      { ...FRONT, h: [82, 78], t: -8, hd: -4, n: [84, 132, 100], f: [60, 118, 80], a: [-30, 26], b: [26, 24] },
      { ...FRONT, h: [105, 56], n: [99, 120, 100], f: [111, 120, 80], a: [-30, 20], b: [30, 20] },
      { ...FRONT, h: [128, 78], t: 8, hd: 4, n: [150, 118, 100], f: [126, 132, 80], a: [-26, 24], b: [30, 26] },
    ],
  },
  "Pogo jumps": {
    rel: true, hot: CALF, arrows: [[146, 110, 146, 88]],
    poses: [
      { ...STAND, h: [95, 62], n: [95, 130, -20], f: [101, 130, -20], a: [10, 38], b: [13, 37] },
      { ...STAND, h: [95, 52], n: [95, 120, -25], f: [101, 120, -25], a: [10, 38], b: [13, 37] },
    ],
  },
  "Squat bulgare chargé": {
    rel: true, load: 'dumbbells', hot: QUADS, boxes: [[26, 104, 36, 37]], arrows: [[146, 60, 146, 86]],
    poses: [
      { ...STAND, h: [94, 72], t: 6, n: [110, 132, 0], f: [50, 97, 140], ...DOWN_SIDES },
      { ...STAND, h: [84, 96], t: 14, n: [110, 132, 0], f: [50, 97, 140], ...DOWN_SIDES },
    ],
  },
  "Squat pulsé": {
    rel: true, hot: QUADS, arrows: [[44, 90, 44, 102]],
    poses: [{ ...SQUAT, h: [69, 97], t: 32, hd: 18 }, SQUAT],
  },
  "Chaise isométrique": {
    rel: true, hot: QUADS, boxes: [[46, -10, 9, 151]],
    poses: [{ ...STAND, h: [66, 99], t: 0, hd: 2, n: [100, 132, 0], f: [105, 132, 0], a: [8, 40], b: [11, 40] }],
  },
  "Fentes arrière": lunge,
  "Fente avant": {
    rel: true, hot: QUADS, arrows: [[118, 84, 146, 84]],
    poses: [
      { ...STAND, h: [50, 64.6], n: [54, 132, 0], f: [48, 132, 0], ...DOWN_SIDES },
      { ...LUNGE, ...DOWN_SIDES },
    ],
  },
  "Fentes marchées chargées": { ...walkingLunge, load: 'dumbbells' },
  "Fentes marchées lentes (excentrique)": walkingLunge,
  "Fentes latérales": {
    view: 'front', open: true, hot: [['thigh', 0.3, 0.9]], arrows: [[64, 60, 44, 72]],
    poses: [
      { ...FRONT, a: [98, 46], b: [112, 46] },
      { ...FRONT, h: [86, 94], t: 6, hd: 2, n: [76, 132, 130], f: [143, 132, 60], a: [83, 77], b: [97, 77] },
    ],
  },
  "Fentes sautées": {
    rel: true, hot: QUADS, arrows: [[146, 66, 146, 36]],
    poses: [{ ...LUNGE, ...DOWN_SIDES }, { ...LUNGE, h: [90, 52], n: [106, 112, 30], f: [74, 112, 60], a: [20, 30], b: [-16, 32] }],
  },
  "Montées sur banc (step-up)": stepUp,
  "Step-up chargé": { ...stepUp, load: 'dumbbells' },
  "Descente de marche excentrique (step-down)": {
    rel: true, hot: QUADS, boxes: [[62, 119, 52, 22]], arrows: [[152, 92, 152, 118]],
    poses: [
      { ...STAND, h: [96, 45.6], n: [96, 113, 0], f: [103, 112, 0], ...DOWN_SIDES },
      { ...STAND, h: [88, 70], t: 22, hd: 12, n: [96, 113, 0], f: [130, 126, -12], a: [26, 30], b: [28, 30] },
    ],
  },
  "Mollets sur marche": calfRaise,
  "Mollets lestés": { ...calfRaise, load: 'dumbbell' },
  "Mollets sur une jambe": { ...calfRaise, poses: [{ ...CALF_DOWN, f: [72, 108, 40] }, { ...CALF_UP, f: [76, 95, 40] }] },
  "Mollets excentriques sur marche": { ...calfRaise, arrows: [[62, 88, 62, 112]], poses: [CALF_UP, { ...CALF_DOWN, f: [72, 108, 40] }] },
  "Pont fessier": { elbows: [1, 1], hot: GLUTES, arrows: [[90, 90, 90, 70]], poses: [bridge(-90), bridge(-119, { hd: -84 })] },
  "Pont fessier unipodal": {
    elbows: [1, 1], hot: GLUTES, arrows: [[90, 90, 90, 70]],
    poses: [bridge(-90, { f: [150, 100, -50] }), bridge(-119, { hd: -84, f: [148, 82, -50] })],
  },
  "Pont fessier tenu": { elbows: [1, 1], hot: GLUTES, poses: [bridge(-119, { hd: -84 })] },
  "Ruade à quatre pattes": {
    hot: GLUTES, arrows: [[48, 92, 48, 70]],
    poses: [
      { h: [95, 98], t: 88, hd: 80, n: [61, 132, 180], f: [63, 132, 180], kn: [95, 131], kf: [97, 131], a: [132, 134], b: [135, 134] },
      { h: [95, 98], t: 88, hd: 80, n: [61, 132, 180], f: [66, 64, 100], kn: [95, 131], kf: [62, 98], a: [132, 134], b: [135, 134] },
    ],
  },
  "Hip thrust": { hot: GLUTES, load: 'hipBar', boxes: [[34, 106, 34, 35]], arrows: [[130, 76, 130, 56]], poses: [thrust(-58, -40), thrust(-91, -66)] },
  "Hip thrust unipodal": {
    hot: GLUTES, boxes: [[34, 106, 34, 35]], arrows: [[92, 76, 92, 56]],
    poses: [thrust(-58, -40, { f: [156, 98, -50] }), thrust(-91, -66, { f: [164, 82, -50] })],
  },
  "Soulevé de terre roumain": { rel: true, hot: HAMSTRINGS, load: 'bar', arrows: [[56, 68, 38, 68]], poses: [{ ...STAND, a: [10, 40], b: [12, 40] }, HINGE] },
  "Good morning": {
    rel: true, hot: HAMSTRINGS, arrows: [[56, 68, 38, 68]],
    poses: [{ ...STAND, ...HOLD_CHEST }, { ...HINGE, a: [9, 12], b: [11, 12] }],
  },
  "Soulevé de terre unipodal": singleLegHinge,
  "Soulevé de terre roumain unipodal": singleLegHinge,
  "Nordic hamstring (ischios)": {
    rel: true, hot: HAMSTRINGS, boxes: [[26, 112, 18, 13]], arrows: [[148, 44, 164, 62]],
    poses: [
      { ...STAND, h: [70, 97], t: 0, n: [36, 132, 180], f: [36, 132, 180], kn: [70, 131], kf: [70, 131], a: [16, 22], b: [18, 22] },
      { ...STAND, h: [93, 106], t: 43, hd: 40, n: [36, 132, 180], f: [36, 132, 180], kn: [70, 131], kf: [70, 131], a: [26, 20], b: [28, 20] },
    ],
  },
  "Kettlebell swing": {
    rel: true, load: 'kettlebell', hot: GLUTES, arrows: [[150, 70, 150, 44]],
    poses: [{ ...STAND, h: [72, 74], t: 58, hd: 46, a: [-28, 31], b: [-26, 31] }, { ...STAND, a: [41, 6], b: [42, 6] }],
  },
  "Sauts sur un pied": {
    rel: true, hot: CALF, arrows: [[140, 80, 140, 54]],
    poses: [
      { ...STAND, h: [93, 68], t: 6, f: [70, 108, 50], a: [12, 34], b: [-12, 34] },
      { ...STAND, h: [95, 50], n: [95, 117, 45], f: [74, 92, 50], a: [26, 20], b: [-14, 34] },
    ],
  },
  "Bonds alternés": {
    quick: 5, rel: true, hot: [['thigh', 0.2, 0.8]], arrows: [[158, 60, 182, 60]],
    poses: [
      { ...STAND, h: [98, 60], t: 10, n: [136, 104, 0], f: [50, 104, 70], a: [-22, 28], b: [26, 18] },
      { ...STAND, h: [98, 60], t: 10, n: [50, 104, 70], f: [136, 104, 0], a: [26, 18], b: [-22, 28] },
    ],
  },
  "Burpees": {
    hot: QUADS, arrows: [[178, 60, 178, 30]],
    poses: [
      HIGH,
      { ...HIGH, h: [84, 100], t: 72, hd: 60, n: [96, 130, 12], f: [100, 130, 12], a: [130, 134], b: [134, 134] },
      { ...STAND, h: [104, 46], n: [104, 114, 40], f: [110, 114, 40], a: [112, -30], b: [116, -30] },
    ],
  },
  "Mountain climbers": {
    quick: 0, hot: BELLY, arrows: [[70, 92, 90, 92]],
    poses: [HIGH, { ...HIGH, n: [100, 127, 60] }],
  },

  // Tronc
  "Gainage ventral": { hot: BELLY, poses: [FOREARM] },
  "Gainage dynamique (planche-pompe)": { hot: BELLY, arrows: [[190, 116, 190, 94]], poses: [FOREARM, HIGH] },
  "Gainage avec toucher d'épaule": { hot: BELLY, arrows: [[184, 124, 172, 106]], poses: [HIGH, { ...HIGH, a: [150, 98] }] },
  "Gainage latéral": { view: 'front', mat: 120, hot: [['torso', 0.05, 0.75, 1, 8]], poses: [sidePlank] },
  "Gainage latéral avec levée de jambe": {
    view: 'front', mat: 120, hot: [['torso', 0.05, 0.75, 1, 8]], arrows: [[14, 104, 14, 82]],
    poses: [sidePlank, { ...sidePlank, n: [37, 88, 90] }],
  },
  "Dead bug": {
    hot: [['torso', 0.2, 0.7, 0, -5]], arrows: [[176, 88, 176, 110]],
    poses: [
      { ...SUPINE, n: [126, 97, -70], f: [128, 97, -70], kn: [92, 97], kf: [94, 97], a: [56, 89], b: [58, 89] },
      { ...SUPINE, n: [126, 97, -70], f: [157, 122, -70], kn: [92, 97], kf: [125, 124], a: [14, 122], b: [58, 89] },
    ],
  },
  "Bird dog": {
    hot: [['torso', 0.15, 0.8, 0, -5]], arrows: [[160, 70, 182, 70], [40, 76, 18, 76]],
    poses: [
      { h: [95, 98], t: 88, hd: 80, n: [61, 132, 180], f: [63, 132, 180], kn: [95, 131], kf: [97, 131], a: [132, 134], b: [135, 134] },
      { h: [95, 98], t: 88, hd: 80, n: [61, 132, 180], f: [28, 94, 100], kn: [95, 131], kf: [61, 96], a: [174, 90], b: [135, 134] },
    ],
  },
  "Superman": {
    hot: [['torso', 0.05, 0.8, 0, -5]], arrows: [[172, 98, 172, 78], [30, 104, 30, 84]],
    poses: [
      { h: [92, FLOOR], t: 90, hd: 88, n: [25, 132, 180], f: [25, 132, 180], a: [172, 134], b: [172, 134] },
      { h: [92, FLOOR], t: 74, hd: 78, n: [27, 114, 190], f: [27, 114, 190], a: [169, 108], b: [169, 108] },
    ],
  },
  "Rotations russes": {
    view: 'front', load: 'ball', hot: [['torso', 0.15, 0.6, -8], ['torso', 0.15, 0.6, 8]], arrows: [[60, 70, 44, 82], [150, 70, 166, 82]],
    elbows: [1, -1],
    poses: [
      { h: [105, 118], t: -8, hd: -8, n: [94, 130, 120], f: [116, 130, 60], kn: [88, 104], kf: [122, 104], a: [62, 104], b: [66, 106] },
      { h: [105, 118], t: 8, hd: 8, n: [94, 130, 120], f: [116, 130, 60], kn: [88, 104], kf: [122, 104], a: [144, 106], b: [148, 104] },
    ],
  },

  // Haut du corps
  "Pompes": pushUp,
  "Pompes (sur les genoux si besoin)": pushUp,
  "Pompes explosives": { ...pushUp, arrows: [[188, 114, 188, 84]], poses: [LOW, plank([139, 84], { a: [142, 124], b: [146, 124] })] },
  "Dips": {
    hot: [['upper', 0.2, 0.9]], boxes: [[98, 84, 5, 57]], arrows: [[140, 50, 140, 74]],
    poses: [
      { h: [96, 76], t: 4, hd: 6, n: [70, 112, 60], f: [74, 112, 60], a: [101, 80], b: [101, 80] },
      { h: [88, 98], t: 20, hd: 14, n: [58, 126, 60], f: [62, 126, 60], a: [101, 80], b: [101, 80] },
    ],
  },
  "Dips sur chaise": {
    hot: [['upper', 0.2, 0.9]], boxes: [[34, 108, 42, 33]], arrows: [[112, 56, 112, 80]],
    poses: [
      { h: [84, 104], t: -8, hd: 0, n: [140, 130, -20], f: [144, 130, -20], a: [72, 105], b: [72, 105] },
      { h: [88, 124], t: -8, hd: 0, n: [140, 130, -20], f: [144, 130, -20], a: [72, 105], b: [72, 105] },
    ],
  },
  "Développé militaire haltères": press,
  "Développé épaules léger": press,
  "Thruster": thruster('dumbbells'),
  "Squat + développé (thruster léger)": thruster('dumbbells'),
  "Squat goblet + développé": thruster('kettlebell'),
  "Curl biceps + extension triceps": {
    rel: true, load: 'dumbbells', hot: BICEPS, arrows: [[138, 62, 138, 36]],
    poses: [{ ...STAND, a: [6, 41], b: [8, 41] }, { ...STAND, a: [17, 8], b: [19, 8] }, { ...STAND, ...OVERHEAD }],
  },
  "Curl biceps haltères": {
    rel: true, load: 'dumbbells', hot: BICEPS, arrows: [[138, 62, 138, 36]],
    poses: [{ ...STAND, a: [6, 41], b: [8, 41] }, { ...STAND, a: [17, 8], b: [19, 8] }],
  },
  "Curl marteau": {
    rel: true, load: 'dumbbells', hot: [...BICEPS, ['fore', 0.1, 0.5, 0, 0, 6]], arrows: [[138, 62, 138, 36]],
    poses: [{ ...STAND, a: [6, 41], b: [8, 41] }, { ...STAND, a: [17, 8], b: [19, 8] }],
  },
  "Extension triceps au-dessus de la tête": {
    rel: true, load: 'dumbbell', hot: [['upper', 0.2, 0.85, 0, 0, 6]], elbows: [-1, -1], arrows: [[140, 2, 140, -24]],
    poses: [{ ...STAND, a: [-14, -16], b: [-14, -16] }, { ...STAND, a: [-10, -33], b: [-10, -33] }, { ...STAND, a: [3, -41], b: [3, -41] }],
  },
  "Pompes serrées": { ...pushUp, hot: [['upper', 0.2, 0.9, 0, 0, 6]] },
  "Pompes inclinées": {
    hot: CHEST, boxes: [[124, 101, 46, 40]], arrows: [[186, 66, 186, 88]],
    poses: [
      { ...aligned([140, 60], [40, 128]), hd: 50, n: [40, 128, 60], f: [40, 128, 60], a: [140, 101], b: [144, 101] },
      { ...aligned([144, 88], [40, 128]), hd: 62, n: [40, 128, 60], f: [40, 128, 60], a: [140, 101], b: [144, 101] },
    ],
  },
  "Pompes déclinées": {
    hot: [['torso', 0.75, 0.95, 1, 5, 8], ...SHOULDERS], boxes: [[14, 104, 44, 37]], arrows: [[188, 92, 188, 114]],
    poses: [
      { ...aligned([140, 92.5], [38, 100]), hd: 80, n: [38, 100, 80], f: [38, 100, 80], a: [142, 134], b: [146, 134] },
      { ...aligned([146, 117], [38, 100]), hd: 92, n: [38, 100, 80], f: [38, 100, 80], a: [142, 134], b: [146, 134] },
    ],
  },
  "Développé couché au sol": {
    load: 'dumbbells', hot: [['torso', 0.65, 0.95, 0, -7, 8]], elbows: [1, 1], arrows: [[92, 104, 92, 80]],
    poses: [
      { ...SUPINE, n: [116, 133, 0], f: [120, 133, 0], a: [62, 112], b: [64, 112] },
      { ...SUPINE, n: [116, 133, 0], f: [120, 133, 0], a: [56, 90], b: [58, 90] },
    ],
  },
  "Écarté au sol": {
    view: 'front', above: true, load: 'dumbbells', hot: [['torso', 0.75, 0.95, -7], ['torso', 0.75, 0.95, 7]], elbows: [1, -1],
    arrows: [[84, 58, 62, 58], [126, 58, 148, 58]],
    poses: [
      { ...FRONT, h: [105, 56], n: [98, 124, 90], f: [112, 124, 90], a: [98, 34], b: [112, 34] },
      { ...FRONT, h: [105, 56], n: [98, 124, 90], f: [112, 124, 90], a: [54, 26], b: [156, 26] },
    ],
  },
  "Élévations latérales": {
    view: 'front', rel: true, load: 'dumbbells', hot: SHOULDERS_FRONT, arrows: [[54, 70, 44, 50], [156, 70, 166, 50]],
    poses: [{ ...FRONT, a: [-4, 41], b: [4, 41] }, { ...FRONT, a: [-40, 7], b: [40, 7] }],
  },
  "Rowing haltère unilatéral": {
    load: 'dumbbell', hot: BACK, boxes: [[54, 105, 124, 7], [62, 112, 5, 29], [164, 112, 5, 29]], arrows: [[40, 96, 40, 74]],
    poses: [
      { h: [86, 68], t: 80, hd: 74, n: [82, 132, 0], f: [60, 100, 180], kf: [94, 100], a: [120, 101], b: [142, 100] },
      { h: [86, 68], t: 80, hd: 74, n: [82, 132, 0], f: [60, 100, 180], kf: [94, 100], a: [108, 76], b: [142, 100] },
    ],
  },
  "Rowing élastique": { rel: true, hot: BACK, band: [204, 40], arrows: [[70, 46, 50, 46]], poses: [{ ...STAND, a: [41, 8], b: [41, 8] }, { ...STAND, t: -2, a: [12, 17], b: [14, 17] }] },
  "Tirage élastique buste penché": {
    rel: true, hot: BACK, band: 'foot', arrows: [[138, 100, 138, 78]],
    poses: [{ ...STAND, h: [74, 70], t: 48, hd: 44, a: [0, 41], b: [2, 41] }, { ...STAND, h: [74, 70], t: 48, hd: 44, a: [-14, 22], b: [-12, 22] }],
  },
  "Tirage bâtons à l'élastique (gestuelle trail)": {
    rel: true, hot: BACK, band: [204, 2], arrows: [[60, 50, 48, 70]],
    poses: [{ ...STAND, t: 14, a: [38, -14], b: [-12, 38] }, { ...STAND, t: 14, a: [-12, 38], b: [38, -14] }],
  },
  "Fente arrière + rowing élastique": {
    rel: true, hot: [...QUADS, ...BACK], band: [204, 50], arrows: [[60, 60, 42, 60]],
    poses: [{ ...LUNGE, a: [41, 4], b: [41, 4] }, { ...LUNGE_START, a: [12, 17], b: [14, 17] }],
  },
  "Rowing renegade (planche + rowing)": { hot: BACK, load: 'dumbbells', arrows: [[104, 92, 104, 74]], poses: [HIGH, { ...HIGH, a: [124, 106] }] },
  "Rowing inversé sous une table": {
    hot: BACK, boxes: [[16, 72, 112, 7], [18, 79, 5, 62], [121, 79, 5, 62]], arrows: [[96, 118, 96, 98]],
    poses: [
      { ...aligned([62, 121], [167, 130]), hd: -82, n: [167, 130, -70], f: [167, 130, -70], a: [64, 82], b: [64, 82] },
      { ...aligned([62, 101], [167, 130]), hd: -72, n: [167, 130, -70], f: [167, 130, -70], a: [64, 82], b: [64, 82] },
    ],
  },
  "Y-T-W au sol (dos)": {
    view: 'front', above: true, back: true, hot: [['torso', 0.6, 0.85, -7], ['torso', 0.6, 0.85, 7]], elbows: [1, -1],
    poses: [
      { ...FRONT, h: [105, 56], n: [98, 124, 90], f: [112, 124, 90], a: [72, -18], b: [138, -18] },
      { ...FRONT, h: [105, 56], n: [98, 124, 90], f: [112, 124, 90], a: [53, 18], b: [157, 18] },
      { ...FRONT, h: [105, 56], n: [98, 124, 90], f: [112, 124, 90], a: [68, 6], b: [142, 6] },
    ],
  },
  // --- Nouveaux exercices (1.117.0) ---
  "Assis-debout sur chaise": {
    rel: true, hot: QUADS, boxes: [[30, 104, 40, 37]], arrows: [[150, 100, 150, 74]],
    poses: [
      { ...STAND, h: [64, 101], t: 18, hd: 10, n: [100, 132, 0], f: [104, 132, 0], a: [38, 6], b: [40, 8] },
      { ...STAND, a: [38, 6], b: [40, 8] },
    ],
  },
  "Squat élastique": {
    rel: true, hot: QUADS, band: 'foot', arrows: [[44, 74, 44, 100]],
    poses: [{ ...STAND, a: [13, 2], b: [15, 2] }, { ...SQUAT, t: 26, hd: 10, a: [13, 2], b: [15, 2] }],
  },
  "Squat bulgare": {
    rel: true, hot: QUADS, boxes: [[26, 104, 36, 37]], arrows: [[146, 60, 146, 86]],
    poses: [
      { ...STAND, h: [94, 72], t: 6, n: [110, 132, 0], f: [50, 97, 140], a: [20, 30], b: [22, 30] },
      { ...STAND, h: [84, 96], t: 14, n: [110, 132, 0], f: [50, 97, 140], a: [20, 30], b: [22, 30] },
    ],
  },
  "Pistol assisté sur chaise": {
    rel: true, hot: QUADS, boxes: [[26, 104, 40, 37]], arrows: [[160, 70, 160, 96]],
    poses: [
      { ...STAND, h: [92, 64.4], t: 6, n: [92, 132, 0], f: [140, 108, 0], kf: [118, 88], a: [38, 4], b: [40, 6] },
      { ...STAND, h: [64, 101], t: 30, hd: 16, n: [96, 132, 0], f: [150, 120, -10], kf: [96, 108], a: [38, 4], b: [40, 6] },
    ],
  },
  "Reverse Nordic (quadriceps)": {
    rel: true, hot: QUADS, arrows: [[120, 30, 100, 46]],
    poses: [
      { ...STAND, h: [80, 97], t: 0, n: [46, 132, 180], f: [46, 132, 180], kn: [80, 131], kf: [80, 131], a: [30, 14], b: [32, 14] },
      { ...STAND, h: [62, 102], t: -32, hd: -26, n: [46, 132, 180], f: [46, 132, 180], kn: [80, 131], kf: [80, 131], a: [30, 14], b: [32, 14] },
    ],
  },
  "Squat cosaque": {
    view: 'front', open: true, hot: [['thigh', 0.3, 0.9]], arrows: [[64, 60, 44, 72]],
    poses: [
      { ...FRONT, h: [105, 70], n: [64, 132, 150], f: [146, 132, 30], a: [98, 50], b: [112, 50] },
      { ...FRONT, h: [80, 106], t: 8, hd: 4, n: [64, 132, 150], f: [154, 128, -60], a: [78, 88], b: [92, 88] },
    ],
  },
  "Fente arrière avec montée de genou": {
    rel: true, hot: [...QUADS, ...GLUTES], arrows: [[150, 100, 150, 76]],
    poses: [
      { ...LUNGE, a: [20, 30], b: [-16, 32] },
      { ...STAND, h: [95, 62], t: 2, n: [96, 132, 0], f: [127, 96, 30], kf: [128, 64], a: [-14, 32], b: [16, 30] },
    ],
  },
  "Fente isométrique": { rel: true, hot: QUADS, poses: [{ ...LUNGE, h: [86, 101], f: [48, 128, 55], ...DOWN_SIDES }] },
  "Leg curl glissé (serviette)": {
    elbows: [1, 1], hot: HAMSTRINGS, boxes: [[118, 133, 24, 4]], arrows: [[156, 112, 132, 112]],
    poses: [
      bridge(-119, { hd: -84, n: [126, 133, 0], f: [130, 133, 0] }),
      bridge(-100, { hd: -88, n: [156, 133, 0], f: [160, 133, 0] }),
    ],
  },
  "Pont fessier élastique": { band: 'knees', elbows: [1, 1], hot: GLUTES, arrows: [[90, 90, 90, 70]], poses: [bridge(-90), bridge(-119, { hd: -84 })] },
  "Abduction couchée": {
    view: 'front', mat: 112, hot: SIDE_GLUTE, arrows: [[26, 106, 26, 80]],
    poses: [
      { ...SIDE_LYING, n: [34, 118, 90], f: [34, 130, 90] },
      { ...SIDE_LYING, n: [43, 80, 90], f: [34, 130, 90] },
    ],
  },
  "Coquillage (clamshell)": {
    view: 'front', mat: 112, hot: SIDE_GLUTE, arrows: [[52, 104, 52, 80]],
    poses: [
      { ...SIDE_LYING, kn: [71, 125], kf: [71, 133], n: [45, 117, 90], f: [44, 126, 90] },
      { ...SIDE_LYING, kn: [78, 88], kf: [71, 133], n: [47, 117, 90], f: [44, 126, 90] },
    ],
  },
  "Marche latérale à l'élastique": {
    view: 'front', rel: true, band: 'knees', hot: SIDE_GLUTES_FRONT, arrows: [[158, 96, 184, 96]],
    poses: [
      { ...FRONT, h: [93, 78], tl: 35, n: [80, 132, 110], f: [106, 132, 70], a: [8, 15], b: [-8, 15] },
      { ...FRONT, h: [105, 80], tl: 35, n: [80, 132, 110], f: [130, 132, 70], a: [8, 15], b: [-8, 15] },
      { ...FRONT, h: [117, 78], tl: 35, n: [104, 132, 110], f: [130, 132, 70], a: [8, 15], b: [-8, 15] },
    ],
  },
  "Mollets assis lestés (soléaire)": {
    load: 'dumbbell', hot: CALF, boxes: [[40, 104, 44, 37]], arrows: [[150, 124, 150, 104]],
    poses: [
      { ...STAND, h: [76, 101], t: 2, hd: 2, n: [114, 132, 0], f: [118, 132, 0], a: [108, 98], b: [110, 98] },
      { ...STAND, h: [76, 101], t: 2, hd: 2, n: [116, 122, 45], f: [120, 122, 45], a: [108, 90], b: [110, 90] },
    ],
  },
  "Développé élastique debout": {
    rel: true, hot: CHEST, band: [6, 40], arrows: [[150, 46, 172, 46]],
    poses: [{ ...LUNGE_START, a: [14, 10], b: [16, 10] }, { ...LUNGE_START, t: 4, a: [41, 4], b: [41, 4] }],
  },
  "Écartés à l'élastique (pull-apart)": {
    view: 'front', band: 'hands', hot: [['torso', 0.6, 0.85, -7], ['torso', 0.6, 0.85, 7]], arrows: [[54, 40, 34, 40], [156, 40, 176, 40]],
    poses: [
      { ...FRONT, a: [97, 33], b: [113, 33], ea: [90, 39], eb: [120, 39] },
      { ...FRONT, a: [53, 28], b: [157, 28], ea: [73, 30], eb: [137, 30] },
    ],
  },
  "Tractions négatives": {
    view: 'front', hot: LATS, boxes: [[48, -34, 114, 5]], arrows: [[166, 0, 166, 26]],
    poses: [PULL_UP_TOP, PULL_UP_HANG],
  },
  "Tractions": {
    view: 'front', hot: LATS, boxes: [[48, -34, 114, 5]], arrows: [[166, 26, 166, 0]],
    poses: [PULL_UP_HANG, PULL_UP_TOP],
  },
  "Face pull élastique": {
    rel: true, hot: SHOULDERS, band: [204, 14], elbows: [-1, -1], arrows: [[70, 20, 50, 20]],
    poses: [{ ...STAND, a: [40, -10], b: [40, -10] }, { ...STAND, a: [14, -20], b: [16, -20] }],
  },
  "Pompes piquées (épaules)": {
    hot: SHOULDERS, arrows: [[176, 70, 176, 94]],
    poses: [
      { ...STAND, h: [96, 64], t: 132, hd: 150, n: [62, 132, 0], f: [66, 132, 0], a: [140, 134], b: [144, 134] },
      { ...STAND, h: [100, 74], t: 118, hd: 140, n: [62, 132, 0], f: [66, 132, 0], a: [140, 134], b: [144, 134] },
    ],
  },
  "Position creuse (hollow)": {
    hot: BELLY,
    poses: [{ ...SUPINE, h: [100, 129], t: -72, hd: -70, n: [162, 112, 10], f: [164, 112, 10], a: [24, 104], b: [26, 104] }],
  },
  "Gainage latéral sur les genoux": {
    view: 'front', mat: 116, hot: [['torso', 0.05, 0.75, 1, 8]],
    poses: [{
      ...aligned([136, 101], [69, 127]), hd: 72, kn: [69, 122], kf: [71, 131], n: [44, 120, 90], f: [45, 127, 90],
      a: [108, 99], ea: [121, 80], ...SIDE_ARM,
    }],
  },
  "Crunch vélo": {
    hot: [['torso', 0.25, 0.7, 0, -5]], elbows: [1, 1], arrows: [[150, 96, 128, 96]],
    poses: [
      { ...SUPINE, h: [100, 129], t: -66, hd: -60, n: [122, 104, 10], f: [160, 112, 10], kn: [112, 92], a: [70, 92], b: [72, 92] },
      { ...SUPINE, h: [100, 129], t: -66, hd: -60, n: [160, 112, 10], f: [122, 104, 10], kf: [112, 92], a: [70, 92], b: [72, 92] },
    ],
  },
  "Nage au sol (swimmers)": {
    quick: 0, hot: [['torso', 0.05, 0.8, 0, -5]], arrows: [[172, 98, 172, 84]],
    poses: [
      { h: [92, FLOOR], t: 78, hd: 80, n: [27, 120, 190], f: [27, 128, 190], a: [169, 112], b: [172, 126] },
      { h: [92, FLOOR], t: 78, hd: 80, n: [27, 128, 190], f: [27, 120, 190], a: [172, 126], b: [169, 112] },
    ],
  },
  // --- Gammes d'échauffement (de profil, le coureur avance vers la droite) ---
  "Montées de genoux": {
    quick: 4, rel: true, hot: [['thigh', 0, 0.35]], arrows: [[150, 82, 150, 60]],
    poses: [
      { ...STAND, h: [95, 62], t: 2, n: [96, 132, 0], f: [127, 96, 30], kf: [128, 64], a: [16, 30], b: [-14, 32] },
      { ...STAND, h: [95, 62], t: 2, n: [127, 96, 30], kn: [128, 64], f: [96, 132, 0], a: [-14, 32], b: [16, 30] },
    ],
  },
  "Talons-fesses": {
    quick: 4, rel: true, hot: HAMSTRINGS, arrows: [[52, 104, 52, 80]],
    poses: [
      { ...STAND, h: [95, 63], n: [97, 132, 0], f: [72, 76, 150], kf: [97, 97], a: [14, 32], b: [-12, 34] },
      { ...STAND, h: [95, 63], n: [72, 76, 150], kn: [97, 97], f: [97, 132, 0], a: [-12, 34], b: [14, 32] },
    ],
  },
  "Skipping bas": {
    quick: 3, rel: true, hot: CALF, arrows: [[146, 100, 172, 100]],
    poses: [
      { ...STAND, h: [96, 60], t: 3, n: [98, 132, 0], f: [108, 120, 20], a: [14, 34], b: [-10, 36] },
      { ...STAND, h: [96, 60], t: 3, n: [108, 120, 20], f: [98, 132, 0], a: [-10, 36], b: [14, 34] },
    ],
  },
  "Jambes tendues": {
    quick: 3, rel: true, hot: HAMSTRINGS, arrows: [[156, 104, 132, 126]],
    poses: [
      { ...STAND, h: [95, 64], n: [92, 132, 0], f: [125, 124, 10], kf: [110, 94], a: [16, 34], b: [-14, 34] },
      { ...STAND, h: [95, 64], n: [125, 124, 10], kn: [110, 94], f: [92, 132, 0], a: [-14, 34], b: [16, 34] },
    ],
  },
  "Pas chassés": {
    quick: 4, view: 'front', rel: true, hot: [['thigh', 0.3, 0.9], ['farThigh', 0.3, 0.9]], arrows: [[164, 70, 190, 70]],
    poses: [
      { ...FRONT, h: [105, 68], n: [80, 132, 120], f: [130, 132, 60], a: [-26, 32], b: [26, 32] },
      { ...FRONT, h: [105, 62], n: [98, 126, 120], f: [112, 126, 60], a: [-26, 32], b: [26, 32] },
    ],
  },
  "Pas croisés": {
    quick: 3, view: 'front', rel: true, hot: SIDE_GLUTES_FRONT, arrows: [[164, 70, 190, 70]],
    poses: [
      { ...FRONT, h: [105, 66], n: [84, 132, 120], f: [126, 132, 60], a: [-24, 32], b: [24, 32] },
      { ...FRONT, h: [105, 66], n: [114, 132, 120], f: [96, 132, 60], a: [-24, 32], b: [24, 32] },
    ],
  },
  "Accélérations progressives": {
    quick: 5, rel: true, hot: [...QUADS], arrows: [[158, 60, 186, 60]],
    poses: [
      { ...STAND, h: [96, 66], t: 10, hd: 8, n: [124, 130, 10], f: [64, 116, 70], a: [-16, 30], b: [22, 26] },
      { ...STAND, h: [96, 66], t: 10, hd: 8, n: [64, 116, 70], f: [124, 130, 10], a: [22, 26], b: [-16, 30] },
    ],
  },
  // --- Proprioception (de profil sauf mention : appui sur la jambe proche) ---
  "Équilibre sur une jambe": { rel: true, hot: ANKLE, poses: [ONE_LEG] },
  "Équilibre yeux fermés": { eyesClosed: true, rel: true, hot: ANKLE, poses: [{ ...ONE_LEG, hd: 10, a: [4, 40], b: [6, 40] }] },
  "Pendule de jambe": {
    rel: true, hot: ANKLE, arrows: [[46, 104, 28, 104], [150, 104, 168, 104]],
    poses: [
      { ...ONE_LEG, f: [66, 124, 110] },
      { ...ONE_LEG, f: [128, 122, 10] },
    ],
  },
  "Montée sur pointe, une jambe": {
    rel: true, hot: CALF, boxes: [[124, 20, 5, 117]], arrows: [[62, 112, 62, 88]],
    poses: [
      { ...ONE_LEG, h: [92, 64.4], n: [92, 132, 0], f: [80, 104, 120], a: [1, 41], b: [30, 24] },
      { ...ONE_LEG, h: [96, 52], n: [96, 120, 50], f: [84, 92, 120], a: [1, 41], b: [26, 28] },
    ],
  },
  "Marche funambule": {
    rel: true, hot: ANKLE, arrows: [[70, -9, 150, -9]],
    poses: [
      { ...STAND, h: [95, 64.6], n: [104, 132, 0], f: [86, 132, 0], a: [-28, 22], b: [30, 22] },
      { ...STAND, h: [104, 64.6], n: [104, 132, 0], f: [122, 132, 0], a: [-28, 22], b: [30, 22] },
    ],
  },
  "Équilibre sur coussin": { rel: true, hot: ANKLE, cushion: CUSHION, poses: [ON_CUSHION] },
  "Équilibre yeux fermés sur coussin": { eyesClosed: true, rel: true, hot: ANKLE, cushion: CUSHION, poses: [{ ...ON_CUSHION, hd: 10, ...ARMS_OUT_FRONT }] },
  "Étoile sur une jambe": {
    rel: true, hot: [...QUADS, ...ANKLE], arrows: [[150, 128, 172, 128], [44, 128, 22, 128]],
    poses: [
      { ...ONE_LEG, h: [92, 76], t: 22, hd: 14, kn: [112, 102], f: [150, 134, 10], a: [-14, 34], b: [16, 34] },
      { ...ONE_LEG, h: [96, 76], t: 8, hd: 6, kn: [114, 102], f: [100, 112, 90], a: [-14, 34], b: [16, 34] },
      { ...ONE_LEG, h: [100, 76], t: 30, hd: 20, kn: [118, 102], f: [44, 132, 170], a: [-14, 34], b: [16, 34] },
    ],
  },
  "Arabesque sans charge": {
    rel: true, hot: [...HAMSTRINGS, ...ANKLE], arrows: [[30, 30, 30, 48]],
    poses: [
      { ...STAND, h: [95, 64.4], f: [90, 130, 10], a: [1, 41], b: [4, 41] },
      { ...STAND, h: [90, 65], t: 80, hd: 70, f: [24, 60, 80], a: [-26, 32], b: [24, 32] },
    ],
  },
  "Sauts latéraux sur une jambe": {
    view: 'front', open: true, rel: true, hot: [['shin', 0.6, 0.98, 0, 0, 7]], arrows: [[66, -34, 144, -34]],
    poses: [
      { ...FRONT, h: [86, 66], n: [84, 132, 100], f: [104, 104, 80], a: [-30, 28], b: [30, 28] },
      { ...FRONT, h: [105, 50], n: [103, 117, 100], f: [123, 88, 80], a: [-30, 24], b: [30, 24] },
      { ...FRONT, h: [124, 66], n: [122, 132, 100], f: [142, 104, 80], a: [-30, 28], b: [30, 28] },
    ],
  },
  "Réception sur une jambe": {
    rel: true, hot: [...QUADS, ...ANKLE], arrows: [[60, 40, 130, 40]],
    poses: [
      { ...SQUAT, h: [56, 98], n: [62, 132, 0], f: [66, 132, 0], a: [-30, 26], b: [-28, 26] },
      { ...STAND, h: [96, 52], t: 10, hd: 6, n: [110, 112, 30], f: [84, 102, 80], a: [24, -30], b: [28, -30] },
      { ...ONE_LEG, h: [124, 84], t: 26, hd: 16, n: [136, 132, 0], f: [110, 112, 120], a: [14, 30], b: [-10, 32] },
    ],
  },
  "Mini-squat sur une jambe": {
    rel: true, hot: [...QUADS, ...ANKLE], arrows: [[44, 74, 44, 98]],
    poses: [
      { ...ONE_LEG, a: [30, 22], b: [32, 22] },
      { ...ONE_LEG, h: [82, 82], t: 24, hd: 14, f: [70, 112, 120], a: [34, 14], b: [36, 14] },
    ],
  },
  "Sauts multidirectionnels sur une jambe": {
    rel: true, hot: [['shin', 0.6, 0.98, 0, 0, 7]], arrows: [[60, -36, 140, -36], [140, -26, 60, -26]],
    poses: [
      { ...ONE_LEG, h: [84, 68], t: 8, n: [86, 132, 0], f: [74, 104, 120] },
      { ...ONE_LEG, h: [100, 52], t: 6, n: [104, 118, 40], f: [90, 92, 120] },
      { ...ONE_LEG, h: [118, 68], t: 8, n: [120, 132, 0], f: [108, 104, 120] },
    ],
  },
  "Rotation du buste sur une jambe": {
    view: 'front', open: true, rel: true, hot: [['torso', 0.2, 0.7], ['shin', 0.7, 0.98, 0, 0, 7]], arrows: [[70, -9, 140, -9]],
    poses: [
      { ...FRONT, n: [99, 132, 100], f: [118, 104, 80], a: [-34, 12], b: [-26, 14] },
      { ...FRONT, n: [99, 132, 100], f: [118, 104, 80], a: [26, 14], b: [34, 12] },
    ],
  },
}

const NAMES = Object.keys(DRAWINGS).sort((a, b) => b.length - a.length)

/** Accepte un nom, ou le libellé complet de la bibliothèque (« Mollet, jambe tendue 2 × 30 s »). */
export function drawingFor(text: string): Drawing | null {
  const name = DRAWINGS[text] ? text : NAMES.find(item => text.startsWith(`${item} `))
  return name ? DRAWINGS[name] : null
}

export const DRAWN_EXERCISES = NAMES
