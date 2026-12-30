import { useState } from 'react'

import { useWatchLinks } from '../../core/integrations/watchLinks'

import { BestEffortsCard } from '../widgets/BestEffortsCard'
import { CorosRecordsCard } from './CorosRecords/CorosRecordsCard'
import { PredictionsCard } from './Predictions/PredictionsCard'
import { segmentClass, segmentRailFill } from '../../components/ui/segmented'

/**
 * « Tes temps » : trois cartes proches (meilleurs temps d'OpenCoach, records et
 * prédictions de la montre) réunies, une à la fois, pour raccourcir la page Forme.
 */
const TIMES_VIEWS = [
  { key: 'best', label: 'Meilleurs temps' },
  { key: 'records', label: 'Records' },
  { key: 'predictions', label: 'Prédits' },
] as const

type TimesView = typeof TIMES_VIEWS[number]['key']

const STORAGE_KEY = 'opencoach.health.timesView'

function storedView(): TimesView {
  try {
    const value = localStorage.getItem(STORAGE_KEY)
    return TIMES_VIEWS.some(view => view.key === value) ? value as TimesView : 'best'
  } catch {
    return 'best'
  }
}

export function TimesGroup({ refreshKey = 0 }: { refreshKey?: number }) {
  const [stored, setView] = useState<TimesView>(storedView)
  // Records et prédictions viennent de COROS : sans COROS, seuls les meilleurs temps restent.
  const links = useWatchLinks()
  const views = links && !links.coros ? TIMES_VIEWS.filter(item => item.key === 'best') : TIMES_VIEWS
  const view: TimesView = views.some(item => item.key === stored) ? stored : 'best'

  const choose = (next: TimesView) => {
    setView(next)
    try { localStorage.setItem(STORAGE_KEY, next) } catch { /* stockage indisponible : choix oublié */ }
  }

  return (
    <section aria-label="Tes temps" className="oc-times">
      <div className="mb-3 flex flex-wrap items-center justify-between gap-3 px-1">
        <h2 className="text-[17px] font-bold tracking-[-0.02em] text-[var(--oc-text)]">Tes temps</h2>
        {views.length > 1 && <div role="group" aria-label="Quels temps" {...segmentRailFill(views.length, true)}>
          {views.map(item => (
            <button
              key={item.key}
              type="button"
              onClick={() => choose(item.key)}
              aria-pressed={view === item.key}
              className={segmentClass(view === item.key, 'sm:px-3.5', true)}
            >
              {item.label}
            </button>
          ))}
        </div>}
      </div>
      {view === 'best' && <BestEffortsCard key={`best-${refreshKey}`} />}
      {view === 'records' && <CorosRecordsCard key={`records-${refreshKey}`} />}
      {view === 'predictions' && <PredictionsCard key={`predictions-${refreshKey}`} />}
      <p className="oc-times-empty rounded-[14px] border border-dashed border-[var(--oc-border)] p-5 text-[14px] text-[var(--oc-muted)]">
        {view === 'best'
          ? 'Pas encore de temps cette année : ils viennent de tes sorties de course à pied.'
          : view === 'records'
            ? 'Pas de records : ils viennent de ta montre COROS.'
            : 'Pas encore de prédictions : ta montre COROS les donne chaque jour.'}
      </p>
    </section>
  )
}
