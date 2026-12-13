/** Aller à une ville, ou à l'endroit où l'on est. */

import { LocateFixed, Search } from 'lucide-react'
import { useEffect, useState } from 'react'

import { searchCities, type WeatherCity } from '../weather/geocoding'
import type { Position } from './routeApi'


export function PlaceSearch({ onGo, onError }: { onGo: (position: Position) => void, onError: (message: string) => void }) {
  const [query, setQuery] = useState('')
  const [cities, setCities] = useState<WeatherCity[]>([])

  useEffect(() => {
    const controller = new AbortController()
    const timer = window.setTimeout(() => {
      searchCities(query, controller.signal).then(setCities).catch(() => { if (!controller.signal.aborted) setCities([]) })
    }, 300)
    return () => {
      window.clearTimeout(timer)
      controller.abort()
    }
  }, [query])

  function locate() {
    if (!navigator.geolocation) {
      onError('Ce navigateur ne donne pas ta position.')
      return
    }
    navigator.geolocation.getCurrentPosition(
      ({ coords }) => onGo([coords.latitude, coords.longitude]),
      () => onError('Position indisponible : autorise la localisation pour OpenCoach.'),
      { enableHighAccuracy: true, timeout: 10_000 },
    )
  }

  return (
    <div className="relative flex gap-2">
      <label className="flex min-h-11 min-w-0 flex-1 items-center gap-2 rounded-[12px] border border-[var(--oc-border)] bg-[var(--oc-surface)] px-3">
        <Search className="h-4 w-4 shrink-0 text-[var(--oc-muted)]" aria-hidden="true" />
        <span className="sr-only">Chercher une ville</span>
        <input value={query} onChange={event => setQuery(event.target.value)} placeholder="Chercher une ville" className="min-w-0 flex-1 bg-transparent text-[16px] text-[var(--oc-text)] outline-none" />
      </label>
      <button type="button" onClick={locate} aria-label="Aller à ma position" title="Aller à ma position" className="flex h-11 w-11 shrink-0 items-center justify-center rounded-[12px] border border-[var(--oc-border)] bg-[var(--oc-surface)] text-[var(--oc-text)]">
        <LocateFixed className="h-5 w-5" aria-hidden="true" />
      </button>
      {query.trim().length > 1 && cities.length > 0 && (
        <ul className="absolute inset-x-0 top-12 z-10 max-h-64 overflow-y-auto rounded-[12px] border border-[var(--oc-border)] bg-[var(--oc-surface)] py-1 shadow-lg">
          {cities.map(city => (
            <li key={`${city.latitude},${city.longitude}`}>
              <button
                type="button"
                onClick={() => {
                  setQuery('')
                  onGo([city.latitude, city.longitude])
                }}
                className="block w-full px-3 py-2 text-left text-[15px] text-[var(--oc-text)] hover:bg-[var(--oc-surface-hover)]"
              >
                {city.name}{city.region && <span className="text-[13px] text-[var(--oc-muted)]"> · {city.region}</span>}
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}
