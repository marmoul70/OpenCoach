/**
 * Profil sportif : tes repères d'abord. Carte nuit avec la VMA et les allures
 * de travail qu'elle donne, puis les zones cardiaques, la semaine type et le
 * corps. Chaque « Modifier » ouvre son formulaire dans un panneau latéral.
 */

import { Mountain, Pencil, Route } from 'lucide-react'
import { useState, type ReactNode } from 'react'

import { NightWatermark } from '../../components/ui/NightWatermark'
import { updateAthleteProfile, useAthleteProfile, type AthleteProfile } from '../../core/profile'

import { LevelSuggestionCard } from './LevelSuggestionCard'
import { PaceSuggestionCard } from './PaceSuggestionCard'
import { ThresholdSuggestionCard, type ThresholdSuggestion } from './Profile/ThresholdSuggestionCard'
import { workPaces, zoneRange, zoneRows } from './sport/paces'
import { DAYS, EXPERIENCE } from './sport/labels'
import { TOLERANCE_CHOICES } from './sport/levels'
import { BodyPanel, MarkersPanel, TrainingPanel, ZonesPanel } from './sport/ProfilePanels'

type PanelKey = 'markers' | 'zones' | 'training' | 'body'

const CARD = 'rounded-[14px] border border-[var(--oc-border)] bg-[var(--oc-surface)] p-4 sm:p-5'
const ZONE_COLORS = ['var(--oc-zone-1)', 'var(--oc-zone-2)', 'var(--oc-zone-3)', 'var(--oc-zone-4)', 'var(--oc-zone-5)']

function EditButton({ onClick, label, night = false }: { onClick: () => void, label: string, night?: boolean }) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-label={label}
      className={`inline-flex h-8 shrink-0 items-center gap-1.5 rounded-full px-3 text-[13px] font-semibold transition ${night ? 'bg-white/10 text-[var(--oc-night-text-2)] hover:bg-white/15' : 'border border-[var(--oc-border)] bg-[var(--oc-surface)] text-[var(--oc-accent)] hover:border-[var(--oc-accent)]'}`}
    >
      <Pencil className="h-3.5 w-3.5" aria-hidden="true" /> Modifier
    </button>
  )
}

function CardHead({ title, onEdit, label }: { title: string, onEdit: () => void, label: string }) {
  return (
    <div className="flex items-center justify-between gap-3">
      <h2 className="text-[17px] font-bold tracking-[-0.02em] text-[var(--oc-text)]">{title}</h2>
      <EditButton onClick={onEdit} label={label} />
    </div>
  )
}

function Figure({ label, value, unit }: { label: string, value: ReactNode, unit?: string }) {
  return (
    <div className="min-w-0">
      <p className="text-[13px] text-[var(--oc-muted)]">{label}</p>
      <p className="text-[22px] font-extrabold leading-tight tracking-[-0.03em] tabular-nums text-[var(--oc-text)]">
        {value}
        {unit && <span className="ml-1 text-[13px] font-semibold tracking-normal text-[var(--oc-muted)]">{unit}</span>}
      </p>
    </div>
  )
}

function MarkersHero({ profile, onEdit }: { profile: AthleteProfile, onEdit: () => void }) {
  const { physiology } = profile
  const paces = workPaces(physiology)
  const line: [string, string][] = [
    ['FC max', physiology.maxHeartRate ? `${physiology.maxHeartRate} bpm` : ''],
    ['FC repos', physiology.restingHeartRate ? `${physiology.restingHeartRate} bpm` : ''],
  ]
  return (
    <section
      aria-label="Tes repères"
      className="oc-night-glow oc-watermarked rounded-[18px] bg-[var(--oc-nav-bg)] p-5 text-white ring-1 ring-white/5 lg:px-7 lg:py-6"
    >
      <NightWatermark motif="track" />
      <div className="flex items-start justify-between gap-3">
        <div>
          <p className="text-[13px] text-[var(--oc-night-text-3)]">Ta VMA</p>
          <p className="text-[46px] font-extrabold leading-none tracking-[-0.05em] tabular-nums lg:text-[56px]">
            {physiology.vma ? physiology.vma.toLocaleString('fr-FR') : '—'}
            <span className="ml-1.5 text-[18px] font-semibold tracking-normal text-[var(--oc-night-text-3)]">km/h</span>
          </p>
          <p className="mt-1.5 text-[13px] text-[var(--oc-night-text-4)]">{physiology.vma ? 'Elle règle toutes tes allures de travail.' : 'Renseigne-la : le coach en déduit tes allures.'}</p>
        </div>
        <EditButton onClick={onEdit} label="Modifier tes repères" night />
      </div>

      {paces.length > 0 && (
        <>
          <p className="mt-5 text-[13px] text-[var(--oc-night-text-3)]">Tes allures de travail</p>
          <dl className="mt-2 grid grid-cols-2 gap-2 lg:grid-cols-4">
            {paces.map(pace => (
              <div key={pace.label} className="min-w-0 rounded-[12px] border border-white/10 bg-white/[0.07] px-3 py-2.5">
                <dt className="text-[13px] text-[var(--oc-night-text-4)]">{pace.label}</dt>
                <dd className="text-[19px] font-extrabold tracking-[-0.03em] tabular-nums">
                  {pace.pace}<span className="ml-0.5 text-[13px] font-semibold tracking-normal text-[var(--oc-night-text-3)]">/km</span>
                </dd>
                <dd className="text-[13px] text-[var(--oc-night-text-4)]">{pace.note}</dd>
              </div>
            ))}
          </dl>
        </>
      )}

      <dl className="mt-4 flex flex-wrap gap-x-5 gap-y-1 text-[13px]">
        {line.filter(([, value]) => value).map(([label, value]) => (
          <div key={label} className="flex gap-1">
            <dt className="text-[var(--oc-night-text-4)]">{label}</dt>
            <dd className="font-bold">{value}</dd>
          </div>
        ))}
      </dl>
    </section>
  )
}

function ZonesCard({ profile, onEdit }: { profile: AthleteProfile, onEdit: () => void }) {
  const { physiology } = profile
  const rows = zoneRows(physiology)
  const known = rows.filter(row => row.max != null)
  // Barre de 110 bpm à la FC max : la zone 1 ne mange pas toute la place.
  const top = physiology.maxHeartRate ?? known[known.length - 1]?.max ?? 0
  const bottom = Math.min(110, (known[0]?.max ?? 110) - 20)
  const position = (bpm: number) => Math.min(100, Math.max(0, (bpm - bottom) / (top - bottom) * 100))
  const marks: [string, number | undefined][] = [['SV1', physiology.thresholdHeartRate1], ['SV2', physiology.thresholdHeartRate2]]
  const canDraw = known.length === rows.length && top > bottom

  return (
    <section className={CARD} aria-label="Tes zones cardiaques">
      <CardHead title="Tes zones cardiaques" onEdit={onEdit} label="Modifier tes zones cardiaques" />
      {canDraw && (
        <div className="relative mb-9 mt-5" aria-hidden="true">
          <div className="flex gap-[3px]">
            {rows.map((row, index) => {
              const start = position(Math.max(bottom, row.min ?? bottom))
              const end = position(row.max ?? top)
              return <span key={row.key} className="h-4 rounded-[5px]" style={{ flex: `${Math.max(end - start, 1)} 1 0`, background: ZONE_COLORS[index] }} />
            })}
          </div>
          {marks.filter((mark): mark is [string, number] => mark[1] != null).map(([label, bpm]) => (
            <span key={label}>
              <span className="absolute -bottom-1 -top-1 w-0.5 rounded-full bg-[var(--oc-text)]" style={{ left: `${position(bpm)}%` }} />
              <span className="absolute top-6 -translate-x-1/2 whitespace-nowrap text-[13px] font-bold text-[var(--oc-text)]" style={{ left: `${position(bpm)}%` }}>{label} {bpm}</span>
            </span>
          ))}
        </div>
      )}
      <ul className={canDraw ? '' : 'mt-3'}>
        {rows.map((row, index) => (
          <li key={row.key} className="grid grid-cols-[12px_30px_1fr_auto] items-center gap-2 border-t border-[var(--oc-border)] py-2 text-[14px] first:border-t-0">
            <span className="h-2.5 w-2.5 rounded-full" style={{ background: ZONE_COLORS[index] }} aria-hidden="true" />
            <span className="font-bold text-[var(--oc-text)]">{row.label}</span>
            <span className="text-[var(--oc-muted)]">{row.name}</span>
            <span className="font-bold tabular-nums text-[var(--oc-text)]">{zoneRange(row)}</span>
          </li>
        ))}
      </ul>
      <p className="mt-2 text-[13px] text-[var(--oc-muted)]">Calées sur ton seuil (SV2). Les séances envoyées à ta montre utilisent les mêmes.</p>
    </section>
  )
}

function WeekCard({ profile, onEdit }: { profile: AthleteProfile, onEdit: () => void }) {
  const { training } = profile
  const hours = training.weeklyDurationMinutes != null ? (Math.round(training.weeklyDurationMinutes / 6) / 10).toLocaleString('fr-FR') : '—'
  const disciplines = training.sportDisciplines ?? []
  const tolerance = TOLERANCE_CHOICES.find(choice => choice.value === training.fatigueTolerance)
  return (
    <section className={CARD} aria-label="Ta semaine type">
      <CardHead title="Ta semaine type" onEdit={onEdit} label="Modifier ta semaine type" />
      <div className="mt-3 grid grid-cols-3 gap-3">
        <Figure label="Séances" value={training.weeklySessions ?? '—'} unit="/ sem." />
        <Figure label="Temps" value={hours} unit="h" />
        <Figure label="Distance" value={training.weeklyDistanceKm ?? '—'} unit="km" />
      </div>
      <p className="mt-4 text-[13px] text-[var(--oc-muted)]">Jours où tu peux courir</p>
      <ul className="mt-1.5 grid grid-cols-7 gap-1.5">
        {DAYS.map(day => {
          const on = training.availableDays.includes(day.value)
          return (
            <li key={day.value} title={day.name} aria-label={`${day.name} : ${on ? 'disponible' : 'pas disponible'}`} className={`grid h-9 place-items-center rounded-[10px] text-[14px] font-bold ${on ? 'bg-[var(--oc-accent-solid)] text-white' : 'bg-[var(--oc-surface-muted)] text-[var(--oc-muted)]'}`}>
              {day.label}
            </li>
          )
        })}
      </ul>
      <div className="mt-4 flex flex-wrap gap-1.5 text-[13px] font-semibold">
        {disciplines.includes('road_running') && <span className="inline-flex h-8 items-center gap-1.5 rounded-full bg-[var(--oc-accent-soft)] px-3 text-[var(--oc-accent)]"><Route className="h-3.5 w-3.5" aria-hidden="true" />Route</span>}
        {disciplines.includes('trail_running') && <span className="inline-flex h-8 items-center gap-1.5 rounded-full bg-[var(--oc-accent-soft)] px-3 text-[var(--oc-accent)]"><Mountain className="h-3.5 w-3.5" aria-hidden="true" />Trail</span>}
        {training.experience && (
          <span className="inline-flex h-8 items-center gap-1 rounded-full bg-[var(--oc-surface-muted)] px-3 font-normal text-[var(--oc-muted)]">Niveau <b className="font-bold text-[var(--oc-text)]">{EXPERIENCE[training.experience].toLowerCase()}</b></span>
        )}
        {tolerance && (
          <span className="inline-flex h-8 items-center gap-1 rounded-full bg-[var(--oc-surface-muted)] px-3 font-normal text-[var(--oc-muted)]">Fatigue <b className="font-bold text-[var(--oc-text)]">{tolerance.label.toLowerCase()}</b></span>
        )}
      </div>
      <p className="mt-3 text-[13px] text-[var(--oc-muted)]">Une moyenne, pas un plafond : le coach fait progresser.</p>
    </section>
  )
}

function BodyCard({ profile, onEdit }: { profile: AthleteProfile, onEdit: () => void }) {
  return (
    <section className={CARD} aria-label="Ton corps">
      <CardHead title="Ton corps" onEdit={onEdit} label="Modifier ta taille et ton poids" />
      <div className="mt-3 grid grid-cols-2 gap-3">
        <Figure label="Taille" value={profile.body.heightCm ?? '—'} unit="cm" />
        <Figure label="Poids" value={profile.body.weightKg != null ? profile.body.weightKg.toLocaleString('fr-FR') : '—'} unit="kg" />
      </div>
      <p className="mt-3 text-[13px] text-[var(--oc-muted)]">Le poids sert aux portions des repas d’avant-course.</p>
    </section>
  )
}

export function Profile() {
  const profile = useAthleteProfile()
  const [panel, setPanel] = useState<PanelKey | null>(null)
  const close = () => setPanel(null)

  const applyThreshold = async (suggestion: ThresholdSuggestion) => {
    const zones = suggestion.proposed_zone_max_bpm
    const zone = (name: string) => (zones[name] === undefined ? undefined : { maxBpm: zones[name] })
    await updateAthleteProfile(current => ({
      ...current,
      physiology: {
        ...current.physiology,
        thresholdHeartRate2: suggestion.lactate_threshold_bpm,
        heartRateZones: { z1: zone('z1'), z2: zone('z2'), z3: zone('z3'), z4: zone('z4'), z5: zone('z5') },
      },
    }))
  }

  return (
    <main className="oc-page-shell space-y-3 lg:space-y-5">
      <header>
        <p className="oc-page-eyebrow">Ton profil d’athlète</p>
        <h1 className="oc-page-title">Profil sportif</h1>
      </header>

      <PaceSuggestionCard />
      <LevelSuggestionCard />
      <ThresholdSuggestionCard onApply={applyThreshold} />

      <MarkersHero profile={profile} onEdit={() => setPanel('markers')} />

      <div className="grid items-start gap-3 lg:grid-cols-[minmax(0,1.25fr)_minmax(0,1fr)] lg:gap-5">
        <ZonesCard profile={profile} onEdit={() => setPanel('zones')} />
        <div className="space-y-3 lg:space-y-5">
          <WeekCard profile={profile} onEdit={() => setPanel('training')} />
          <BodyCard profile={profile} onEdit={() => setPanel('body')} />
        </div>
      </div>

      {panel === 'markers' && <MarkersPanel profile={profile} onClose={close} />}
      {panel === 'zones' && <ZonesPanel profile={profile} onClose={close} />}
      {panel === 'training' && <TrainingPanel profile={profile} onClose={close} />}
      {panel === 'body' && <BodyPanel profile={profile} onClose={close} />}
    </main>
  )
}
