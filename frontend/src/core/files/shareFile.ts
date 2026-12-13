/** Partage un fichier (menu de partage du téléphone) ou le télécharge. */
export async function shareFile(blob: Blob, fileName: string, title: string): Promise<void> {
  const file = typeof File !== 'undefined' ? new File([blob], fileName, { type: blob.type }) : null
  if (file && typeof navigator.canShare === 'function' && navigator.canShare({ files: [file] })) {
    try {
      await navigator.share({ files: [file], title })
      return
    } catch (error) {
      if (error instanceof DOMException && error.name === 'AbortError') return
    }
  }
  const url = URL.createObjectURL(blob)
  const link = document.createElement('a')
  link.href = url
  link.download = fileName
  document.body.appendChild(link)
  link.click()
  link.remove()
  setTimeout(() => URL.revokeObjectURL(url), 10_000)
}
