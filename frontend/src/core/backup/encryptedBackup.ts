/**
 * Copies chiffrées du NAS (`opencoach-….zip.enc`) : la restauration demande la phrase
 * secrète, envoyée en base64 dans un en-tête (un en-tête n'accepte que l'ASCII).
 */

export const BACKUP_FILE_ACCEPT = '.zip,.enc,application/zip,application/octet-stream'
export const PASSPHRASE_HEADER = 'X-OpenCoach-Passphrase'

export function isEncryptedBackup(file: File | null): boolean {
  return Boolean(file && file.name.toLowerCase().endsWith('.enc'))
}

export function passphraseHeaders(passphrase: string | undefined): Record<string, string> {
  if (!passphrase) return {}
  const bytes = new TextEncoder().encode(passphrase)
  let binary = ''
  bytes.forEach(byte => { binary += String.fromCharCode(byte) })
  return { [PASSPHRASE_HEADER]: btoa(binary) }
}
