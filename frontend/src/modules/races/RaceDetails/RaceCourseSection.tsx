/**
 * Parcours GPX d'une course : import du fichier, profil, carte,
 * tronçons avec temps de passage et consignes, ravitaillements.
 */

import {
  useEffect,
  useRef,
  useState,
} from 'react'

import { createPortal } from 'react-dom'

import { SendToCorosButton } from '../../../components/ui/SendToCorosButton'
import { ActionMenu } from '../../../components/ui/ActionMenu'
import { ConfirmDialog } from '../../../components/ui/ConfirmDialog'
import { SidePanel } from '../../../components/ui/SidePanel'
import { sendRaceCourseToCoros } from '../../../core/integrations/corosRoutes'

import {
  ArrowDownRight,
  ArrowRight,
  ArrowUpRight,
  ChevronRight,
  Droplets,
  ListOrdered,
  MapPin,
  Mountain,
  RefreshCw,
  Search,
  Trash2,
  Upload,
  Flag,
} from 'lucide-react'

import {
  SECTION_COLORS,
  deleteRaceCourse,
  fetchRaceCourse,
  uploadRaceCourse,
} from '../raceCourseApi'

import type {
  CourseSectionKind,
  RaceCourse,
  RaceCourseSection as Section,
} from '../raceCourseApi'

import {
  formatPlanDuration,
} from '../racePlanApi'

import {
  RaceCourseMap,
} from './RaceCourseMap'

import {
  RaceCourseProfile,
} from './RaceCourseProfile'
import { FindCoursePanel } from './FindCoursePanel'
import { openRaceCourseEditor } from '../../navigation/navigationRoute'
import { courseMismatch, shouldCheckOfficialCourse, type CourseRace } from './courseSearch'
import { heatFluidsNote } from './utils'
import { ErrorText } from '../../../components/ui/ErrorText'
import { isRemembered, useRemembered } from '../../../core/cache/remembered'


const KIND_LABELS: Record<CourseSectionKind, string> = {
  climb: 'Montée',
  descent: 'Descente',
  flat: 'Roulant',
}

const KIND_ICONS = {
  climb: ArrowUpRight,
  descent: ArrowDownRight,
  flat: ArrowRight,
}


function km(value: number): string {
  return value.toLocaleString('fr-FR', { maximumFractionDigits: 1 })
}


export function RaceCourseSection({
  race,
  canEdit = true,
  passagesOpen,
  onPassagesChange,
}: {
  race: CourseRace
  canEdit?: boolean
  /** Panneau des tronçons piloté par la tuile « Passages » ; sinon une ligne l'ouvre ici. */
  passagesOpen?: boolean
  onPassagesChange?: (open: boolean) => void
}) {
  const raceId = race.id
  const [course, setCourse] = useRemembered<RaceCourse | null>(`race-course:${raceId}`, null)
  const [pending, setLoading] = useState(true)
  const loading = pending && !isRemembered(`race-course:${raceId}`)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [selected, setSelected] = useState<number | null>(null)
  const [ownPanelOpen, setOwnPanelOpen] = useState(false)
  const [removeOpen, setRemoveOpen] = useState(false)
  const panelOpen = passagesOpen ?? ownPanelOpen
  const setPanelOpen = onPassagesChange ?? setOwnPanelOpen
  const [searchOpen, setSearchOpen] = useState(false)
  const input = useRef<HTMLInputElement | null>(null)

  useEffect(() => {
    let cancelled = false
    setLoading(true)
    fetchRaceCourse(raceId)
      .then(data => {
        if (!cancelled) setCourse(data)
      })
      .catch(reason => {
        if (!cancelled) setError(reason instanceof Error ? reason.message : 'Parcours indisponible.')
      })
      .finally(() => {
        if (!cancelled) setLoading(false)
      })
    return () => {
      cancelled = true
    }
  }, [raceId, setCourse])

  async function upload(file: File) {
    setBusy(true)
    setError(null)
    try {
      setCourse(await uploadRaceCourse(raceId, file))
      setSelected(null)
      setSearchOpen(false)
      window.dispatchEvent(new CustomEvent('opencoach:race-course-updated', { detail: raceId }))
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "Impossible d'importer le fichier.")
    } finally {
      setBusy(false)
      if (input.current) input.current.value = ''
    }
  }

  async function remove() {
    setBusy(true)
    setError(null)
    try {
      await deleteRaceCourse(raceId)
      setCourse(null)
      setRemoveOpen(false)
      window.dispatchEvent(new CustomEvent('opencoach:race-course-updated', { detail: raceId }))
    } catch (reason) {
      setRemoveOpen(false)
      setError(reason instanceof Error ? reason.message : 'Suppression impossible.')
    } finally {
      setBusy(false)
    }
  }

  if (loading) {
    return null
  }

  const fileInput = (
    <input
      ref={input}
      type="file"
      accept=".gpx,application/gpx+xml,application/xml,text/xml"
      className="hidden"
      aria-label="Fichier GPX du parcours"
      onChange={event => {
        const file = event.target.files?.[0]
        if (file) void upload(file)
      }}
    />
  )

  if (!course) {
    if (!canEdit) return null
    return (
      <section
        aria-label="Parcours"
        className="rounded-[14px] border border-dashed border-[var(--oc-border-strong)] bg-[var(--oc-surface)] p-4"
      >
        {fileInput}
        <div className="flex items-start gap-3">
          <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-[var(--oc-accent-soft)] text-[var(--oc-accent)]">
            <Mountain className="h-4 w-4" />
          </span>
          <div className="min-w-0 flex-1">
            <p className="text-[15px] font-bold text-[var(--oc-text)]">Parcours</p>
            <p className="mt-0.5 text-[13px] leading-[1.5] text-[var(--oc-muted)]">
              Importe la trace GPX de la course (site de l'organisateur) : profil,
              tronçons, temps de passage et ravitaillements.
            </p>
            <div className="mt-3 flex flex-wrap gap-2">
              <button
                type="button"
                disabled={busy}
                onClick={() => input.current?.click()}
                className="inline-flex h-10 items-center gap-2 rounded-full bg-[var(--oc-accent-solid)] px-4 text-[13px] font-semibold text-white disabled:opacity-50"
              >
                <Upload className="h-4 w-4" />
                {busy ? 'Import…' : 'Importer un GPX'}
              </button>
              <button
                type="button"
                aria-haspopup="dialog"
                onClick={() => setSearchOpen(true)}
                className="inline-flex h-10 items-center gap-2 rounded-full border border-[var(--oc-border-strong)] px-4 text-[13px] font-semibold text-[var(--oc-text)] transition hover:bg-[var(--oc-surface-hover)]"
              >
                <Search className="h-4 w-4" />
                Trouver le parcours
              </button>
            </div>
            {searchOpen && (
              <FindCoursePanel
                race={race}
                busy={busy}
                error={error}
                onImport={() => input.current?.click()}
                onClose={() => setSearchOpen(false)}
              />
            )}
            {error && <ErrorText className="mt-2">{error}</ErrorText>}
          </div>
        </div>
      </section>
    )
  }

  const mismatch = courseMismatch(race, course)
  const selectedSection = course.sections.find(section => section.index === selected) ?? null
  const aidStations = course.waypoints.filter(waypoint => waypoint.kind === 'aid' || waypoint.kind === 'point')

  return (
    <section
      aria-label="Parcours"
      className="overflow-hidden rounded-[14px] border border-[var(--oc-border)] bg-[var(--oc-surface)]"
    >
      {fileInput}
      <RaceCourseMap course={course} selected={selected} className="h-[210px] w-full sm:h-[260px]" />

      <div className="space-y-3.5 p-4">
        <div className="flex items-center justify-between gap-2">
          <div className="min-w-0">
            <h2 className="text-[17px] font-bold tracking-[-0.02em] text-[var(--oc-text)]">Parcours</h2>
            <p className="whitespace-nowrap text-[13px] tabular-nums text-[var(--oc-muted)]">
              {km(course.distance_km)} km
              {course.elevation_gain_m != null && ` · ${Math.round(course.elevation_gain_m).toLocaleString('fr-FR')} m D+`}
            </p>
          </div>
          <div className="flex shrink-0 items-center gap-1">
            <SendToCorosButton
              short
              className="inline-flex min-h-11 items-center gap-2 rounded-full border border-[var(--oc-border)] px-3.5 text-[14px] font-semibold text-[var(--oc-text)] transition hover:border-[var(--oc-accent)] disabled:opacity-50"
              send={() => sendRaceCourseToCoros(raceId)}
            />
            {canEdit && (
              <ActionMenu
                compact
                ariaLabel="Options du parcours"
                groups={[{
                  items: [
                    { key: 'markers', label: 'Ajouter des repères', description: 'Ravito non indiqué, point d’eau… ta montre te prévient à leur approche', icon: <Flag className="h-4 w-4" />, disabled: busy, onSelect: () => openRaceCourseEditor(raceId) },
                    { key: 'replace', label: 'Remplacer le GPX', description: course.file_name, icon: <RefreshCw className="h-4 w-4" />, disabled: busy, onSelect: () => input.current?.click() },
                    { key: 'remove', label: 'Supprimer le parcours', description: 'La course reste, sans tracé ni passages', icon: <Trash2 className="h-4 w-4" />, disabled: busy, onSelect: () => setRemoveOpen(true) },
                  ],
                }]}
              />
            )}
          </div>
        </div>

        {error && <ErrorText>{error}</ErrorText>}

        {mismatch && (
          <p role="status" className="rounded-[10px] bg-[var(--oc-warning-soft)] px-3 py-2 text-[13px] leading-[1.5] text-[var(--oc-text)]">
            {mismatch}
          </p>
        )}
        {shouldCheckOfficialCourse(race.date, new Date().toLocaleDateString('sv-SE')) && (
          <p className="text-[13px] leading-[1.5] text-[var(--oc-muted)]">
            La course approche : vérifie que ce tracé est bien celui de cette année sur le site de l’organisateur.
          </p>
        )}

        <RaceCourseProfile course={course} selected={selected} onSelect={setSelected} />

        {selectedSection && (
          <ol aria-label="Tronçon sélectionné">
            <SectionRow section={selectedSection} active onClick={() => setSelected(null)} />
          </ol>
        )}
        {passagesOpen === undefined && (
            <button
              type="button"
              onClick={() => setPanelOpen(true)}
              className="flex w-full items-center gap-3 rounded-[12px] border border-[var(--oc-border)] px-3.5 py-3 text-left transition hover:bg-[var(--oc-surface-muted)]"
            >
              <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-[var(--oc-accent-soft)] text-[var(--oc-accent)]">
                <ListOrdered className="h-4 w-4" />
              </span>
              <span className="min-w-0 flex-1">
                <span className="block text-[14px] font-semibold text-[var(--oc-text)]">
                  Tronçons et temps de passage
                </span>
                <span className="block text-[13px] text-[var(--oc-muted)]">
                  {course.sections.length} tronçon{course.sections.length > 1 ? 's' : ''}
                  {course.total_minutes == null
                    ? ' · temps de passage indisponibles'
                    : course.pace_activity_count
                      ? ' · calés sur ton allure en relief'
                      : ' · consignes et temps de passage'}
                </span>
              </span>
              <ChevronRight className="h-4 w-4 shrink-0 text-[var(--oc-muted)]" />
            </button>
        )}
      </div>

      <ConfirmDialog
        open={removeOpen}
        title="Supprimer le parcours ?"
        confirmLabel="Supprimer"
        tone="danger"
        busy={busy}
        onConfirm={() => void remove()}
        onCancel={() => setRemoveOpen(false)}
      >
        <p>La course reste dans tes objectifs, mais sans tracé, tronçons ni temps de passage.</p>
      </ConfirmDialog>

      {createPortal(
        <SidePanel
          open={panelOpen}
          eyebrow="Parcours"
          title="Tronçons et temps de passage"
          onClose={() => setPanelOpen(false)}
        >
          <div className="mb-4 grid grid-cols-2 gap-x-5 gap-y-3 rounded-[14px] border border-[var(--oc-border)] p-4">
            <Figure label="Distance" value={`${km(course.distance_km)} km`} />
            <Figure
              label={course.time_basis === 'target' ? 'Objectif' : 'Temps estimé'}
              value={course.total_minutes ? formatPlanDuration(course.total_minutes) : '—'}
            />
            <Figure label="D+" value={course.elevation_gain_m != null ? `${Math.round(course.elevation_gain_m)} m` : '—'} />
            <Figure label="D−" value={course.elevation_loss_m != null ? `${Math.round(course.elevation_loss_m)} m` : '—'} />
          </div>
          <p className="mb-3 text-[13px] text-[var(--oc-muted)]">
            Temps de course à la fin de chaque tronçon. Touche un tronçon pour le repérer sur le profil et la carte.
          </p>
          {course.total_minutes != null && (
            <p className="mb-3 rounded-[10px] bg-[var(--oc-surface-muted)] px-3 py-2 text-[13px] text-[var(--oc-text-secondary)]">
              {course.pace_activity_count
                ? `Montées et descentes calées sur ton allure réelle, mesurée sur ${course.pace_activity_count} sorties détaillées.`
                : 'Montées et descentes estimées avec le modèle général (100 m de D+ ≈ 1 km). Il sera calé sur ton allure réelle dès 3 sorties en relief avec le détail de la montre.'}
              {course.slowdown_percent != null && (
                <span className="mt-1.5 block">
                  Deuxième moitié prévue {course.slowdown_percent} % plus lente à effort égal, d’après tes{' '}
                  {course.slowdown_outing_count} sorties d’au moins 2 h 30. Ce sont des temps probables, pas un rythme à
                  forcer : partir un peu plus doucement te fera moins ralentir.
                </span>
              )}
            </p>
          )}
          <ol className="space-y-1.5">
            {course.sections.map(section => (
              <SectionRow
                key={section.index}
                section={section}
                active={selected === section.index}
                onClick={() => {
                  setSelected(section.index)
                  setPanelOpen(false)
                }}
              />
            ))}
          </ol>
          {course.total_minutes == null && (
            <p className="mt-3 text-[13px] text-[var(--oc-muted)]">
              Renseigne un objectif de temps ou ta VMA pour obtenir les temps de passage.
            </p>
          )}
          {aidStations.length > 0 && (
            <div className="mt-6">
              <h3 className="mb-2 text-[15px] font-bold text-[var(--oc-text)]">Points de passage</h3>
              {heatFluidsNote(course) && (
                <p className="mb-2 rounded-[10px] bg-[var(--oc-surface-muted)] px-3 py-2 text-[13px] text-[var(--oc-text-secondary)]">
                  {heatFluidsNote(course)}
                </p>
              )}
              <ul className="divide-y divide-[var(--oc-border)]">
                {aidStations.map(waypoint => (
                  <li key={`${waypoint.name}-${waypoint.distance_km}`} className="flex gap-3 py-2.5">
                    <span
                      className={`mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-full ${
                        waypoint.kind === 'aid'
                          ? 'bg-[var(--oc-accent-soft)] text-[var(--oc-accent)]'
                          : 'bg-[var(--oc-surface-muted)] text-[var(--oc-muted)]'
                      }`}
                    >
                      {waypoint.kind === 'aid' ? <Droplets className="h-3.5 w-3.5" /> : <MapPin className="h-3.5 w-3.5" />}
                    </span>
                    <div className="min-w-0 flex-1">
                      <div className="flex items-baseline justify-between gap-3">
                        <p className="truncate text-[14px] font-semibold text-[var(--oc-text)]">{waypoint.name}</p>
                        {waypoint.arrival_minutes != null && (
                          <span className="shrink-0 text-[14px] font-bold tabular-nums text-[var(--oc-text)]">
                            {formatPlanDuration(waypoint.arrival_minutes)}
                          </span>
                        )}
                      </div>
                      <p className="text-[13px] text-[var(--oc-muted)]">km {km(waypoint.distance_km)}</p>
                      {waypoint.advice && (
                        <p className="mt-1 text-[13px] leading-[1.5] text-[var(--oc-text-secondary)]">{waypoint.advice}</p>
                      )}
                    </div>
                  </li>
                ))}
              </ul>
            </div>
          )}
        </SidePanel>,
        document.body,
      )}
    </section>
  )
}


function Figure({ label, value }: { label: string, value: string }) {
  return (
    <div>
      <p className="text-[13px] font-medium text-[var(--oc-muted)]">{label}</p>
      <p className="mt-0.5 text-[18px] font-extrabold tabular-nums tracking-[-0.02em] text-[var(--oc-text)]">{value}</p>
    </div>
  )
}


function SectionRow({
  section,
  active,
  onClick,
}: {
  section: Section
  active: boolean
  onClick: () => void
}) {
  const Icon = KIND_ICONS[section.kind]
  const elevation = [
    section.elevation_gain_m > 0 ? `+${section.elevation_gain_m} m` : null,
    section.elevation_loss_m > 0 ? `−${section.elevation_loss_m} m` : null,
  ].filter(Boolean).join(' / ')
  const grade = section.average_grade_percent != null && section.kind !== 'flat'
    ? `${Math.abs(section.average_grade_percent).toLocaleString('fr-FR')} %`
    : null

  return (
    <li>
      <button
        type="button"
        onClick={onClick}
        aria-pressed={active}
        className={`flex w-full gap-3 rounded-[12px] border px-3 py-2.5 text-left transition ${
          active
            ? 'border-[var(--oc-accent)]/40 bg-[var(--oc-accent-soft)]'
            : 'border-[var(--oc-border)] hover:bg-[var(--oc-surface-muted)]'
        }`}
      >
        <span
          className="mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-white"
          style={{ background: SECTION_COLORS[section.kind] }}
        >
          <Icon className="h-4 w-4" />
        </span>
        <span className="min-w-0 flex-1">
          <span className="flex items-baseline justify-between gap-3">
            <span className="text-[14px] font-semibold text-[var(--oc-text)]">
              {KIND_LABELS[section.kind]} · km {km(section.start_km)} → {km(section.end_km)}
            </span>
            {section.arrival_minutes != null && (
              <span className="shrink-0 text-[14px] font-bold tabular-nums text-[var(--oc-text)]">
                {formatPlanDuration(section.arrival_minutes)}
              </span>
            )}
          </span>
          <span className="block text-[13px] text-[var(--oc-muted)]">
            {[`${km(section.distance_km)} km`, elevation || null, grade, section.minutes != null ? `${formatPlanDuration(section.minutes)} de tronçon` : null]
              .filter(Boolean)
              .join(' · ')}
          </span>
          <span className="mt-1 block text-[13px] leading-[1.5] text-[var(--oc-text-secondary)]">
            {section.advice}
          </span>
        </span>
      </button>
    </li>
  )
}
