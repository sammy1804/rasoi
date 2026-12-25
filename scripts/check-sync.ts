/**
 * Sync checks, no network needed:
 *  1. supabase/schema.sql on a real Postgres (PGlite), with Supabase's auth.uid()
 *     stood in: create/join by code, row level security between households,
 *     tombstones, server time ordering.
 *  2. The sync engine with two simulated phones sharing one server: edits,
 *     deletes, offline edits, and the same record changed on both phones.
 * Run: npm run check:sync
 */
import { readFileSync } from 'node:fs'
import { PGlite } from '@electric-sql/pglite'
import { applyRows, changes, householdIdIn, recordsOf, type Row, type Shadow } from '../src/sync/engine'
import { emptyDB } from '../src/data/store'
import type { DB } from '../src/data/types'

let failed = 0
let passed = 0
const ok = (cond: unknown, what: string) => {
  if (cond) passed++
  else {
    failed++
    console.log('  ✗', what)
  }
}

async function sqlChecks() {
  console.log('Schema on Postgres')
  const pg = new PGlite()
  // what Supabase provides: roles, the auth schema and auth.uid() from the signed-in user's token
  await pg.exec(`
    create role anon nologin; create role authenticated nologin;
    create schema auth;
    create function auth.uid() returns uuid language sql stable as $$ select nullif(current_setting('request.jwt.claim.sub', true), '')::uuid $$;
    grant usage on schema auth, public to anon, authenticated;
    grant execute on function auth.uid() to anon, authenticated;
  `)
  await pg.exec(readFileSync(new URL('../supabase/schema.sql', import.meta.url), 'utf8'))
  await pg.exec(readFileSync(new URL('../supabase/schema.sql', import.meta.url), 'utf8')) // safe to run twice

  const A = '00000000-0000-4000-8000-00000000000a'
  const B = '00000000-0000-4000-8000-00000000000b'
  const C = '00000000-0000-4000-8000-00000000000c'
  const as = async <T,>(user: string, sql: string, params: unknown[] = []) => {
    await pg.exec(`reset role; select set_config('request.jwt.claim.sub', '${user}', false); set role authenticated;`)
    try {
      return (await pg.query<T>(sql, params)).rows
    } finally {
      await pg.exec('reset role')
    }
  }
  const fails = async (user: string, sql: string, params: unknown[] = []) => {
    try {
      await as(user, sql, params)
      return false
    } catch {
      return true
    }
  }

  const [{ create_household: hh }] = await as<{ create_household: string }>(A, `select public.create_household('abc234')`)
  ok(hh, 'create_household returns an id')
  ok(await fails(B, `select public.create_household('ABC234')`), 'the same code cannot be taken twice')
  await as(A, `insert into public.records (household_id, coll, id, data) values ($1, 'foodLogs', 'l1', '{"kcal":100}')`, [hh])
  ok((await as(C, `select * from public.records`)).length === 0, 'a stranger sees no records')
  ok((await as(C, `select * from public.households`)).length === 0, 'a stranger sees no households')
  ok(await fails(C, `insert into public.records (household_id, coll, id, data) values ($1, 'foodLogs', 'x', '{}')`, [hh]), 'a stranger cannot write records')
  ok((await as<{ join_household: string | null }>(C, `select public.join_household('ZZZZZZ')`))[0].join_household === null, 'a wrong code finds nothing')
  const [{ join_household: joined }] = await as<{ join_household: string }>(B, `select public.join_household(' abc234 ')`)
  ok(joined === hh, 'joining by code (any case, spaces) finds the household')
  await as(B, `select public.join_household('ABC234')`)
  ok((await as(B, `select * from public.members`)).length === 2, 'joining twice adds the phone once')
  const seen = await as<{ data: { kcal: number }; updated_by: string }>(B, `select data, updated_by from public.records where household_id = $1`, [hh])
  ok(seen.length === 1 && seen[0].data.kcal === 100 && seen[0].updated_by === A, 'a member reads the household records')
  const [{ updated_at: t1 }] = await as<{ updated_at: string }>(A, `select updated_at from public.records where id = 'l1'`)
  await as(
    B,
    `insert into public.records (household_id, coll, id, data, deleted) values ($1, 'foodLogs', 'l1', null, true)
     on conflict (household_id, coll, id) do update set data = excluded.data, deleted = excluded.deleted`,
    [hh],
  )
  const [after] = await as<{ deleted: boolean; updated_at: string; updated_by: string }>(A, `select deleted, updated_at, updated_by from public.records where id = 'l1'`)
  ok(after.deleted && new Date(after.updated_at) > new Date(t1) && after.updated_by === B, 'an upsert becomes a tombstone with a newer server time')
  ok(await fails(A, `delete from public.records`) || (await as(A, `select * from public.records`)).length === 1, 'records cannot be hard-deleted')
  ok(await fails(B, `update public.records set household_id = gen_random_uuid()`), 'records cannot be moved to another household')
  await pg.close()
}

/* ———— two phones and a server, in memory ———— */

interface Server {
  rows: Map<string, Row & { updated_at: string }>
  clock: number
}
const server: Server = { rows: new Map(), clock: Date.UTC(2026, 0, 1) }
const push = (rows: Row[]) => {
  for (const r of rows) server.rows.set(`${r.coll}/${r.id}`, { ...structuredClone(r), updated_at: new Date(++server.clock).toISOString() })
}
const pull = (since: string | null) => [...server.rows.values()].filter((r) => !since || r.updated_at > since).sort((a, b) => a.updated_at.localeCompare(b.updated_at))

class Phone {
  db: DB = emptyDB()
  shadow: Shadow = {}
  since: string | null = null
  constructor(public hh: string) {}
  sync() {
    const out = changes(this.db, this.hh, this.shadow)
    push(out.rows)
    Object.assign(this.shadow, out.hashes)
    const rows = pull(this.since)
    const draft = structuredClone(this.db)
    const res = applyRows(draft, rows, this.shadow)
    this.db = draft
    this.shadow = res.shadow
    for (const r of rows) if (!this.since || r.updated_at! > this.since) this.since = r.updated_at!
  }
}

function engineChecks() {
  console.log('Sync engine with two phones')
  const a = new Phone('h1')
  const now = '2026-01-01T00:00:00.000Z'
  a.db.households.h1 = { id: 'h1', name: 'Home', code: 'ABC234', createdBy: 'u1', createdAt: now } as DB['households'][string]
  a.db.users.u1 = { id: 'u1', name: 'Samridhi', createdAt: now }
  a.db.users.u2 = { id: 'u2', name: 'Naina', createdAt: now }
  a.db.members.m1 = { id: 'm1', householdId: 'h1', userId: 'u1' } as DB['members'][string]
  a.db.members.m2 = { id: 'm2', householdId: 'h1', userId: 'u2' } as DB['members'][string]
  a.db.mealPlans.p1 = { id: 'p1', householdId: 'h1', name: 'Our week', createdAt: now }
  a.db.meals.k1 = { id: 'k1', mealPlanId: 'p1', day: 1, slot: 'lunch', items: [] } as DB['meals'][string]
  a.db.waterLogs['u1|2026-01-01'] = { userId: 'u1', date: '2026-01-01', glasses: 3 } as DB['waterLogs'][string]
  // something of another household on the same phone, and the cook's own data, never travel
  a.db.households.h9 = { id: 'h9', name: 'Other', code: 'QQQ234', createdBy: 'u9', createdAt: now } as DB['households'][string]
  a.db.users.u9 = { id: 'u9', name: 'Someone', createdAt: now }
  a.db.cookAccounts.c1 = { userId: 'c1', name: 'Sunita', language: 'hi', createdAt: now } as DB['cookAccounts'][string]
  a.sync()
  ok(server.rows.size === 8, `the household's 8 records go up (got ${server.rows.size})`)
  ok(![...server.rows.keys()].some((k) => k.includes('h9') || k.includes('u9') || k.startsWith('cookAccounts')), 'other households and the cook app stay on the phone')
  ok(changes(a.db, 'h1', a.shadow).rows.length === 0, 'nothing to send right after syncing')

  // the second phone joins: it learns its household id from the rows
  const rows = pull(null)
  const b = new Phone(householdIdIn(rows)!)
  ok(b.hh === 'h1', 'joining phone finds the household id')
  b.sync()
  ok(JSON.stringify(recordsOf(b.db, 'h1')) === JSON.stringify(recordsOf(a.db, 'h1')), 'the second phone has the same household')

  // edits both ways
  b.db.foodLogs.l1 = { id: 'l1', householdId: 'h1', userId: 'u2', date: '2026-01-01', slot: 'lunch', foodId: 'rice', status: 'eaten', amount: 1, unit: 'cup', fraction: 1 } as DB['foodLogs'][string]
  b.db.waterLogs['u1|2026-01-01'].glasses = 5
  b.sync()
  a.sync()
  ok(a.db.foodLogs.l1?.userId === 'u2', "Naina's log reaches the first phone")
  ok(a.db.waterLogs['u1|2026-01-01'].glasses === 5, 'a changed record reaches the first phone')
  ok(changes(a.db, 'h1', a.shadow).rows.length === 0, 'received records are not sent back')

  // delete on one phone
  delete a.db.foodLogs.l1
  a.sync()
  b.sync()
  ok(!b.db.foodLogs.l1, 'a deletion reaches the other phone')
  ok(server.rows.get('foodLogs/l1')?.deleted, 'the server keeps a tombstone')

  // the same record changed on both phones before either syncs: the one sent last wins, both agree
  a.db.waterLogs['u1|2026-01-01'].glasses = 6
  b.db.waterLogs['u1|2026-01-01'].glasses = 7
  a.sync()
  b.sync()
  a.sync()
  ok(a.db.waterLogs['u1|2026-01-01'].glasses === 7 && b.db.waterLogs['u1|2026-01-01'].glasses === 7, 'both phones settle on the last change')

  // a record that arrives before its parent is not taken for a deletion
  const loneMeal = { coll: 'meals', id: 'k2', data: { id: 'k2', mealPlanId: 'p2', day: 2, slot: 'dinner', items: [] }, updated_at: new Date(++server.clock).toISOString() }
  server.rows.set('meals/k2', loneMeal)
  a.sync()
  ok(a.db.meals.k2 && !changes(a.db, 'h1', a.shadow).rows.some((r) => r.deleted), 'an orphan record is kept, not deleted')

  // offline: edits pile up and go out together later
  const shadowBefore = { ...b.shadow }
  b.db.spendLogs.s1 = { id: 's1', householdId: 'h1', date: '2026-01-02', shop: 'quick', amount: 450, createdAt: now } as DB['spendLogs'][string]
  b.db.choices['u2|2026-01-02|i1'] = { userId: 'u2', date: '2026-01-02', mealItemId: 'i1', altIndex: 1 } as DB['choices'][string]
  ok(changes(b.db, 'h1', shadowBefore).rows.length === 2, 'offline edits are both waiting')
  b.sync()
  a.sync()
  ok(a.db.spendLogs.s1?.amount === 450 && a.db.choices['u2|2026-01-02|i1'], 'offline edits arrive after reconnecting')

  // a local edit not yet sent survives an incoming older version of the same record
  const shadow = { ...a.shadow }
  a.db.spendLogs.s1.amount = 500
  const res = applyRows(a.db, [{ coll: 'spendLogs', id: 's1', data: { ...a.db.spendLogs.s1, amount: 450 } }], shadow)
  ok(a.db.spendLogs.s1.amount === 500 && !res.changed, 'an unsent edit is not overwritten')
}

await sqlChecks()
engineChecks()
console.log(failed ? `${failed} sync check(s) failed, ${passed} passed` : `All ${passed} sync checks passed`)
process.exit(failed ? 1 : 0)
