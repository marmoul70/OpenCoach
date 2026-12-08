import type {
  CorosConnection,
} from '../../core/integrations/coros'


/**
 * Garde-fou visible : la synchro COROS est expirée, en échec ou en
 * retard. Complète les notifications, au cas où elles ne partent pas.
 */
export function syncHealthMessage(
  connection: CorosConnection | null,
): string | null {
  if (!connection || !connection.configured) {
    return null
  }

  if (!connection.connected) {
    return 'Connexion COROS à reconnecter : tes sorties ne remontent plus.'
  }

  if (!connection.enabled) {
    return null
  }

  if (connection.sync_job?.status === 'error') {
    return 'La dernière synchronisation COROS a échoué.'
  }

  if (connection.sync_overdue_hours) {
    return (
      'Synchronisation COROS en retard : aucune synchro réussie depuis '
      + `${connection.sync_overdue_hours} h.`
    )
  }

  return null
}
