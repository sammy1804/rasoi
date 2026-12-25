import { useSyncExternalStore } from 'react'
import { commit, getDB, subscribe } from '@/data/store'
import type { ID } from '@/data/types'
import { joinCode } from '@/lib/utils'
import { syncConfig } from './config'
import { SYNCED, applyRows, changes, householdIdIn, type Row, type Shadow } from './engine'
import { httpRemote, supabaseRemote, type Remote } from './remote'

/**
 * Keeps this phone's households in step with the server.
 *  - A change here is sent ~half a second later (batched).
 *  - Changes from the other phone arrive live, and again whenever the app is
 *    opened, comes back online, or every minute (phones put sockets to sleep).
 *  - Offline changes wait in place: the shadow still says the server hasn't
 *    seen them, so they go out on the next successful sync.
 * Which households sync, and what the server last saw, is kept per phone.
 */

const STATE_KEY = 'rasoi:sync:v1'
const DEMO_CODES = new Set(['RASOI1', 'RASOI2'])

interface Link {
  remote: string
  since: string | null
}
interface State {
  links: Record<ID, Link>
  shadow: Record<string, Shadow>
}

export type SyncPhase = 'off' | 'idle' | 'syncing' | 'offline' | 'error'
export interface SyncStatus {
  available: boolean
  kind?: 'supabase' | 'test'
  phase: SyncPhase
  lastSynced?: string
  error?: string
}

let state: State = load()
let remote: Remote | null = null
let status: SyncStatus = { available: false, phase: 'off' }
const statusListeners = new Set<() => void>()
const listening = new Map<string, () => void>()
let started = false
let pushTimer: ReturnType<typeof setTimeout> | undefined
let running: Promise<void> | null = null
let again = false

function load(): State {
  try {
    const s = JSON.parse(localStorage.getItem(STATE_KEY) ?? '') as State
    if (s && s.links && s.shadow) return s
  } catch {
    /* first run */
  }
  return { links: {}, shadow: {} }
}
function save() {
  try {
    localStorage.setItem(STATE_KEY, JSON.stringify(state))
  } catch {
    /* quota: syncing still works this session */
  }
}
function setStatus(patch: Partial<SyncStatus>) {
  status = { ...status, ...patch }
  statusListeners.forEach((l) => l())
}

export function getSyncStatus() {
  return status
}
export function useSyncStatus(): SyncStatus {
  return useSyncExternalStore(
    (fn) => {
      statusListeners.add(fn)
      return () => statusListeners.delete(fn)
    },
    () => status,
    () => status,
  )
}

export const isLinked = (householdId: ID) => !!state.links[householdId]

/** Start syncing (once, at app start). Does nothing where no server is configured. */
export function startSync() {
  if (started) return
  started = true
  const cfg = syncConfig()
  if (!cfg) return
  remote = cfg.kind === 'test' ? httpRemote(cfg.url) : supabaseRemote(cfg.url, cfg.key)
  setStatus({ available: true, kind: cfg.kind, phase: Object.keys(state.links).length ? 'idle' : 'off' })
  subscribe(() => {
    clearTimeout(pushTimer)
    pushTimer = setTimeout(() => void syncNow(), 500)
  })
  window.addEventListener('online', () => void syncNow())
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'visible') void syncNow()
  })
  setInterval(() => void syncNow(), 60_000)
  void syncNow()
}

/** Send what changed here, then take in what changed elsewhere. Safe to call any time. */
export function syncNow(): Promise<void> {
  if (!remote) return Promise.resolve()
  if (running) {
    again = true
    return running
  }
  running = (async () => {
    do {
      again = false
      await syncOnce()
    } while (again)
  })().finally(() => {
    running = null
  })
  return running
}

async function syncOnce() {
  const r = remote!
  const ids = Object.keys(state.links)
  if (!ids.length) return
  setStatus({ phase: 'syncing' })
  try {
    for (const hh of ids) {
      const link = state.links[hh]
      // household gone from this phone (reset, demo, data brought in): stop syncing it, delete nothing on the server
      if (!getDB().households[hh]) {
        stopListening(link.remote)
        delete state.links[hh]
        delete state.shadow[link.remote]
        save()
        continue
      }
      const shadow = state.shadow[link.remote] ?? {}
      const out = changes(getDB(), hh, shadow)
      if (out.rows.length) {
        await r.push(link.remote, out.rows)
        state.shadow[link.remote] = { ...(state.shadow[link.remote] ?? {}), ...(out.hashes as Shadow) }
        save()
      }
      // overlap a little: a write can commit with a slightly earlier server time than one already seen
      const since = link.since ? new Date(new Date(link.since).getTime() - 10_000).toISOString() : null
      const rows = await r.pull(link.remote, since)
      take(hh, rows)
      listen(hh)
    }
    setStatus({ phase: 'idle', lastSynced: new Date().toISOString(), error: undefined })
  } catch (e) {
    const offline = typeof navigator !== 'undefined' && navigator.onLine === false
    setStatus({ phase: offline ? 'offline' : 'error', error: offline ? undefined : (e as Error).message })
  }
}

/** Apply rows from the server to this phone. */
function take(hh: ID, rows: Row[]) {
  const link = state.links[hh]
  if (!link || !rows.length) return
  const before = state.shadow[link.remote] ?? {}
  // dry run on shallow copies of the tables, so nothing re-renders when nothing changed
  const db = getDB()
  const trial = { ...db }
  for (const k of SYNCED) (trial as unknown as Record<string, unknown>)[k] = { ...db[k] }
  const res = applyRows(trial, rows, before)
  state.shadow[link.remote] = res.shadow
  for (const row of rows) if (row.updated_at && (!link.since || row.updated_at > link.since)) link.since = row.updated_at
  save()
  if (res.changed) commit((d) => void applyRows(d, rows, before))
}

function listen(hh: ID) {
  const link = state.links[hh]
  if (!link || listening.has(link.remote)) return
  listening.set(
    link.remote,
    remote!.listen(link.remote, (rows) => {
      if (state.links[hh]) take(hh, rows)
    }),
  )
}
function stopListening(remoteId: string) {
  listening.get(remoteId)?.()
  listening.delete(remoteId)
}

/**
 * Start syncing a household that is on this phone (a new one, or one made before
 * syncing existed). Demo codes work on every phone, so a demo household gets a
 * code of its own first.
 */
export async function linkHousehold(householdId: ID): Promise<{ error?: string }> {
  if (!remote) return { error: 'Syncing is not set up on this copy of the app.' }
  if (state.links[householdId]) return {}
  try {
    for (let tries = 0; tries < 5; tries++) {
      const h = getDB().households[householdId]
      if (!h) return { error: 'Household not found.' }
      if (DEMO_CODES.has(h.code)) {
        recode(householdId)
        continue
      }
      // the same household may already be on the server from another phone (data copied across): join it
      const existing = await remote.join(h.code)
      if (existing) {
        const rows = await remote.pull(existing, null)
        if (householdIdIn(rows) === householdId) {
          state.links[householdId] = { remote: existing, since: null }
          state.shadow[existing] = state.shadow[existing] ?? {}
          save()
          setStatus({ phase: 'idle' })
          await syncNow()
          return {}
        }
        recode(householdId)
        continue
      }
      const res = await remote.create(h.code)
      if (res.error === 'code-taken') {
        recode(householdId)
        continue
      }
      state.links[householdId] = { remote: res.id!, since: null }
      state.shadow[res.id!] = {}
      save()
      setStatus({ phase: 'idle' })
      await syncNow()
      return {}
    }
    return { error: 'Could not find a free code. Try again.' }
  } catch (e) {
    setStatus({ phase: 'error', error: (e as Error).message })
    return { error: 'Could not reach the sync server. Check the internet and try again.' }
  }
}

function recode(householdId: ID) {
  const taken = new Set(Object.values(getDB().households).map((x) => x.code))
  let code = joinCode()
  while (taken.has(code) || DEMO_CODES.has(code)) code = joinCode()
  commit((d) => {
    if (d.households[householdId]) d.households[householdId].code = code
  })
}

/**
 * Join a household by code from the server and bring its data onto this phone.
 * Returns the household's id here, or why it didn't work.
 */
export async function joinRemote(code: string): Promise<{ householdId?: ID; error?: 'not-found' | 'offline' | 'off' }> {
  if (!remote) return { error: 'off' }
  try {
    const id = await remote.join(code.trim().toUpperCase())
    if (!id) return { error: 'not-found' }
    const rows = await remote.pull(id, null)
    const hh = householdIdIn(rows)
    if (!hh) return { error: 'not-found' }
    // a stale link to the same server household under another id: drop it
    for (const [local, l] of Object.entries(state.links)) if (l.remote === id && local !== hh) delete state.links[local]
    state.links[hh] = { remote: id, since: null }
    state.shadow[id] = state.shadow[id] ?? {}
    save()
    take(hh, rows)
    setStatus({ phase: 'idle', lastSynced: new Date().toISOString() })
    listen(hh)
    return { householdId: hh }
  } catch (e) {
    setStatus({ phase: 'error', error: (e as Error).message })
    return { error: 'offline' }
  }
}

/** Stop syncing a household on this phone (its data stays here and on the server). */
export function unlinkHousehold(householdId: ID) {
  const link = state.links[householdId]
  if (!link) return
  stopListening(link.remote)
  delete state.links[householdId]
  delete state.shadow[link.remote]
  save()
  setStatus({ phase: Object.keys(state.links).length ? 'idle' : 'off' })
}
