import { describe, expect, it } from 'vitest'

import { nothingToDo, welcomeSteps, type DeviceState } from './welcome'

const base: DeviceState = {
  installed: false, canPrompt: false, ios: false, android: false,
  notificationsSupported: true, notificationsOn: false, notificationsDenied: false,
}

describe('écran de bienvenue', () => {
  it('iPhone dans Safari : installer puis notifications', () => {
    expect(welcomeSteps({ ...base, ios: true, notificationsSupported: false })).toEqual(['install', 'notifications', 'ready'])
  })

  it('Android : installer et activer', () => {
    expect(welcomeSteps({ ...base, android: true, canPrompt: true })).toEqual(['install', 'notifications', 'ready'])
  })

  it('application installée, notifications à activer', () => {
    expect(welcomeSteps({ ...base, installed: true, android: true })).toEqual(['notifications', 'ready'])
  })

  it('PC sans installation possible : notifications seulement', () => {
    expect(welcomeSteps(base)).toEqual(['notifications', 'ready'])
  })

  it('tout est déjà en place : pas d’écran', () => {
    expect(nothingToDo({ ...base, installed: true, notificationsOn: true })).toBe(true)
    expect(nothingToDo({ ...base, notificationsSupported: false })).toBe(true)
  })
})
