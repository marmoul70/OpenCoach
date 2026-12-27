/** Outils sans composant de la page Mes documents. */

export const CARD = 'rounded-[14px] border border-[var(--oc-border)] bg-[var(--oc-surface)] p-4 sm:p-5'
export const PRIMARY = 'inline-flex h-10 items-center gap-1.5 rounded-full bg-[var(--oc-accent-solid)] px-4 text-[14px] font-semibold text-white'

export function fileSize(bytes: number): string {
  if (bytes < 1024 * 1024) return `${Math.max(1, Math.round(bytes / 1024))} Ko`
  return `${(bytes / 1024 / 1024).toFixed(1).replace('.', ',')} Mo`
}

export function openUrl(url: string, download = false): void {
  if (download) {
    const link = document.createElement('a')
    link.href = url
    link.download = ''
    link.click()
    return
  }
  window.open(url, '_blank', 'noopener')
}
