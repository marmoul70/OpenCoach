/**
 * Données et actions de la page d'une séance : la séance, ses consignes,
 * la sortie associée (ou à associer), le débrief et les séances voisines.
 */

import { useCallback, useEffect, useState } from 'react'

import { fetchActivityDetail, type ActivityDetailResponse } from '../../../core/activities'
import { TRAINING_SESSION_UPDATED_EVENT } from '../../../core/events'
import {
  fetchTrainingEquipmentProposal,
  fetchTrainingSession,
  reopenTrainingSession,
  fetchTrainingSessionActivityCandidates,
  fetchTrainingSessionDebrief,
  fetchTrainingSessions,
  updateTrainingSessionStatus,
  validateTrainingSession,
  type SessionExecutionDebrief,
  type TrainingActivityCandidate,
  type TrainingEquipmentProposal,
} from '../../../core/training/api'
import { fetchSessionGuidance, type SessionGuidance } from '../sessionGuidanceApi'
import { formatLocalDate } from '../trainingWeekCalendar'
import type { TrainingSession } from '../types'
import { isRemembered, useRemembered } from '../../../core/cache/remembered'


const NEIGHBOUR_DAYS = 14


function shiftDate(value: string, days: number): string {
  const date = new Date(`${value}T12:00:00`)
  date.setDate(date.getDate() + days)
  return formatLocalDate(date)
}


function message(reason: unknown, fallback: string): string {
  return reason instanceof Error ? reason.message : fallback
}


/** Prévient le plan et les autres écrans ; cette page se recharge aussi. */
function notifyChange() {
  window.dispatchEvent(new Event(TRAINING_SESSION_UPDATED_EVENT))
  window.dispatchEvent(new Event('opencoach:training-changed'))
}


export function useSessionPage(sessionId: string) {
  const [session, setSession] = useRemembered<TrainingSession | null>(`session:${sessionId}`, null)
  const [error, setError] = useState<string | null>(null)

  const load = useCallback(async () => {
    try {
      setSession(await fetchTrainingSession(sessionId))
      setError(null)
    } catch (reason) {
      setError(message(reason, 'Impossible de charger la séance.'))
    }
  }, [sessionId, setSession])

  useEffect(() => {
    void load()
    const refresh = () => { void load() }
    window.addEventListener(TRAINING_SESSION_UPDATED_EVENT, refresh)
    return () => window.removeEventListener(TRAINING_SESSION_UPDATED_EVENT, refresh)
  }, [load])

  const date = session?.date
  const status = session?.status
  const type = session?.type
  const title = session?.title
  const description = session?.description

  // --- Séances voisines (hors repos) ---------------------------------
  const [neighbours, setNeighbours] = useRemembered<TrainingSession[]>(`session-neighbours:${sessionId}`, [])
  useEffect(() => {
    if (!date) return
    let active = true
    fetchTrainingSessions(shiftDate(date, -NEIGHBOUR_DAYS), shiftDate(date, NEIGHBOUR_DAYS))
      .then(items => {
        if (active) setNeighbours(items.filter(item => item.type !== 'rest' || item.id === sessionId))
      })
      .catch(() => { if (active) setNeighbours([]) })
    return () => { active = false }
  }, [date, sessionId, setNeighbours])
  const position = neighbours.findIndex(item => item.id === sessionId)

  // --- Consignes ------------------------------------------------------
  const [guidance, setGuidance] = useRemembered<SessionGuidance | null>(`session-guidance:${sessionId}`, null)
  const [pendingGuidance, setLoadingGuidance] = useState(true)
  const loadingGuidance = pendingGuidance && !isRemembered(`session-guidance:${sessionId}`)
  const [guidanceError, setGuidanceError] = useState<string | null>(null)
  useEffect(() => {
    if (title === undefined) return
    let active = true
    setGuidanceError(null)
    fetchSessionGuidance(sessionId)
      .then(result => { if (active) setGuidance(result) })
      .catch(reason => {
        if (!active) return
        setGuidance(null)
        setGuidanceError(message(reason, 'Impossible de charger les consignes.'))
      })
      .finally(() => { if (active) setLoadingGuidance(false) })
    return () => { active = false }
    // Séance changée : même identifiant, nouvelles consignes.
  }, [sessionId, title, description, setGuidance])

  // --- Débrief --------------------------------------------------------
  const [debrief, setDebrief] = useRemembered<SessionExecutionDebrief | null>(`session-debrief:${sessionId}`, null)
  const [pendingDebrief, setLoadingDebrief] = useState(true)
  const loadingDebrief = pendingDebrief && !isRemembered(`session-debrief:${sessionId}`)
  useEffect(() => {
    if (status !== 'completed' || type === 'supplementary') {
      setDebrief(null)
      setLoadingDebrief(false)
      return
    }
    let active = true
    setLoadingDebrief(true)
    fetchTrainingSessionDebrief(sessionId)
      .then(result => { if (active) setDebrief(result) })
      .catch(() => { if (active) setDebrief(null) })
      .finally(() => { if (active) setLoadingDebrief(false) })
    return () => { active = false }
  }, [sessionId, status, type, setDebrief])

  // --- Sorties du jour ------------------------------------------------
  const [activities, setActivities] = useRemembered<TrainingActivityCandidate[]>(`session-activities:${sessionId}`, [])
  const [pendingActivities, setLoadingActivities] = useState(true)
  const loadingActivities = pendingActivities && !isRemembered(`session-activities:${sessionId}`)
  const [activityError, setActivityError] = useState<string | null>(null)
  useEffect(() => {
    if (!type) return
    if (type === 'rest') {
      setActivities([])
      setLoadingActivities(false)
      return
    }
    let active = true
    setActivityError(null)
    fetchTrainingSessionActivityCandidates(sessionId)
      .then(result => { if (active) setActivities(result) })
      .catch(reason => { if (active) setActivityError(message(reason, 'Impossible de rechercher les activités.')) })
      .finally(() => { if (active) setLoadingActivities(false) })
    return () => { active = false }
  }, [sessionId, type, date, setActivities])

  // --- Sortie réalisée : chiffres, courbes, ressenti ------------------
  const linked = session?.activityId
    ? activities.find(activity => activity.id === session.activityId) ?? null
    : null
  const provider = linked?.provider
  const providerActivityId = linked?.providerActivityId
  const [activityDetail, setActivityDetail] = useState<ActivityDetailResponse | null>(null)
  useEffect(() => {
    setActivityDetail(null)
    if (!provider || !providerActivityId) return
    let active = true
    fetchActivityDetail(provider, providerActivityId)
      .then(result => { if (active) setActivityDetail(result) })
      .catch(() => { /* la page garde la séance et le lien vers la sortie */ })
    return () => { active = false }
  }, [provider, providerActivityId])

  // --- Choix d'une sortie et de la paire ------------------------------
  const [selectedActivityId, setSelectedActivityId] = useState<string | null>(null)
  const [equipmentProposal, setEquipmentProposal] = useState<TrainingEquipmentProposal | null>(null)
  const [loadingEquipment, setLoadingEquipment] = useState(false)
  const [equipmentError, setEquipmentError] = useState<string | null>(null)
  const [selectedShoeId, setSelectedShoeId] = useState<string | null>(null)
  const [validating, setValidating] = useState(false)
  const [validationError, setValidationError] = useState<string | null>(null)

  useEffect(() => {
    setEquipmentProposal(null)
    setEquipmentError(null)
    setSelectedShoeId(null)
    if (!selectedActivityId || status === 'completed') {
      setLoadingEquipment(false)
      return
    }
    let active = true
    setLoadingEquipment(true)
    fetchTrainingEquipmentProposal(sessionId, selectedActivityId)
      .then(proposal => {
        if (!active) return
        setEquipmentProposal(proposal)
        setSelectedShoeId(proposal.selectedShoeId ?? null)
      })
      .catch(reason => { if (active) setEquipmentError(message(reason, 'Impossible de déterminer la paire de chaussures.')) })
      .finally(() => { if (active) setLoadingEquipment(false) })
    return () => { active = false }
  }, [selectedActivityId, sessionId, status])

  function selectActivity(activityId: string) {
    setValidationError(null)
    setSelectedActivityId(current => (current === activityId ? null : activityId))
  }

  /** Associe la sortie choisie ; vrai si la séance est analysée. */
  async function validate(): Promise<boolean> {
    if (!selectedActivityId) {
      setValidationError('Sélectionne une activité réalisée.')
      return false
    }
    if (loadingEquipment) {
      setValidationError('Sélection du matériel en cours.')
      return false
    }
    setValidationError(null)
    setValidating(true)
    try {
      const result = await validateTrainingSession(sessionId, selectedActivityId, selectedShoeId)
      setSession(result.session)
      setDebrief(result.analysis)
      notifyChange()
      return true
    } catch (reason) {
      // Réponse perdue en route (réseau mobile) puis demande renvoyée : le
      // serveur répond « déjà validée ». On relit la séance plutôt que
      // d'afficher un échec.
      const current = await fetchTrainingSession(sessionId).catch(() => null)
      if (current?.status === 'completed' && current.activityId) {
        setSession(current)
        notifyChange()
        return true
      }
      setValidationError(message(reason, 'Impossible de valider la séance.'))
      return false
    } finally {
      setValidating(false)
    }
  }

  async function skip() {
    setSession(await updateTrainingSessionStatus(sessionId, 'skipped'))
    notifyChange()
  }

  /** Faite sans sortie enregistrée (renforcement guidé). */
  async function complete() {
    setSession(await updateTrainingSessionStatus(sessionId, 'completed'))
    notifyChange()
  }

  /** Retire la sortie associée : la séance redevient à régler, on en choisit une autre. */
  async function reopen() {
    setSession(await reopenTrainingSession(sessionId))
    setDebrief(null)
    setSelectedActivityId(null)
    notifyChange()
  }

  async function swapped() {
    await load()
    notifyChange()
  }

  return {
    session,
    error,
    previous: position > 0 ? neighbours[position - 1] : null,
    next: position >= 0 ? neighbours[position + 1] ?? null : null,
    guidance,
    loadingGuidance,
    guidanceError,
    debrief,
    loadingDebrief,
    activities,
    loadingActivities,
    activityError,
    linked,
    activityDetail,
    selectedActivityId: session?.activityId ?? selectedActivityId,
    selectActivity,
    equipmentProposal,
    loadingEquipment,
    equipmentError,
    selectedShoeId,
    setSelectedShoeId,
    validating,
    validationError,
    validate,
    reopen,
    skip,
    complete,
    swapped,
  }
}
