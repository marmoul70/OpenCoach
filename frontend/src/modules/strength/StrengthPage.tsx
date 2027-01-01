/**
 * Page Renfo : le renfo et la muscu du coureur. Créer une séance, retrouver ses
 * séances gardées, celles prévues au Plan et l'historique de tout ce qui a été fait.
 * Différente de la Bibliothèque, qui montre tout le catalogue.
 */

import { BookOpen, CalendarClock, ChevronRight, Dumbbell, History, Plus } from 'lucide-react'
import { useCallback, useEffect, useState } from 'react'

import { NightWatermark } from '../../components/ui/NightWatermark'
import { PagePanel } from '../../components/ui/DetailPanel'
import { BuiltGuided, StrengthBuilderPanel } from '../library/builder/StrengthBuilder'
import { SavedDetail } from '../library/builder/MySessions'
import { MINE_CHANGED_EVENT, fetchMine, saveMine, type SavedStrength } from '../library/builder/strengthBuilderApi'
import { MuscleMap } from '../training/GuidedStrength/GuidedStrength'
import { openSessionPage } from '../training/sessionRoute'
import { fetchStrengthOverview, type StrengthDone, type StrengthOverview } from './strengthPageApi'
import { KIND_LABELS, byMonth, dayLabel, lastDays, musclesOf, sessionsWord } from './strengthPage'
import { StrengthGearCard } from './StrengthGear'
import { OptionalStrengthCard } from './OptionalStrengthCard'
import { StrengthWeek } from './StrengthWeek'
import { ExercisePeekButton } from '../library/exercises/ExercisePeek'
import { ErrorText } from '../../components/ui/ErrorText'
import { LoadingLines } from '../../components/feedback/Skeletons'
import { segmentClass, segmentRailFill } from '../../components/ui/segmented'
import { useRemembered } from '../../core/cache/remembered'

const CARD = 'rounded-[14px] border border-[var(--oc-border)] bg-[var(--oc-surface)] p-4 lg:p-5'
const ROW = 'flex w-full items-center gap-3 p-3 text-left transition hover:bg-[var(--oc-surface-muted)]'

function today(): string {
  return new Intl.DateTimeFormat('en-CA', { timeZone: 'Europe/Paris' }).format(new Date())
}

function openLibrary(): void {
  window.history.pushState(null, '', '/library?family=gym')
  window.dispatchEvent(new PopStateEvent('popstate'))
}

function CardTitle({ icon, title, note }: { icon: React.ReactNode, title: string, note?: string }) {
  return (
    <div className="mb-3 flex items-baseline justify-between gap-3">
      <h2 className="flex items-center gap-2 text-[17px] font-bold text-[var(--oc-text)]">
        <span aria-hidden="true" className="text-[var(--oc-accent)]">{icon}</span>{title}
      </h2>
      {note && <p className="text-[13px] text-[var(--oc-muted)]">{note}</p>}
    </div>
  )
}

function Hero({ overview, onCreate }: { overview: StrengthOverview | null, onCreate: () => void }) {
  const stats = overview?.stats
  const peak = Math.max(1, ...(stats?.weeks ?? []).map(week => week.count))
  return (
    <section
      aria-label="Ton renfo ce mois-ci"
      className="oc-night-glow oc-watermarked rounded-[18px] bg-[var(--oc-nav-bg)] p-5 text-white ring-1 ring-white/5 lg:p-6"
    >
      <NightWatermark motif="weights" />
      <p className="text-[13px] text-[var(--oc-night-text-3)]">Ce mois-ci</p>
      {stats ? (
        <>
          <p className="mt-1 text-[40px] font-extrabold leading-none tracking-[-0.04em] tabular-nums">
            {stats.month}<span className="text-[17px] tracking-normal text-[var(--oc-night-accent)]"> {sessionsWord(stats.month)}</span>
          </p>
          <p className="mt-2 text-[14px] text-[var(--oc-night-text-3)]">
            {`${stats.last_30_days} en 30 jours${stats.last_done_on ? ` · dernière ${dayLabel(stats.last_done_on)}` : ''}`}
          </p>
        </>
      ) : (
        <div role="status" aria-label="Chargement du renfo">
          <span aria-hidden="true" className="oc-skeleton oc-skeleton-night mt-2 block h-9 w-32 rounded-[8px]" />
          <span aria-hidden="true" className="oc-skeleton oc-skeleton-night mt-3 block h-4 w-48 rounded-[8px]" />
          <span aria-hidden="true" className="oc-skeleton oc-skeleton-night mt-4 block h-12 w-full rounded-[10px]" />
        </div>
      )}
      {stats && (
        <div className="mt-4">
          <div className="flex h-12 items-end gap-1.5" role="img" aria-label={`Séances par semaine sur 8 semaines : ${stats.weeks.map(week => week.count).join(', ')}`}>
            {stats.weeks.map(week => (
              <span
                key={week.week_start}
                className="flex-1 rounded-[4px]"
                style={{ height: `${week.count ? 20 + 80 * (week.count / peak) : 8}%`, background: week.count ? '#a9bcff' : 'rgba(255,255,255,0.14)' }}
              />
            ))}
          </div>
          <p className="mt-1.5 text-[13px] text-[var(--oc-night-text-3)]">Tes 8 dernières semaines</p>
        </div>
      )}
      <button type="button" onClick={onCreate} className="mt-4 inline-flex h-11 items-center gap-2 rounded-full bg-white px-4 text-[15px] font-bold text-[var(--oc-nav-bg)] hover:bg-[#e8edff]">
        <Plus className="h-4 w-4" aria-hidden="true" />Créer une séance
      </button>
    </section>
  )
}

function DoneRow({ item, onOpen }: { item: StrengthDone, onOpen: () => void }) {
  return (
    <button type="button" onClick={onOpen} className={ROW}>
      <span className="grid min-w-0 flex-1 grid-cols-[minmax(0,1fr)]">
        <span className="truncate text-[15px] font-semibold text-[var(--oc-text)]">{item.title}</span>
        <span className="truncate text-[13px] text-[var(--oc-muted)]">
          {dayLabel(item.date)} · {KIND_LABELS[item.kind]}{item.exercises.length ? ` · ${item.exercises.length} exercices` : ''}{item.minutes ? ` · ${item.minutes} min` : ''}
        </span>
      </span>
      <ChevronRight className="h-4 w-4 shrink-0 text-[var(--oc-muted)]" aria-hidden="true" />
    </button>
  )
}

function DoneDetail({ item, onClose }: { item: StrengthDone, onClose: () => void }) {
  const [guided, setGuided] = useState(false)
  const [notice, setNotice] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)
  const summary = musclesOf([item])

  async function keep() {
    setBusy(true)
    try {
      await saveMine(item.title, item.exercises)
      window.dispatchEvent(new Event(MINE_CHANGED_EVENT))
      setNotice('Gardée dans « Mes séances ».')
    } catch (reason) {
      setNotice(reason instanceof Error ? reason.message : 'Séance non gardée.')
    } finally {
      setBusy(false)
    }
  }

  return (
    <PagePanel eyebrow={`${KIND_LABELS[item.kind]} · ${dayLabel(item.date)}`} title={item.title} onClose={onClose}>
      <div className="space-y-4">
        {item.minutes && <p className="text-[14px] text-[var(--oc-text-secondary)]"><span className="font-bold tabular-nums text-[var(--oc-text)]">{item.minutes} min</span>{item.exercises.length ? ` · ${item.exercises.length} exercices` : ''}</p>}
        {summary.mainMuscles.length > 0 && <div className={CARD}><MuscleMap summary={summary} bare /></div>}
        {item.exercises.length > 0
          ? (
            <ol className="overflow-hidden rounded-[14px] border border-[var(--oc-border)] bg-[var(--oc-surface)]">
              {item.exercises.map((exercise, index) => (
                <li key={`${exercise.name}-${index}`} className="flex items-center gap-3 border-t border-[var(--oc-border)] p-3 first:border-t-0">
                  <span aria-hidden="true" className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-[var(--oc-accent-soft)] text-[13px] font-bold text-[var(--oc-accent)]">{index + 1}</span>
                  <span className="min-w-0 flex-1">
                    <span className="block text-[15px] font-semibold text-[var(--oc-text)]">{exercise.name}</span>
                    <span className="block text-[13px] tabular-nums text-[var(--oc-muted)]">{exercise.sets} × {exercise.reps}</span>
                  </span>
                  <ExercisePeekButton name={exercise.name} />
                </li>
              ))}
            </ol>
            )
          : <p className="text-[14px] text-[var(--oc-muted)]">Les exercices de cette séance ne sont pas détaillés.</p>}
        <div className="grid gap-2">
          {item.exercises.length > 0 && (
            <button type="button" onClick={() => setGuided(true)} className="h-12 rounded-full enabled:active:scale-[0.96] bg-[var(--oc-accent-solid)] px-4 text-[15px] font-bold text-white">Refaire en séance guidée</button>
          )}
          {item.exercises.length > 0 && (
            <button type="button" disabled={busy} onClick={() => { void keep() }} className="h-12 rounded-[12px] border border-[var(--oc-border)] bg-[var(--oc-surface)] px-4 text-[15px] font-semibold text-[var(--oc-text)] disabled:opacity-60">Garder dans « Mes séances »</button>
          )}
          {item.session_id && (
            <button type="button" onClick={() => openSessionPage(item.session_id)} className="h-12 rounded-[12px] border border-[var(--oc-border)] bg-[var(--oc-surface)] px-4 text-[15px] font-semibold text-[var(--oc-text)]">Ouvrir la séance</button>
          )}
        </div>
        {notice && <p role="status" className="text-[14px] font-semibold text-[var(--oc-text-secondary)]">{notice}</p>}
      </div>
      {guided && <BuiltGuided title={item.title} exercises={item.exercises} warmup={item.warmup} onClose={() => setGuided(false)} />}
    </PagePanel>
  )
}

type StrengthView = 'week' | 'history' | 'mine'

const VIEWS: Array<[StrengthView, string]> = [['week', 'Semaine'], ['history', 'Historique'], ['mine', 'Mes séances']]

export function StrengthPage() {
  const [overview, setOverview] = useRemembered<StrengthOverview | null>('strength-overview', null)
  const [saved, setSaved] = useRemembered<SavedStrength[] | null>('strength-saved', null)
  const [error, setError] = useState<string | null>(null)
  const [creating, setCreating] = useState(false)
  const [openedDone, setOpenedDone] = useState<StrengthDone | null>(null)
  const [openedSaved, setOpenedSaved] = useState<string | null>(null)
  // Téléphone : une partie à la fois (l'historique d'un an rallonge la page) ; sur PC, tout reste affiché.
  const [view, setView] = useState<StrengthView>('week')
  const shown = (key: StrengthView) => (view === key ? 'empty:hidden' : 'hidden lg:block empty:hidden')

  const load = useCallback(() => {
    fetchStrengthOverview().then(setOverview).catch(reason => setError(reason instanceof Error ? reason.message : 'Impossible de lire ton renfo.'))
    fetchMine().then(result => setSaved(result.sessions)).catch(() => setSaved([]))
  }, [setOverview, setSaved])

  useEffect(() => {
    load()
    window.addEventListener(MINE_CHANGED_EVENT, load)
    return () => window.removeEventListener(MINE_CHANGED_EVENT, load)
  }, [load])

  const recent = overview ? lastDays(overview.history, today()) : []
  const muscles = musclesOf(recent)
  const currentSaved = saved?.find(item => item.id === openedSaved)

  return (
    <main className="oc-page-shell">
      <h1 className="oc-page-title">Renfo</h1>
      <p className="oc-page-description">Ton renfo et ta muscu de coureur : crée une séance, retrouve celles déjà faites.</p>
      {error && <ErrorText className="mt-3" onRetry={() => { setError(null); load() }}>{error}</ErrorText>}

      <div className="mt-4 grid gap-3 lg:mt-5 lg:grid-cols-[minmax(0,1.4fr)_minmax(0,1fr)] lg:gap-5">
        <div className="flex min-w-0 flex-col gap-3 lg:gap-5">
          <Hero overview={overview} onCreate={() => setCreating(true)} />

          <div role="group" aria-label="Que veux-tu voir ?" className="lg:hidden" >
            <div {...segmentRailFill(VIEWS.length)}>
              {VIEWS.map(([key, label]) => (
                <button key={key} type="button" aria-pressed={view === key} onClick={() => setView(key)} className={segmentClass(view === key, '', true)}>{label}</button>
              ))}
            </div>
          </div>

          <div className={`empty:hidden ${shown('week')}`}><OptionalStrengthCard /></div>

          <div className={shown('week')}><StrengthWeek
            items={overview?.week ?? null}
            today={today()}
            cardClass={CARD}
            title={note => <CardTitle icon={<CalendarClock className="h-[18px] w-[18px]" />} title="Cette semaine" note={note} />}
            onOpenDone={setOpenedDone}
          /></div>

          <section className={`${CARD} ${shown('history')}`} aria-label="Historique">
            <CardTitle icon={<History className="h-[18px] w-[18px]" />} title="Historique" note={overview ? `${overview.history.length} ${sessionsWord(overview.history.length)} sur un an` : undefined} />
            {overview && overview.history.length === 0 && (
              <p className="text-[14px] text-[var(--oc-muted)]">Rien encore : tes séances de renfo du Plan faites et celles terminées en séance guidée arriveront ici.</p>
            )}
            {!overview && <LoadingLines lines={4} label="Chargement de l’historique" />}
            <div className="space-y-4">
              {overview && byMonth(overview.history).map(group => (
                <div key={group.label}>
                  <h3 className="mb-1.5 text-[13px] font-semibold first-letter:uppercase text-[var(--oc-muted)]">{group.label}</h3>
                  <ul className="overflow-hidden rounded-[14px] border border-[var(--oc-border)]">
                    {group.items.map(item => (
                      <li key={item.key} className="border-t border-[var(--oc-border)] first:border-t-0">
                        <DoneRow item={item} onOpen={() => setOpenedDone(item)} />
                      </li>
                    ))}
                  </ul>
                </div>
              ))}
            </div>
          </section>
        </div>

        <div className="flex min-w-0 flex-col gap-3 lg:gap-5">
          <section className={`${CARD} ${shown('week')}`} aria-label="Tes muscles sur 30 jours">
            <CardTitle icon={<Dumbbell className="h-[18px] w-[18px]" />} title="Tes muscles" note="30 derniers jours" />
            {muscles.mainMuscles.length > 0
              ? <MuscleMap summary={muscles} bare />
              : <p className="text-[14px] text-[var(--oc-muted)]">La carte se remplit avec tes séances faites.</p>}
          </section>

          <div className={shown('week')}><StrengthGearCard cardClass={CARD} title={note => <CardTitle icon={<Dumbbell className="h-[18px] w-[18px]" />} title="Ton matériel" note={note} />} /></div>

          <section className={`${CARD} ${shown('mine')}`} aria-label="Mes séances">
            <CardTitle icon={<Dumbbell className="h-[18px] w-[18px]" />} title="Mes séances" note={saved && saved.length ? `${saved.length} ${saved.length > 1 ? 'gardées' : 'gardée'}` : undefined} />
            {saved && saved.length === 0 && <p className="text-[14px] text-[var(--oc-muted)]">Crée une séance puis touche « Garder » : elle t’attend ici pour la refaire.</p>}
            {saved && saved.length > 0 && (
              <ul className="overflow-hidden rounded-[14px] border border-[var(--oc-border)]">
                {saved.map(session => (
                  <li key={session.id} className="border-t border-[var(--oc-border)] first:border-t-0">
                    <button type="button" onClick={() => setOpenedSaved(session.id)} className={ROW}>
                      <span className="grid min-w-0 flex-1 grid-cols-[minmax(0,1fr)]">
                        <span className="truncate text-[15px] font-semibold text-[var(--oc-text)]">{session.name}</span>
                        <span className="truncate text-[13px] text-[var(--oc-muted)]">≈ {session.minutes} min · {session.exercises.length} exercices{session.last_done_on ? ` · faite ${dayLabel(session.last_done_on)}` : ''}</span>
                      </span>
                      <ChevronRight className="h-4 w-4 shrink-0 text-[var(--oc-muted)]" aria-hidden="true" />
                    </button>
                  </li>
                ))}
              </ul>
            )}
            <button type="button" onClick={openLibrary} className="mt-3 inline-flex items-start gap-2 text-left text-[14px] font-semibold text-[var(--oc-accent)] oc-tap">
              <BookOpen className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />Séances toutes prêtes (musculation, HIIT)
            </button>
          </section>
        </div>
      </div>

      {creating && <StrengthBuilderPanel onClose={() => { setCreating(false); load() }} />}
      {openedDone && <DoneDetail item={openedDone} onClose={() => setOpenedDone(null)} />}
      {currentSaved && <SavedDetail session={currentSaved} onChanged={load} onClose={() => setOpenedSaved(null)} />}
    </main>
  )
}
