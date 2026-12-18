/** Page Budget : achats datés, courbe cumulée, comparaison à la même date, inscriptions. Règles pures. */

import type { Budget, BudgetEntry, BudgetItem } from '../../core/budget/budgetStore'

export interface PurchaseRow {
  key: string
  item: BudgetItem
  entry: BudgetEntry
  /** Date d'achat, sinon date de la course ; nulle : sans date. */
  date: string | null
  year: number | null
  amount: number
}

export function isPriced(item: BudgetItem): boolean {
  return item.entries.some(entry => entry.amount_eur !== null)
}

/** Éléments sans tarif ; une course passée qu'on n'a pas courue ne compte pas. */
export function unpricedItems(budget: Budget): BudgetItem[] {
  return budget.items.filter(item => !isPriced(item) && !(item.kind === 'race' && !item.active))
}

/** Un achat par ligne (un produit racheté donne plusieurs lignes), du plus récent au plus ancien. */
export function purchaseRows(budget: Budget): PurchaseRow[] {
  return budget.items
    .flatMap(item => item.entries
      .filter(entry => entry.amount_eur !== null)
      .map(entry => ({
        key: `${item.kind}-${item.ref_id ?? 'libre'}-${entry.id}`,
        item,
        entry,
        date: entry.purchased_on ?? (item.kind === 'race' ? item.event_date : null),
        year: entry.year,
        amount: entry.amount_eur ?? 0,
      })))
    .sort((a, b) => (b.date ?? '').localeCompare(a.date ?? ''))
}

const MONTHS = ['janvier', 'février', 'mars', 'avril', 'mai', 'juin', 'juillet', 'août', 'septembre', 'octobre', 'novembre', 'décembre']

export interface MonthGroup {
  key: string
  label: string
  total: number
  rows: PurchaseRow[]
}

/** Achats d'une année rangés par mois, le plus récent d'abord ; les achats sans date à la fin. */
export function monthGroups(rows: PurchaseRow[], year: number): MonthGroup[] {
  const groups = new Map<string, MonthGroup>()
  for (const row of rows.filter(row => row.year === year)) {
    const key = row.date ? row.date.slice(0, 7) : 'sans-date'
    const label = row.date ? `${MONTHS[Number(row.date.slice(5, 7)) - 1]} ${row.date.slice(0, 4)}` : 'Sans date d’achat'
    const group = groups.get(key) ?? { key, label: label.charAt(0).toUpperCase() + label.slice(1), total: 0, rows: [] }
    group.total += row.amount
    group.rows.push(row)
    groups.set(key, group)
  }
  return [...groups.values()].sort((a, b) => (a.key === 'sans-date' ? 1 : b.key === 'sans-date' ? -1 : b.key.localeCompare(a.key)))
}

/** Total cumulé à la fin de chaque mois (12 valeurs) ; les achats sans date sont ignorés. */
export function cumulative(rows: PurchaseRow[], year: number): number[] {
  const months = new Array(12).fill(0)
  for (const row of rows) {
    if (row.year !== year || !row.date || Number(row.date.slice(0, 4)) !== year) continue
    months[Number(row.date.slice(5, 7)) - 1] += row.amount
  }
  let total = 0
  return months.map(value => (total += value))
}

/** Dépensé dans l'année jusqu'au même jour (« MM-JJ » compris). */
export function totalUntil(rows: PurchaseRow[], year: number, monthDay: string): number {
  return rows
    .filter(row => row.year === year && row.date && Number(row.date.slice(0, 4)) === year && row.date.slice(5) <= monthDay)
    .reduce((total, row) => total + row.amount, 0)
}

/** Comparaison avec l'année d'avant : à la même date pour l'année en cours, sur l'année entière sinon. */
export function comparison(budget: Budget, rows: PurchaseRow[], year: number, today: string): { previous: number, percent: number | null, sameDate: boolean } | null {
  const current = budget.years.find(item => item.year === year)?.total_eur ?? 0
  const before = budget.years.find(item => item.year === year - 1)?.total_eur ?? 0
  const thisYear = Number(today.slice(0, 4))
  if (year === thisYear) {
    const monthDay = today.slice(5)
    const previous = totalUntil(rows, year - 1, monthDay)
    const now = totalUntil(rows, year, monthDay)
    if (previous <= 0) return null
    return { previous, percent: Math.round((now / previous - 1) * 100), sameDate: true }
  }
  if (before <= 0 || year > thisYear) return null
  return { previous: before, percent: Math.round((current / before - 1) * 100), sameDate: false }
}

/** Années proposées : celles où il y a eu des dépenses (les 5 dernières), et l'année en cours. */
export function yearChoices(budget: Budget, thisYear: number): number[] {
  const years = new Set(budget.years.filter(item => item.total_eur > 0).map(item => item.year))
  years.add(thisYear)
  return [...years].sort((a, b) => a - b).slice(-5)
}

/** Courses à venir, payées ou non, de la plus proche à la plus lointaine. */
export function upcomingRaces(budget: Budget, today: string): BudgetItem[] {
  return budget.items
    .filter(item => item.kind === 'race' && item.active && !item.deleted && item.event_date !== null && item.event_date >= today)
    .sort((a, b) => (a.event_date ?? '').localeCompare(b.event_date ?? ''))
}

/** Chaussures dont on connaît le prix au kilomètre, la moins chère d'abord. */
export function shoesPerKm(budget: Budget): BudgetItem[] {
  return budget.items
    .filter(item => item.kind === 'shoe' && item.cost_per_km !== null && !item.deleted)
    .sort((a, b) => (a.cost_per_km ?? 0) - (b.cost_per_km ?? 0))
}

/** Part de chaque catégorie dans l'année, la plus grosse d'abord. */
export function categoryShares(budget: Budget, year: number): { key: string, label: string, amount: number, percent: number }[] {
  const entry = budget.years.find(item => item.year === year)
  if (!entry || entry.total_eur <= 0) return []
  return budget.categories
    .map(category => ({ ...category, amount: entry.categories[category.key] ?? 0 }))
    .filter(category => category.amount > 0)
    .sort((a, b) => b.amount - a.amount)
    .map(category => ({ ...category, percent: Math.round(category.amount / entry.total_eur * 100) }))
}
