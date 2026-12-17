/** « Exporter en GPX » : range la trace dans « Mes parcours », puis donne le fichier complet. */

import { Route } from 'lucide-react'
import { useState } from 'react'

import { useToast } from '../../../components/ui/ToastProvider'
import { shareFile } from '../../../core/files/shareFile'
import { openSavedRoute } from '../../navigation/navigationRoute'
import { fetchActivityGpx, saveActivityRoute } from '../../navigation/routeApi'

export function ExportGpxButton({ activityId, title }: { activityId: string, title: string }) {
  const { toast } = useToast()
  const [busy, setBusy] = useState(false)

  async function run() {
    setBusy(true)
    try {
      // Ensemble : le menu de partage du téléphone doit suivre le toucher de près.
      const [route, file] = await Promise.all([saveActivityRoute(activityId), fetchActivityGpx(activityId)])
      toast({
        type: 'success',
        title: route.created ? 'Rangé dans « Mes parcours »' : 'Déjà dans « Mes parcours »',
        message: route.complete ? route.name : `${route.name}. La montre a perdu le GPS pendant la sortie : le tracé est incomplet.`,
        actionLabel: 'Voir le parcours',
        onAction: () => openSavedRoute(route.id),
      })
      await shareFile(file.blob, file.fileName, title)
    } catch (reason) {
      toast({ type: 'error', title: 'Export impossible', message: reason instanceof Error ? reason.message : undefined, actionLabel: 'Réessayer', onAction: () => void run() })
    } finally {
      setBusy(false)
    }
  }

  return (
    <button
      type="button"
      disabled={busy}
      onClick={() => void run()}
      className="mt-4 inline-flex min-h-11 items-center gap-2 rounded-full border border-[var(--oc-border)] bg-[var(--oc-surface)] px-5 text-[14px] font-semibold text-[var(--oc-text)] transition hover:border-[var(--oc-border-strong)] disabled:opacity-50"
    >
      <Route className="h-4 w-4 text-[var(--oc-accent)]" aria-hidden="true" />
      {busy ? 'Export…' : 'Exporter en GPX'}
    </button>
  )
}
