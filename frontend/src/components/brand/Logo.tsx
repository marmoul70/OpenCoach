/**
 * Logo OpenCoach « Sommet » : deux crêtes dans un disque, neige en clair.
 *
 * Mêmes tracés que `public/favicon.svg`, d'où sont tirées les images PNG
 * (icônes de l'application, page de connexion) : modifier les deux ensemble.
 */
export function Logo({ className = 'h-9 w-9' }: { className?: string }) {
  return (
    <svg aria-hidden="true" viewBox="0 0 64 64" className={`shrink-0 ${className}`}>
      <rect width="64" height="64" rx="17" fill="#2e5bff" />
      <path d="M12.5 39.8A21 21 0 1 1 51.8 39.2L41 21 32 34.5 24.5 26z" fill="#fff" />
      <path d="M41 21 36.2 28.2 39.2 31 42 28.8 44.6 31.2 47 31.1z" fill="#a9bcff" />
    </svg>
  )
}
