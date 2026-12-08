/**
 * Sélecteur de ville de l'onglet Météo : recherche par nom, villes
 * récentes et retour à la position du profil.
 */

import {
  useEffect,
  useRef,
  useState,
} from 'react'

import {
  Check,
  ChevronDown,
  History,
  MapPin,
  Search,
  UserRound,
} from 'lucide-react'

import type {
  WeatherCity,
} from '../cityStorage'

import {
  sameCity,
} from '../cityStorage'

import {
  searchCities,
} from '../geocoding'


export function CitySelector({
  currentName,
  selected,
  profileName,
  recent,
  onSelect,
}: {
  currentName: string
  /** Ville choisie, ou null si la météo suit le profil. */
  selected: WeatherCity | null
  profileName: string
  recent: WeatherCity[]
  onSelect: (city: WeatherCity | null) => void
}) {
  const [open, setOpen] = useState(false)
  const [query, setQuery] = useState('')
  const [results, setResults] = useState<WeatherCity[]>([])
  const [searching, setSearching] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const rootRef = useRef<HTMLDivElement>(null)

  // Recherche différée pendant la saisie.
  useEffect(() => {
    if (!open || query.trim().length < 2) {
      setResults([])
      setSearching(false)
      setError(null)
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
            setError(
              reason instanceof Error
                ? reason.message
                : 'Recherche impossible.',
            )
          }
        })
        .finally(() => {
          if (!controller.signal.aborted) {
            setSearching(false)
          }
        })
    }, 300)

    return () => {
      controller.abort()
      window.clearTimeout(timer)
    }
  }, [open, query])

  // Fermeture au clic extérieur ou sur Échap.
  useEffect(() => {
    if (!open) {
      return
    }

    function onPointer(event: MouseEvent) {
      if (!rootRef.current?.contains(event.target as Node)) {
        setOpen(false)
      }
    }

    function onKey(event: KeyboardEvent) {
      if (event.key === 'Escape') {
        setOpen(false)
      }
    }

    document.addEventListener('mousedown', onPointer)
    document.addEventListener('keydown', onKey)

    return () => {
      document.removeEventListener('mousedown', onPointer)
      document.removeEventListener('keydown', onKey)
    }
  }, [open])

  function choose(city: WeatherCity | null) {
    onSelect(city)
    setOpen(false)
    setQuery('')
  }

  const searchingMode = query.trim().length >= 2

  return (
    <div ref={rootRef} className="relative">
      <button
        type="button"
        aria-haspopup="dialog"
        aria-expanded={open}
        onClick={() => setOpen(value => !value)}
        className="
          -ml-2
          inline-flex
          items-center
          gap-1.5
          rounded-full
          px-2
          py-1
          text-[13px]
          font-semibold
          text-[var(--oc-accent)]
          transition
          hover:bg-[var(--oc-accent-soft)]
        "
      >
        <MapPin className="h-3.5 w-3.5" strokeWidth={2} />
        {currentName}
        <ChevronDown
          className={`h-3.5 w-3.5 transition ${open ? 'rotate-180' : ''}`}
          strokeWidth={2}
        />
      </button>

      {open && (
        <div
          role="dialog"
          aria-label="Choisir une ville"
          className="
            absolute
            left-0
            top-full
            z-30
            mt-2
            w-[min(340px,calc(100vw-32px))]
            overflow-hidden
            rounded-[14px]
            border
            border-[var(--oc-border)]
            bg-[var(--oc-surface)]
            shadow-[0_16px_40px_rgba(15,23,42,0.14)]
          "
        >
          <label
            className="
              flex
              items-center
              gap-2
              border-b
              border-[var(--oc-border)]
              px-3
            "
          >
            <Search className="h-4 w-4 text-[var(--oc-muted)]" />
            <input
              autoFocus
              type="search"
              value={query}
              onChange={event => setQuery(event.target.value)}
              placeholder="Rechercher une ville"
              aria-label="Rechercher une ville"
              className="
                h-11
                w-full
                bg-transparent
                text-[15px]
                text-[var(--oc-text)]
                outline-none
                placeholder:text-[var(--oc-muted)]
              "
            />
          </label>

          <div className="max-h-[320px] overflow-y-auto p-1.5">
            {searchingMode ? (
              <>
                {searching && results.length === 0 && (
                  <p className="px-3 py-2.5 text-[13px] text-[var(--oc-muted)]">
                    Recherche…
                  </p>
                )}

                {!searching && error && (
                  <p className="px-3 py-2.5 text-[13px] text-[var(--oc-danger)]">
                    {error}
                  </p>
                )}

                {!searching && !error && results.length === 0 && (
                  <p className="px-3 py-2.5 text-[13px] text-[var(--oc-muted)]">
                    Aucune ville trouvée.
                  </p>
                )}

                {results.map(city => (
                  <CityOption
                    key={`${city.latitude},${city.longitude}`}
                    icon={MapPin}
                    city={city}
                    active={selected !== null && sameCity(selected, city)}
                    onClick={() => choose(city)}
                  />
                ))}
              </>
            ) : (
              <>
                <CityOption
                  icon={UserRound}
                  city={{
                    name: profileName,
                    region: 'Position du profil',
                    latitude: 0,
                    longitude: 0,
                  }}
                  active={selected === null}
                  onClick={() => choose(null)}
                />

                {recent.length > 0 && (
                  <p
                    className="
                      px-3
                      pb-1
                      pt-3
                      text-[13px]
                      font-medium
                      text-[var(--oc-muted)]
                    "
                  >
                    Récentes
                  </p>
                )}

                {recent.map(city => (
                  <CityOption
                    key={`${city.latitude},${city.longitude}`}
                    icon={History}
                    city={city}
                    active={selected !== null && sameCity(selected, city)}
                    onClick={() => choose(city)}
                  />
                ))}
              </>
            )}
          </div>
        </div>
      )}
    </div>
  )
}


function CityOption({
  icon: Icon,
  city,
  active,
  onClick,
}: {
  icon: typeof MapPin
  city: WeatherCity
  active: boolean
  onClick: () => void
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={[
        'flex w-full items-center gap-3 rounded-[10px] px-3 py-2.5 text-left transition',
        active
          ? 'bg-[var(--oc-accent-soft)]'
          : 'hover:bg-[var(--oc-surface-muted)]',
      ].join(' ')}
    >
      <Icon
        className={`h-4 w-4 shrink-0 ${active ? 'text-[var(--oc-accent)]' : 'text-[var(--oc-muted)]'}`}
      />
      <span className="min-w-0 flex-1">
        <span className="block truncate text-[14px] font-semibold text-[var(--oc-text)]">
          {city.name}
        </span>
        {city.region && (
          <span className="block truncate text-[13px] text-[var(--oc-muted)]">
            {city.region}
          </span>
        )}
      </span>
      {active && (
        <Check className="h-4 w-4 shrink-0 text-[var(--oc-accent)]" />
      )}
    </button>
  )
}
