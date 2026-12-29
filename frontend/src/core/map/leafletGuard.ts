/**
 * Garde-fou Leaflet : une carte retirée (changement de page, carte recréée)
 * peut encore recevoir un appel prévu juste avant son retrait, et Safari plante
 * parce que son calque n'existe plus.
 * - Inertie d'un geste : `panBy` à l'image suivante (« evaluating 'e.classList' »,
 *   journal du 2026-12-18).
 * - Fin d'un zoom animé : `_onZoomTransitionEnd`, appelé 250 ms plus tard par un
 *   minuteur que `remove()` n'annule pas (« evaluating 'e._leaflet_pos' »,
 *   journal du 2026-12-29).
 * Une carte retirée ignore désormais ces derniers appels.
 */

import L from 'leaflet'

type GuardedMap = L.Map & {
  _mapPane?: HTMLElement
  _animatingZoom?: boolean
  _ocPanGuard?: boolean
  _onZoomTransitionEnd?: (...args: unknown[]) => void
}

const proto = L.Map.prototype as GuardedMap
if (!proto._ocPanGuard) {
  const panBy = proto.panBy
  proto.panBy = function (this: GuardedMap, ...args: Parameters<L.Map['panBy']>) {
    if (!this._mapPane) return this
    return panBy.apply(this, args)
  }
  const zoomEnd = proto._onZoomTransitionEnd
  if (zoomEnd) {
    proto._onZoomTransitionEnd = function (this: GuardedMap, ...args: unknown[]) {
      if (!this._mapPane) {
        this._animatingZoom = false
        return
      }
      zoomEnd.apply(this, args)
    }
  }
  proto._ocPanGuard = true
}

export {}
