/** Conteneur commun de la page du coach. */

import type { ReactNode } from 'react'

export function PageContainer({ children }: { children: ReactNode }) {
  return (
    <main className="oc-page-shell">
      {children}
    </main>
  )
}
