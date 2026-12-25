import type { Row } from './engine'

/**
 * The server side of syncing. `supabaseRemote` is the real one; `httpRemote`
 * talks to the tiny test server the smoke test starts (scripts/sync-test-server.cjs),
 * so two emulated phones can sync without a Supabase project.
 */
export interface Remote {
  kind: 'supabase' | 'test'
  /** Put a household on the server; this phone becomes its first member. */
  create(code: string): Promise<{ id?: string; error?: 'code-taken' }>
  /** Become a member by code (safe to repeat). */
  join(code: string): Promise<string | null>
  push(hh: string, rows: Row[]): Promise<void>
  /** Rows changed after `since` (server time), oldest first. */
  pull(hh: string, since: string | null): Promise<Row[]>
  /** Live changes; returns a function that stops listening. */
  listen(hh: string, onRows: (rows: Row[]) => void): () => void
}

const CHUNK = 400

export function supabaseRemote(url: string, anonKey: string): Remote {
  type Client = import('@supabase/supabase-js').SupabaseClient
  let client: Promise<Client> | null = null
  const ready = () =>
    (client ??= (async () => {
      const { createClient } = await import('@supabase/supabase-js')
      const c = createClient(url, anonKey, { auth: { persistSession: true, autoRefreshToken: true, storageKey: 'rasoi:sync:auth' } })
      const { data } = await c.auth.getSession()
      if (!data.session) {
        const { error } = await c.auth.signInAnonymously()
        if (error) {
          client = null
          throw new Error(error.message)
        }
      }
      return c
    })())

  return {
    kind: 'supabase',
    async create(code) {
      const c = await ready()
      const { data, error } = await c.rpc('create_household', { p_code: code })
      if (error) {
        if (/code taken/i.test(error.message)) return { error: 'code-taken' }
        throw new Error(error.message)
      }
      return { id: data as string }
    },
    async join(code) {
      const c = await ready()
      const { data, error } = await c.rpc('join_household', { p_code: code })
      if (error) throw new Error(error.message)
      return (data as string | null) ?? null
    },
    async push(hh, rows) {
      const c = await ready()
      for (let i = 0; i < rows.length; i += CHUNK) {
        const part = rows.slice(i, i + CHUNK).map((r) => ({ household_id: hh, coll: r.coll, id: r.id, data: r.data ?? null, deleted: !!r.deleted }))
        const { error } = await c.from('records').upsert(part, { onConflict: 'household_id,coll,id' })
        if (error) throw new Error(error.message)
      }
    },
    async pull(hh, since) {
      const c = await ready()
      const out: Row[] = []
      for (let from = 0; ; from += 1000) {
        let q = c.from('records').select('coll,id,data,deleted,updated_at').eq('household_id', hh).order('updated_at').range(from, from + 999)
        if (since) q = q.gt('updated_at', since)
        const { data, error } = await q
        if (error) throw new Error(error.message)
        out.push(...((data ?? []) as Row[]))
        if (!data || data.length < 1000) break
      }
      return out
    },
    listen(hh, onRows) {
      let stop = () => {}
      let stopped = false
      ready()
        .then((c) => {
          if (stopped) return
          const ch = c
            .channel(`records:${hh}`)
            .on('postgres_changes', { event: '*', schema: 'public', table: 'records', filter: `household_id=eq.${hh}` }, (p) => {
              const r = p.new as Row | undefined
              if (r && r.coll) onRows([r])
            })
            .subscribe()
          stop = () => void c.removeChannel(ch)
        })
        .catch(() => {})
      return () => {
        stopped = true
        stop()
      }
    },
  }
}

/** Test server: same operations over plain HTTP, live changes by polling. */
export function httpRemote(base: string): Remote {
  const me = (() => {
    const k = 'rasoi:sync:test-device'
    let id = localStorage.getItem(k)
    if (!id) localStorage.setItem(k, (id = Math.random().toString(36).slice(2)))
    return id
  })()
  const call = async <T,>(path: string, body: unknown): Promise<T> => {
    const res = await fetch(base.replace(/\/$/, '') + path, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ ...(body as object), device: me }) })
    if (!res.ok) throw new Error(`sync server ${res.status}`)
    return res.json() as Promise<T>
  }
  return {
    kind: 'test',
    create: (code) => call('/create', { code }),
    join: async (code) => (await call<{ id: string | null }>('/join', { code })).id,
    push: async (hh, rows) => void (await call('/push', { hh, rows })),
    pull: async (hh, since) => (await call<{ rows: Row[] }>('/pull', { hh, since })).rows,
    listen(hh, onRows) {
      let since: string | null = new Date(Date.now() - 5000).toISOString()
      const t = setInterval(async () => {
        try {
          const rows = await call<{ rows: Row[] }>('/pull', { hh, since })
          if (rows.rows.length) {
            since = rows.rows[rows.rows.length - 1].updated_at ?? since
            onRows(rows.rows)
          }
        } catch {
          /* offline */
        }
      }, 1000)
      return () => clearInterval(t)
    },
  }
}
