import { createContext, useContext } from 'react'
import type { Config } from './entries'

export const AdminContext = createContext<{
  site: string | null
  config: Config
  inviteMessage?: string
  inviteError?: string
  schemaError?: string
} | null>(null)

export function useAdmin() {
  const admin = useContext(AdminContext)
  if (!admin) throw new Error('Missing admin configuration.')
  return admin
}
