import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, describe, expect, it } from 'vitest'

import { RELEASES } from './releases'
import { WhatsNewCard } from './WhatsNewCard'
import { compareVersions, latestVersion, SEEN_KEY, unseenReleases } from './whatsNew'

describe('Quoi de neuf', () => {
  afterEach(() => {
    cleanup()
    localStorage.clear()
  })

  it('compare les versions chiffre par chiffre', () => {
    expect(compareVersions('1.104.10', '1.104.9')).toBe(1)
    expect(compareVersions('1.105.0', '1.105.0')).toBe(0)
    expect(compareVersions('1.99.0', '1.100.0')).toBe(-1)
  })

  it('les versions sont rangées de la plus récente à la plus ancienne, sans doublon', () => {
    const versions = RELEASES.map(release => release.version)
    expect(new Set(versions).size).toBe(versions.length)
    expect([...versions].sort((a, b) => compareVersions(b, a))).toEqual(versions)
    expect(latestVersion(RELEASES)).toBe(versions[0])
  })

  it('rien à la première visite, puis seulement les nouveautés', () => {
    expect(unseenReleases(RELEASES, null)).toEqual([])
    expect(unseenReleases(RELEASES, RELEASES[1].version)).toEqual([RELEASES[0]])
  })

  it('la carte note la version et se range', () => {
    render(<WhatsNewCard />)
    expect(screen.queryByText('Quoi de neuf')).toBeNull()
    expect(localStorage.getItem(SEEN_KEY)).toBe(RELEASES[0].version)
    cleanup()

    localStorage.setItem(SEEN_KEY, RELEASES[2].version)
    render(<WhatsNewCard />)
    expect(screen.getByText('2 nouveautés depuis ta dernière visite')).toBeTruthy()
    fireEvent.click(screen.getByRole('button', { name: 'Fermer « Quoi de neuf »' }))
    expect(screen.queryByText('2 nouveautés depuis ta dernière visite')).toBeNull()
    expect(localStorage.getItem(SEEN_KEY)).toBe(RELEASES[0].version)
  })
})
