/**
 * Charge de quoi poser les badges du jour : séances d'aujourd'hui, sorties
 * arrivées depuis la dernière visite d'Activités, vigilance météo, ressenti
 * du jour pas encore noté (relu dès qu'il est enregistré). Relu au
 * retour sur l'application et toutes les 10 minutes ; chaque source peut
 * manquer sans gêner les autres.
 */

import { useCallback, useEffect, useState } from 'react'

import type { Page } from '../../app/routes'
import { fetchActivities } from '../../core/activities'
import { CHECKIN_SAVED_EVENT, CHECKIN_SYNCED_EVENT, fetchTodayCheckIn, pendingCheckIn } from '../../core/checkin'
import { TRAINING_SESSION_UPDATED_EVENT } from '../../core/events'
import { useWeatherPlace } from '../../modules/weather/weatherPlace'
import { fetchTrainingSessions } from '../../core/training/api'
import { getWeatherAlerts, type WeatherAlert } from '../../modules/weather/alerts'
import { getWeather } from '../../modules/weather/api'

import { fetchUnreadReminders, REMINDERS_CHANGED_EVENT } from '../../modules/reminders/remindersApi'

import { checkinBadge, localDay, newActivitiesBadge, remindersBadge, todaySessionBadge, weatherBadge } from './liveBadges'
import type { MenuBadges } from './useMenuBadges'

const SEEN_KEY = 'opencoach.activities.seenAt'
const REFRESH_MS = 10 * 60 * 1000
const WEATHER_MS = 30 * 60 * 1000

function readSeen(): string | null {
  try {
    return window.localStorage.getItem(SEEN_KEY)
  } catch {
    return null
  }
}

function writeSeen(value: string) {
  try {
    window.localStorage.setItem(SEEN_KEY, value)
  } catch {
    // Stockage indisponible : pas de badge des nouvelles sorties.
  }
}

// Météo gardée 30 min : la page Météo et le widget ont leurs propres lectures.
let weatherCache: { key: string, at: number, alerts: WeatherAlert[] } | null = null

async function weatherAlerts(latitude: number, longitude: number): Promise<WeatherAlert[]> {
  const key = `${latitude},${longitude}`
  if (weatherCache && weatherCache.key === key && Date.now() - weatherCache.at < WEATHER_MS) return weatherCache.alerts
  const alerts = getWeatherAlerts(await getWeather({ name: '', latitude, longitude }))
  weatherCache = { key, at: Date.now(), alerts }
  return alerts
}

export function useLiveBadges(activePage: Page): MenuBadges {
  const location = useWeatherPlace()
  const [badges, setBadges] = useState<MenuBadges>({})
  const onActivities = activePage === 'activities'

  const refresh = useCallback(() => {
    const now = new Date()
    const today = localDay(now)
    const set = (page: Page, badge: MenuBadges[Page]) => setBadges(current => ({ ...current, [page]: badge }))

    fetchTrainingSessions(today, today).then(sessions => set('training', todaySessionBadge(sessions, today)), () => undefined)

    const seen = readSeen()
    if (!seen) {
      // Première fois : on part d'aujourd'hui, sans badge pour l'historique.
      writeSeen(now.toISOString())
    } else if (!onActivities) {
      const since = new Date(Date.parse(seen) - 24 * 60 * 60 * 1000)
      fetchActivities(localDay(since)).then(activities => set('activities', newActivitiesBadge(activities, readSeen())), () => undefined)
    }

    if (location.latitude != null && location.longitude != null) {
      weatherAlerts(location.latitude, location.longitude).then(alerts => set('weather', weatherBadge(alerts, new Date())), () => undefined)
    }
  }, [location.latitude, location.longitude, onActivities])

  // Sur la page Activités, tout est vu : le badge disparaît, et en partant aussi.
  useEffect(() => {
    if (!onActivities) return
    writeSeen(new Date().toISOString())
    setBadges(current => ({ ...current, activities: undefined }))
    return () => writeSeen(new Date().toISOString())
  }, [onActivities])

  // Ressenti : relu au changement de page, au retour sur l'app et dès qu'il est enregistré.
  useEffect(() => {
    const check = () => {
      fetchTodayCheckIn()
        .then(state => setBadges(current => ({ ...current, feeling: checkinBadge(state != null || pendingCheckIn() != null) })), () => undefined)
    }
    check()
    window.addEventListener(CHECKIN_SAVED_EVENT, check)
    // Ressenti noté hors ligne puis envoyé au retour du réseau : la bulle s'éteint aussi.
    window.addEventListener(CHECKIN_SYNCED_EVENT, check)
    const onVisible = () => { if (document.visibilityState === 'visible') check() }
    document.addEventListener('visibilitychange', onVisible)
    return () => {
      window.removeEventListener(CHECKIN_SAVED_EVENT, check)
      window.removeEventListener(CHECKIN_SYNCED_EVENT, check)
      document.removeEventListener('visibilitychange', onVisible)
    }
  }, [activePage])

  // Rappels : sur la page Rappels, tout est vu (elle les marque lus) ; ailleurs, relus au changement de page et au retour sur l'app.
  useEffect(() => {
    if (activePage === 'reminders') {
      setBadges(current => ({ ...current, reminders: undefined }))
      return
    }
    const load = () => {
      fetchUnreadReminders().then(count => setBadges(current => ({ ...current, reminders: remindersBadge(count) })), () => undefined)
    }
    load()
    window.addEventListener(REMINDERS_CHANGED_EVENT, load)
    const onVisible = () => { if (document.visibilityState === 'visible') load() }
    document.addEventListener('visibilitychange', onVisible)
    return () => {
      window.removeEventListener(REMINDERS_CHANGED_EVENT, load)
      document.removeEventListener('visibilitychange', onVisible)
    }
  }, [activePage])

  // Séance faite, déplacée ou annulée : le badge du Plan suit tout de suite, et à chaque changement de page.
  useEffect(() => {
    const load = () => {
      const today = localDay(new Date())
      fetchTrainingSessions(today, today)
        .then(sessions => setBadges(current => ({ ...current, training: todaySessionBadge(sessions, today) })), () => undefined)
    }
    load()
    window.addEventListener(TRAINING_SESSION_UPDATED_EVENT, load)
    return () => window.removeEventListener(TRAINING_SESSION_UPDATED_EVENT, load)
  }, [activePage])

  useEffect(() => {
    refresh()
    const timer = window.setInterval(refresh, REFRESH_MS)
    const onVisible = () => { if (document.visibilityState === 'visible') refresh() }
    document.addEventListener('visibilitychange', onVisible)
    return () => {
      window.clearInterval(timer)
      document.removeEventListener('visibilitychange', onVisible)
    }
  }, [refresh])

  return badges
}
