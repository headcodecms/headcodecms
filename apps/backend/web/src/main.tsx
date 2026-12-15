import { lazy, Suspense } from 'react'
import { createRoot } from 'react-dom/client'
import { BrowserRouter, Navigate, Route, Routes, useParams } from 'react-router'
import '@fontsource-variable/inter'
import '@fontsource-variable/geist-mono'
import './admin.css'

import { AdminContext } from './lib/admin'
import { accessToken, call } from './lib/api'
import { editorConfig, type Schema } from './lib/entries'
import { ErrorAlert, LoadingState } from './components/admin-ui'
import Content from './pages/Content'
import Images from './pages/Images'
import Publish from './pages/Publish'
import Team from './pages/Team'

const Entry = lazy(() => import('./pages/Entry'))
function Editor() {
  const { '*': slug = '' } = useParams()
  return <Entry key={slug} slug={slug} />
}

async function redeemInvite() {
  const url = new URL(location.href)
  const token = url.searchParams.get('invite')
  if (!token) return {}
  try {
    const { member } = await call<{ member: { role: string } }>(
      'invite_redeem',
      { token },
    )
    return {
      inviteMessage: `Invite redeemed. You now have ${member.role} access.`,
    }
  } catch (error) {
    return { inviteError: (error as Error).message }
  } finally {
    url.searchParams.delete('invite')
    history.replaceState(null, '', url.pathname + url.search)
  }
}

const root = createRoot(document.getElementById('root')!)
const loading = <LoadingState>Loading…</LoadingState>
async function start() {
  // Resolve the session and any one-time invite before reading member-only defaults.
  await accessToken()
  const invite = await redeemInvite()
  const { site } = await fetch('/admin/config').then((res) => res.json())
  // A new installation can accept invites and manage its team before the first schema push.
  let schemaError: string | undefined
  const schema = await call<Schema>('schema_get').catch((error: Error) => {
    schemaError = error.message
    return { sections: {}, globals: [], collections: [] }
  })
  root.render(
    <AdminContext
      value={{ site, config: editorConfig(schema), schemaError, ...invite }}
    >
      <BrowserRouter>
        <Suspense fallback={loading}>
          <Routes>
            <Route path="/admin" element={<Content />} />
            <Route path="/admin/images" element={<Images />} />
            <Route path="/admin/publish" element={<Publish />} />
            <Route path="/admin/team" element={<Team />} />
            <Route path="/admin/entries/*" element={<Editor />} />
            <Route path="*" element={<Navigate to="/admin" replace />} />
          </Routes>
        </Suspense>
      </BrowserRouter>
    </AdminContext>,
  )
}
root.render(loading)
start().catch((error) =>
  root.render(<ErrorAlert className="p-8" error={error.message} />),
)
