import { useEffect, useState } from 'react'

/** Même seuil que `lg:` de Tailwind. */
const DESKTOP = '(min-width: 1024px)'

/** Vrai sur un écran de PC (≥ 1024 px), suit le redimensionnement. */
export function useIsDesktop(): boolean {
  const [desktop, setDesktop] = useState(
    () => typeof window.matchMedia !== 'function' || window.matchMedia(DESKTOP).matches,
  )
  useEffect(() => {
    if (typeof window.matchMedia !== 'function') return
    const query = window.matchMedia(DESKTOP)
    const update = () => setDesktop(query.matches)
    query.addEventListener('change', update)
    return () => query.removeEventListener('change', update)
  }, [])
  return desktop
}
