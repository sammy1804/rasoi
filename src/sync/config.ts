import { IS_MOBILE_PAGE } from '@/app/target'

/**
 * The Supabase project the public site syncs through. Both values are public by
 * design (they ship in every web page that uses Supabase); row level security in
 * supabase/schema.sql is what keeps one household's data away from another.
 * Fill them in (or set VITE_SUPABASE_URL / VITE_SUPABASE_ANON_KEY at build time).
 */
const SUPABASE_URL = ''
const SUPABASE_ANON_KEY = ''

const env = (import.meta as { env?: Record<string, string | undefined> }).env ?? {}

export interface SyncConfig {
  kind: 'supabase' | 'test'
  url: string
  key: string
}

/** Where to sync, or null when syncing isn't available here. */
export function syncConfig(): SyncConfig | null {
  if (typeof window === 'undefined') return null
  // the smoke test points two emulated phones at a local test server
  try {
    const test = localStorage.getItem('rasoi:sync:test-url')
    if (test) return { kind: 'test', url: test, key: '' }
  } catch {
    /* storage unavailable */
  }
  // the Claude phone page can't reach outside servers
  if (IS_MOBILE_PAGE) return null
  const url = env.VITE_SUPABASE_URL || SUPABASE_URL
  const key = env.VITE_SUPABASE_ANON_KEY || SUPABASE_ANON_KEY
  return url && key ? { kind: 'supabase', url, key } : null
}
