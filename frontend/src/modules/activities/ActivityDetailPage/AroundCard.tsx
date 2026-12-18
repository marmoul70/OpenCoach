/**
 * « Autour de la sortie » : ressenti, météo, chaussures et prises réunis dans
 * une seule carte ; chaque ligne ouvre son détail dans un panneau.
 */

import { ChevronRight, CloudSun, Footprints, Smile, type LucideIcon } from 'lucide-react'
import { useState, type ReactNode } from 'react'

import { PagePanel } from '../../../components/ui/DetailPanel'
import type { ActivityDetailResponse, ActivityEquipment } from '../../../core/activities'
import { getWeatherDescription } from '../../weather/logic'
import { FuelCard } from '../../nutrition/stock/FuelCard'

import { ActivityEquipmentCard } from './ActivityEquipmentCard'
import { ActivityWeatherView } from './ActivityWeatherCard'
import { AthleteFeelCard } from './AthleteFeelCard'
import { CARD, CARD_TITLE } from './styles'
import { useActivityWeather } from './useActivityWeather'
import { formatTemperature } from './weatherFormat'

type RowKey = 'feel' | 'weather' | 'shoes'

function Row({ Icon, label, value, note, onOpen }: { Icon: LucideIcon, label: string, value: string, note?: string, onOpen: () => void }) {
  return (
    <button type="button" aria-haspopup="dialog" onClick={onOpen} className="flex w-full items-center gap-3 border-t border-[var(--oc-border)] py-3 text-left first:border-t-0">
      <span className="grid h-9 w-9 shrink-0 place-items-center rounded-[10px] bg-[var(--oc-accent-soft)] text-[var(--oc-accent)]">
        <Icon className="h-[18px] w-[18px]" aria-hidden="true" />
      </span>
      <span className="min-w-0 flex-1">
        <span className="block text-[13px] text-[var(--oc-muted)]">{label}</span>
        <span className="block break-words text-[15px] font-bold text-[var(--oc-text)]">{value}</span>
        {note && <span className="block text-[13px] text-[var(--oc-muted)]">{note}</span>}
      </span>
      <ChevronRight className="h-4 w-4 shrink-0 text-[var(--oc-muted-soft)]" aria-hidden="true" />
    </button>
  )
}

function shoeName(equipment: ActivityEquipment | null): string {
  const shoe = equipment?.shoe
  return shoe ? [shoe.brand, shoe.model].filter(Boolean).join(' ') : 'Aucune paire'
}

export function AroundCard({ detail }: { detail: ActivityDetailResponse }) {
  const [open, setOpen] = useState<RowKey | null>(null)
  const [equipment, setEquipment] = useState<ActivityEquipment | null>(detail.equipment ?? null)
  const weatherState = useActivityWeather(detail.id)
  const weather = weatherState.data?.weather ?? null
  const feel = detail.athlete_feel ?? null
  const hasShoes = Boolean(equipment && (equipment.shoe || equipment.shoe_options.length > 0))
  const showWeather = weatherState.loading || Boolean(weatherState.error) || Boolean(weather)

  let weatherValue = 'Chargement…'
  let weatherNote: string | undefined
  if (weather) {
    const description = weather.weather_code != null ? getWeatherDescription(weather.weather_code).label.toLowerCase() : ''
    weatherValue = [formatTemperature(weather.temperature_c), description].filter(Boolean).join(', ')
    weatherNote = [
      weather.apparent_temperature_c != null ? `ressenti ${formatTemperature(weather.apparent_temperature_c)}` : null,
      weather.wind_speed_kmh != null ? `vent ${Math.round(weather.wind_speed_kmh)} km/h` : null,
    ].filter(Boolean).join(' · ') || undefined
  } else if (weatherState.error) {
    weatherValue = 'Indisponible'
  }

  const panels: Record<RowKey, { title: string, body: ReactNode }> = {
    feel: { title: 'Ton ressenti', body: <AthleteFeelCard feel={feel} /> },
    weather: { title: 'Météo pendant la sortie', body: <ActivityWeatherView state={weatherState} bare /> },
    shoes: { title: 'Matériel utilisé', body: <ActivityEquipmentCard activityId={detail.id} equipment={equipment} onChange={setEquipment} bare /> },
  }

  return (
    <section className={CARD} aria-label="Autour de la sortie">
      <h2 className={CARD_TITLE}>Autour de la sortie</h2>
      <div className="mt-1">
        {feel && <Row Icon={Smile} label="Ton ressenti" value={feel.label} note={feel.source === 'coros' ? 'Noté sur ta montre' : 'Noté dans Intervals.icu'} onOpen={() => setOpen('feel')} />}
        {showWeather && <Row Icon={CloudSun} label="Météo" value={weatherValue} note={weatherNote} onOpen={() => setOpen('weather')} />}
        {hasShoes && (
          <Row
            Icon={Footprints}
            label="Chaussures"
            value={shoeName(equipment)}
            note={equipment?.shoe ? `${equipment.shoe.distance_km.toLocaleString('fr-FR')} km au compteur` : 'Touche pour choisir la paire'}
            onOpen={() => setOpen('shoes')}
          />
        )}
      </div>
      <FuelCard target={{ activityId: detail.id }} className="mt-1 border-t border-[var(--oc-border)] pt-3" />
      {open && <PagePanel eyebrow="Ta sortie" title={panels[open].title} onClose={() => setOpen(null)}>{panels[open].body}</PagePanel>}
    </section>
  )
}
