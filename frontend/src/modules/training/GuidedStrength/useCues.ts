/** Écran gardé allumé, bips et vibrations du mode guidé. */

import { useCallback, useEffect, useRef, useState } from 'react'


const SOUND_KEY = 'opencoach.guided-strength.sound'

function soundWanted(): boolean {
  try {
    return window.localStorage.getItem(SOUND_KEY) !== '0'
  } catch {
    return true
  }
}

export function useCues() {
  const [sound, setSound] = useState(soundWanted)
  const audio = useRef<AudioContext | null>(null)

  useEffect(() => () => { void audio.current?.close().catch(() => undefined) }, [])

  /** À appeler depuis un appui : iOS n'autorise le son qu'à ce moment-là. */
  const unlock = useCallback(() => {
    try {
      audio.current ??= new AudioContext()
      if (audio.current.state !== 'running') void audio.current.resume().catch(() => undefined)
    } catch {
      // Pas de son sur ce navigateur.
    }
  }, [])

  const cue = useCallback((kind: 'tick' | 'end') => {
    if (kind === 'end') navigator.vibrate?.([200, 100, 200])
    const context = audio.current
    if (!sound || context?.state !== 'running') return
    const oscillator = context.createOscillator()
    const gain = context.createGain()
    const length = kind === 'end' ? 0.5 : 0.12
    oscillator.frequency.value = kind === 'end' ? 880 : 620
    gain.gain.setValueAtTime(0.3, context.currentTime)
    gain.gain.exponentialRampToValueAtTime(0.001, context.currentTime + length)
    oscillator.connect(gain).connect(context.destination)
    oscillator.start()
    oscillator.stop(context.currentTime + length)
  }, [sound])

  const toggleSound = useCallback(() => {
    setSound(current => {
      try {
        window.localStorage.setItem(SOUND_KEY, current ? '0' : '1')
      } catch {
        // Choix gardé pour cette fois seulement.
      }
      return !current
    })
  }, [])

  return { sound, toggleSound, unlock, cue }
}

/** Le système relâche l'écran en arrière-plan : on le redemande au retour. */
export function useScreenAwake() {
  useEffect(() => {
    let lock: WakeLockSentinel | null = null
    let active = true
    async function request() {
      if (document.visibilityState !== 'visible') return
      try {
        const next = await navigator.wakeLock?.request('screen') ?? null
        if (active) lock = next
        else void next?.release()
      } catch {
        // Refusé (batterie faible, navigateur ancien) : sans gravité.
      }
    }
    const onVisible = () => { void request() }
    void request()
    document.addEventListener('visibilitychange', onVisible)
    return () => {
      active = false
      document.removeEventListener('visibilitychange', onVisible)
      void lock?.release().catch(() => undefined)
    }
  }, [])
}
