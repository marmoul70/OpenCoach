/** Carte nuit : le temps qu'il fait, l'avis pour courir dehors et le meilleur créneau de la séance du jour. */


import { NightWatermark } from '../../../components/ui/NightWatermark'
import { readableMinutes } from '../../training/plan/weekLoad'
import { useTrainingSessions } from '../../training/trainingStore'
import { bestSlot, todayOutdoorSession } from '../../widgets/bestSlot'
import { WeatherIcon } from '../components/WeatherIcon'
import { getWeatherDescription } from '../logic'
import type { DailyWeather, HourlyWeather, WeatherData } from '../types'
import { getTrainingWeatherAssessment } from './utils'

const VERDICT_COLOR = { favorable: '#a9bcff', caution: '#ffb27a', unfavorable: '#ff9a8a' }

export function WeatherHero({ weather, today, todayHours }: { weather: WeatherData, today: DailyWeather | undefined, todayHours: HourlyWeather[] }) {
  const { sessions } = useTrainingSessions()
  const date = weather.current.time.slice(0, 10)
  const session = todayOutdoorSession(sessions.filter(item => item.date === date))
  const slot = bestSlot(weather.hourly, today, date, new Date(), session?.durationMinutes ?? 60)
  const verdict = getTrainingWeatherAssessment(weather, todayHours)
  const description = getWeatherDescription(weather.current.weatherCode)
  const color = VERDICT_COLOR[verdict.level]

  return (
    <section
      aria-label="Le temps maintenant"
      className="oc-night-glow oc-watermarked grid gap-4 rounded-[18px] bg-[var(--oc-nav-bg)] p-5 text-white ring-1 ring-white/5 lg:p-6 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.15fr)] lg:gap-7 lg:px-7 lg:py-6"
    >
      <NightWatermark motif="weather" />
      <div className="flex items-center gap-4">
        <span className="flex h-[76px] w-[76px] shrink-0 items-center justify-center rounded-[18px] bg-white/[0.08]">
          <WeatherIcon weatherCode={weather.current.weatherCode} size={50} />
        </span>
        <div className="min-w-0">
          <p className="text-[13px] text-[var(--oc-night-text-3)]">Maintenant</p>
          <p className="text-[52px] font-extrabold leading-none tracking-[-0.05em] tabular-nums">
            {Math.round(weather.current.temperature)}<span className="align-top text-[22px] font-semibold text-[var(--oc-night-text-3)]">°C</span>
          </p>
          <p className="mt-1 text-[15px] font-semibold">{description.label}</p>
          <p className="text-[14px] text-[var(--oc-night-text-3)]">
            Ressenti {Math.round(weather.current.apparentTemperature)}°
            {today && <> · {Math.round(today.temperatureMin)}° → {Math.round(today.temperatureMax)}°</>}
          </p>
        </div>
      </div>

      <div className="border-t border-white/[0.12] pt-4 lg:border-l lg:border-t-0 lg:pl-7 lg:pt-0">
        <p className="text-[13px] text-[var(--oc-night-text-3)]">Pour courir dehors</p>
        <p className="mt-1 flex items-center gap-2 text-[19px] font-bold" style={{ color }}>
          <span aria-hidden="true" className="h-2.5 w-2.5 rounded-full" style={{ background: color }} />
          {verdict.title}
        </p>
        <p className="mt-1 text-[14px] leading-[1.5] text-[var(--oc-night-text-3)]">{verdict.message}</p>
        <div className="mt-3 rounded-[14px] border border-white/[0.12] bg-white/[0.08] px-3.5 py-3">
          <p className="text-[13px] text-[var(--oc-night-text-4)]">
            Meilleur créneau{session ? ` · ${session.title}, ${readableMinutes(session.durationMinutes)}` : ' pour une heure de course'}
          </p>
          {slot ? (
            <>
              <p className="text-[18px] font-bold tabular-nums">{slot.start} h – {slot.end} h</p>
              <p className="text-[14px] text-[var(--oc-night-text-3)]">{slot.summary}</p>
            </>
          ) : (
            <p className="text-[15px] font-semibold">Plus de créneau de jour aujourd’hui.</p>
          )}
        </div>
      </div>
    </section>
  )
}
