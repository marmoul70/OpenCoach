/**
 * « Quelque chose à signaler ? » : une gêne (zone dans le panneau), malade,
 * pas dispo. Les interrupteurs enregistrent ; le détail s'ouvre en panneau.
 */

import { Bed, CalendarX, ChevronRight, Crosshair, type LucideIcon } from 'lucide-react'
import { useState } from 'react'

import { useToast } from '../../../components/ui/ToastProvider'
import type { DailyCheckIn } from '../../../core/checkin'
import { ToggleSwitch } from '../FeelingWidgets/ToggleSwitch'
import { getErrorMessage, painLabel } from '../FeelingWidgets/utils'

function Icon({ icon: Glyph, alert }: { icon: LucideIcon, alert: boolean }) {
  return (
    <span aria-hidden="true" className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-[10px] ${alert ? 'bg-[var(--oc-warning-soft)] text-[var(--oc-warning)]' : 'bg-[var(--oc-surface-muted)] text-[var(--oc-muted)]'}`}>
      <Glyph className="h-[18px] w-[18px]" />
    </span>
  )
}

function Row({ icon, title, sub, alert, children }: { icon: LucideIcon, title: string, sub: string, alert: boolean, children?: React.ReactNode }) {
  return (
    <>
      <Icon icon={icon} alert={alert} />
      <span className="min-w-0 flex-1">
        <span className="block text-[15px] font-bold text-[var(--oc-text)]">{title}</span>
        <span className="block text-[13px] text-[var(--oc-muted)]">{sub}</span>
      </span>
      {children}
    </>
  )
}

const ROW = 'flex w-full items-center gap-3 border-t border-[var(--oc-border)] py-3 text-left first-of-type:border-t-0'

export function SignalCard({ checkin, hasSession, onPain, onIllness, onUnavailable }: {
  checkin: DailyCheckIn | null
  hasSession: boolean
  onPain: () => void
  onIllness: (on: boolean) => Promise<void>
  onUnavailable: (on: boolean) => Promise<void>
}) {
  const { toast } = useToast()
  const [busy, setBusy] = useState(false)
  const illness = checkin?.illness ?? false
  const unavailable = checkin?.unavailable ?? false
  const locations = checkin?.pain_locations ?? []
  const pain = locations.length > 0

  async function toggle(save: (on: boolean) => Promise<void>, next: boolean) {
    setBusy(true)
    try {
      await save(next)
    } catch (reason) {
      toast({ type: 'error', title: 'Choix non enregistré', message: getErrorMessage(reason) })
    } finally {
      setBusy(false)
    }
  }

  return (
    <section aria-label="Quelque chose à signaler" className="rounded-[14px] border border-[var(--oc-border)] bg-[var(--oc-surface)] px-4 pt-4 pb-1 sm:px-5 sm:pt-5">
      <h2 className="text-[17px] font-bold tracking-[-0.02em] text-[var(--oc-text)]">Quelque chose à signaler ?</h2>
      <p className="text-[13px] text-[var(--oc-muted)]">Le coach en tient compte pour ta séance.</p>
      <div className="mt-2">
        <button type="button" onClick={onPain} className={ROW}>
          <Row icon={Crosshair} title="Une gêne ou une douleur" sub={pain ? painLabel(locations) : 'Où, et à quel point'} alert={pain}>
            <ChevronRight className="h-[18px] w-[18px] shrink-0 text-[var(--oc-muted)]" aria-hidden="true" />
          </Row>
        </button>
        <button type="button" aria-pressed={illness} disabled={busy} onClick={() => void toggle(onIllness, !illness)} className={ROW}>
          <Row
            icon={Bed}
            title="Je suis malade"
            sub={illness ? 'Repose-toi, le coach en tient compte.' : hasSession ? 'Le coach te conseillera d’annuler' : 'Aucun symptôme signalé'}
            alert={illness}
          >
            <ToggleSwitch on={illness} tone="warning" />
          </Row>
        </button>
        <button type="button" aria-pressed={unavailable} disabled={busy} onClick={() => void toggle(onUnavailable, !unavailable)} className={ROW}>
          <Row
            icon={CalendarX}
            title="Pas dispo aujourd’hui"
            sub={unavailable ? checkin?.note || 'Tu ne peux pas t’entraîner aujourd’hui.' : hasSession ? 'Pour déplacer ta séance' : 'Rien de prévu aujourd’hui'}
            alert={unavailable}
          >
            <ToggleSwitch on={unavailable} tone="warning" />
          </Row>
        </button>
      </div>
    </section>
  )
}
