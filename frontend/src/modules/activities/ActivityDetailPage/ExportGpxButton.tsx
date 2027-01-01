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
      className="oc-tap inline-flex h-9 w-9 shrink-0 items-center justify-center gap-1.5 rounded-full border border-[var(--oc-border)] bg-[var(--oc-surface)] text-[13px] font-semibold text-[var(--oc-text)] transition hover:border-[var(--oc-border-strong)] enabled:active:scale-[0.96] disabled:opacity-50 sm:h-10 sm:w-auto sm:px-3.5"
    >
      <Route className="h-4 w-4" aria-hidden="true" />
      <span className="hidden sm:inline">{busy ? 'Export…' : 'GPX'}</span>
    </button>
  )
}
