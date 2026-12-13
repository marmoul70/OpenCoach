/**
 * État de l'éditeur : points posés, tronçons, annuler / rétablir.
 *
 * Un tronçon importé ou enregistré garde sa trace ; les autres sont
 * calculés par le serveur et gardés en mémoire, pour qu'annuler soit
 * immédiat. Déplacer un point ne refait que ses deux voisins.
 */

import { useCallback, useEffect, useMemo, useRef, useState } from 'react'

import { fetchLeg, type LegMode, type Position, type RouteDraft, type Surface, type TrackPoint } from './routeApi'
import { joinLegs, measureTrack } from './routeGeometry'


export type DrawMode = Surface | 'straight'

interface Leg {
  mode: LegMode
  /** Trace figée ; absente = à calculer entre les deux points. */
  points?: TrackPoint[]
}

interface RouteState {
  anchors: Position[]
  legs: Leg[]
}

interface History {
  past: RouteState[]
  present: RouteState
  future: RouteState[]
}

const HISTORY_SIZE = 100
const EMPTY: RouteState = { anchors: [], legs: [] }

function legKey(mode: LegMode, start: Position, end: Position): string {
  return `${mode}:${start.join(',')}:${end.join(',')}`
}

function round(position: Position): Position {
  return [Math.round(position[0] * 1e6) / 1e6, Math.round(position[1] * 1e6) / 1e6]
}


export function useRouteEditor(initial: RouteDraft | null) {
  const [history, setHistory] = useState<History>(() => ({
    past: [],
    present: initial ? { anchors: initial.anchors, legs: initial.legs } : EMPTY,
    future: [],
  }))
  const [mode, setMode] = useState<DrawMode>(() => (initial?.legs.some(leg => leg.mode === 'road') ? 'road' : 'trail'))
  const cache = useRef(new Map<string, TrackPoint[]>())
  const problems = useRef(new Map<string, string>())
  const loading = useRef(new Set<string>())
  // Les trois tables ci-dessus vivent hors de React : ce compteur redessine.
  const [version, setVersion] = useState(0)
  const { anchors, legs } = history.present

  const commit = useCallback((change: (state: RouteState) => RouteState) => {
    setHistory(current => {
      const next = change(current.present)
      if (next === current.present) return current
      return { past: [...current.past, current.present].slice(-HISTORY_SIZE), present: next, future: [] }
    })
  }, [])

  // --- Calcul des tronçons manquants -----------------------------------
  useEffect(() => {
    legs.forEach((leg, index) => {
      if (leg.points || leg.mode === 'import') return
      const key = legKey(leg.mode, anchors[index], anchors[index + 1])
      if (cache.current.has(key) || problems.current.has(key) || loading.current.has(key)) return
      loading.current.add(key)
      fetchLeg(anchors[index], anchors[index + 1], leg.mode)
        .then(({ points, problem }) => {
          if (problem || points.length < 2) problems.current.set(key, problem ?? 'Aucun chemin trouvé entre ces deux points.')
          else cache.current.set(key, points)
        })
        .catch(() => { problems.current.set(key, 'Le calcul d’itinéraire ne répond pas.') })
        .finally(() => {
          loading.current.delete(key)
          setVersion(value => value + 1)
        })
    })
  }, [anchors, legs, version])

  const computed = useMemo(() => legs.map((leg, index) => {
    const key = legKey(leg.mode, anchors[index], anchors[index + 1])
    const points = leg.points ?? cache.current.get(key) ?? null
    return { mode: leg.mode, points, problem: points ? null : problems.current.get(key) ?? null }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }), [anchors, legs, version])

  /** Tronçons à dessiner ; en attendant le calcul, une ligne droite. */
  const drawn = useMemo(() => computed.map((leg, index) => ({
    points: leg.points ?? [[...anchors[index], null], [...anchors[index + 1], null]] as TrackPoint[],
    ready: leg.points !== null,
  })), [computed, anchors])

  /** Position réelle des points : posés sur le chemin trouvé. */
  const markers = useMemo<Position[]>(() => anchors.map((anchor, index) => {
    const after = computed[index]?.points?.[0]
    const before = computed[index - 1]?.points
    const snapped = after ?? before?.[before.length - 1]
    return snapped ? [snapped[0], snapped[1]] : anchor
  }), [anchors, computed])

  const stats = useMemo(() => measureTrack(joinLegs(drawn.map(leg => leg.points))), [drawn])
  const problem = computed.find(leg => leg.problem)?.problem ?? null
  const ready = anchors.length >= 2 && computed.every(leg => leg.points !== null)

  // --- Modifications ---------------------------------------------------
  const add = useCallback((position: Position) => commit(state => ({
    anchors: [...state.anchors, round(position)],
    legs: state.anchors.length ? [...state.legs, { mode }] : [],
  })), [commit, mode])

  const insert = useCallback((legIndex: number, position: Position) => commit(state => ({
    anchors: [...state.anchors.slice(0, legIndex + 1), round(position), ...state.anchors.slice(legIndex + 1)],
    legs: [...state.legs.slice(0, legIndex), ...split(computed[legIndex]?.points, state.legs[legIndex], position, mode), ...state.legs.slice(legIndex + 1)],
  })), [commit, computed, mode])

  const move = useCallback((index: number, position: Position) => commit(state => ({
    anchors: state.anchors.map((anchor, at) => (at === index ? round(position) : anchor)),
    legs: state.legs.map((leg, at) => (at === index || at === index - 1 ? { mode } : leg)),
  })), [commit, mode])

  const remove = useCallback((index: number) => commit(state => {
    const next = state.anchors.filter((_, at) => at !== index)
    if (next.length < 2) return { anchors: next, legs: [] }
    if (index === 0) return { anchors: next, legs: state.legs.slice(1) }
    if (index === state.anchors.length - 1) return { anchors: next, legs: state.legs.slice(0, -1) }
    return { anchors: next, legs: [...state.legs.slice(0, index - 1), { mode }, ...state.legs.slice(index + 1)] }
  }), [commit, mode])

  const clear = useCallback(() => commit(() => EMPTY), [commit])

  const closeLoop = useCallback(() => commit(state => ({
    anchors: [...state.anchors, state.anchors[0]],
    legs: [...state.legs, { mode }],
  })), [commit, mode])

  const reversedLegs = useCallback((): Leg[] => [...computed].reverse().map(leg => (
    leg.points ? { mode: leg.mode, points: [...leg.points].reverse() } : { mode: leg.mode }
  )), [computed])

  const reverse = useCallback(() => {
    const back = reversedLegs()
    commit(state => ({ anchors: [...state.anchors].reverse(), legs: back }))
  }, [commit, reversedLegs])

  const thereAndBack = useCallback(() => {
    const back = reversedLegs()
    commit(state => ({
      anchors: [...state.anchors, ...[...state.anchors].reverse().slice(1)],
      legs: [...state.legs, ...back],
    }))
  }, [commit, reversedLegs])

  const undo = useCallback(() => setHistory(({ past, present, future }) => (
    past.length ? { past: past.slice(0, -1), present: past[past.length - 1], future: [present, ...future] } : { past, present, future }
  )), [])

  const redo = useCallback(() => setHistory(({ past, present, future }) => (
    future.length ? { past: [...past, present], present: future[0], future: future.slice(1) } : { past, present, future }
  )), [])

  const retry = useCallback(() => {
    problems.current.clear()
    setVersion(value => value + 1)
  }, [])

  const straighten = useCallback(() => commit(state => ({
    ...state,
    legs: state.legs.map((leg, index) => (computed[index]?.problem ? { mode: 'straight' as const } : leg)),
  })), [commit, computed])

  const closed = anchors.length > 2 && distanceIsZero(anchors[0], anchors[anchors.length - 1])

  return {
    present: history.present,
    anchors: markers,
    drawn,
    stats,
    problem,
    ready,
    computing: !ready && anchors.length >= 2 && !problem,
    closed,
    mode,
    setMode,
    canUndo: history.past.length > 0,
    canRedo: history.future.length > 0,
    add, insert, move, remove, clear, closeLoop, reverse, thereAndBack, undo, redo, retry, straighten,
    /** Contenu à enregistrer ; null tant qu'un tronçon manque. */
    content: ready
      ? { anchors: markers, legs: computed.map(leg => ({ mode: leg.mode, points: leg.points! })) }
      : null,
  }
}

export type RouteEditorState = ReturnType<typeof useRouteEditor>


function distanceIsZero(a: Position, b: Position): boolean {
  return a[0] === b[0] && a[1] === b[1]
}

/** Coupe un tronçon au point touché, sans en changer le tracé. */
function split(points: TrackPoint[] | null | undefined, leg: Leg, at: Position, mode: DrawMode): Leg[] {
  if (!points || points.length < 3) return [{ mode }, { mode }]
  let nearest = 1
  let best = Infinity
  for (let index = 1; index < points.length - 1; index += 1) {
    const gap = (points[index][0] - at[0]) ** 2 + ((points[index][1] - at[1]) * Math.cos(at[0] * Math.PI / 180)) ** 2
    if (gap < best) {
      best = gap
      nearest = index
    }
  }
  return [
    { mode: leg.mode, points: points.slice(0, nearest + 1) },
    { mode: leg.mode, points: points.slice(nearest) },
  ]
}
