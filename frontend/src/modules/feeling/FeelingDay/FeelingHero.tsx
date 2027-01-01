/**
 * Carte nuit du Ressenti : le visage du jour, son mot, et les deux notes à
 * toucher directement (énergie, bien-être). Enregistré à chaque touche.
 */

import { Heart, Star, type LucideIcon } from 'lucide-react'

import { NightWatermark } from '../../../components/ui/NightWatermark'
import { MoodFace } from '../../../components/ui/MoodFace'
import { CHECKIN_TINTS, moodOf, type DailyCheckIn, type PainLocation } from '../../../core/checkin'
import { painLabel } from '../FeelingWidgets/utils'
import { moodTitle, ratingLabel, RATING_LABELS } from '../feelingText'

function Rating({ label, icon: Icon, tint, ink, kind, value, disabled, onChange }: {
  label: string
  icon: LucideIcon
  /** Couleur de la note, la même que sur Forme ; ``ink`` = texte posé dessus. */
  tint: string
  ink: string
  kind: keyof typeof RATING_LABELS
  value: number | null
  disabled: boolean
  onChange: (value: number) => void
}) {
  return (
    <div role="group" aria-label={label} className="mt-4">
      <div className="mb-1.5 flex items-center justify-between gap-3 text-[13px] text-[var(--oc-night-text-3)]">
        <span className="flex items-center gap-1.5"><Icon className="h-3.5 w-3.5" style={{ color: tint, fill: tint }} aria-hidden="true" />{label}</span>
        <span aria-live="polite" className="font-semibold text-white">{value == null ? 'À noter' : ratingLabel(kind, value)}</span>
      </div>
      <div className="grid grid-cols-5 gap-1.5">
        {[1, 2, 3, 4, 5].map(rating => {
          const filled = value != null && rating <= value
          return (
            <button
              key={rating}
              type="button"
              disabled={disabled}
              aria-label={`${rating} sur 5`}
              aria-pressed={rating === value}
              onClick={() => onChange(rating)}
              className={[
                'h-11 rounded-[12px] text-[15px] font-bold tabular-nums transition disabled:opacity-60',
                'focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white',
                filled ? '' : 'bg-white/[0.08] text-white/60 hover:bg-white/[0.14]',
              ].join(' ')}
              style={filled ? { background: tint, color: ink } : undefined}
            >
              {rating}
            </button>
          )
        })}
      </div>
    </div>
  )
}

export function FeelingHero({ checkin, comparison, saving, onEnergy, onWellness, onPain }: {
  checkin: DailyCheckIn | null
  /** « Mieux que le reste de ta semaine », s'il y a assez de jours notés. */
  comparison: string | null
  saving: boolean
  onEnergy: (value: number) => void
  onWellness: (value: number) => void
  onPain: () => void
}) {
  const mood = checkin ? moodOf(checkin) : null
  const locations: PainLocation[] = checkin?.pain_locations ?? []
  const lead = !checkin
    ? 'Deux notes, quelques secondes : le coach en tient compte pour ta séance.'
    : comparison ?? 'Touche une note pour la changer.'
  return (
    <section
      aria-label="Ton ressenti du jour"
      className="oc-night-glow oc-watermarked rounded-[18px] bg-[var(--oc-nav-bg)] p-5 text-white ring-1 ring-white/5 lg:px-7 lg:py-6"
    >
      <NightWatermark motif="smile" />
      <div className="flex items-center gap-4">
        <MoodFace score={mood?.score ?? 3} tone={!mood ? 'empty' : mood.watch ? 'watch' : 'good'} className="h-[72px] w-[72px] lg:h-[84px] lg:w-[84px]" />
        <div className="min-w-0">
          <p className="text-[13px] text-[var(--oc-night-text-3)]">{checkin ? 'Aujourd’hui' : 'Pas encore noté'}</p>
          <h2 className="mt-0.5 text-[26px] font-extrabold leading-[1.1] tracking-[-0.04em] lg:text-[30px]">{moodTitle(checkin)}</h2>
          <p className="mt-1 text-[14px] leading-snug text-[var(--oc-night-text-3)]">{lead}</p>
        </div>
      </div>

      <Rating label="Énergie" icon={Heart} tint={CHECKIN_TINTS.energy} ink="#141a2b" kind="energy" value={checkin?.energy_rating ?? null} disabled={saving} onChange={onEnergy} />
      <Rating label="Bien-être" icon={Star} tint={CHECKIN_TINTS.wellnessNight} ink="#ffffff" kind="wellness" value={checkin?.pain_wellness_rating ?? null} disabled={saving} onChange={onWellness} />

      {checkin && checkin.pain_wellness_rating < 5 && (
        <button type="button" onClick={onPain} className="mt-3 min-h-9 text-left text-[14px] font-semibold text-[var(--oc-night-accent)] hover:text-white">
          {locations.length > 0 ? `Gêne : ${painLabel(locations)} · modifier` : 'Préciser où tu as mal'}
        </button>
      )}
      <p className="mt-3 text-[13px] text-[var(--oc-night-text-4)]">Enregistré tout seul à chaque touche.</p>
    </section>
  )
}
