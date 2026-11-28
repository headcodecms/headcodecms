// Image metadata extraction (dimensions + ThumbHash blur placeholder).
// Files themselves are stored on the Rust backend's local volume (/media/<file>).
import sharp from 'sharp'
import { rgbaToThumbHash, thumbHashToDataURL } from 'thumbhash'

export const imageTypes: Record<string, string> = {
  'image/jpeg': '.jpg',
  'image/png': '.png',
  'image/webp': '.webp',
  'image/avif': '.avif',
  'image/gif': '.gif',
}

// Vercel Functions accept request bodies up to 4.5 MB.
export const maxSize = 4 * 1024 * 1024

// Dimensions and a ThumbHash blur placeholder.
export const imageMetadata = async (buffer: Buffer) => {
  const { width, height } = await sharp(buffer).rotate().metadata()
  if (!width || !height) throw new Error('Could not read image dimensions.')
  const { data, info } = await sharp(buffer)
    .rotate()
    .resize({
      width: 100,
      height: 100,
      fit: 'inside',
      withoutEnlargement: true,
    })
    .ensureAlpha()
    .raw()
    .toBuffer({ resolveWithObject: true })
  const blurDataURL = thumbHashToDataURL(
    rgbaToThumbHash(info.width, info.height, data),
  )
  return { width, height, blurDataURL }
}
