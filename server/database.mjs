// Legacy local SQLite store retained for recovery and offline inspection only.
// The active Express runtime uses Supabase; the cloud importer reads SQLite read-only.
import { mkdirSync, copyFileSync, readdirSync, rmSync } from 'node:fs'
import { dirname, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { DatabaseSync } from 'node:sqlite'

const here = dirname(fileURLToPath(import.meta.url))
export const databasePath = resolve(process.env.PERIOD_PAL_DB ?? resolve(here, 'data', 'period-pal.sqlite'))
mkdirSync(dirname(databasePath), { recursive: true })
const db = new DatabaseSync(databasePath)
db.exec('PRAGMA journal_mode=WAL; PRAGMA foreign_keys=ON; PRAGMA busy_timeout=5000;')
db.exec('PRAGMA secure_delete=ON;')

// Preserve the earlier payload-only schema and its rows before installing v1.
for (const table of ['profiles','cycles','daily_logs','wellness_checkins','pcos_results','pcos_symptoms','student_events','saved_meals','user_notes','app_settings','app_state']) {
  const exists = db.prepare("SELECT 1 FROM sqlite_master WHERE type='table' AND name=?").get(table)
  if (!exists) continue
  const cols = db.prepare(`PRAGMA table_info(${table})`).all().map((r) => r.name)
  if (!cols.includes('user_id') || !cols.includes('created_at') || !cols.includes('updated_at')) {
    const legacy = `legacy_${table}`
    if (!db.prepare("SELECT 1 FROM sqlite_master WHERE type='table' AND name=?").get(legacy)) db.exec(`ALTER TABLE ${table} RENAME TO ${legacy}`)
  }
}

const migrations = [
  `CREATE TABLE IF NOT EXISTS schema_migrations(version INTEGER PRIMARY KEY, applied_at TEXT NOT NULL);
   CREATE TABLE IF NOT EXISTS users(id TEXT PRIMARY KEY, created_at TEXT NOT NULL, updated_at TEXT NOT NULL);
   CREATE TABLE IF NOT EXISTS profiles(id TEXT PRIMARY KEY CHECK(id='local'), user_id TEXT NOT NULL UNIQUE REFERENCES users(id), name TEXT NOT NULL, diet TEXT NOT NULL, weight TEXT NOT NULL DEFAULT '', height TEXT NOT NULL DEFAULT '', age TEXT NOT NULL DEFAULT '', health_conditions TEXT NOT NULL DEFAULT '', payload TEXT NOT NULL, created_at TEXT NOT NULL, updated_at TEXT NOT NULL);
   CREATE TABLE IF NOT EXISTS cycles(id TEXT PRIMARY KEY, user_id TEXT NOT NULL REFERENCES users(id), start_date TEXT NOT NULL, end_date TEXT NOT NULL, flow TEXT, pain INTEGER CHECK(pain IS NULL OR pain BETWEEN 0 AND 10), symptoms_json TEXT NOT NULL DEFAULT '[]', payload TEXT NOT NULL, created_at TEXT NOT NULL, updated_at TEXT NOT NULL);
   CREATE TABLE IF NOT EXISTS daily_logs(id TEXT PRIMARY KEY, user_id TEXT NOT NULL REFERENCES users(id), entry_date TEXT NOT NULL, mood TEXT, energy TEXT, pain INTEGER, symptoms_json TEXT NOT NULL DEFAULT '[]', payload TEXT NOT NULL, created_at TEXT NOT NULL, updated_at TEXT NOT NULL);
   CREATE TABLE IF NOT EXISTS wellness_checkins(id TEXT PRIMARY KEY, user_id TEXT NOT NULL REFERENCES users(id), entry_date TEXT NOT NULL, payload TEXT NOT NULL, created_at TEXT NOT NULL, updated_at TEXT NOT NULL);
   CREATE TABLE IF NOT EXISTS pcos_results(id TEXT PRIMARY KEY, user_id TEXT NOT NULL REFERENCES users(id), completed_at TEXT NOT NULL, payload TEXT NOT NULL, created_at TEXT NOT NULL, updated_at TEXT NOT NULL);
   CREATE TABLE IF NOT EXISTS pcos_symptoms(id TEXT PRIMARY KEY, user_id TEXT NOT NULL REFERENCES users(id), entry_date TEXT NOT NULL, payload TEXT NOT NULL, created_at TEXT NOT NULL, updated_at TEXT NOT NULL);
   CREATE TABLE IF NOT EXISTS student_events(id TEXT PRIMARY KEY, user_id TEXT NOT NULL REFERENCES users(id), event_date TEXT NOT NULL, title TEXT NOT NULL DEFAULT '', category TEXT NOT NULL DEFAULT '', payload TEXT NOT NULL, created_at TEXT NOT NULL, updated_at TEXT NOT NULL);
   CREATE TABLE IF NOT EXISTS nutrition_preferences(id TEXT PRIMARY KEY, user_id TEXT NOT NULL REFERENCES users(id), payload TEXT NOT NULL, created_at TEXT NOT NULL, updated_at TEXT NOT NULL);
   CREATE TABLE IF NOT EXISTS saved_meals(id TEXT PRIMARY KEY, user_id TEXT NOT NULL REFERENCES users(id), payload TEXT NOT NULL, created_at TEXT NOT NULL, updated_at TEXT NOT NULL);
   CREATE TABLE IF NOT EXISTS user_notes(id TEXT PRIMARY KEY, user_id TEXT NOT NULL REFERENCES users(id), entry_date TEXT NOT NULL, payload TEXT NOT NULL, created_at TEXT NOT NULL, updated_at TEXT NOT NULL);
   CREATE TABLE IF NOT EXISTS app_settings(id TEXT PRIMARY KEY, user_id TEXT NOT NULL REFERENCES users(id), setting_key TEXT NOT NULL, payload TEXT NOT NULL, created_at TEXT NOT NULL, updated_at TEXT NOT NULL);
   CREATE TABLE IF NOT EXISTS app_state(id TEXT PRIMARY KEY CHECK(id='local'), user_id TEXT NOT NULL REFERENCES users(id), payload TEXT NOT NULL, created_at TEXT NOT NULL, updated_at TEXT NOT NULL);
   CREATE INDEX IF NOT EXISTS idx_cycles_user_date ON cycles(user_id,start_date);
   CREATE INDEX IF NOT EXISTS idx_logs_user_date ON daily_logs(user_id,entry_date);
   CREATE INDEX IF NOT EXISTS idx_wellness_user_date ON wellness_checkins(user_id,entry_date);
   CREATE INDEX IF NOT EXISTS idx_pcos_user_date ON pcos_symptoms(user_id,entry_date);
   CREATE INDEX IF NOT EXISTS idx_events_user_date ON student_events(user_id,event_date);
   CREATE INDEX IF NOT EXISTS idx_notes_user_date ON user_notes(user_id,entry_date);
   INSERT OR IGNORE INTO schema_migrations VALUES(1, datetime('now'));`,
]
for (const migration of migrations) db.exec(migration)

const empty = { profile: { name: 'Friend', diet: 'Vegetarian', weight: '', height: '', age: '', healthConditions: '' }, cycles: [], logs: [], pcosResult: null, studentEvents: [], setupComplete: false, wellnessCheckins: [], pcosEntries: [], savedMeals: [], nutritionPreferences: { allergies: [], dislikes: [], budget: 'any' }, completedSuggestions: [], savedSuggestions: [] }
const now = () => new Date().toISOString()
const USER = 'local'
function transaction(fn) { db.exec('BEGIN IMMEDIATE'); try { const out = fn(); db.exec('COMMIT'); return out } catch (error) { db.exec('ROLLBACK'); throw error } }
function ensureUser() { const stamp = now(); db.prepare('INSERT OR IGNORE INTO users(id,created_at,updated_at) VALUES(?,?,?)').run(USER, stamp, stamp) }
function parse(value, fallback = null) { try { return JSON.parse(value) } catch { return fallback } }
function validRows(value) { return Array.isArray(value) ? value.filter((row) => row && typeof row.id === 'string' && row.id) : [] }
function purgeLocalBackups() { rmSync(resolve(dirname(databasePath),'backups'),{recursive:true,force:true}); db.exec('PRAGMA wal_checkpoint(TRUNCATE); VACUUM;') }

export function readData() {
  const row = db.prepare("SELECT payload FROM app_state WHERE id='local'").get()
  if (row) return { ...empty, ...parse(row.payload, {}) }
  const profile = db.prepare("SELECT payload FROM profiles WHERE id='local'").get()
  return { ...empty, ...(profile ? { profile: parse(profile.payload, empty.profile) } : {}), cycles: db.prepare('SELECT payload FROM cycles WHERE user_id=? ORDER BY start_date').all(USER).map((r) => parse(r.payload)), logs: db.prepare('SELECT payload FROM daily_logs WHERE user_id=? ORDER BY entry_date').all(USER).map((r) => parse(r.payload)), studentEvents: db.prepare('SELECT payload FROM student_events WHERE user_id=? ORDER BY event_date').all(USER).map((r) => parse(r.payload)) }
}
export function hasPersistedData() { return Boolean(db.prepare("SELECT 1 FROM app_state WHERE id='local'").get()) }

// Idempotent ID-based upserts retain rows omitted by a UI snapshot. User-initiated
// deletion is a separate explicit operation; routine saves never erase history.
export function writeData(input) {
  const previous = parse(db.prepare("SELECT payload FROM app_state WHERE id='local'").get()?.payload, {})
  const data = { ...empty, ...input, profile: { ...empty.profile, ...(input.profile ?? {}) } }
  // Treat UI state as an update stream: omitted IDs are not deletion requests.
  for (const collection of ['cycles','logs','studentEvents','wellnessCheckins','pcosEntries','savedMeals']) {
    const incoming = validRows(data[collection]); const byId = new Map(validRows(previous[collection]).map((row) => [row.id,row]))
    for (const row of incoming) byId.set(row.id,row)
    data[collection] = [...byId.values()]
  }
  transaction(() => {
    ensureUser(); const stamp = now()
    db.prepare('INSERT INTO profiles(id,user_id,name,diet,weight,height,age,health_conditions,payload,created_at,updated_at) VALUES(\'local\',?,?,?,?,?,?,?,?,?,?) ON CONFLICT(id) DO UPDATE SET name=excluded.name,diet=excluded.diet,weight=excluded.weight,height=excluded.height,age=excluded.age,health_conditions=excluded.health_conditions,payload=excluded.payload,updated_at=excluded.updated_at').run(USER,data.profile.name,data.profile.diet,data.profile.weight,data.profile.height,data.profile.age,data.profile.healthConditions,JSON.stringify(data.profile),stamp,stamp)
    const specs = [
      ['cycles',validRows(data.cycles),(r)=>[r.startDate,r.endDate,r.flow??null,r.pain??null,JSON.stringify(r.symptoms??[])]],
      ['daily_logs',validRows(data.logs),(r)=>[r.date,r.mood??null,r.energy??null,r.pain??null,JSON.stringify(r.symptoms??[])]],
      ['wellness_checkins',validRows(data.wellnessCheckins),(r)=>[r.date]],
      ['pcos_symptoms',validRows(data.pcosEntries),(r)=>[r.date]],
      ['student_events',validRows(data.studentEvents),(r)=>[r.date,r.title??'',r.category??'']],
      ['saved_meals',validRows(data.savedMeals),()=>[]],
    ]
    for (const [table, rows, fields] of specs) for (const r of rows) {
      const cols = table==='cycles' ? 'start_date,end_date,flow,pain,symptoms_json' : table==='daily_logs' ? 'entry_date,mood,energy,pain,symptoms_json' : table==='student_events' ? 'event_date,title,category' : table==='wellness_checkins'||table==='pcos_symptoms' ? 'entry_date' : ''
      const vals = fields(r); const names = cols ? cols+',' : ''
      const placeholders = Array(vals.length).fill('?').join(',')
      const updates = cols.split(',').filter(Boolean).map((c)=>`${c}=excluded.${c},`).join('')
      db.prepare(`INSERT INTO ${table}(id,user_id,${names}payload,created_at,updated_at) VALUES(?,?${vals.length ? ','+placeholders : ''},?,?,?) ON CONFLICT(id) DO UPDATE SET ${updates}payload=excluded.payload,updated_at=excluded.updated_at`).run(r.id,USER,...vals,JSON.stringify(r),stamp,stamp)
    }
    if (data.pcosResult) {
      const completed = data.pcosResult.completedAt ?? stamp
      db.prepare('INSERT INTO pcos_results(id,user_id,completed_at,payload,created_at,updated_at) VALUES(?,?,?,?,?,?) ON CONFLICT(id) DO UPDATE SET payload=excluded.payload,updated_at=excluded.updated_at').run(`assessment-${completed}`,USER,completed,JSON.stringify(data.pcosResult),stamp,stamp)
    }
    for (const [source, rows] of [['cycles',data.cycles],['logs',data.logs],['wellness',data.wellnessCheckins],['pcos',data.pcosEntries]]) for (const row of validRows(rows)) if (typeof row.notes==='string' && row.notes) {
      const noteId = `${source}:${row.id}`
      db.prepare('INSERT INTO user_notes(id,user_id,entry_date,payload,created_at,updated_at) VALUES(?,?,?,?,?,?) ON CONFLICT(id) DO UPDATE SET entry_date=excluded.entry_date,payload=excluded.payload,updated_at=excluded.updated_at').run(noteId,USER,row.date??row.startDate??stamp,JSON.stringify({source,recordId:row.id,note:row.notes}),stamp,stamp)
    }
    db.prepare("INSERT INTO nutrition_preferences(id,user_id,payload,created_at,updated_at) VALUES('nutrition',?,?,?,?) ON CONFLICT(id) DO UPDATE SET payload=excluded.payload,updated_at=excluded.updated_at").run(USER,JSON.stringify(data.nutritionPreferences),stamp,stamp)
    for (const [key,value] of [['completedSuggestions',data.completedSuggestions],['savedSuggestions',data.savedSuggestions],['setupComplete',data.setupComplete]]) db.prepare('INSERT INTO app_settings(id,user_id,setting_key,payload,created_at,updated_at) VALUES(?,?,?,?,?,?) ON CONFLICT(id) DO UPDATE SET payload=excluded.payload,updated_at=excluded.updated_at').run(key,USER,key,JSON.stringify(value),stamp,stamp)
    db.prepare("INSERT INTO app_state(id,user_id,payload,created_at,updated_at) VALUES('local',?,?,?,?) ON CONFLICT(id) DO UPDATE SET payload=excluded.payload,updated_at=excluded.updated_at").run(USER,JSON.stringify(data),stamp,stamp)
  })
  return data
}
export function clearData() {
  transaction(() => {
    for (const table of ['profiles','cycles','daily_logs','wellness_checkins','pcos_results','pcos_symptoms','student_events','nutrition_preferences','saved_meals','user_notes','app_settings','app_state']) db.prepare(`DELETE FROM ${table} WHERE user_id=?`).run(USER)
    db.prepare('DELETE FROM users WHERE id=?').run(USER)
    for(const table of ['profiles','cycles','daily_logs','wellness_checkins','pcos_results','pcos_symptoms','student_events','saved_meals','user_notes','app_settings','app_state']) {
      if(db.prepare("SELECT 1 FROM sqlite_master WHERE type='table' AND name=?").get(`legacy_${table}`)) db.exec(`DELETE FROM legacy_${table}`)
    }
  })
  purgeLocalBackups()
}

const recordCollections = { cycles:'cycles', logs:'daily_logs', dailyLogs:'daily_logs', wellnessCheckins:'wellness_checkins', pcosEntries:'pcos_symptoms', studentEvents:'student_events', savedMeals:'saved_meals' }
export function upsertRecord(collection, record) {
  const table = recordCollections[collection]
  if (!table) throw new Error('Unsupported record collection.')
  const data = readData(); const key = collection === 'dailyLogs' ? 'logs' : collection
  const rows = validRows(data[key]); const at = rows.findIndex((row) => row.id === record.id)
  if (at < 0) rows.push(record); else rows[at] = record
  data[key] = rows
  writeData(data)
  return record
}
export function deleteRecord(collection, id) {
  const table = recordCollections[collection]
  if (!table) throw new Error('Unsupported record collection.')
  const data = readData(); const key = collection === 'dailyLogs' ? 'logs' : collection
  const rows = validRows(data[key]); const filtered = rows.filter((row) => row.id !== id)
  if (filtered.length === rows.length) return false
  data[key] = filtered
  // This is an explicit user deletion, so update the canonical UI snapshot and
  // remove only that record from its normalized table inside the same transaction.
  transaction(() => {
    db.prepare(`DELETE FROM ${table} WHERE user_id=? AND id=?`).run(USER,id)
    db.prepare("UPDATE app_state SET payload=?,updated_at=? WHERE id='local' AND user_id=?").run(JSON.stringify(data),now(),USER)
    const source={cycles:'cycles',logs:'logs',dailyLogs:'logs',wellnessCheckins:'wellness',pcosEntries:'pcos'}[collection]
    if(source) db.prepare('DELETE FROM user_notes WHERE user_id=? AND id=?').run(USER,`${source}:${id}`)
  })
  purgeLocalBackups()
  return true
}
export function listNotes() { return db.prepare('SELECT id,entry_date AS date,payload,created_at AS createdAt,updated_at AS updatedAt FROM user_notes WHERE user_id=? ORDER BY entry_date DESC').all(USER).map((r)=>({...parse(r.payload,{}),id:r.id,date:r.date,createdAt:r.createdAt,updatedAt:r.updatedAt})) }
export function saveNote(note) {
  const stamp=now(); ensureUser()
  db.prepare('INSERT INTO user_notes(id,user_id,entry_date,payload,created_at,updated_at) VALUES(?,?,?,?,?,?) ON CONFLICT(id) DO UPDATE SET entry_date=excluded.entry_date,payload=excluded.payload,updated_at=excluded.updated_at').run(note.id,USER,note.date,JSON.stringify({text:note.text}),stamp,stamp)
  return listNotes().find((row)=>row.id===note.id)
}
export function deleteNote(id) { const removed=Boolean(db.prepare('DELETE FROM user_notes WHERE user_id=? AND id=?').run(USER,id).changes);if(removed)purgeLocalBackups();return removed }
export function listAssessments() { return db.prepare('SELECT id,completed_at AS completedAt,payload FROM pcos_results WHERE user_id=? ORDER BY completed_at DESC').all(USER).map((r)=>({...parse(r.payload,{}),id:r.id,completedAt:r.completedAt})) }
export function deleteAssessment(id) {
  const removed=transaction(()=>{
    const changed=db.prepare('DELETE FROM pcos_results WHERE user_id=? AND id=?').run(USER,id).changes
    if(!changed) return false
    const latest=db.prepare('SELECT payload FROM pcos_results WHERE user_id=? ORDER BY completed_at DESC LIMIT 1').get(USER)
    const state=db.prepare("SELECT payload FROM app_state WHERE id='local'").get()
    if(state) { const data=parse(state.payload,{});data.pcosResult=latest?parse(latest.payload):null;db.prepare("UPDATE app_state SET payload=?,updated_at=? WHERE id='local'").run(JSON.stringify(data),now()) }
    return true
  })
  if(removed) purgeLocalBackups()
  return removed
}

export function createBackup(force=false) {
  db.exec('PRAGMA wal_checkpoint(FULL)')
  const backupDir = resolve(dirname(databasePath),'backups'); mkdirSync(backupDir,{recursive:true})
  const day = new Date().toISOString().slice(0,10)
  const existing = readdirSync(backupDir).find((name) => name.startsWith(`period-pal-${day}T`) && name.endsWith('.sqlite'))
  if (existing && !force) return resolve(backupDir,existing)
  const target = resolve(backupDir,`period-pal-${new Date().toISOString().replace(/[:.]/g,'-')}.sqlite`)
  copyFileSync(databasePath,target)
  return target
}
export function checkDatabase() { return db.prepare('PRAGMA integrity_check').all().map((r)=>r.integrity_check) }

// One-time server-schema upgrade: copy the prior canonical snapshot transactionally.
const hasLegacyState = db.prepare("SELECT 1 FROM sqlite_master WHERE type='table' AND name='legacy_app_state'").get()
const legacyState = hasLegacyState ? db.prepare("SELECT payload FROM legacy_app_state WHERE id='local'").get() : null
if (legacyState && !hasPersistedData()) writeData(parse(legacyState.payload, empty))
