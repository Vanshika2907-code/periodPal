import { throwIfSupabaseError } from './supabaseErrors.mjs'

const blank = {
  profile: { name: 'Friend', diet: 'Vegetarian', weight: '', height: '', age: '', healthConditions: '' },
  cycles: [], logs: [], pcosResult: null, studentEvents: [], setupComplete: false,
  wellnessCheckins: [], pcosEntries: [], savedMeals: [],
  nutritionPreferences: { allergies: [], dislikes: [], budget: 'any' },
  completedSuggestions: [], savedSuggestions: [],
}

function throwIfError(result) { return throwIfSupabaseError(result) }
function stamp() { return new Date().toISOString() }
function toArray(value) { return Array.isArray(value) ? value.filter((row) => row && typeof row.id === 'string' && row.id) : [] }

async function existingTimestamps(client, table, userId) {
  const result = await client.from(table).select('id,created_at').eq('user_id', userId)
  return new Map((throwIfError(result) ?? []).map((row) => [row.id, row.created_at]))
}

async function upsertCollection(client, table, userId, items, fields = () => ({})) {
  const rows = toArray(items)
  if (!rows.length) return
  const created = await existingTimestamps(client, table, userId)
  const now = stamp()
  const values = rows.map((item) => ({
    id: item.id, user_id: userId, ...fields(item), payload: item,
    created_at: created.get(item.id) ?? now, updated_at: now,
  }))
  throwIfError(await client.from(table).upsert(values, { onConflict: 'user_id,id' }))
}

export async function readUserData(client, userId) {
  const result = await client.from('app_state').select('payload').eq('user_id', userId).maybeSingle()
  const payload = throwIfError(result)?.payload
  return { ...blank, ...(payload && typeof payload === 'object' ? payload : {}), profile: { ...blank.profile, ...(payload?.profile ?? {}) }, nutritionPreferences: { ...blank.nutritionPreferences, ...(payload?.nutritionPreferences ?? {}) } }
}

export async function saveUserData(client, userId, input) {
  const previous = await readUserData(client, userId)
  const data = { ...blank, ...input, profile: { ...blank.profile, ...(input.profile ?? {}) }, nutritionPreferences: { ...blank.nutritionPreferences, ...(input.nutritionPreferences ?? {}) } }
  for (const key of ['cycles','logs','studentEvents','wellnessCheckins','pcosEntries','savedMeals']) {
    const byId = new Map(toArray(previous[key]).map((row) => [row.id, row]))
    for (const row of toArray(data[key])) byId.set(row.id, row)
    data[key] = [...byId.values()]
  }
  const now = stamp()
  const profile = data.profile
  throwIfError(await client.from('profiles').upsert({ id: userId, user_id: userId, name: profile.name, diet: profile.diet, weight: profile.weight, height: profile.height, age: profile.age, health_conditions: profile.healthConditions, payload: profile, updated_at: now }, { onConflict: 'user_id' }))
  await upsertCollection(client, 'cycles', userId, data.cycles, (r) => ({ start_date: r.startDate, end_date: r.endDate, flow: r.flow ?? null, pain: r.pain ?? null, symptoms_json: r.symptoms ?? [] }))
  await upsertCollection(client, 'daily_logs', userId, data.logs, (r) => ({ entry_date: r.date, mood: r.mood ?? null, energy: r.energy ?? null, pain: r.pain ?? null, symptoms_json: r.symptoms ?? [] }))
  await upsertCollection(client, 'wellness_checkins', userId, data.wellnessCheckins, (r) => ({ entry_date: r.date }))
  await upsertCollection(client, 'pcos_symptoms', userId, data.pcosEntries, (r) => ({ entry_date: r.date }))
  await upsertCollection(client, 'student_events', userId, data.studentEvents, (r) => ({ event_date: r.date, title: r.title, category: r.category }))
  await upsertCollection(client, 'saved_meals', userId, data.savedMeals)
  const linkedNotes=[]
  for(const [source,items] of [['cycles',data.cycles],['logs',data.logs],['wellness',data.wellnessCheckins],['pcos',data.pcosEntries]])for(const item of toArray(items))if(typeof item.notes==='string'&&item.notes.trim())linkedNotes.push({id:`${source}:${item.id}`,date:item.date??item.startDate,source,recordId:item.id,note:item.notes})
  await upsertCollection(client,'user_notes',userId,linkedNotes,(r)=>({entry_date:r.date}))
  if (data.pcosResult) {
    const completedAt = data.pcosResult.completedAt ?? now
    await upsertCollection(client, 'pcos_results', userId, [{ ...data.pcosResult, id: `assessment-${completedAt}`, completedAt }], (r) => ({ completed_at: r.completedAt }))
  }
  throwIfError(await client.from('nutrition_preferences').upsert({ id: 'nutrition', user_id: userId, payload: data.nutritionPreferences, updated_at: now }, { onConflict: 'user_id' }))
  const settings = [['completedSuggestions', data.completedSuggestions], ['savedSuggestions', data.savedSuggestions], ['setupComplete', data.setupComplete]].map(([key, value]) => ({ id: key, user_id: userId, setting_key: key, payload: value, updated_at: now }))
  throwIfError(await client.from('app_settings').upsert(settings, { onConflict: 'user_id,id' }))
  throwIfError(await client.from('app_state').upsert({ id: userId, user_id: userId, payload: data, updated_at: now }, { onConflict: 'user_id' }))
  return data
}

export async function saveSnapshot(client,userId,data){
  throwIfError(await client.from('app_state').upsert({id:userId,user_id:userId,payload:data,updated_at:stamp()},{onConflict:'user_id'}))
  return data
}

export async function saveUserRecord(client,userId,table,record,fields={}){
  const previous=throwIfError(await client.from(table).select('created_at').eq('user_id',userId).eq('id',record.id).maybeSingle())
  const row={id:record.id,user_id:userId,...fields,payload:record,created_at:previous?.created_at??stamp(),updated_at:stamp()}
  throwIfError(await client.from(table).upsert(row,{onConflict:'user_id,id'}))
  if(table==='cycles'||table==='daily_logs'||table==='wellness_checkins'||table==='pcos_symptoms'){
    const source={cycles:'cycles',daily_logs:'logs',wellness_checkins:'wellness',pcos_symptoms:'pcos'}[table]
    const date=record.date??record.startDate
    if(typeof record.notes==='string'&&record.notes.trim()){
      const noteId=`${source}:${record.id}`
      throwIfError(await client.from('user_notes').upsert({id:noteId,user_id:userId,entry_date:date,payload:{source,recordId:record.id,note:record.notes},updated_at:stamp()},{onConflict:'user_id,id'}))
    }else if(date)throwIfError(await client.from('user_notes').delete().eq('user_id',userId).eq('id',`${source}:${record.id}`))
  }
  return record
}

export async function saveProfileRow(client,userId,profile){
  const now=stamp()
  throwIfError(await client.from('profiles').upsert({id:userId,user_id:userId,name:profile.name,diet:profile.diet,weight:profile.weight,height:profile.height,age:profile.age,health_conditions:profile.healthConditions,payload:profile,updated_at:now},{onConflict:'user_id'}))
}

export async function savePreferencesRow(client,userId,preferences){
  throwIfError(await client.from('nutrition_preferences').upsert({id:'nutrition',user_id:userId,payload:preferences,updated_at:stamp()},{onConflict:'user_id'}))
}

export async function saveSettingRows(client,userId,settings){
  const rows=Object.entries(settings).map(([key,value])=>({id:key,user_id:userId,setting_key:key,payload:value,updated_at:stamp()}))
  if(rows.length)throwIfError(await client.from('app_settings').upsert(rows,{onConflict:'user_id,id'}))
}

export async function deleteUserRecord(client, userId, table, id) {
  const rows = throwIfError(await client.from(table).delete().eq('user_id', userId).eq('id', id).select('id')) ?? []
  return rows.length > 0
}

export async function deleteUserNotes(client, userId, id) {
  throwIfError(await client.from('user_notes').delete().eq('user_id', userId).eq('id', id))
}

export async function saveUserNote(client, userId, note) {
  const result = await client.from('user_notes').upsert({ id: note.id, user_id: userId, entry_date: note.date, payload: { text: note.text }, updated_at: stamp() }, { onConflict: 'user_id,id' }).select('id,entry_date,payload,created_at,updated_at').single()
  const row = throwIfError(result)
  return { id: row.id, date: row.entry_date, ...row.payload, createdAt: row.created_at, updatedAt: row.updated_at }
}

export async function listUserNotes(client, userId) {
  const result = await client.from('user_notes').select('id,entry_date,payload,created_at,updated_at').eq('user_id', userId).order('entry_date', { ascending: false })
  return (throwIfError(result) ?? []).map((row) => ({ id: row.id, date: row.entry_date, ...row.payload, createdAt: row.created_at, updatedAt: row.updated_at }))
}

export async function listUserAssessments(client, userId) {
  const result = await client.from('pcos_results').select('id,completed_at,payload').eq('user_id', userId).order('completed_at', { ascending: false })
  return (throwIfError(result) ?? []).map((row) => ({ ...row.payload, id: row.id, completedAt: row.completed_at }))
}

export async function clearUserData(client, userId) {
  for (const table of ['cycles','daily_logs','wellness_checkins','pcos_results','pcos_symptoms','student_events','nutrition_preferences','saved_meals','user_notes','app_settings','profiles','app_state']) {
    throwIfError(await client.from(table).delete().eq('user_id', userId))
  }
  const empty = { ...blank, profile: { ...blank.profile }, nutritionPreferences: { ...blank.nutritionPreferences } }
  return saveUserData(client, userId, empty)
}

export function emptyUserData() { return structuredClone(blank) }
