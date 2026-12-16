import { createHash } from 'node:crypto'
import { DatabaseSync } from 'node:sqlite'
import { resolve } from 'node:path'
import { createClient } from '@supabase/supabase-js'

const tables = ['users','profiles','cycles','daily_logs','wellness_checkins','pcos_results','pcos_symptoms','student_events','nutrition_preferences','saved_meals','user_notes','app_settings','app_state']
const id = process.argv.find((arg) => arg.startsWith('--user-id='))?.slice('--user-id='.length)
const dbArg = process.argv.find((arg) => arg.startsWith('--db='))?.slice('--db='.length)
const sqlitePath = resolve(dbArg ?? process.env.PERIOD_PAL_DB ?? 'server/data/period-pal.sqlite')
const url = process.env.SUPABASE_URL
const key = process.env.SUPABASE_SECRET_KEY

if (!id || !/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(id)) {
  console.error('Pass the first account UUID explicitly: npm run migrate:supabase -- --user-id=<UUID>')
  process.exit(2)
}
if (!url || !key) {
  console.error('Migration requires SUPABASE_URL and SUPABASE_SECRET_KEY in the local server environment. The secret key is used only by this one-time trusted script.')
  process.exit(2)
}

const db = new DatabaseSync(sqlitePath, { readOnly: true })
const integrity = db.prepare('PRAGMA integrity_check').all().map((row) => row.integrity_check)
const foreignKeys = db.prepare('PRAGMA foreign_key_check').all()
if (integrity.length !== 1 || integrity[0] !== 'ok' || foreignKeys.length) throw new Error('SQLite integrity or foreign-key validation failed; import stopped.')
const sqlite = Object.fromEntries(tables.map((table) => [table, db.prepare(`SELECT * FROM "${table}"`).all()]))
db.close()

function decode(table, row) {
  const result = { ...row }
  for (const column of ['payload','symptoms_json']) if (typeof result[column] === 'string') {
    try { result[column] = JSON.parse(result[column]) } catch { throw new Error(`SQLite ${table}.${column} contains invalid JSON; import stopped.`) }
  }
  if ('user_id' in result && result.user_id !== 'local') throw new Error(`SQLite ${table} contains an unexpected profile owner; import stopped.`)
  if ('user_id' in result) result.user_id = id
  if (table === 'users') result.id = id
  if (table === 'profiles') result.id = id
  if (table === 'app_state') result.id = id
  return result
}
const rows = Object.fromEntries(tables.map((table) => [table, sqlite[table].map((row) => decode(table, row))]))
const hash = createHash('sha256').update(JSON.stringify(rows)).digest('hex')
const admin = createClient(url, key, { auth: { autoRefreshToken: false, persistSession: false } })
const account = await admin.auth.admin.getUserById(id)
if (account.error || !account.data?.user) throw new Error('The supplied UUID does not belong to a Supabase Auth account.')

const start = await admin.rpc('begin_legacy_import', { p_user_id: id, p_hash: hash })
if (start.error) throw new Error(`Import preflight refused: ${start.error.message}`)
if (start.data?.alreadyImported) {
  console.log(JSON.stringify({ status: 'already-imported', userId: id, sourceHash: hash, counts: Object.fromEntries(tables.map((table) => [table, rows[table].length])) }, null, 2))
  process.exit(0)
}

// Preserve the account row's import marker while carrying forward SQLite's timestamps.
const oldUser = rows.users[0]
if (oldUser) {
  const result = await admin.from('users').update({ created_at: oldUser.created_at, updated_at: oldUser.updated_at }).eq('id', id)
  if (result.error) throw new Error('Could not preserve the source user timestamps.')
}
const order = tables.filter((table) => table !== 'users')
for (const table of order) {
  const items = rows[table]
  if (!items.length) continue
  const conflict = ['profiles','nutrition_preferences','app_state'].includes(table) ? 'user_id' : 'user_id,id'
  for (let offset = 0; offset < items.length; offset += 500) {
    const result = await admin.from(table).upsert(items.slice(offset, offset + 500), { onConflict: conflict })
    if (result.error) throw new Error(`Import stopped while writing ${table}. Re-run with the same account and unchanged source file to safely resume.`)
  }
}

const verified = {}
for (const table of tables.slice(1)) {
  const result = await admin.from(table).select('id', { count: 'exact', head: true }).eq('user_id', id)
  if (result.error || result.count !== rows[table].length) throw new Error(`Destination count verification failed for ${table}; rerun with the same source to resume.`)
  verified[table] = result.count
}
const finished = await admin.rpc('finish_legacy_import', { p_user_id: id, p_hash: hash })
if (finished.error) throw new Error('Imported rows are present, but the completion marker could not be written. Retry with the same source and account.')
console.log(JSON.stringify({ status: 'complete', userId: id, sourceHash: hash, sourceSqlite: sqlitePath, readOnlySource: true, sqliteIntegrity: integrity[0], sqliteForeignKeyViolations: foreignKeys.length, verifiedDestinationCounts: verified }, null, 2))
