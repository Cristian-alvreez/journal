export const MAX_IMAGES = 8
const MAX_SIDE = 1400
const QUALITY = 0.72

/** Redimensiona y recomprime a JPEG para que quepa en localStorage (~100-250 KB por captura). */
export async function fileToDataUrl(file: File): Promise<string> {
  if (!file.type.startsWith('image/')) throw new Error('El archivo no es una imagen.')
  const bitmap = await createImageBitmap(file)
  const scale = Math.min(1, MAX_SIDE / Math.max(bitmap.width, bitmap.height))
  const canvas = document.createElement('canvas')
  canvas.width = Math.round(bitmap.width * scale)
  canvas.height = Math.round(bitmap.height * scale)
  const ctx = canvas.getContext('2d')
  if (!ctx) throw new Error('No se pudo procesar la imagen.')
  ctx.fillStyle = '#ffffff'
  ctx.fillRect(0, 0, canvas.width, canvas.height)
  ctx.drawImage(bitmap, 0, 0, canvas.width, canvas.height)
  bitmap.close()
  return canvas.toDataURL('image/jpeg', QUALITY)
}

export const isValidImageUrl = (s: string) => /^https?:\/\/\S+$/i.test(s.trim())
export const kb = (dataUrls: string[]) => Math.round(dataUrls.reduce((s, u) => s + u.length, 0) / 1024)
