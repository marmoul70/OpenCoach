/**
 * Générateur PDF minimal (texte seulement, A4, Helvetica), sans
 * dépendance : sert à partager une fiche quand l'impression du
 * navigateur n'est pas disponible (application installée sur iPhone).
 */

export type PdfBlock =
  | { kind: 'title', text: string }
  | { kind: 'subtitle', text: string, bold?: boolean }
  | { kind: 'heading', text: string }
  | { kind: 'text', text: string, muted?: boolean }
  | { kind: 'bullet', text: string }
  | { kind: 'row', left: string, middle?: string, right?: string, detail?: string }

const PAGE_WIDTH = 595
const PAGE_HEIGHT = 842
const MARGIN = 48
const CONTENT_WIDTH = PAGE_WIDTH - 2 * MARGIN

// Largeurs Helvetica (1/1000 em) des caractères 32 à 126.
const WIDTHS = [
  278, 278, 355, 556, 556, 889, 667, 191, 333, 333, 389, 584, 278, 333, 278, 278,
  556, 556, 556, 556, 556, 556, 556, 556, 556, 556, 278, 278, 584, 584, 584, 556,
  1015, 667, 667, 722, 722, 667, 611, 778, 722, 278, 500, 667, 556, 833, 722, 778,
  667, 778, 722, 667, 611, 722, 667, 944, 667, 667, 611, 278, 278, 278, 469, 556,
  333, 556, 556, 500, 556, 556, 278, 556, 556, 222, 222, 500, 222, 833, 556, 556,
  556, 556, 333, 500, 278, 556, 500, 722, 500, 500, 500, 334, 260, 334, 584,
]

// Caractères hors Latin-1 présents dans WinAnsiEncoding.
const WIN_ANSI: Record<string, number> = {
  '€': 0x80, '…': 0x85, '‘': 0x91, '’': 0x92, '“': 0x93, '”': 0x94, '•': 0x95,
  '–': 0x96, '—': 0x97, 'Œ': 0x8c, 'œ': 0x9c,
}
const REPLACEMENTS: Record<string, string> = {
  '→': '->', '←': '<-', '≈': '~', '≤': '<=', '≥': '>=', ' ': ' ', ' ': ' ', ' ': ' ',
}

/** Texte converti en octets WinAnsi (caractères inconnus remplacés). */
export function toWinAnsi(text: string): string {
  let out = ''
  for (const char of text) {
    const replaced = REPLACEMENTS[char]
    if (replaced !== undefined) {
      out += replaced
      continue
    }
    const code = char.codePointAt(0) ?? 63
    if (code < 128 || (code >= 0xa0 && code <= 0xff)) out += char
    else if (WIN_ANSI[char] !== undefined) out += String.fromCharCode(WIN_ANSI[char])
    else {
      // Lettre accentuée hors Latin-1 : la lettre de base.
      const base = char.normalize('NFD')[0]
      out += base && base.charCodeAt(0) < 128 ? base : '?'
    }
  }
  return out
}

function charWidth(code: number): number {
  if (code >= 32 && code <= 126) return WIDTHS[code - 32]
  if (code >= 0xc0) {
    const base = String.fromCharCode(code).normalize('NFD').charCodeAt(0)
    if (base >= 32 && base <= 126) return WIDTHS[base - 32]
  }
  return 556
}

export function textWidth(text: string, size: number, bold = false): number {
  let total = 0
  for (let index = 0; index < text.length; index += 1) total += charWidth(text.charCodeAt(index))
  return (total * size * (bold ? 1.06 : 1)) / 1000
}

function wrap(text: string, size: number, width: number, bold = false): string[] {
  const lines: string[] = []
  let line = ''
  for (const word of text.split(/\s+/).filter(Boolean)) {
    const candidate = line ? `${line} ${word}` : word
    if (line && textWidth(candidate, size, bold) > width) {
      lines.push(line)
      line = word
    } else {
      line = candidate
    }
  }
  if (line) lines.push(line)
  return lines.length ? lines : ['']
}

function escape(text: string): string {
  return text.replace(/\\/g, '\\\\').replace(/\(/g, '\\(').replace(/\)/g, '\\)')
}

class Layout {
  pages: string[][] = [[]]
  y = PAGE_HEIGHT - MARGIN

  private get ops(): string[] {
    return this.pages[this.pages.length - 1]
  }

  ensure(height: number) {
    if (this.y - height < MARGIN) {
      this.pages.push([])
      this.y = PAGE_HEIGHT - MARGIN
    }
  }

  text(value: string, x: number, size: number, { bold = false, gray = 0 } = {}) {
    this.ops.push(
      `BT /${bold ? 'F2' : 'F1'} ${size} Tf ${gray} g ${x.toFixed(1)} ${this.y.toFixed(1)} Td (${escape(value)}) Tj ET`,
    )
  }

  rule(width = 0.5, gray = 0.75) {
    this.ops.push(`${gray} G ${width} w ${MARGIN} ${this.y.toFixed(1)} m ${PAGE_WIDTH - MARGIN} ${this.y.toFixed(1)} l S`)
  }

  paragraph(value: string, size: number, lineHeight: number, options: { bold?: boolean, gray?: number, indent?: number } = {}) {
    const indent = options.indent ?? 0
    for (const line of wrap(value, size, CONTENT_WIDTH - indent, options.bold)) {
      this.ensure(lineHeight)
      this.y -= lineHeight
      this.text(line, MARGIN + indent, size, options)
    }
  }
}

/** Construit le PDF ; renvoie ses octets. */
export function buildPdf(blocks: PdfBlock[]): Uint8Array {
  const layout = new Layout()
  for (const block of blocks) {
    switch (block.kind) {
      case 'title':
        layout.paragraph(toWinAnsi(block.text), 18, 22, { bold: true })
        break
      case 'subtitle':
        layout.paragraph(toWinAnsi(block.text), 10.5, 15, { bold: block.bold, gray: block.bold ? 0 : 0.2 })
        break
      case 'heading':
        layout.ensure(30)
        layout.y -= 10
        layout.paragraph(toWinAnsi(block.text.toUpperCase()), 9, 13, { bold: true, gray: 0.35 })
        layout.y -= 2
        break
      case 'text':
        if (block.muted) layout.y -= 8
        layout.paragraph(toWinAnsi(block.text), 10, 13.5, { gray: block.muted ? 0.35 : 0.1 })
        break
      case 'bullet': {
        const lines = wrap(toWinAnsi(block.text), 10, CONTENT_WIDTH - 12)
        lines.forEach((line, index) => {
          layout.ensure(13.5)
          layout.y -= 13.5
          if (index === 0) layout.text('-', MARGIN + 2, 10)
          layout.text(line, MARGIN + 12, 10, { gray: 0.1 })
        })
        break
      }
      case 'row': {
        const left = toWinAnsi(block.left)
        const middle = block.middle ? toWinAnsi(block.middle) : ''
        const right = block.right ? toWinAnsi(block.right) : ''
        const detail = block.detail ? wrap(toWinAnsi(block.detail), 9.5, CONTENT_WIDTH) : []
        layout.ensure(16 + detail.length * 12.5 + 6)
        layout.y -= 15
        layout.text(left, MARGIN, 10.5, { bold: true })
        if (middle) layout.text(middle, MARGIN + textWidth(left, 10.5, true) + 8, 10, { gray: 0.3 })
        if (right) layout.text(right, PAGE_WIDTH - MARGIN - textWidth(right, 10.5, true), 10.5, { bold: true })
        for (const line of detail) {
          layout.y -= 12.5
          layout.text(line, MARGIN, 9.5, { gray: 0.25 })
        }
        layout.y -= 5
        layout.rule()
        break
      }
    }
  }

  // Assemblage : catalogue, pages, polices, puis page + contenu par page.
  const objects: string[] = []
  const pageCount = layout.pages.length
  const firstPage = 5
  const kids = Array.from({ length: pageCount }, (_, index) => `${firstPage + index * 2} 0 R`).join(' ')
  objects.push('<< /Type /Catalog /Pages 2 0 R >>')
  objects.push(`<< /Type /Pages /Kids [${kids}] /Count ${pageCount} >>`)
  objects.push('<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica /Encoding /WinAnsiEncoding >>')
  objects.push('<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold /Encoding /WinAnsiEncoding >>')
  layout.pages.forEach((ops, index) => {
    const content = ops.join('\n')
    objects.push(
      `<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${PAGE_WIDTH} ${PAGE_HEIGHT}] `
      + `/Resources << /Font << /F1 3 0 R /F2 4 0 R >> >> /Contents ${firstPage + index * 2 + 1} 0 R >>`,
    )
    objects.push(`<< /Length ${content.length} >>\nstream\n${content}\nendstream`)
  })

  let output = '%PDF-1.4\n%\xe2\xe3\xcf\xd3\n'
  const offsets: number[] = []
  objects.forEach((body, index) => {
    offsets.push(output.length)
    output += `${index + 1} 0 obj\n${body}\nendobj\n`
  })
  const xref = output.length
  output += `xref\n0 ${objects.length + 1}\n0000000000 65535 f \n`
  output += offsets.map(offset => `${String(offset).padStart(10, '0')} 00000 n \n`).join('')
  output += `trailer\n<< /Size ${objects.length + 1} /Root 1 0 R >>\nstartxref\n${xref}\n%%EOF\n`

  const bytes = new Uint8Array(output.length)
  for (let index = 0; index < output.length; index += 1) bytes[index] = output.charCodeAt(index) & 0xff
  return bytes
}

/** Partage le PDF (menu de partage : imprimer, Fichiers…) ou le télécharge. */
export async function sharePdf(bytes: Uint8Array, fileName: string, title: string): Promise<void> {
  const blob = new Blob([bytes as BlobPart], { type: 'application/pdf' })
  const file = typeof File !== 'undefined' ? new File([blob], fileName, { type: 'application/pdf' }) : null
  if (file && typeof navigator.canShare === 'function' && navigator.canShare({ files: [file] })) {
    try {
      await navigator.share({ files: [file], title })
      return
    } catch (error) {
      if (error instanceof DOMException && error.name === 'AbortError') return
    }
  }
  const url = URL.createObjectURL(blob)
  const link = document.createElement('a')
  link.href = url
  link.download = fileName
  document.body.appendChild(link)
  link.click()
  link.remove()
  setTimeout(() => URL.revokeObjectURL(url), 10_000)
}

/** Application installée (écran d'accueil) : pas d'impression du navigateur sur iPhone. */
export function isStandaloneApp(): boolean {
  const standalone = (navigator as Navigator & { standalone?: boolean }).standalone === true
  return standalone || (typeof window.matchMedia === 'function' && window.matchMedia('(display-mode: standalone)').matches)
}
