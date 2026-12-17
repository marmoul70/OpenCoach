/** Identifiant d'un élément du profil (chaussure, vélo, montre), créé dans le navigateur. */
export function createEquipmentId(): string {
  if (globalThis.crypto && typeof globalThis.crypto.randomUUID === 'function') return globalThis.crypto.randomUUID()
  return ['equipment', Date.now().toString(36), Math.random().toString(36).slice(2, 10)].join('-')
}
