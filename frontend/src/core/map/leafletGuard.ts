/**
 * Garde-fou Leaflet : une carte lancée d'un geste du doigt continue de glisser
 * à l'image suivante (inertie, `panBy` dans un `requestAnimFrame`). Si la carte
 * est retirée entre-temps (changement de page, carte recréée), son calque
 * n'existe plus et Safari plante (« undefined is not an object (evaluating
 * 'e.classList') », journal du 2026-12-18). Une carte retirée ignore désormais
 * ce dernier glissement.
 */

import L from 'leaflet'

type GuardedMap = L.Map & { _mapPane?: HTMLElement, _ocPanGuard?: boolean }

const proto = L.Map.prototype as GuardedMap
if (!proto._ocPanGuard) {
  const panBy = proto.panBy
  proto.panBy = function (this: GuardedMap, ...args: Parameters<L.Map['panBy']>) {
    if (!this._mapPane) return this
    return panBy.apply(this, args)
  }
  proto._ocPanGuard = true
}

export {}
