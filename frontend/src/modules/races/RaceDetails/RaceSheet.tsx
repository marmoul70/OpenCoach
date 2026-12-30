/**
 * Fiche de course à emporter, ouverte dans un panneau latéral : une page
 * compacte, imprimable ou à enregistrer en PDF (ou en capture sur le téléphone).
 */

import { useEffect, useState } from 'react'
import { createPortal } from 'react-dom'

import { FileDown, Printer, X } from 'lucide-react'


import { buildPdf, isStandaloneApp, sharePdf } from '../../../core/pdf/simplePdf'
import { fetchRaceGear, type RaceGear } from '../../../core/equipment/gearApi'
import { fetchRaceCourse, type RaceCourse } from '../raceCourseApi'
import { fetchRacePlan, type RacePlan } from '../racePlanApi'
import { fetchPreviousEdition, type PreviousEditionResponse } from '../raceEditionApi'
import { fetchRaceWeather, type RaceWeatherResponse } from '../raceWeatherApi'
import type { Race } from '../types'
import { clockTime, formatDate, heatFluidsNote } from './utils'
import { KIND_LABELS, PLAN_SECTIONS, km, raceSheetBlocks, sheetFileName, sheetGear, sheetWeather, time } from './raceSheetPdf'
import { LoadingLines } from '../../../components/feedback/Skeletons'

function Passage({ start, minutes }: { start: string | undefined, minutes: number | null }) {
  const clock = clockTime(start, minutes)
  return (
    <span className="ml-auto text-right font-semibold tabular-nums">
      {time(minutes)}
      {clock && <span className="font-normal text-[var(--oc-text-secondary)]"> · {clock}</span>}
    </span>
  )
}

export function RaceSheet({ race, onClose }: { race: Race, onClose: () => void }) {
  const [plan, setPlan] = useState<RacePlan | null>(null)
  const [course, setCourse] = useState<RaceCourse | null>(null)
  const [weather, setWeather] = useState<RaceWeatherResponse | null>(null)
  const [edition, setEdition] = useState<PreviousEditionResponse | null>(null)
  const [gear, setGear] = useState<RaceGear | null>(null)
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    let active = true
    Promise.allSettled([fetchRacePlan(race.id), fetchRaceCourse(race.id), fetchRaceWeather(race.id), fetchPreviousEdition(race.id), fetchRaceGear(race.id)])
      .then(([planResult, courseResult, weatherResult, editionResult, gearResult]) => {
        if (!active) return
        if (planResult.status === 'fulfilled') setPlan(planResult.value)
        if (courseResult.status === 'fulfilled') setCourse(courseResult.value)
        if (weatherResult.status === 'fulfilled') setWeather(weatherResult.value)
        if (editionResult.status === 'fulfilled') setEdition(editionResult.value)
        if (gearResult.status === 'fulfilled') setGear(gearResult.value)
        setLoading(false)
      })
    return () => { active = false }
  }, [race.id])

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => { if (event.key === 'Escape') onClose() }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [onClose])

  const standalone = isStandaloneApp()

  async function exportPdf() {
    const bytes = buildPdf(raceSheetBlocks({ race, plan, course, weather, edition, gear }))
    await sharePdf(bytes, sheetFileName(race), `Fiche de course · ${race.name}`)
  }

  const total = course?.total_minutes ?? plan?.recommended_time_minutes ?? race.targetTimeMinutes ?? null
  const elevation = course?.elevation_gain_m ?? race.elevationGainM
  const aidStations = course?.waypoints.filter(item => item.kind === 'aid' || item.kind === 'point') ?? []
  const gearGroups = sheetGear(gear)
  const forecast = sheetWeather(weather)
  const planSections = plan?.sections.filter(section => PLAN_SECTIONS.includes(section.title) && !(section.title === 'Matériel' && gearGroups.length > 0)) ?? []

  return createPortal(
    <div id="oc-race-sheet" role="dialog" aria-modal="true" aria-label="Fiche de course" className="fixed inset-0 z-[90]">
      <button
        type="button"
        aria-label="Fermer"
        onClick={onClose}
        className="oc-no-print absolute inset-0 bg-slate-950/25"
      />
      <div className="oc-sheet-panel absolute inset-y-0 right-0 flex h-[100dvh] w-full flex-col overflow-y-auto bg-[var(--oc-surface)] shadow-[-12px_0_32px_rgba(15,23,42,0.12)] md:w-[min(760px,56vw)] md:min-w-[520px]">
      <div className="oc-no-print sticky top-0 z-10 flex items-center gap-2 border-b border-[var(--oc-border)] bg-[var(--oc-surface)] px-4 py-3">
        <p className="flex-1 text-[14px] font-semibold text-[var(--oc-text)]">Fiche de course</p>
        {!standalone && (
          <button
            type="button"
            onClick={() => window.print()}
            disabled={loading}
            className="inline-flex items-center gap-2 rounded-full border border-[var(--oc-border)] px-3.5 py-2 text-[14px] font-semibold text-[var(--oc-text)] transition hover:bg-[var(--oc-surface-muted)] disabled:opacity-50"
          >
            <Printer className="h-4 w-4" /> Imprimer
          </button>
        )}
        <button
          type="button"
          onClick={() => void exportPdf()}
          disabled={loading}
          className="inline-flex items-center gap-2 rounded-full bg-[var(--oc-accent-solid)] px-4 py-2 text-[14px] font-semibold text-white transition hover:opacity-90 disabled:opacity-50"
        >
          <FileDown className="h-4 w-4" /> PDF
        </button>
        <button
          type="button"
          onClick={onClose}
          aria-label="Fermer la fiche"
          className="flex h-9 w-9 items-center justify-center rounded-[10px] border border-[var(--oc-border)] text-[var(--oc-muted)]"
        >
          <X className="h-4 w-4" />
        </button>
      </div>

      {loading ? <LoadingLines lines={6} label="Préparation de la fiche" /> : (
        <article className="mx-auto max-w-[720px] space-y-4 px-4 py-5 text-[var(--oc-text)]">
          <header className="border-b-2 border-[var(--oc-text)] pb-3">
            <h1 className="text-[22px] font-bold leading-tight">{race.name}</h1>
            <p className="text-[14px] text-[var(--oc-text-secondary)]">
              {formatDate(race.date)}
              {race.startTime ? ` · départ ${clockTime(race.startTime, 0)}` : ''}
              {race.location ? ` · ${race.location}` : ''}
            </p>
            <p className="mt-1 text-[14px] font-semibold">
              {km(course?.distance_km ?? race.distanceKm)} km
              {elevation != null ? ` · ${Math.round(elevation)} m D+` : ''}
              {total != null ? ` · ${race.targetTimeMinutes && total === race.targetTimeMinutes ? 'objectif' : 'temps visé'} ${time(total)}` : ''}
            </p>
          </header>

          {edition?.previous && edition.lines.length > 0 && (
            <section>
              <h2 className="text-[13px] font-semibold first-letter:uppercase text-[var(--oc-muted)]">Édition précédente</h2>
              <ul className="mt-1 list-disc space-y-0.5 pl-5 text-[13px]">
                {edition.lines.map(line => <li key={line}>{line}</li>)}
              </ul>
            </section>
          )}

          {forecast && (
            <section>
              <h2 className="text-[13px] font-semibold first-letter:uppercase text-[var(--oc-muted)]">{forecast.title}</h2>
              <ul className="mt-1 list-disc space-y-0.5 pl-5 text-[13px]">
                {forecast.lines.map(line => <li key={line}>{line}</li>)}
              </ul>
            </section>
          )}

          {aidStations.length > 0 && (
            <section>
              <h2 className="text-[13px] font-semibold first-letter:uppercase text-[var(--oc-muted)]">Ravitaillements</h2>
              {heatFluidsNote(course) && <p className="mt-1 text-[13px] text-[var(--oc-text-secondary)]">{heatFluidsNote(course)}</p>}
              <ol className="mt-1 text-[13px]">
                {aidStations.map(station => (
                  <li key={`${station.name}-${station.distance_km}`} className="oc-sheet-row border-b border-[var(--oc-border)] py-1.5">
                    <div className="flex items-baseline gap-2">
                      <span className="font-semibold">{station.name}</span>
                      <span className="tabular-nums text-[var(--oc-text-secondary)]">km {km(station.distance_km)}</span>
                      <Passage start={race.startTime} minutes={station.arrival_minutes} />
                    </div>
                    {station.advice && <p className="text-[var(--oc-text-secondary)]">{station.advice}</p>}
                  </li>
                ))}
              </ol>
            </section>
          )}

          {course && course.sections.length > 0 && (
            <section>
              <h2 className="text-[13px] font-semibold first-letter:uppercase text-[var(--oc-muted)]">Tronçons et temps de passage</h2>
              <ol className="mt-1 text-[13px]">
                {course.sections.map(section => (
                  <li key={section.index} className="oc-sheet-row border-b border-[var(--oc-border)] py-1.5">
                    <div className="flex items-baseline gap-2">
                      <span className="font-semibold">
                        {KIND_LABELS[section.kind]}
                        {section.average_grade_percent != null && section.kind !== 'flat' ? ` ${Math.abs(Math.round(section.average_grade_percent))} %` : ''}
                      </span>
                      <span className="tabular-nums text-[var(--oc-text-secondary)]">km {km(section.start_km)} → {km(section.end_km)}</span>
                      <Passage start={race.startTime} minutes={section.arrival_minutes} />
                    </div>
                    <p className="text-[var(--oc-text-secondary)]">{section.advice}</p>
                  </li>
                ))}
              </ol>
            </section>
          )}

          {planSections.map(section => (
            <section key={section.title}>
              <h2 className="text-[13px] font-semibold first-letter:uppercase text-[var(--oc-muted)]">{section.title}</h2>
              <ul className="mt-1 list-disc space-y-0.5 pl-5 text-[13px]">
                {section.items.map(item => <li key={item}>{item}</li>)}
              </ul>
            </section>
          ))}

          {gearGroups.length > 0 && (
            <section>
              <h2 className="text-[13px] font-semibold first-letter:uppercase text-[var(--oc-muted)]">Matériel à préparer</h2>
              {gearGroups.map(group => (
                <div key={group.title} className="mt-1">
                  <p className="text-[13px] font-semibold">{group.title}</p>
                  <ul className="mt-0.5 space-y-0.5 text-[13px]">
                    {group.lines.map(line => (
                      <li key={line} className="flex items-start gap-2">
                        <span aria-hidden="true" className="mt-[3px] inline-block h-3.5 w-3.5 shrink-0 rounded-[3px] border border-[var(--oc-text-secondary)]" />
                        <span>{line}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              ))}
            </section>
          )}

          {!course && (
            <p className="oc-no-print text-[13px] text-[var(--oc-muted)]">
              Importe la trace GPX pour ajouter les tronçons, les ravitaillements et les temps de passage.
            </p>
          )}
          <p className="text-[13px] text-[var(--oc-muted-soft)]">
            {race.startTime ? 'Temps de course · heure de passage' : 'Temps de course depuis le départ'} · OpenCoach
          </p>
        </article>
      )}
      </div>
    </div>,
    document.body,
  )
}
