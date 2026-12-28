/**
 * Filigrane du sport de la séance du jour (style « double trait », choisi par l'athlète) :
 * le pictogramme du sport en très grand, trait fin, doublé d'un écho décalé comme un
 * mouvement figé. Coupé par le bord de la carte, effacé vers le texte (`.oc-sport-watermark`,
 * voir index.css), en cobalt pâle. Purement décoratif : masqué aux lecteurs d'écran.
 */

import {
  SPORT_ICONS,
  sportFamily,
  type SportFamily,
} from '../../modules/activities/ActivityPage/sport'

import { isNonCardioSession } from '../../modules/today/zones'


export function watermarkFamily(session: { type?: string, sportType?: string }): SportFamily {
  if (isNonCardioSession(session)) return 'strength'
  return sportFamily(session.sportType ?? '')
}


export function SportWatermark({ session }: { session: { type?: string, sportType?: string } }) {
  const family = watermarkFamily(session)
  const Icon = SPORT_ICONS[family]
  return (
    <span aria-hidden="true" data-watermark={family} className="oc-sport-watermark">
      <Icon className="oc-sport-watermark-echo" size={220} strokeWidth={1.5} absoluteStrokeWidth />
      <Icon className="oc-sport-watermark-main" size={220} strokeWidth={1.5} absoluteStrokeWidth />
    </span>
  )
}
