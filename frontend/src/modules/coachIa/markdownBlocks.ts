/** Découpage d'une réponse de CoachIA en paragraphes, titres et listes. */


export type Block =
  | { kind: 'paragraph', lines: string[] }
  | { kind: 'heading', text: string }
  | { kind: 'list', ordered: boolean, items: string[] }

const BULLET = /^\s*[-*•]\s+(.*)$/
const NUMBERED = /^\s*\d+[.)]\s+(.*)$/
const HEADING = /^\s*#{1,6}\s+(.*)$/

export function parseBlocks(text: string): Block[] {
  const blocks: Block[] = []
  let paragraph: string[] = []
  const flush = () => {
    if (paragraph.length) blocks.push({ kind: 'paragraph', lines: paragraph })
    paragraph = []
  }
  for (const raw of text.replace(/\r\n/g, '\n').split('\n')) {
    const line = raw.trimEnd()
    const bullet = BULLET.exec(line)
    const numbered = bullet ? null : NUMBERED.exec(line)
    const heading = HEADING.exec(line)
    if (!line.trim()) {
      flush()
    } else if (heading) {
      flush()
      blocks.push({ kind: 'heading', text: heading[1] })
    } else if (bullet || numbered) {
      flush()
      const ordered = Boolean(numbered)
      const item = (bullet ?? numbered)![1]
      const last = blocks[blocks.length - 1]
      if (last?.kind === 'list' && last.ordered === ordered) last.items.push(item)
      else blocks.push({ kind: 'list', ordered, items: [item] })
    } else {
      paragraph.push(line.trim())
    }
  }
  flush()
  return blocks
}
