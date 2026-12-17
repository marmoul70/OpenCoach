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
      aria-label="Exporter en GPX"
      title="Exporter en GPX"
      onClick={() => void run()}
      className="oc-tap inline-flex items-center gap-1.5 rounded-full bg-[var(--oc-surface)] px-3 py-1.5 text-[13px] font-semibold text-[var(--oc-accent)] ring-1 ring-[var(--oc-border)] transition hover:ring-[var(--oc-accent)] disabled:opacity-50"
    >
      <Route className="h-3.5 w-3.5" aria-hidden="true" />
      {busy ? 'Export…' : 'GPX'}
    </button>
  )
}
