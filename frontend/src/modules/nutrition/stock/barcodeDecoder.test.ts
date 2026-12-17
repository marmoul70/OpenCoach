import { describe, expect, it } from 'vitest'

import { decodeBarcode, type Pixels } from './barcodeDecoder'

const L = ['0001101', '0011001', '0010011', '0111101', '0100011', '0110001', '0101111', '0111011', '0110111', '0001011']
const PARITY = ['LLLLLL', 'LLGLGG', 'LLGGLG', 'LLGGGL', 'LGLLGG', 'LGGLLG', 'LGGGLL', 'LGLGLG', 'LGLGGL', 'LGGLGL']
const invert = (bits: string) => [...bits].map(bit => (bit === '1' ? '0' : '1')).join('')
const reverse = (bits: string) => [...bits].reverse().join('')

function ean13(code: string): string {
  const digits = [...code].map(Number)
  const left = digits.slice(1, 7).map((digit, index) => (PARITY[digits[0]][index] === 'L' ? L[digit] : reverse(invert(L[digit])))).join('')
  const right = digits.slice(7).map(digit => invert(L[digit])).join('')
  return `101${left}01010${right}101`
}

/** Dessine le code, éventuellement debout, avec une marge blanche. */
function draw(code: string, { upright = false, dark = 40, light = 215 } = {}): Pixels {
  const bits = ean13(code)
  const module = 3
  const margin = 40
  const long = bits.length * module + margin * 2
  const short = 160
  const [width, height] = upright ? [short, long] : [long, short]
  const data = new Uint8ClampedArray(width * height * 4).fill(255)
  for (let y = 0; y < height; y += 1) {
    for (let x = 0; x < width; x += 1) {
      const along = (upright ? y : x) - margin
      const across = upright ? x : y
      const bar = along >= 0 && across > 20 && across < 140 && bits[Math.floor(along / module)] === '1'
      data.fill(bar ? dark : light, (y * width + x) * 4, (y * width + x) * 4 + 3)
    }
  }
  return { data, width, height }
}

describe('lecture d’un code-barres', () => {
  it('lit un code à plat, debout ou peu contrasté', () => {
    expect(decodeBarcode(draw('3601234567894'))).toBe('3601234567894')
    expect(decodeBarcode(draw('3601234567894', { upright: true }))).toBe('3601234567894')
    expect(decodeBarcode(draw('4006381333931', { dark: 90, light: 160 }))).toBe('4006381333931')
  })

  it('ne renvoie rien si la clé de contrôle est fausse ou sans code', () => {
    expect(decodeBarcode(draw('3601234567890'))).toBeNull()
    expect(decodeBarcode({ data: new Uint8ClampedArray(200 * 100 * 4).fill(200), width: 200, height: 100 })).toBeNull()
  })
})
