import * as React from 'react'
import { rgbaToThumbHash, thumbHashToDataURL } from 'thumbhash'

export type Section = { id?: string; name: string; data: unknown }

export type Entry = {
  slug: string
  sections: Section[]
  updated_at: string
  updated_by: string
}

export type EntrySummary = Omit<Entry, 'sections'>

export type Change = {
  slug: string
  status: 'new' | 'deleted' | 'changed' | 'live_newer'
  draft_updated_at: string | null
  live_updated_at: string | null
}

export type Snapshot = {
  id: number
  reason: 'publish' | 'rollback'
  created_at: string
  created_by: string
  entries: number
}

// An upload (POST /media), newest first in media_list.
export type Media = {
  id: string
  src: string
  pathname: string
  content_type: string
  size: number
  width: number | null
  height: number | null
  blurDataURL: string | null
  alt: string
  created_at: string
}

export type Member = {
  iss: string
  sub: string
  role: 'editor' | 'admin'
  label: string
  created_at: string
}

export type InviteInfo = {
  id: string
  role: 'editor' | 'admin'
  label: string
  expires_at: string
  created_at: string
}

const invalidated = new EventTarget()

let session: Promise<string> | undefined
let refreshAt = 0
let rpcId = 0

function signIn(): never {
  const login = new URL('/auth/login', location.origin)
  login.searchParams.set('returnTo', location.pathname + location.search)
  location.replace(login)
  throw new Error('Please sign in again.')
}

// Keep the short-lived access token in memory. Concurrent queries share one refresh.
export function accessToken() {
  if (!session || Date.now() >= refreshAt) {
    refreshAt = Infinity
    session = fetch('/auth/token', { cache: 'no-store' })
      .then(async (response) => {
        if (response.status === 401) signIn()
        if (!response.ok) throw new Error('Could not verify session.')
        const { access_token, expires_in } = await response.json()
        refreshAt = Date.now() + (expires_in - 60) * 1000
        return access_token as string
      })
      .catch((error) => {
        session = undefined
        throw error
      })
  }
  return session
}

async function post(
  path: string,
  body: BodyInit,
  headers: Record<string, string>,
) {
  const token = await accessToken()
  const res = await fetch(path, {
    method: 'POST',
    headers: { ...headers, authorization: `Bearer ${token}` },
    body,
  })
  if (res.status === 401) signIn()
  const json = await res.json().catch(() => ({}))
  if (!res.ok || json.error) {
    const message =
      json.error?.message ?? json.error ?? `Request failed (${res.status}).`
    throw new Error(
      String(message).replace(
        'An admin can create a one-time invite with invite_create.',
        'Ask an admin for a one-time invite link, then open it while signed in.',
      ),
    )
  }
  return json
}

export const call = async <T>(name: string, args: object = {}): Promise<T> => {
  // The editor always writes to draft. Only Publish and Rollback change live content.
  if (name === 'entry_update' || name === 'entry_delete')
    args = { ...args, version: 'draft' }
  const { result } = await post(
    '/mcp',
    JSON.stringify({
      jsonrpc: '2.0',
      id: ++rpcId,
      method: 'tools/call',
      params: { name, arguments: args },
    }),
    {
      'content-type': 'application/json',
      accept: 'application/json, text/event-stream',
      'mcp-protocol-version': '2025-11-25',
    },
  )
  if (result?.isError || !result)
    throw new Error(result?.content?.[0]?.text ?? 'Tool call failed.')
  return result.structuredContent
}

// The editor decodes the image once for the dimensions and ThumbHash.
// Upload the original file, including animation and metadata, unchanged.
export const upload = async (file: File): Promise<Media> => {
  const image = await createImageBitmap(file)
  const { width, height } = image
  const scale = Math.min(1, 100 / Math.max(width, height))
  const canvas = document.createElement('canvas')
  canvas.width = Math.max(1, Math.round(width * scale))
  canvas.height = Math.max(1, Math.round(height * scale))
  const ctx = canvas.getContext('2d')
  if (!ctx) throw new Error('Could not read image.')
  ctx.drawImage(image, 0, 0, canvas.width, canvas.height)
  image.close()
  const pixels = ctx.getImageData(0, 0, canvas.width, canvas.height)
  const blur = thumbHashToDataURL(
    rgbaToThumbHash(pixels.width, pixels.height, pixels.data),
  )
  const media = await post('/media', file, {
    'content-type': file.type,
    'x-media-alt': encodeURIComponent(file.name.replace(/\.[^.]+$/, '')),
    'x-media-width': String(width),
    'x-media-height': String(height),
    'x-media-blur': blur,
  })
  invalidated.dispatchEvent(new Event('invalidate'))
  return media
}

export const mutate = async <T>(name: string, args: object = {}) => {
  const result = await call<T>(name, args)
  invalidated.dispatchEvent(new Event('invalidate'))
  return result
}

export const useQuery = <T>(name: string, args: object = {}) => {
  const key = JSON.stringify([name, args])
  const [state, setState] = React.useState<{
    key: string
    data?: T
    error?: string
  }>()

  React.useEffect(() => {
    let active = true
    const load = () => {
      const [name, args] = JSON.parse(key) as [string, object]
      call<T>(name, args)
        .then((data) => active && setState({ key, data }))
        .catch(
          (error: Error) => active && setState({ key, error: error.message }),
        )
    }
    load()
    invalidated.addEventListener('invalidate', load)
    return () => {
      active = false
      invalidated.removeEventListener('invalidate', load)
    }
  }, [key])

  const current = state?.key === key ? state : undefined
  return {
    data: current?.data,
    error: current?.error,
    // Shows a mutation's result before the refetch.
    set: (data: T) => setState({ key, data }),
  }
}
