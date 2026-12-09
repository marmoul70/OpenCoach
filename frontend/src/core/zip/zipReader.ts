/**
 * Lecture d'une archive ZIP dans le navigateur, sans dépendance.
 *
 * Seul le répertoire central est lu d'abord ; chaque fichier est ensuite
 * extrait à la demande (``File.slice``), sans charger l'archive entière
 * en mémoire : une archive Strava peut peser plusieurs centaines de Mo.
 * Méthodes « stockée » (0) et « deflate » (8, via DecompressionStream).
 * ZIP64 pris en charge pour les grosses archives.
 */

export interface ZipEntry {
  name: string
  method: number
  compressedSize: number
  size: number
  localHeaderOffset: number
}

export class ZipError extends Error {}

const EOCD = 0x06054b50
const ZIP64_LOCATOR = 0x07064b50
const ZIP64_EOCD = 0x06064b50
const CENTRAL = 0x02014b50
const LOCAL = 0x04034b50
const MAX = 0xffffffff

export function readBlob(blob: Blob): Promise<ArrayBuffer> {
  if (typeof blob.arrayBuffer === 'function') return blob.arrayBuffer()
  // Repli (anciens moteurs, jsdom) : FileReader.
  return new Promise((resolve, reject) => {
    const reader = new FileReader()
    reader.onload = () => resolve(reader.result as ArrayBuffer)
    reader.onerror = () => reject(reader.error ?? new ZipError('Lecture du fichier impossible.'))
    reader.readAsArrayBuffer(blob)
  })
}

async function bytes(blob: Blob, start: number, end: number): Promise<DataView> {
  return new DataView(await readBlob(blob.slice(start, end)))
}

function u64(view: DataView, offset: number): number {
  return view.getUint32(offset, true) + view.getUint32(offset + 4, true) * 2 ** 32
}

export async function listZipEntries(file: Blob): Promise<ZipEntry[]> {
  const tailSize = Math.min(file.size, 65_557)
  const tail = await bytes(file, file.size - tailSize, file.size)
  let eocd = -1
  for (let index = tail.byteLength - 22; index >= 0; index -= 1) {
    if (tail.getUint32(index, true) === EOCD) { eocd = index; break }
  }
  if (eocd < 0) throw new ZipError('Ce fichier n’est pas une archive ZIP.')

  let count = tail.getUint16(eocd + 10, true)
  let directorySize = tail.getUint32(eocd + 12, true)
  let directoryOffset = tail.getUint32(eocd + 16, true)

  if (directoryOffset === MAX || count === 0xffff) {
    const locator = eocd - 20
    if (locator < 0 || tail.getUint32(locator, true) !== ZIP64_LOCATOR) {
      throw new ZipError('Archive ZIP64 incomplète.')
    }
    const recordOffset = u64(tail, locator + 8)
    const record = await bytes(file, recordOffset, recordOffset + 56)
    if (record.getUint32(0, true) !== ZIP64_EOCD) throw new ZipError('Archive ZIP64 illisible.')
    count = u64(record, 32)
    directorySize = u64(record, 40)
    directoryOffset = u64(record, 48)
  }

  const directory = await bytes(file, directoryOffset, directoryOffset + directorySize)
  const decoder = new TextDecoder()
  const entries: ZipEntry[] = []
  let position = 0
  for (let index = 0; index < count; index += 1) {
    if (directory.getUint32(position, true) !== CENTRAL) throw new ZipError('Répertoire ZIP illisible.')
    const method = directory.getUint16(position + 10, true)
    let compressedSize = directory.getUint32(position + 20, true)
    let size = directory.getUint32(position + 24, true)
    const nameLength = directory.getUint16(position + 28, true)
    const extraLength = directory.getUint16(position + 30, true)
    const commentLength = directory.getUint16(position + 32, true)
    let localHeaderOffset = directory.getUint32(position + 42, true)
    const name = decoder.decode(new Uint8Array(directory.buffer, directory.byteOffset + position + 46, nameLength))

    // Champ supplémentaire ZIP64 : tailles et position sur 8 octets.
    let extra = position + 46 + nameLength
    const extraEnd = extra + extraLength
    while (extra + 4 <= extraEnd) {
      const id = directory.getUint16(extra, true)
      const length = directory.getUint16(extra + 2, true)
      if (id === 0x0001) {
        let cursor = extra + 4
        if (size === MAX) { size = u64(directory, cursor); cursor += 8 }
        if (compressedSize === MAX) { compressedSize = u64(directory, cursor); cursor += 8 }
        if (localHeaderOffset === MAX) { localHeaderOffset = u64(directory, cursor) }
      }
      extra += 4 + length
    }

    entries.push({ name, method, compressedSize, size, localHeaderOffset })
    position += 46 + nameLength + extraLength + commentLength
  }
  return entries
}

export async function readZipEntry(file: Blob, entry: ZipEntry): Promise<Uint8Array> {
  const header = await bytes(file, entry.localHeaderOffset, entry.localHeaderOffset + 30)
  if (header.getUint32(0, true) !== LOCAL) throw new ZipError(`Fichier « ${entry.name} » illisible.`)
  const start = entry.localHeaderOffset + 30 + header.getUint16(26, true) + header.getUint16(28, true)
  const compressed = file.slice(start, start + entry.compressedSize)

  if (entry.method === 0) return new Uint8Array(await readBlob(compressed))
  if (entry.method !== 8) throw new ZipError(`Compression non prise en charge pour « ${entry.name} ».`)
  if (typeof DecompressionStream === 'undefined') {
    throw new ZipError('Ce navigateur ne sait pas décompresser les archives : mets-le à jour.')
  }
  const stream = compressed.stream().pipeThrough(new DecompressionStream('deflate-raw'))
  return new Uint8Array(await new Response(stream).arrayBuffer())
}
