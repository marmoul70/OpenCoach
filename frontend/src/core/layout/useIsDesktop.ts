import { useEffect, useState } from 'react'

/** Vrai quand la fenêtre fait au moins `width` px ; suit le redimensionnement. */
export function useMinWidth(width: number): boolean {
  const query = `(min-width: ${width}px)`
  const [matches, setMatches] = useState(
    () => typeof window.matchMedia !== 'function' || window.matchMedia(query).matches,
  )
  useEffect(() => {
    if (typeof window.matchMedia !== 'function') return
    const media = window.matchMedia(query)
    const update = () => setMatches(media.matches)
    update()
    media.addEventListener('change', update)
    return () => media.removeEventListener('change', update)
  }, [query])
  return matches
}

/** Vrai sur un écran de PC (≥ 1024 px, même seuil que `lg:` de Tailwind). */
export function useIsDesktop(): boolean {
  return useMinWidth(1024)
}
