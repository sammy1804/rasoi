import type { DB, ID } from '@/data/types'

/**
 * The pure part of syncing: which records belong to a household, what changed
 * since the server last saw them, and how to apply records that arrive.
 *
 * Every phone keeps the whole DB. A household's records travel as rows
 * `{ coll, id, data }` (one entry of a DB table each). The "shadow" remembers
 * a hash of each record as the server has it: a record whose hash differs was
 * changed on this phone, a shadow key whose record is gone was deleted here.
 */

export type Coll = Exclude<keyof DB, 'version'>

/** Tables shared within a household. The cook's own app data (cookAccounts, cookHouses) stays on her phone. */
export const SYNCED: Coll[] = [
  'households',
  'members',
  'users',
  'mealPlans',
  'meals',
  'foods',
  'recipes',
  'foodLogs',
  'weightLogs',
  'waterLogs',
  'choices',
  'cooks',
  'cookLeaves',
  'groceryChecks',
  'spendLogs',
  'activityLogs',
]

export interface Row {
  coll: string
  id: string
  data: unknown
  deleted?: boolean
  updated_at?: string
}

export type Shadow = Record<string, string>

export const keyOf = (coll: string, id: string) => `${coll}/${id}`

/** Small fast string hash (cyrb53) — only used to notice changes. */
export function hash(s: string): string {
  let h1 = 0xdeadbeef
  let h2 = 0x41c6ce57
  for (let i = 0; i < s.length; i++) {
    const c = s.charCodeAt(i)
    h1 = Math.imul(h1 ^ c, 2654435761)
    h2 = Math.imul(h2 ^ c, 1597334677)
  }
  h1 = Math.imul(h1 ^ (h1 >>> 16), 2246822507) ^ Math.imul(h2 ^ (h2 >>> 13), 3266489909)
  h2 = Math.imul(h2 ^ (h2 >>> 16), 2246822507) ^ Math.imul(h1 ^ (h1 >>> 13), 3266489909)
  return (4294967296 * (2097151 & h2) + (h1 >>> 0)).toString(36)
}

export const hashOf = (data: unknown) => hash(JSON.stringify(data))

/** Every record of the household, by table. */
export function recordsOf(db: DB, hh: ID): { coll: Coll; id: string; data: unknown }[] {
  const out: { coll: Coll; id: string; data: unknown }[] = []
  const add = (coll: Coll, keep: (r: never) => boolean) => {
    for (const [id, r] of Object.entries(db[coll] as Record<string, unknown>)) if (keep(r as never)) out.push({ coll, id, data: r })
  }
  if (!db.households[hh]) return out
  const users = new Set(Object.values(db.members).filter((m) => m.householdId === hh).map((m) => m.userId))
  const plans = new Set(Object.values(db.mealPlans).filter((p) => p.householdId === hh).map((p) => p.id))
  const cooks = new Set(Object.values(db.cooks).filter((c) => c.householdId === hh).map((c) => c.id))
  const inHh = (r: { householdId?: ID }) => r.householdId === hh
  const byUser = (r: { userId: ID }) => users.has(r.userId)
  add('households', (r: { id: ID }) => r.id === hh)
  add('members', inHh)
  add('users', (r: { id: ID }) => users.has(r.id))
  add('mealPlans', inHh)
  add('meals', (r: { mealPlanId: ID }) => plans.has(r.mealPlanId))
  add('foods', inHh)
  add('recipes', inHh)
  add('foodLogs', inHh)
  add('weightLogs', byUser)
  add('waterLogs', byUser)
  add('choices', byUser)
  add('cooks', inHh)
  add('cookLeaves', (r: { cookId: ID }) => cooks.has(r.cookId))
  add('groceryChecks', inHh)
  add('spendLogs', inHh)
  add('activityLogs', byUser)
  return out
}

/**
 * What this phone has to send: records that differ from the shadow, and
 * deletions (a key the server has whose record is gone from this phone).
 * A record merely out of the household's reach (e.g. a meal whose plan hasn't
 * arrived yet) is not a deletion — only a missing record is.
 */
export function changes(db: DB, hh: ID, shadow: Shadow): { rows: Row[]; hashes: Record<string, string | null> } {
  const rows: Row[] = []
  const hashes: Record<string, string | null> = {}
  for (const r of recordsOf(db, hh)) {
    const k = keyOf(r.coll, r.id)
    const h = hashOf(r.data)
    if (shadow[k] !== h) {
      rows.push({ coll: r.coll, id: r.id, data: r.data })
      hashes[k] = h
    }
  }
  for (const k of Object.keys(shadow)) {
    if (shadow[k] === 'x') continue // already deleted on the server
    const i = k.indexOf('/')
    const coll = k.slice(0, i) as Coll
    const id = k.slice(i + 1)
    if (!SYNCED.includes(coll)) continue
    if (!(id in (db[coll] as Record<string, unknown>))) {
      rows.push({ coll, id, data: null, deleted: true })
      hashes[k] = 'x'
    }
  }
  return { rows, hashes }
}

/**
 * Apply rows from the server. Returns the new shadow entries, and whether the
 * DB changed. A record this phone changed and hasn't sent yet keeps the local
 * version (it is sent next and wins); everything else takes the server's.
 */
export function applyRows(draft: DB, rows: Row[], shadow: Shadow): { changed: boolean; shadow: Shadow } {
  let changed = false
  const next: Shadow = { ...shadow }
  for (const row of rows) {
    const coll = row.coll as Coll
    if (!SYNCED.includes(coll)) continue
    const table = draft[coll] as Record<string, unknown>
    const k = keyOf(coll, row.id)
    const local = table[row.id]
    const pendingHere = local !== undefined ? hashOf(local) !== shadow[k] : shadow[k] !== undefined && shadow[k] !== 'x'
    if (row.deleted) {
      next[k] = 'x'
      if (local !== undefined && !pendingHere) {
        delete table[row.id]
        changed = true
      }
      continue
    }
    const h = hashOf(row.data)
    next[k] = h
    if (pendingHere && local !== undefined) continue
    if (local === undefined || hashOf(local) !== h) {
      table[row.id] = row.data
      changed = true
    }
  }
  return { changed, shadow: next }
}

/** The household a phone has after joining: the household row carries the creator's local id. */
export function householdIdIn(rows: Row[]): ID | undefined {
  const r = rows.find((x) => x.coll === 'households' && !x.deleted)
  return r?.id
}
