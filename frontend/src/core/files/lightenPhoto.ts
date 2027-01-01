/**
 * Photo de téléphone (4 à 12 Mo) ramenée à une taille lisible avant l'envoi : une facture
 * reste nette et la base comme les sauvegardes ne grossissent pas. PDF et petites images inchangés.
 */

const MAX_SIDE = 2400
const LIGHT_ENOUGH = 1.5 * 1024 * 1024

export async function lightenPhoto(file: File): Promise<File> {
  if (!file.type.startsWith('image/') || file.size <= LIGHT_ENOUGH) return file
  try {
    const image = await createImageBitmap(file)
    const scale = Math.min(1, MAX_SIDE / Math.max(image.width, image.height))
    const canvas = document.createElement('canvas')
    canvas.width = Math.round(image.width * scale)
    canvas.height = Math.round(image.height * scale)
    const context = canvas.getContext('2d')
    if (!context) return file
    // Le JPEG n'a pas de transparence : fond blanc plutôt que noir.
    context.fillStyle = '#fff'
    context.fillRect(0, 0, canvas.width, canvas.height)
    context.drawImage(image, 0, 0, canvas.width, canvas.height)
    image.close()
    const blob = await new Promise<Blob | null>(resolve => canvas.toBlob(resolve, 'image/jpeg', 0.85))
    if (!blob || blob.size >= file.size) return file
    return new File([blob], `${file.name.replace(/\.\w+$/, '') || 'photo'}.jpg`, { type: 'image/jpeg' })
  } catch {
    // Image que l'appareil ne sait pas redessiner : envoyée telle quelle, le serveur vérifie.
    return file
  }
}
