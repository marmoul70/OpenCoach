/**
 * Lecture du flux de réponse de CoachIA (format « server-sent events »),
 * reçu morceau par morceau par `fetch` : un événement peut arriver coupé.
 */

export interface StreamEvent {
  event: string
  data: unknown
}

export function createSseParser(onEvent: (event: StreamEvent) => void): (chunk: string) => void {
  let buffer = ''
  return (chunk: string) => {
    buffer += chunk.replace(/\r\n/g, '\n')
    let end = buffer.indexOf('\n\n')
    while (end >= 0) {
      const block = buffer.slice(0, end)
      buffer = buffer.slice(end + 2)
      let name = 'message'
      const data: string[] = []
      for (const line of block.split('\n')) {
        if (line.startsWith('event:')) name = line.slice(6).trim()
        else if (line.startsWith('data:')) data.push(line.slice(5).trimStart())
      }
      if (data.length) {
        try {
          onEvent({ event: name, data: JSON.parse(data.join('\n')) })
        } catch {
          // Morceau illisible : ignoré, la suite du flux reste lisible.
        }
      }
      end = buffer.indexOf('\n\n')
    }
  }
}
