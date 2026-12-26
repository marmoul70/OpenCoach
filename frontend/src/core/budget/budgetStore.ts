/**
 * Budget sportif : dépenses de tous les éléments (matériel, courses,
 * nutrition), partagées entre la page Budget et les étiquettes de tarif.
 */

import { useEffect, useSyncExternalStore } from 'react'

import { loadAthleteProfile } from '../profile'

export type BudgetKind = 'shoe' | 'bike' | 'watch' | 'gear' | 'race' | 'nutrition' | 'other'

export interface BudgetEntry {
  id: string
  amount_eur: number | null
  purchased_on: string | null
  year: number | null
  expires_on: string | null
  finished: boolean
  notes: string | null
  /** Nutrition : portions achetées et restantes (nul : non compté). */
  servings?: number | null
  servings_left?: number | null
}

export interface BudgetItem {
  kind: BudgetKind
  ref_id: string | null
  category: string
  name: string
  detail: string | null
  active: boolean
  deleted: boolean
  event_date: string | null
  total_eur: number
  cost_per_km: number | null
  pack_servings?: number | null
  entries: BudgetEntry[]
}

export interface BudgetYear {
  year: number
  total_eur: number
  monthly_eur: number
  categories: Record<string, number>
}

export interface ExpiringProduct {
  entry_id: string
  ref_id: string
  name: string
  expires_on: string
  days_left: number
  status: 'soon' | 'expired'
}

export interface Budget {
  categories: { key: string, label: string }[]
  items: BudgetItem[]
  years: BudgetYear[]
  total_eur: number
  undated_eur: number
  expiring: ExpiringProduct[]
}

export interface EntryFields {
  amount_eur: number | null
  purchased_on: string | null
  expires_on?: string | null
  notes?: string | null
  finished?: boolean
  servings?: number | null
  label?: string | null
}

export interface NewBudgetItem {
  name: string
  brand?: string | null
  category?: string | null
  carbohydrates_g?: number | null
  load_kg?: number | null
  band_level?: string | null
}

export interface EntryCreate extends EntryFields {
  kind: BudgetKind
  ref_id?: string | null
  new_item?: NewBudgetItem
}

/** Panneau ouvert : nouvelle dépense, ou détail d'un élément. */
export type BudgetPanelTarget =
  | { mode: 'new' }
  | { mode: 'item', kind: BudgetKind, refId: string }
  | { mode: 'free', entryId: string }

interface State {
  budget: Budget | null
  error: string | null
  panel: BudgetPanelTarget | null
}

const REFRESH_AFTER_MS = 5000

let state: State = { budget: null, error: null, panel: null }
let loadedAt = 0
let loading: Promise<void> | null = null
const listeners = new Set<() => void>()

function update(changes: Partial<State>) {
  state = { ...state, ...changes }
  listeners.forEach(listener => listener())
}

function subscribe(listener: () => void) {
  listeners.add(listener)
  return () => { listeners.delete(listener) }
}

async function request(path: string, method = 'GET', body?: unknown): Promise<Response> {
  const response = await fetch(`/api/budget${path}`, {
    method,
    ...(body === undefined ? {} : { headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) }),
  })
  if (!response.ok) {
    const payload = await response.json().catch(() => null) as { detail?: unknown } | null
    throw new Error(typeof payload?.detail === 'string' ? payload.detail : 'Vérifie les valeurs saisies.')
  }
  return response
}

export function refreshBudget(): Promise<void> {
  loading ??= request('')
    .then(async response => {
      const budget = await response.json() as Budget
      loadedAt = Date.now()
      update({ budget, error: null })
    })
    .catch(() => { update({ error: 'Budget indisponible pour le moment.' }) })
    .finally(() => { loading = null })
  return loading
}

/** Relit après une écriture, même si une lecture plus ancienne est en cours. */
async function reload() {
  if (loading) await loading
  await refreshBudget()
}

export function useBudget(): State {
  useEffect(() => {
    if (Date.now() - loadedAt > REFRESH_AFTER_MS) void refreshBudget()
  }, [])
  return useSyncExternalStore(subscribe, () => state)
}

export function openBudgetPanel(target: BudgetPanelTarget) {
  update({ panel: target })
}

export function closeBudgetPanel() {
  update({ panel: null })
}

export async function createBudgetEntry(entry: EntryCreate): Promise<void> {
  await request('/entries', 'POST', entry)
  // Chaussures, vélos et montres vivent dans le profil : le relire, sinon
  // un prochain enregistrement du profil effacerait le nouvel élément.
  if (entry.new_item && ['shoe', 'bike', 'watch'].includes(entry.kind)) await loadAthleteProfile()
  await reload()
}

export async function updateBudgetEntry(id: string, fields: EntryFields): Promise<void> {
  await request(`/entries/${id}`, 'PUT', fields)
  await reload()
}

export async function deleteBudgetEntry(id: string): Promise<void> {
  await request(`/entries/${id}`, 'DELETE')
  await reload()
}

export function findBudgetItem(budget: Budget | null, kind: BudgetKind, refId: string): BudgetItem | undefined {
  return budget?.items.find(item => item.kind === kind && item.ref_id === refId)
}

export function formatEuros(value: number): string {
  return value.toLocaleString('fr-FR', {
    style: 'currency',
    currency: 'EUR',
    minimumFractionDigits: Number.isInteger(value) ? 0 : 2,
  })
}

export function formatDay(value: string): string {
  return new Intl.DateTimeFormat('fr-FR', { day: 'numeric', month: 'long', year: 'numeric' })
    .format(new Date(`${value}T12:00:00`))
    .replace(/^1 /, '1er ')
}

/** Date du jour sur l'appareil, au format des champs date. */
export function localToday(): string {
  const now = new Date()
  return [now.getFullYear(), String(now.getMonth() + 1).padStart(2, '0'), String(now.getDate()).padStart(2, '0')].join('-')
}
