/** Trouver un lieu : adresse, ville, ou l'endroit où l'on est. */

import { LocateFixed, Search } from 'lucide-react'
import { useEffect, useState } from 'react'

import { searchCities } from '../weather/geocoding'
import { searchPlaces, type Place } from './routeApi'


/** Adresses de France ; ailleurs, les villes seulement. */
async function findPlaces(query: string, signal: AbortSignal): Promise<Place[]> {
  const places = await searchPlaces(query, signal).catch(() => [])
  if (places.length > 0 || signal.aborted) return places
  return (await searchCities(query, signal)).map(city => ({
    label: [city.name, city.region].filter(Boolean).join(', '),
    position: [city.latitude, city.longitude],
  }))
}


export function PlaceSearch({ onGo, onError, value, label = 'Chercher un lieu' }: {
  onGo: (place: Place) => void
  onError: (message: string) => void
  /** Lieu choisi, gardé dans le champ ; sans lui, le champ se vide après le choix. */
  value?: Place | null
  label?: string
}) {
  const [query, setQuery] = useState(value?.label ?? '')
  const [places, setPlaces] = useState<Place[]>([])
  const [empty, setEmpty] = useState(false)
  const settled = query === (value?.label ?? '')

  useEffect(() => {
    setQuery(value?.label ?? '')
  }, [value])

  useEffect(() => {
    setPlaces([])
    setEmpty(false)
    if (settled || query.trim().length < 3) return
    const controller = new AbortController()
    const timer = window.setTimeout(() => {
      findPlaces(query.trim(), controller.signal)
        .then(found => {
          if (controller.signal.aborted) return
          setPlaces(found)
          setEmpty(found.length === 0)
        })
        .catch(() => { if (!controller.signal.aborted) setEmpty(true) })
    }, 400)
    return () => {
      window.clearTimeout(timer)
      controller.abort()
    }
  }, [query, settled])

  function choose(place: Place) {
    setQuery(value === undefined ? '' : place.label)
    setPlaces([])
    onGo(place)
  }

  function locate() {
    if (!navigator.geolocation) {
      onError('Ce navigateur ne donne pas ta position.')
      return
    }
    navigator.geolocation.getCurrentPosition(
      ({ coords }) => choose({ label: 'Ma position', position: [coords.latitude, coords.longitude] }),
      () => onError('Position indisponible : autorise la localisation pour OpenCoach.'),
      { enableHighAccuracy: true, timeout: 10_000 },
    )
  }

  return (
    <div className="relative flex gap-2">
      <label className="flex min-h-11 min-w-0 flex-1 items-center gap-2 rounded-[12px] border border-[var(--oc-border)] bg-[var(--oc-surface)] px-3 focus-within:border-[var(--oc-accent)] focus-within:ring-2 focus-within:ring-[var(--oc-accent)]/20">
        <Search className="h-4 w-4 shrink-0 text-[var(--oc-muted)]" aria-hidden="true" />
        <span className="sr-only">{label}</span>
        <input value={query} autoComplete="off" onChange={event => setQuery(event.target.value)} placeholder="Adresse ou ville" className="min-w-0 flex-1 bg-transparent text-[16px] text-[var(--oc-text)] outline-none" />
      </label>
      <button type="button" onClick={locate} aria-label="Utiliser ma position" title="Utiliser ma position" className="flex h-11 w-11 shrink-0 items-center justify-center rounded-[12px] border border-[var(--oc-border)] bg-[var(--oc-surface)] text-[var(--oc-text)]">
        <LocateFixed className="h-5 w-5" aria-hidden="true" />
      </button>
      {(places.length > 0 || empty) && (
        <ul className="absolute inset-x-0 top-12 z-10 max-h-64 overflow-y-auto rounded-[12px] border border-[var(--oc-border)] bg-[var(--oc-surface)] py-1 shadow-lg">
          {empty && <li className="px-3 py-2 text-[14px] text-[var(--oc-muted)]">Aucun lieu trouvé.</li>}
          {places.map(place => (
            <li key={`${place.label}-${place.position.join(',')}`}>
              <button type="button" onClick={() => choose(place)} className="block w-full px-3 py-2 text-left text-[15px] text-[var(--oc-text)] hover:bg-[var(--oc-surface-hover)]">{place.label}</button>
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}
