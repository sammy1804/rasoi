/**
 * A stand-in for the Supabase sync server, for the smoke test: the same
 * operations as supabase/schema.sql (create/join by code, members only,
 * upsert with server time, tombstones, pull since), in memory over HTTP.
 * The app talks to it when localStorage 'rasoi:sync:test-url' is set.
 */
const http = require('node:http')

function startSyncServer(port = 4199) {
  const households = new Map() // id -> { code, members:Set }
  const rows = new Map() // `${hh}|${coll}|${id}` -> row
  let clock = Date.now()
  const now = () => new Date(Math.max(Date.now(), ++clock)).toISOString()
  const routes = {
    '/create': ({ code, device }) => {
      for (const h of households.values()) if (h.code === code.toUpperCase()) return { error: 'code-taken' }
      const id = 'srv-' + Math.random().toString(36).slice(2)
      households.set(id, { code: code.toUpperCase(), members: new Set([device]) })
      return { id }
    },
    '/join': ({ code, device }) => {
      for (const [id, h] of households) if (h.code === code.trim().toUpperCase()) return h.members.add(device), { id }
      return { id: null }
    },
    '/push': ({ hh, rows: list, device }) => {
      if (!households.get(hh)?.members.has(device)) throw new Error('not a member')
      for (const r of list) rows.set(`${hh}|${r.coll}|${r.id}`, { hh, coll: r.coll, id: r.id, data: r.data ?? null, deleted: !!r.deleted, updated_at: now() })
      return { ok: true }
    },
    '/pull': ({ hh, since, device }) => {
      if (!households.get(hh)?.members.has(device)) throw new Error('not a member')
      const out = [...rows.values()].filter((r) => r.hh === hh && (!since || r.updated_at > since)).sort((a, b) => a.updated_at.localeCompare(b.updated_at))
      return { rows: out.map(({ hh: _, ...r }) => r) }
    },
  }
  const server = http.createServer((req, res) => {
    res.setHeader('access-control-allow-origin', '*')
    res.setHeader('access-control-allow-headers', 'content-type')
    if (req.method === 'OPTIONS') return res.end()
    let body = ''
    req.on('data', (d) => (body += d))
    req.on('end', () => {
      try {
        const out = routes[req.url](JSON.parse(body || '{}'))
        res.setHeader('content-type', 'application/json')
        res.end(JSON.stringify(out))
      } catch (e) {
        res.statusCode = 403
        res.end(JSON.stringify({ error: e.message }))
      }
    })
  })
  return new Promise((resolve) => server.listen(port, () => resolve({ close: () => server.close(), stats: () => ({ households: households.size, rows: rows.size }) })))
}

module.exports = { startSyncServer }
