/**
 * « Ta pente » sur une séance de côte ou de descente à faire : la pente et la
 * longueur d'une répétition, déjà calculées ; un bouton ouvre « Trouver une
 * pente » avec ces valeurs, il ne reste qu'à choisir le lieu.
 */

import { Mountain } from 'lucide-react'
import { useEffect, useState } from 'react'

import { CARD, CARD_TITLE } from '../../activities/ActivityDetailPage/styles'
import { fetchClimbTarget, type ClimbTarget } from '../../navigation/climbs/climbApi'
import { distanceText } from '../../navigation/climbs/climbRules'
import { openSlopeFinder } from '../../navigation/navigationRoute'


export function SessionSlopeCard({ sessionId }: { sessionId: string }) {
  const [target, setTarget] = useState<ClimbTarget | null>(null)

  useEffect(() => {
    let active = true
    fetchClimbTarget(sessionId).then(next => { if (active) setTarget(next) }).catch(() => { /* Pas une séance de pente. */ })
    return () => { active = false }
  }, [sessionId])

  if (!target) return null
  const noun = target.downhill ? 'Descente' : 'Pente'
  return (
    <section className={CARD} aria-label="Pente de la séance">
      <h2 className={CARD_TITLE}>Ta pente</h2>
      <p className="mt-2 text-[15px] font-bold tabular-nums text-[var(--oc-text)]">
        {noun} de {target.low} à {target.high} %
        {target.estimate ? ` · environ ${distanceText(target.estimate.meters)} par répétition` : ''}
      </p>
      <p className="mt-1 text-[14px] leading-[1.55] text-[var(--oc-text-secondary)]">
        Choisis où tu pars : le coach cherche les {target.downhill ? 'descentes' : 'côtes'} qui conviennent autour, d’abord dans tes sorties.
      </p>
      <div className="mt-3">
        <button type="button" onClick={() => openSlopeFinder(sessionId)} className="inline-flex min-h-11 items-center gap-2 rounded-full bg-[var(--oc-accent-solid)] px-5 text-[14px] font-bold text-white">
          <Mountain className="h-4 w-4" aria-hidden="true" />Trouver une pente
        </button>
      </div>
    </section>
  )
}
