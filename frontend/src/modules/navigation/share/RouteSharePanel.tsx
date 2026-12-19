/**
 * « Partager le parcours » : une image de la carte (tracé, distance, dénivelé,
 * météo prévue si elle est connue) et un lien public vers cette carte et le
 * GPX, à envoyer par le menu de partage de l'appareil ou une application.
 */

import { CloudSun, Download, ImageDown, Link2, Mail, MessageCircle, MessageSquareText, Send, Share2, Unlink } from 'lucide-react'
import { useEffect, useMemo, useState } from 'react'

import { PagePanel } from '../../../components/ui/DetailPanel'
import { useToast } from '../../../components/ui/ToastProvider'
import { shareFile } from '../../../core/files/shareFile'
import { MAP_LAYERS } from '../../../core/map/mapLayers'
import { useMapPreferences } from '../../../core/map/mapPreferences'
import { getWeather } from '../../weather/api'
import type { HourlyWeather } from '../../weather/types'
import { fetchGpx, type TrackPoint } from '../routeApi'
import type { RouteStats } from '../routeGeometry'
import { drawShareCard } from './drawShareCard'
import { publishRouteCard, removeRouteShare } from './shareApi'
import { defaultWhen, plainAttribution, shareLinks, shareMessage, weatherAt, weatherLine, whenLabel, type ShareLink } from './shareCard'


const ACTION = 'inline-flex min-h-11 items-center justify-center gap-2 rounded-[12px] border border-[var(--oc-border)] bg-[var(--oc-surface)] px-3 text-[14px] font-semibold text-[var(--oc-text)] transition hover:border-[var(--oc-accent)] disabled:cursor-not-allowed disabled:opacity-40'
const FIELD = 'mt-1 block min-h-11 w-full rounded-[10px] border border-[var(--oc-border)] bg-[var(--oc-surface)] px-2 text-[16px] font-medium text-[var(--oc-text)]'
const LINK_ICONS: Record<ShareLink['key'], typeof Mail> = { whatsapp: MessageCircle, email: Mail, sms: MessageSquareText, messenger: Send }

const isPhone = () => typeof window.matchMedia === 'function' && window.matchMedia('(pointer: coarse)').matches
const isoDay = (date: Date) => `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`


export function RouteSharePanel({ routeId, name, track, stats, onClose }: {
  routeId: string
  name: string
  track: TrackPoint[]
  stats: RouteStats
  onClose: () => void
}) {
  const { toast } = useToast()
  const { shown } = useMapPreferences()
  const [when, setWhen] = useState(() => defaultWhen(new Date()))
  const [withWeather, setWithWeather] = useState(true)
  const [forecast, setForecast] = useState<HourlyWeather[] | null>(null)
  const [image, setImage] = useState<Blob | null>(null)
  const [preview, setPreview] = useState<string | null>(null)
  const [link, setLink] = useState<string | null>(null)
  const [busy, setBusy] = useState(true)
  const [removed, setRemoved] = useState(false)
  const [problem, setProblem] = useState<string | null>(null)

  const start = track[0]
  const layer = MAP_LAYERS.find(item => item.key === shown.layer) ?? MAP_LAYERS[0]
  const title = name.trim() || 'Parcours'

  // Prévision heure par heure (7 jours) au départ du parcours.
  useEffect(() => {
    if (!start) return
    let active = true
    getWeather({ latitude: start[0], longitude: start[1] })
      .then(data => { if (active) setForecast(data.hourly) })
      .catch(() => { if (active) setForecast([]) })
    return () => { active = false }
  }, [start?.[0], start?.[1]]) // eslint-disable-line react-hooks/exhaustive-deps

  const hour = forecast ? weatherAt(forecast, when.day, when.hour) : null
  const weather = useMemo(
    () => (withWeather && hour ? { when: whenLabel(when.day, when.hour), line: weatherLine(hour) } : null),
    [withWeather, hour, when.day, when.hour],
  )
  const figures = { distanceKm: stats.distanceKm, gain: stats.gain, loss: stats.loss }

  // Dessine la carte, puis pose l'image sur le lien (qui reste le même).
  useEffect(() => {
    if (forecast === null || track.length < 2) return
    let active = true
    setBusy(true)
    setProblem(null)
    const timer = setTimeout(() => {
      drawShareCard({ name: title, track, figures, profile: stats.profile, weather, layerUrl: layer.url, attribution: plainAttribution(layer.attribution) })
        .then(async blob => {
          if (!active) return
          setImage(blob)
          setPreview(URL.createObjectURL(blob))
          if (!removed) {
            const url = await publishRouteCard(routeId, blob)
            if (active) setLink(url)
          }
        })
        .catch(reason => { if (active) setProblem(reason instanceof Error ? reason.message : 'La carte n’a pas pu être préparée.') })
        .finally(() => { if (active) setBusy(false) })
    }, 250)
    return () => { active = false; clearTimeout(timer) }
  }, [forecast, weather, layer.url, removed, routeId, title]) // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => () => { if (preview) URL.revokeObjectURL(preview) }, [preview])

  const message = shareMessage(title, figures, weather, link)
  const file = image ? new File([image], 'parcours.png', { type: 'image/png' }) : null
  const canShare = typeof navigator.share === 'function'

  async function shareNative() {
    if (!file) return
    try {
      if (typeof navigator.canShare === 'function' && navigator.canShare({ files: [file] })) {
        await navigator.share({ files: [file], title, text: message })
      } else {
        await navigator.share({ title, text: message, url: link ?? undefined })
      }
    } catch (error) {
      if (!(error instanceof DOMException && error.name === 'AbortError')) toast({ type: 'error', title: 'Partage impossible', message: 'Essaie une des applications ci-dessous.' })
    }
  }

  async function copyLink() {
    if (!link) return
    try {
      await navigator.clipboard.writeText(link)
      toast({ type: 'success', title: 'Lien copié' })
    } catch {
      toast({ type: 'error', title: 'Copie impossible', message: link })
    }
  }

  function downloadImage() {
    if (!preview) return
    const anchor = document.createElement('a')
    anchor.href = preview
    anchor.download = 'parcours.png'
    document.body.appendChild(anchor)
    anchor.click()
    anchor.remove()
  }

  async function downloadGpx() {
    try {
      const { blob, fileName } = await fetchGpx(routeId)
      await shareFile(blob, fileName, title)
    } catch (reason) {
      toast({ type: 'error', title: 'Export impossible', message: reason instanceof Error ? reason.message : undefined })
    }
  }

  async function unlink() {
    try {
      await removeRouteShare(routeId)
      setRemoved(true)
      setLink(null)
      toast({ type: 'success', title: 'Lien retiré', message: 'Il ne mène plus à rien.' })
    } catch (reason) {
      toast({ type: 'error', title: 'Lien non retiré', message: reason instanceof Error ? reason.message : undefined })
    }
  }

  const today = new Date()
  const last = new Date(today)
  last.setDate(today.getDate() + 6)

  return (
    <PagePanel eyebrow="Navigation" title="Partager le parcours" onClose={onClose}>
      <div className="space-y-5">
        <div className="relative overflow-hidden rounded-[14px] bg-[#141a2b]" style={{ aspectRatio: '1080 / 1350' }}>
          {preview && <img src={preview} alt={`Carte du parcours ${title}`} className="h-full w-full object-cover" />}
          {busy && (
            <p role="status" className="absolute inset-x-0 bottom-0 bg-black/55 px-3 py-2 text-center text-[13px] font-semibold text-white">
              Préparation de la carte…
            </p>
          )}
        </div>
        {problem && <p role="alert" className="text-[14px] font-semibold text-[var(--oc-danger)]">{problem}</p>}

        <section aria-label="Météo prévue">
          <label className="flex items-center justify-between gap-3">
            <span className="flex items-center gap-2 text-[15px] font-bold text-[var(--oc-text)]">
              <CloudSun className="h-4 w-4 text-[var(--oc-accent)]" aria-hidden="true" />Ajouter la météo prévue
            </span>
            <input type="checkbox" checked={withWeather} onChange={event => setWithWeather(event.target.checked)} className="h-5 w-5 accent-[var(--oc-accent)]" />
          </label>
          {withWeather && (
            <>
              <div className="mt-2 grid grid-cols-[minmax(0,1fr)_7rem] gap-2">
                <label className="text-[13px] font-semibold text-[var(--oc-muted)]">
                  Jour du départ
                  <input type="date" value={when.day} min={isoDay(today)} max={isoDay(last)} onChange={event => event.target.value && setWhen({ ...when, day: event.target.value })} className={FIELD} />
                </label>
                <label className="text-[13px] font-semibold text-[var(--oc-muted)]">
                  Heure
                  <select value={when.hour} onChange={event => setWhen({ ...when, hour: Number(event.target.value) })} className={FIELD}>
                    {Array.from({ length: 24 }, (_, index) => <option key={index} value={index}>{index} h</option>)}
                  </select>
                </label>
              </div>
              <p className="mt-2 text-[14px] leading-snug text-[var(--oc-muted)]">
                {forecast === null ? 'Chargement de la météo…'
                  : hour ? `Au départ : ${weatherLine(hour)}.`
                    : 'Pas de prévision pour ce moment-là : la météo est connue 7 jours à l’avance. La carte part sans météo.'}
              </p>
            </>
          )}
        </section>

        <section aria-label="Envoyer" className="space-y-2">
          <h3 className="text-[15px] font-bold text-[var(--oc-text)]">Envoyer</h3>
          {canShare && (
            <button type="button" disabled={!file || busy} onClick={() => void shareNative()} className="inline-flex min-h-12 w-full items-center justify-center gap-2 rounded-full bg-[var(--oc-accent)] px-4 text-[15px] font-bold text-white transition hover:opacity-90 disabled:opacity-40">
              <Share2 className="h-4 w-4" aria-hidden="true" />Partager…
            </button>
          )}
          <div className="grid grid-cols-2 gap-2">
            {shareLinks(`Parcours « ${title} »`, message, link ?? '', isPhone()).map(item => {
              const Icon = LINK_ICONS[item.key]
              return link && !busy
                ? <a key={item.key} href={item.href} target={item.key === 'whatsapp' ? '_blank' : undefined} rel="noopener" className={ACTION}><Icon className="h-4 w-4" aria-hidden="true" />{item.label}</a>
                : <button key={item.key} type="button" disabled className={ACTION}><Icon className="h-4 w-4" aria-hidden="true" />{item.label}</button>
            })}
            <button type="button" disabled={!link || busy} onClick={() => void copyLink()} className={ACTION}><Link2 className="h-4 w-4" aria-hidden="true" />Copier le lien</button>
            <button type="button" disabled={!preview || busy} onClick={downloadImage} className={ACTION}><ImageDown className="h-4 w-4" aria-hidden="true" />Image</button>
            <button type="button" onClick={() => void downloadGpx()} className={`${ACTION} col-span-2`}><Download className="h-4 w-4" aria-hidden="true" />Télécharger le GPX</button>
          </div>
        </section>

        <section aria-label="Le lien" className="rounded-[14px] bg-[var(--oc-surface-muted)] p-3">
          {removed ? (
            <>
              <p className="text-[14px] leading-snug text-[var(--oc-muted)]">Lien retiré. Tu peux encore envoyer l’image ou le GPX.</p>
              <button type="button" onClick={() => setRemoved(false)} className="oc-tap mt-1 text-[14px] font-semibold text-[var(--oc-accent)]">Recréer un lien</button>
            </>
          ) : (
            <>
              <p className="text-[14px] leading-snug text-[var(--oc-muted)]">
                Le message contient un lien : qui le reçoit voit la carte et télécharge le GPX, sans compte. Il reste actif tant que tu ne le retires pas.
              </p>
              <button type="button" disabled={!link} onClick={() => void unlink()} className="oc-tap mt-1 inline-flex items-center gap-1.5 text-[14px] font-semibold text-[var(--oc-danger)] disabled:opacity-40">
                <Unlink className="h-4 w-4" aria-hidden="true" />Retirer le lien
              </button>
            </>
          )}
        </section>
      </div>
    </PagePanel>
  )
}
