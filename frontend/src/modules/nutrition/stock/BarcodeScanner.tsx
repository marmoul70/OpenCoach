/**
 * Lecteur de code-barres : caméra en direct, sinon photo, sinon chiffres
 * tapés. L'image reste sur l'appareil.
 */

import { Camera } from 'lucide-react'
import { useEffect, useRef, useState, type ChangeEvent, type FormEvent } from 'react'

import { FIELD, LABEL, PRIMARY } from '../../budget/styles'

const FRAME_PAUSE_MS = 140
const PHOTO_WIDTHS = [1600, 1000, 600]

function pixels(source: CanvasImageSource, from: { x: number, y: number, width: number, height: number }, maxWidth: number) {
  const scale = Math.min(1, maxWidth / from.width)
  const width = Math.round(from.width * scale)
  const height = Math.round(from.height * scale)
  const canvas = document.createElement('canvas')
  canvas.width = width
  canvas.height = height
  const context = canvas.getContext('2d', { willReadFrequently: true })
  if (!context) return null
  context.drawImage(source, from.x, from.y, from.width, from.height, 0, 0, width, height)
  return context.getImageData(0, 0, width, height)
}

export function BarcodeScanner({ onCode }: { onCode: (code: string) => void }) {
  const video = useRef<HTMLVideoElement>(null)
  const report = useRef(onCode)
  const [camera, setCamera] = useState<'starting' | 'live' | 'off'>('starting')
  const [photoMessage, setPhotoMessage] = useState('')
  const [typed, setTyped] = useState('')

  useEffect(() => { report.current = onCode }, [onCode])

  useEffect(() => {
    let active = true
    let stream: MediaStream | null = null
    let timer = 0

    async function start() {
      if (!navigator.mediaDevices?.getUserMedia) throw new Error('Caméra indisponible')
      stream = await navigator.mediaDevices.getUserMedia({
        audio: false,
        video: { facingMode: { ideal: 'environment' }, width: { ideal: 1280 }, height: { ideal: 720 } },
      })
      const element = video.current
      if (!active || !element) {
        stream.getTracks().forEach(track => track.stop())
        return
      }
      element.srcObject = stream
      await element.play()
      const { decodeBarcode } = await import('./barcodeDecoder')
      if (!active) return
      setCamera('live')

      let previous: string | null = null
      const look = () => {
        if (!active) return
        if (element.videoWidth > 0) {
          const image = pixels(element, {
            x: 0, y: element.videoHeight * 0.25, width: element.videoWidth, height: element.videoHeight * 0.5,
          }, 960)
          const code = image && decodeBarcode(image)
          // Deux lectures identiques : pas de chiffre mal lu.
          if (code && code === previous) {
            active = false
            stream?.getTracks().forEach(track => track.stop())
            report.current(code)
            return
          }
          if (code) previous = code
        }
        timer = window.setTimeout(look, FRAME_PAUSE_MS)
      }
      look()
    }

    start().catch(() => {
      stream?.getTracks().forEach(track => track.stop())
      if (active) setCamera('off')
    })
    return () => {
      active = false
      window.clearTimeout(timer)
      stream?.getTracks().forEach(track => track.stop())
    }
  }, [])

  async function readPhoto(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0]
    event.target.value = ''
    if (!file) return
    setPhotoMessage('Lecture de la photo…')
    try {
      const [{ decodeBarcode }, image] = await Promise.all([import('./barcodeDecoder'), createImageBitmap(file)])
      for (const width of PHOTO_WIDTHS) {
        const data = pixels(image, { x: 0, y: 0, width: image.width, height: image.height }, width)
        const code = data && decodeBarcode(data)
        if (code) {
          report.current(code)
          return
        }
      }
      setPhotoMessage('Code illisible. Rapproche-toi, bien à plat et sans reflet, ou tape les chiffres.')
    } catch {
      setPhotoMessage('Photo illisible. Essaie encore ou tape les chiffres.')
    }
  }

  function submit(event: FormEvent) {
    event.preventDefault()
    if (typed.trim()) onCode(typed.trim())
  }

  return (
    <div className="space-y-4">
      {camera !== 'off' && (
        <div className="relative aspect-[4/3] overflow-hidden rounded-[16px] bg-black">
          <video ref={video} playsInline muted className="h-full w-full object-cover" aria-label="Image de la caméra" />
          <div className="pointer-events-none absolute inset-x-[10%] top-1/2 h-[34%] -translate-y-1/2 rounded-[14px] border-2 border-white/90" aria-hidden="true" />
          <p className="absolute inset-x-0 bottom-2 text-center text-[13px] font-semibold text-white drop-shadow" role="status">
            {camera === 'live' ? 'Place le code-barres dans le cadre' : 'Ouverture de la caméra…'}
          </p>
        </div>
      )}
      {camera === 'off' && (
        <p className="text-[14px] text-[var(--oc-text-secondary)]">La caméra en direct n’est pas disponible : prends le code-barres en photo.</p>
      )}

      <div>
        <label className={`${camera === 'off' ? PRIMARY : 'inline-flex h-10 items-center justify-center gap-1.5 rounded-[10px] border border-[var(--oc-border)] px-4 text-[14px] font-semibold text-[var(--oc-text)]'} w-full cursor-pointer focus-within:ring-2 focus-within:ring-[var(--oc-accent)]`}>
          <Camera className="h-4 w-4" aria-hidden="true" />
          Prendre une photo du code
          <input type="file" accept="image/*" capture="environment" className="sr-only" onChange={event => { void readPhoto(event) }} />
        </label>
        {photoMessage && <p role="status" className="mt-2 text-[13px] text-[var(--oc-text-secondary)]">{photoMessage}</p>}
      </div>

      <form onSubmit={submit} className="flex items-end gap-2">
        <label className={`${LABEL} flex-1`}>
          Ou tape les chiffres sous les barres
          <input className={`${FIELD} mt-1`} inputMode="numeric" value={typed} maxLength={20} onChange={event => setTyped(event.target.value)} />
        </label>
        <button type="submit" disabled={!typed.trim()} className="h-11 shrink-0 rounded-[10px] bg-[var(--oc-accent-soft)] px-4 text-[14px] font-semibold text-[var(--oc-accent)] disabled:opacity-50">Chercher</button>
      </form>
    </div>
  )
}
