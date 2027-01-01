/** Carte nuit : la décision du jour, la séance (ou le repos) et la forme du jour en anneau. */

import { readableMinutes } from '../../training/plan/weekLoad'
import { ChevronRight, Footprints, Moon } from 'lucide-react'

import { NightWatermark } from '../../../components/ui/NightWatermark'
import { RingGauge } from '../../../components/charts/RingGauge'
import { SessionAlert } from '../../feeling/SessionAlert'
import { openSessionPage } from '../../training/sessionRoute'
import type { TrainingSession } from '../../training/types'
import type { CoachToday } from '../types'
import { dayState, decisionHeadline, decisionSummary, levelTone } from './decisionText'
import { readinessLabel } from '../../today/readinessTiles'
import { isNonCardioSession, readableZone } from '../../today/zones'
import { humanizeSessionType } from './utils'

const RING: Record<string, string> = { good: '#a9bcff', warning: '#ffb27a', critical: '#ffb27a' }

function shortDay(value: string): string {
  return new Intl.DateTimeFormat('fr-FR', { day: 'numeric', month: 'short' }).format(new Date(`${value}T12:00:00`))
}

function SessionTile({ kicker, title, detail, done, onOpen }: { kicker: string, title: string, detail: string, done?: boolean, onOpen?: () => void }) {
  const inner = (
    <>
      <span aria-hidden="true" className="flex h-10 w-10 shrink-0 items-center justify-center rounded-[11px] bg-[rgba(169,188,255,0.18)] text-[var(--oc-night-accent)]">
        {onOpen ? <Footprints className="h-5 w-5" /> : <Moon className="h-5 w-5" />}
      </span>
      <span className="min-w-0 flex-1">
        <span className="block text-[13px] text-[var(--oc-night-text-4)]">{kicker}</span>
        <span className={`block break-words text-[16px] font-bold leading-snug ${done ? 'line-through decoration-white/50 opacity-70' : ''}`}>{title}</span>
        <span className="block text-[13px] text-[var(--oc-night-text-3)]">{detail}</span>
      </span>
      {onOpen && <ChevronRight className="h-[18px] w-[18px] shrink-0 text-[var(--oc-night-accent)]" aria-hidden="true" />}
    </>
  )
  const style = 'flex w-full items-center gap-3 rounded-[14px] border border-white/[0.12] bg-white/[0.08] p-3 text-left text-white'
  return onOpen
    ? <button type="button" onClick={onOpen} className={`${style} transition hover:bg-white/[0.12]`}>{inner}</button>
    : <div className={style}>{inner}</div>
}

export function CoachHero({ coach, others }: { coach: CoachToday, others: TrainingSession[] }) {
  const { readiness, recentLoadAssessment } = coach
  const todayItem = coach.sessionDecisions.find(item => item.session?.date === coach.date)
  const session = todayItem?.session ?? null
  const tone = levelTone(readiness.level)
  const signals = readiness.signals.filter(signal => signal.level !== 'normal').length + (recentLoadAssessment?.signals.length ?? 0)
  const state = dayState(coach)
  const headline = decisionHeadline({
    state,
    score: readiness.score,
    criticalCount: readiness.criticalCount,
    warningCount: readiness.warningCount,
    loadCritical: recentLoadAssessment?.hasCritical ?? false,
    loadOverload: recentLoadAssessment?.hasOverload ?? false,
  })
  const stale = readiness.dataStatus === 'stale'
  const score = Math.round(readiness.score)
  const sessionKicker = !session ? '' : session.status === 'completed' ? 'Séance du jour · faite'
    : session.status === 'skipped' ? 'Séance du jour · non faite'
      : todayItem?.decision.action === 'keep' ? 'Séance du jour · gardée' : 'Séance du jour · à surveiller'

  return (
    <>
      <section
        aria-label="Décision du jour"
        className="oc-night-glow oc-watermarked grid gap-4 rounded-[18px] bg-[var(--oc-nav-bg)] p-5 text-white ring-1 ring-white/5 lg:p-6 lg:grid-cols-[minmax(0,1fr)_220px] lg:gap-6 lg:px-7 lg:py-6"
      >
        <NightWatermark motif="coach" />
        <div className="min-w-0">
          <p className="text-[13px] text-[var(--oc-night-text-3)]">Décision du jour</p>
          <h2 className="mt-1.5 text-[27px] font-extrabold leading-[1.1] tracking-[-0.04em] lg:text-[34px]">{headline}.</h2>
          <p className="mt-2 max-w-[560px] text-[15px] leading-[1.5] text-[var(--oc-night-text-3)]">{decisionSummary(state, readiness.score, signals)}</p>
          <div className="mt-4 space-y-2">
            {session ? (
              <SessionTile
                kicker={sessionKicker}
                title={`${session.title} · ${readableMinutes(session.durationMinutes)}`}
                detail={[humanizeSessionType(session.type), isNonCardioSession(session) ? null : readableZone(session.heartRateZone)].filter(Boolean).join(' · ')}
                done={session.status === 'skipped'}
                onOpen={session.id ? () => openSessionPage(session.id ?? null) : undefined}
              />
            ) : others.length === 0 && (
              <SessionTile kicker="Aujourd’hui" title="Journée de récupération" detail="Aucune séance prévue : la récupération fait partie du plan." />
            )}
            {others.map(item => (
              <SessionTile
                key={item.id}
                kicker="Aussi aujourd’hui"
                title={`${item.title} · ${readableMinutes(item.durationMinutes)}`}
                detail={humanizeSessionType(item.type)}
                done={item.status === 'skipped'}
                onOpen={() => openSessionPage(item.id)}
              />
            ))}
          </div>
          {todayItem && session?.status === 'planned' && todayItem.decision.action !== 'caution' && (
            <p className="mt-3 text-[14px] text-[var(--oc-night-text-3)]">{todayItem.decision.reason}</p>
          )}
        </div>
        <div className="flex items-center gap-4 border-t border-white/[0.12] pt-4 lg:flex-col lg:justify-center lg:border-l lg:border-t-0 lg:pl-6 lg:pt-0 lg:text-center">
          <RingGauge value={score / 100} size={92} stroke={9} sweep={360} color={RING[tone]} track="rgba(255,255,255,0.12)" label={`Forme du jour : ${score} %`} className="relative lg:hidden">
            <span className="text-[28px] font-extrabold leading-none tabular-nums tracking-[-0.04em]">{score}</span><span className="mt-0.5 text-[13px] font-semibold text-white/70">%</span>
          </RingGauge>
          <RingGauge value={score / 100} size={116} stroke={10} sweep={360} color={RING[tone]} track="rgba(255,255,255,0.12)" label={`Forme du jour : ${score} %`} className="relative hidden lg:block">
            <span className="text-[34px] font-extrabold leading-none tabular-nums tracking-[-0.04em]">{score}</span><span className="mt-0.5 text-[15px] font-semibold text-white/70">%</span>
          </RingGauge>
          <div>
            <p className="text-[13px] text-[var(--oc-night-text-4)]">Forme du jour</p>
            <p className="text-[18px] font-bold leading-[1.25]" style={{ color: RING[tone] }}>{readinessLabel(readiness.level)}</p>
            <p className="text-[13px] text-[var(--oc-night-text-4)]">
              {stale ? `mesures du ${shortDay(readiness.sourceDate)}` : 'mesures du jour'}
            </p>
          </div>
        </div>
        {stale && (
          <p className="text-[13px] leading-[1.5] text-[var(--oc-night-text-4)] lg:col-span-2">
            Les mesures du jour ne sont pas encore arrivées : le coach s’appuie sur celles du {shortDay(readiness.sourceDate)} et sur ton entraînement récent.
          </p>
        )}
      </section>
      {todayItem && session?.id && session.status === 'planned' && todayItem.decision.action === 'caution' && (
        <SessionAlert session={{ id: session.id, title: session.title, duration_minutes: session.durationMinutes }} reason={todayItem.decision.reason} />
      )}
    </>
  )
}
