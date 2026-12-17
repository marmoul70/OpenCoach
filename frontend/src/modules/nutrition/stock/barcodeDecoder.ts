/**
 * Lecture d'un code-barres d'emballage (EAN-13, EAN-8, UPC) dans une image.
 * Chargé seulement à l'ouverture du lecteur ; tout se passe sur l'appareil.
 */

import { BarcodeFormat, BinaryBitmap, DecodeHintType, GlobalHistogramBinarizer, HybridBinarizer, MultiFormatOneDReader, RGBLuminanceSource } from '@zxing/library'

const HINTS = new Map<DecodeHintType, unknown>([
  [DecodeHintType.POSSIBLE_FORMATS, [BarcodeFormat.EAN_13, BarcodeFormat.EAN_8, BarcodeFormat.UPC_A, BarcodeFormat.UPC_E]],
  [DecodeHintType.TRY_HARDER, true],
])

export interface Pixels {
  data: Uint8ClampedArray
  width: number
  height: number
}

function luminance({ data, width, height }: Pixels): Uint8ClampedArray {
  const result = new Uint8ClampedArray(width * height)
  for (let index = 0; index < result.length; index += 1) {
    const at = index * 4
    result[index] = (data[at] * 77 + data[at + 1] * 151 + data[at + 2] * 28) >> 8
  }
  return result
}

/** Image tournée d'un quart de tour : code photographié debout. */
function quarterTurn(source: Uint8ClampedArray, width: number, height: number): Uint8ClampedArray {
  const result = new Uint8ClampedArray(source.length)
  for (let y = 0; y < height; y += 1) {
    for (let x = 0; x < width; x += 1) result[x * height + (height - 1 - y)] = source[y * width + x]
  }
  return result
}

function read(pixels: Uint8ClampedArray, width: number, height: number): string | null {
  const reader = new MultiFormatOneDReader(HINTS)
  const source = new RGBLuminanceSource(pixels, width, height)
  for (const binarizer of [new HybridBinarizer(source), new GlobalHistogramBinarizer(source)]) {
    try {
      return reader.decode(new BinaryBitmap(binarizer), HINTS).getText()
    } catch {
      // Rien de lisible : essai suivant.
    }
  }
  return null
}

export function decodeBarcode(image: Pixels): string | null {
  const grey = luminance(image)
  return read(grey, image.width, image.height)
    ?? read(quarterTurn(grey, image.width, image.height), image.height, image.width)
}
