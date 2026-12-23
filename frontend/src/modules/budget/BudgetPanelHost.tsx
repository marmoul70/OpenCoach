/**
 * Le panneau Budget n'est chargé qu'à sa première ouverture (étiquette de prix,
 * page Budget) : il ne pèse plus sur le premier affichage de l'application.
 */

import { lazy, Suspense, useState } from 'react'

import { useBudget } from '../../core/budget/budgetStore'

const BudgetPanel = lazy(() => import('./BudgetPanel').then(module => ({ default: module.BudgetPanel })))

export function BudgetPanelHost() {
  const { panel } = useBudget()
  const [used, setUsed] = useState(false)
  if (panel !== null && !used) setUsed(true)
  if (!used && panel === null) return null
  return (
    <Suspense fallback={null}>
      <BudgetPanel />
    </Suspense>
  )
}
