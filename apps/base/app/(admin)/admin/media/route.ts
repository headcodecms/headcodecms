import type { NextRequest } from 'next/server'

import { backendUrl, cookie } from '@/headcode/admin'
import { imageMetadata, imageTypes, maxSize } from '@/headcode/media'

// Upload (form field `file`): computes image dimensions + ThumbHash, then
// forwards the binary to the Rust backend (`POST /media`), which authorizes
// the caller, stores the file on its local volume, and indexes it in Turso.
export const POST = async (req: NextRequest) => {
  const token = req.cookies.get(cookie.access)?.value
  if (!token) return Response.json({ error: 'Not signed in.' }, { status: 401 })
  const file = (await req.formData()).get('file')
  if (!(file instanceof File) || !imageTypes[file.type])
    return Response.json(
      { error: 'Upload a JPEG, PNG, WebP, AVIF or GIF image.' },
      { status: 400 },
    )
  if (file.size > maxSize)
    return Response.json(
      { error: 'Images can be up to 4 MB.' },
      { status: 400 },
    )
  const buffer = Buffer.from(await file.arrayBuffer())
  const metadata = await imageMetadata(buffer)
  const alt = file.name.replace(/\.[^.]+$/, '')

  const res = await fetch(`${backendUrl}/media`, {
    method: 'POST',
    headers: {
      authorization: `Bearer ${token}`,
      'content-type': file.type,
      'x-media-alt': encodeURIComponent(alt),
      'x-media-width': String(metadata.width),
      'x-media-height': String(metadata.height),
      'x-media-blur': metadata.blurDataURL,
    },
    body: buffer,
    cache: 'no-store',
  })
  const body = (await res.json().catch(() => ({}))) as { error?: string }
  if (!res.ok)
    return Response.json(
      { error: body.error ?? `Upload failed (${res.status}).` },
      { status: res.status === 401 ? 401 : 400 },
    )
  return Response.json({ result: body })
}
