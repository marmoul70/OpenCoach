/**
 * « Partager » une sortie : image 1080 × 1350 dessinée sur l'appareil (carte et tracé, nom, date,
 * quatre chiffres, relief), aperçue dans un panneau puis envoyée par le menu de partage du téléphone.
 */

import { Share2 } from 'lucide-react'
import { useEffect, useState } from 'react'

import { PagePanel } from '../../../components/ui/DetailPanel'
import { useToast } from '../../../components/ui/ToastProvider'
import type { ActivityChartPoint } from '../../../core/activities/api'
import { shareFile } from '../../../core/files/shareFile'
import { MAP_LAYERS } from '../../../core/map/mapLayers'
import { useMapPreferences } from '../../../core/map/mapPreferences'
import { drawShareCard } from '../../navigation/share/drawShareCard'
import { plainAttribution } from '../../navigation/share/shareCard'
import { shareProfile, shareStats, shareTrack } from './activityShare'
import type { HeroFigure } from './heroFigures'

export function ShareActivityButton({ name, subtitle, figures, chart, extra }: {
  name: string
  subtitle: string
  figures: HeroFigure[]
  chart: ActivityChartPoint[]
  extra?: { label: string, line: string }
}) {
  const { toast } = useToast()
  const { saved } = useMapPreferences()
  const [open, setOpen] = useState(false)
  const [image, setImage] = useState<Blob | null>(null)
  const [preview, setPreview] = useState<string | null>(null)
  const layer = MAP_LAYERS.find(item => item.key === saved.layer) ?? MAP_LAYERS[0]

  useEffect(() => {
    if (!open) return
    let active = true
    setImage(null)
    drawShareCard({
      name, subtitle, track: shareTrack(chart), profile: shareProfile(chart),
      figures: { distanceKm: 0, gain: null, loss: null }, stats: shareStats(figures), weather: null, extra,
      layerUrl: layer.url, attribution: plainAttribution(layer.attribution),
    })
      .then(blob => { if (active) setImage(blob) })
      .catch(reason => { if (active) toast({ type: 'error', title: 'Image impossible', message: reason instanceof Error ? reason.message : undefined }) })
    return () => { active = false }
  }, [open, name, subtitle, figures, chart, extra?.line, layer.url, layer.attribution]) // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    if (!image) { setPreview(null); return }
    const url = URL.createObjectURL(image)
    setPreview(url)
    return () => URL.revokeObjectURL(url)
  }, [image])

  async function share() {
    if (!image) return
    try {
      await shareFile(image, `${name.replace(/[^\p{L}\p{N}]+/gu, '-').replace(/^-|-$/g, '') || 'sortie'}.png`, name)
    } catch (reason) {
      toast({ type: 'error', title: 'Partage impossible', message: reason instanceof Error ? reason.message : undefined })
    }
  }

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        aria-label="Partager la sortie"
        title="Partager la sortie"
        className="rounded-full border border-[var(--oc-border)] bg-[var(--oc-surface)] p-2 text-[var(--oc-text)] hover:border-[var(--oc-border-strong)]"
      >
        <Share2 className="h-4 w-4" aria-hidden="true" />
      </button>
      <PagePanel open={open} eyebrow={name} title="Partager la sortie" onClose={() => setOpen(false)}>
        <div className="space-y-4">
          <div className="overflow-hidden rounded-[14px] border border-[var(--oc-border)] bg-[var(--oc-nav-bg)]" style={{ aspectRatio: '1080 / 1350' }}>
            {preview
              ? <img src={preview} alt="Aperçu de l’image à partager" className="h-full w-full" />
              : <div className="flex h-full items-center justify-center text-[14px] text-[var(--oc-night-text-3)]">Dessin de l’image…</div>}
          </div>
          <button
            type="button"
            disabled={!image}
            onClick={() => void share()}
            className="inline-flex h-12 w-full items-center justify-center gap-2 rounded-full bg-[var(--oc-accent-solid)] text-[15px] font-semibold text-white disabled:opacity-60"
          >
            <Share2 className="h-[18px] w-[18px]" aria-hidden="true" />
            Partager l’image
          </button>
          <p className="text-[13px] text-[var(--oc-muted)]">Dessinée sur ton téléphone avec ton fond de carte. Le menu de partage l’envoie à Strava, Instagram, WhatsApp… ; sur PC, elle est téléchargée.</p>
        </div>
      </PagePanel>
    </>
  )
}
