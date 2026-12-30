import { useToast } from '../../../components/ui/ToastProvider'
import type { StrengthExercise } from '../../training/sessionGuidanceApi'
import { openSessionPage } from '../../training/sessionRoute'
import { logDone } from './strengthBuilderApi'

/**
 * Fin d'une séance guidée à la carte (renfo créé, Mes séances, musculation, HIIT) : la séance entre dans le Plan
 * du jour, faite, et un message mène à sa page pour y associer la sortie de la montre.
 */
export function useLogDone(): (title: string, exercises: StrengthExercise[], savedId?: string) => void {
  const { toast } = useToast()
  return (title, exercises, savedId) => {
    void logDone(title, exercises, savedId).then((sessionId) => {
      if (!sessionId) return
      toast({
        type: 'success',
        title: 'Ajoutée à ton Plan',
        message: 'Faite aujourd’hui. Tu peux y associer la sortie de ta montre.',
        actionLabel: 'Voir la séance',
        onAction: () => openSessionPage(sessionId),
      })
    })
  }
}
