import { describe, expect, it } from 'vitest'
import { needsIosInstall } from './installHint'

const media = (matches: boolean) => () => ({ matches })
const nav = (userAgent: string, extra: Record<string, unknown> = {}) =>
  ({ userAgent, maxTouchPoints: 5, ...extra }) as unknown as Navigator

describe('needsIosInstall', () => {
  it('demande l’installation dans Safari sur iPhone', () => {
    expect(needsIosInstall(nav('Mozilla/5.0 (iPhone; CPU iPhone OS 18_0)'), media(false))).toBe(true)
  })
  it('se tait une fois installé ou hors iPhone', () => {
    expect(needsIosInstall(nav('Mozilla/5.0 (iPhone)', { standalone: true }), media(false))).toBe(false)
    expect(needsIosInstall(nav('Mozilla/5.0 (iPhone)'), media(true))).toBe(false)
    expect(needsIosInstall(nav('Mozilla/5.0 (Linux; Android 15)'), media(false))).toBe(false)
  })
})
