/**
 * Réglages → Localisation : choix de la ville par son nom. Les
 * coordonnées (nécessaires aux prévisions Open-Meteo du serveur :
 * météo, briefing du matin, météo des courses et des sorties) sont
 * enregistrées automatiquement avec la ville.
 */

import { useEffect, useState } from 'react'

import { Check, CloudSun, MapPin, Search } from 'lucide-react'

import { updateAthleteProfile } from '../../core/profile'
import { searchCities, type WeatherCity } from '../weather/geocoding'
import { ErrorText } from '../../components/ui/ErrorText'

interface LocationWidgetProps {
  location: {
    name?: string
    latitude?: number
    longitude?: number
  }
}

export function LocationWidget({ location }: LocationWidgetProps) {
  const [query, setQuery] = useState('')
  const [results, setResults] = useState<WeatherCity[]>([])
  const [searching, setSearching] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [saved, setSaved] = useState<string | null>(null)

  // Recherche différée pendant la saisie.
  useEffect(() => {
    if (query.trim().length < 2) {
      setResults([])
      setSearching(false)
      return
    }
    const controller = new AbortController()
    setSearching(true)
    const timer = window.setTimeout(() => {
      searchCities(query, controller.signal)
        .then(found => {
          setResults(found)
          setError(null)
        })
        .catch(reason => {
          if (!controller.signal.aborted) {
            setResults([])
            setError(reason instanceof Error ? reason.message : 'Recherche impossible.')
          }
        })
        .finally(() => {
          if (!controller.signal.aborted) setSearching(false)
        })
    }, 300)
    return () => {
      controller.abort()
      window.clearTimeout(timer)
    }
  }, [query])

  async function choose(city: WeatherCity) {
    setError(null)
    try {
      await updateAthleteProfile(current => ({
        ...current,
        location: { name: city.name, latitude: city.latitude, longitude: city.longitude },
      }))
      setQuery('')
      setResults([])
      setSaved(city.name)
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : 'Enregistrement impossible.')
    }
  }

  const hasCity = location.latitude != null && location.longitude != null

  return (
    <div className="space-y-3">
      <section className="rounded-[14px] border border-[var(--oc-border)] bg-[var(--oc-surface)] p-4">
        <div className="flex items-center gap-3">
          <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-[var(--oc-accent-soft)] text-[var(--oc-accent)]">
            <MapPin className="h-5 w-5" />
          </span>
          <div className="min-w-0">
            <p className="text-[13px] text-[var(--oc-muted)]">Ta ville</p>
            <p className="truncate text-[17px] font-bold text-[var(--oc-text)]">
              {hasCity ? location.name || 'Position enregistrée' : 'Aucune ville choisie'}
            </p>
          </div>
        </div>
        <p className="mt-3 flex items-start gap-2 text-[13px] leading-[1.5] text-[var(--oc-muted)]">
          <CloudSun className="mt-0.5 h-4 w-4 shrink-0" />
          Sert à la météo, au briefing du matin, aux alertes météo et à la météo des courses sans trace GPX.
        </p>
        {saved && (
          <p role="status" className="mt-3 flex items-center gap-1.5 text-[13px] font-semibold text-[var(--oc-accent)]">
            <Check className="h-4 w-4" /> {saved} enregistrée.
          </p>
        )}
      </section>

      <section className="rounded-[14px] border border-[var(--oc-border)] bg-[var(--oc-surface)] p-4">
        <label className="block text-[13px] font-semibold text-[var(--oc-text)]">
          {hasCity ? 'Changer de ville' : 'Choisir ta ville'}
          <span className="relative mt-2 block">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[var(--oc-muted)]" />
            <input
              type="search"
              value={query}
              onChange={event => setQuery(event.target.value)}
              placeholder="Nom de la ville"
              aria-label="Rechercher une ville"
              autoComplete="off"
              className="h-11 w-full rounded-[10px] border border-[var(--oc-border)] bg-[var(--oc-surface-muted)] pl-9 pr-3 text-[15px] font-normal text-[var(--oc-text)] outline-none focus:border-[var(--oc-accent)]"
            />
          </span>
        </label>
        {searching && <p className="mt-2 text-[13px] text-[var(--oc-muted)]">Recherche…</p>}
        {error && <ErrorText className="mt-2">{error}</ErrorText>}
        {!searching && query.trim().length >= 2 && results.length === 0 && !error && (
          <p className="mt-2 text-[13px] text-[var(--oc-muted)]">Aucune ville trouvée.</p>
        )}
        {results.length > 0 && (
          <ul className="mt-2 divide-y divide-[var(--oc-border)] rounded-[10px] border border-[var(--oc-border)]" aria-label="Villes trouvées">
            {results.map(city => (
              <li key={`${city.latitude},${city.longitude}`}>
                <button
                  type="button"
                  onClick={() => void choose(city)}
                  className="flex w-full items-center gap-2 px-3 py-2.5 text-left hover:bg-[var(--oc-surface-muted)]"
                >
                  <MapPin className="h-4 w-4 shrink-0 text-[var(--oc-muted)]" />
                  <span className="min-w-0">
                    <span className="block text-[14px] font-semibold text-[var(--oc-text)]">{city.name}</span>
                    {city.region && <span className="block truncate text-[13px] text-[var(--oc-muted)]">{city.region}</span>}
                  </span>
                </button>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  )
}
