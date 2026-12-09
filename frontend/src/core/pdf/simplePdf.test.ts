import { describe, expect, it } from 'vitest'

import { buildPdf, toWinAnsi } from './simplePdf'

function latin1(bytes: Uint8Array): string {
  return Array.from(bytes, byte => String.fromCharCode(byte)).join('')
}

describe('simplePdf', () => {
  it('produit un PDF valide (table xref juste) sur plusieurs pages', () => {
    const blocks = [
      { kind: 'title' as const, text: 'Trail des Maquisards' },
      ...Array.from({ length: 80 }, (_, index) => ({
        kind: 'row' as const, left: `Ravito ${index}`, middle: 'km 4', right: '0 h 40 · 8 h 10',
        detail: 'Pars avec 0,7 L d’eau et 2 gels (parenthèses) — « ok ».',
      })),
    ]
    const text = latin1(buildPdf(blocks))
    expect(text.startsWith('%PDF-1.4')).toBe(true)
    const xref = Number(text.match(/startxref\n(\d+)/)?.[1])
    expect(text.slice(xref, xref + 4)).toBe('xref')
    const offsets = [...text.slice(xref).matchAll(/^(\d{10}) 00000 n $/gm)].map(match => Number(match[1]))
    offsets.forEach((offset, index) => expect(text.slice(offset).startsWith(`${index + 1} 0 obj`)).toBe(true))
    expect(Number(text.match(/\/Count (\d+)/)?.[1])).toBeGreaterThan(1)
    expect(text).toContain('\\(parenth')
  })

  it('encode les caractères français en WinAnsi', () => {
    expect(toWinAnsi('Été → 7 h 30 ’')).toBe('Été -> 7 h 30 \x92')
    expect(toWinAnsi('≈ ✓')).toBe('~ ?')
  })
})
