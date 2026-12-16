import { deleteUserNotes, deleteUserRecord, emptyUserData, listUserAssessments, listUserNotes, readUserData, saveUserData, saveUserNote, clearUserData, saveSnapshot, saveUserRecord, saveProfileRow, savePreferencesRow, saveSettingRows } from '../supabaseRepository.mjs'
import { getMeals } from '../../src/lib/indianMeals.ts'

export class HttpError extends Error { constructor(status, message) { super(message); this.status = status } }
export const collections = {
  cycles: { key:'cycles', date:'startDate', table:'cycles' }, logs:{ key:'logs', date:'date', table:'daily_logs' },
  wellness:{ key:'wellnessCheckins', date:'date', table:'wellness_checkins' }, pcos:{ key:'pcosEntries', date:'date', table:'pcos_symptoms' },
  studentEvents:{ key:'studentEvents', date:'date', table:'student_events' }, savedMeals:{ key:'savedMeals', table:'saved_meals' },
}
const validDate = (v) => typeof v === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(v) && !Number.isNaN(Date.parse(`${v}T00:00:00Z`)) && new Date(`${v}T00:00:00Z`).toISOString().slice(0,10) === v
const allowed = { cycles:['id','startDate','endDate','flow','pain','symptoms','mood','energy','notes','sleepHours','stress','exercise','discharge'], logs:['id','date','symptoms','mood','energy','pain','concentration','stress','sleepHours','sleepQuality','productivity','exercise','discharge','notes'], wellness:['id','date','energy','mood','concentration','stress','sleepHours','sleepQuality','pain','productivity','symptoms','notes'], pcos:['id','date','symptoms','startedAt','notes','mood','energy','sleepHours','exercise','nutrition','waterGlasses','medication'], studentEvents:['id','date','title','category','time','checklist','reminderDays','useSymptomContext','topics','availableHours','rescueTasks','reflection'], savedMeals:['id','name','date','meal','notes'] }
const aliases = { cycles:'cycles', logs:'logs', dailyLogs:'logs', 'daily-logs':'logs', 'student-checkins':'logs', wellness:'wellness', wellnessCheckins:'wellness', 'wellness-checkins':'wellness', pcos:'pcos', pcosEntries:'pcos', 'pcos-entries':'pcos', studentEvents:'studentEvents', 'student-events':'studentEvents', savedMeals:'savedMeals', 'saved-meals':'savedMeals' }
const bad = (message) => { throw new HttpError(400,message) }
const ensure = (result) => { if(result.error) throw new Error('Cloud database request failed.'); return result.data }

export async function data(client, userId) { return readUserData(client,userId) }
export async function list(client,userId,collection,query={}) {
  const name=aliases[collection]; if(!name) throw new HttpError(404,'Unknown collection.')
  const spec=collections[name], snapshot=await readUserData(client,userId)
  let rows=snapshot[spec.key]??[]
  if((query.from&&!validDate(query.from))||(query.to&&!validDate(query.to))) throw new HttpError(400,'Date filters must use YYYY-MM-DD.')
  if(query.from||query.to) { if(!spec.date) throw new HttpError(400,'Date filtering is not supported for this collection.'); rows=rows.filter((row)=>(!query.from||row[spec.date]>=query.from)&&(!query.to||row[spec.date]<=query.to)) }
  const limit=query.limit===undefined?500:Number(query.limit); if(!Number.isInteger(limit)||limit<1||limit>1000) throw new HttpError(400,'limit must be an integer from 1 to 1000.')
  return rows.slice(-limit)
}
export function validateRecord(name,input,id) {
  name=aliases[name]; if(!input||typeof input!=='object'||Array.isArray(input)) throw new HttpError(400,'A record object is required.')
  const spec=collections[name]; if(!spec) throw new HttpError(404,'Unknown collection.')
  const record={...input}; if(id){if(record.id&&record.id!==id)bad('Record ID cannot be changed.');record.id=id}
  if(typeof record.id!=='string'||!record.id.trim()||record.id.length>100)bad('A record ID of 1 to 100 characters is required.')
  if(spec.date&&!validDate(record[spec.date]))bad(`${spec.date} must use YYYY-MM-DD.`)
  if(name==='cycles'&&(!validDate(record.endDate)||record.endDate<record.startDate))bad('endDate must be a valid date on or after startDate.')
  if(name==='cycles'&&record.flow&&!['Light','Medium','Heavy'].includes(record.flow))bad('flow must be Light, Medium or Heavy.')
  if(name==='studentEvents'&&(!['Exam','Assignment','Presentation','Submission','Travel','Event'].includes(record.category)||typeof record.title!=='string'||!record.title.trim()||record.title.length>200))bad('Student event title and supported category are required.')
  if(name==='studentEvents'){
    if(record.time!==undefined&&(typeof record.time!=='string'||!/^([01]\d|2[0-3]):[0-5]\d$/.test(record.time)))bad('time must use HH:MM.')
    if(record.useSymptomContext!==undefined&&typeof record.useSymptomContext!=='boolean')bad('useSymptomContext must be true or false.')
    if(record.availableHours!==undefined&&(!Number.isFinite(record.availableHours)||record.availableHours<0.5||record.availableHours>12))bad('availableHours must be between 0.5 and 12.')
    if(record.reminderDays!==undefined&&(!Array.isArray(record.reminderDays)||record.reminderDays.length>4||record.reminderDays.some((day)=>![14,7,3,1].includes(day))))bad('reminderDays must contain supported reminder intervals.')
    for(const [field,limit] of [['checklist',30],['topics',100],['rescueTasks',200]])if(record[field]!==undefined&&(!Array.isArray(record[field])||record[field].length>limit||record[field].some((item)=>!item||typeof item!=='object'||typeof item.id!=='string'||typeof item.title!=='string'||item.title.length>200)))bad(`${field} has an invalid shape.`)
    if(record.checklist?.some((item)=>typeof item.done!=='boolean'))bad('Checklist completion must be true or false.')
    if(record.topics?.some((item)=>!Number.isInteger(item.confidence)||item.confidence<1||item.confidence>5||!['high','medium','quick'].includes(item.priority)||typeof item.done!=='boolean'))bad('Topics have an invalid confidence or priority.')
    if(record.rescueTasks?.some((item)=>!validDate(item.date)||!Number.isFinite(item.hours)||item.hours<=0||!['high','medium','quick'].includes(item.priority)||typeof item.done!=='boolean'))bad('Rescue tasks have an invalid date or schedule.')
    if(record.reflection!==undefined){const value=record.reflection;if(!value||!Number.isInteger(value.preparedness)||value.preparedness<1||value.preparedness>5||typeof value.periodOverlap!=='boolean'||!Array.isArray(value.symptoms)||value.symptoms.some((item)=>typeof item!=='string'||item.length>100)||typeof value.affectedPreparation!=='boolean'||typeof value.nextTime!=='string'||value.nextTime.length>1000)bad('Exam reflection has an invalid shape.')}
  }
  for(const field of ['pain','stress','concentration','productivity'])if(record[field]!==undefined&&(!Number.isFinite(record[field])||record[field]<0||record[field]>10))bad(`${field} must be a number from 0 to 10.`)
  if(record.symptoms!==undefined){const invalid=!Array.isArray(record.symptoms)||record.symptoms.length>100||record.symptoms.some((x)=>name==='pcos'?(!x||typeof x.name!=='string'||x.name.length>100||!Number.isInteger(x.severity)||x.severity<0||x.severity>5||!['improving','same','worsening'].includes(x.trend)):(typeof x!=='string'||x.length>100));if(invalid)bad('Symptoms have an invalid shape or value.')}
  const clean={};for(const key of allowed[name])if(record[key]!==undefined)clean[key]=record[key];clean.id=record.id;if(spec.date)clean[spec.date]=record[spec.date];return clean
}
export async function save(client,userId,name,record){
  const canonical=aliases[name];if(!canonical)throw new HttpError(404,'Unknown collection.')
  const snapshot=await readUserData(client,userId),key=collections[canonical].key
  snapshot[key]=[...(snapshot[key]??[]).filter((row)=>row.id!==record.id),record]
  const fields=canonical==='cycles'?{start_date:record.startDate,end_date:record.endDate,flow:record.flow??null,pain:record.pain??null,symptoms_json:record.symptoms??[]}:canonical==='logs'?{entry_date:record.date,mood:record.mood??null,energy:record.energy??null,pain:record.pain??null,symptoms_json:record.symptoms??[]}:canonical==='wellness'||canonical==='pcos'?{entry_date:record.date}:canonical==='studentEvents'?{event_date:record.date,title:record.title,category:record.category}:{}
  await saveUserRecord(client,userId,collections[canonical].table,record,fields)
  await saveSnapshot(client,userId,snapshot);return record
}
export async function remove(client,userId,name,id){
  const canonical=aliases[name];if(!canonical)throw new HttpError(404,'Unknown collection.')
  const spec=collections[canonical],snapshot=await readUserData(client,userId),rows=snapshot[spec.key]??[]
  if(!rows.some((row)=>row.id===id))return false
  snapshot[spec.key]=rows.filter((row)=>row.id!==id)
  ensure(await deleteUserRecord(client,userId,spec.table,id))
  if(['cycles','logs','wellnessCheckins','pcosEntries'].includes(spec.key)) await deleteUserNotes(client,userId,`${({cycles:'cycles',logs:'logs',wellnessCheckins:'wellness',pcosEntries:'pcos'})[spec.key]}:${id}`)
  await saveSnapshot(client,userId,snapshot);return true
}
export async function updateProfile(client,userId,input){
  if(!input||typeof input!=='object'||Array.isArray(input))bad('Profile object is required.')
  const snapshot=await readUserData(client,userId),profile={...snapshot.profile}
  for(const key of ['name','diet','weight','height','age','healthConditions'])if(input[key]!==undefined){if(typeof input[key]!=='string'||input[key].length>500)bad(`${key} must be a string up to 500 characters.`);profile[key]=input[key]}
  snapshot.profile=profile;await saveProfileRow(client,userId,profile);await saveSnapshot(client,userId,snapshot);return profile
}
export async function updatePreferences(client,userId,input){
  if(!input||typeof input!=='object'||Array.isArray(input))bad('Preferences object is required.')
  const snapshot=await readUserData(client,userId),prefs={...snapshot.nutritionPreferences,...input}
  for(const key of ['allergies','dislikes'])if(prefs[key]!==undefined&&(!Array.isArray(prefs[key])||prefs[key].length>100||prefs[key].some((v)=>typeof v!=='string'||v.length>100)))bad(`${key} must be an array of up to 100 short strings.`)
  if(prefs.budget!==undefined&&!['any','low','medium'].includes(prefs.budget))bad('budget must be any, low or medium.')
  snapshot.nutritionPreferences=prefs;await savePreferencesRow(client,userId,prefs);await saveSnapshot(client,userId,snapshot);return prefs
}
export async function settings(client,userId){const d=await readUserData(client,userId);return {setupComplete:d.setupComplete,completedSuggestions:d.completedSuggestions??[],savedSuggestions:d.savedSuggestions??[]}}
export async function updateSettings(client,userId,input){
  if(!input||typeof input!=='object'||Array.isArray(input))bad('Settings object is required.')
  const d=await readUserData(client,userId)
  if(input.setupComplete!==undefined){if(typeof input.setupComplete!=='boolean')bad('setupComplete must be a boolean.');d.setupComplete=input.setupComplete}
  for(const key of ['completedSuggestions','savedSuggestions'])if(input[key]!==undefined){if(!Array.isArray(input[key])||input[key].length>1000||input[key].some((v)=>typeof v!=='string'||v.length>200))bad(`${key} must be an array of short strings.`);d[key]=input[key]}
  const changes={};if(input.setupComplete!==undefined)changes.setupComplete=d.setupComplete;for(const key of ['completedSuggestions','savedSuggestions'])if(input[key]!==undefined)changes[key]=d[key]
  await saveSettingRows(client,userId,changes);await saveSnapshot(client,userId,d);return settings(client,userId)
}
export async function validateAndSaveData(client,userId,input){
  if(!input||typeof input!=='object'||Array.isArray(input)||!input.profile||!Array.isArray(input.cycles)||!Array.isArray(input.logs)||!Array.isArray(input.studentEvents))bad('data must include profile, cycles, logs and studentEvents.')
  for(const [collection,rows] of [['cycles',input.cycles],['logs',input.logs],['wellness',input.wellnessCheckins??[]],['pcos',input.pcosEntries??[]],['studentEvents',input.studentEvents],['savedMeals',input.savedMeals??[]]]){if(!Array.isArray(rows))bad(`${collection} must be an array.`);for(const row of rows)validateRecord(collection,row)}
  if(typeof input.profile!=='object'||Array.isArray(input.profile))bad('profile must be an object.')
  return saveUserData(client,userId,input)
}
export async function dashboard(client,userId){
  const d=await readUserData(client,userId),cycles=[...d.cycles].sort((a,b)=>a.startDate.localeCompare(b.startDate))
  const lengths=cycles.slice(1).map((c,i)=>Math.round((Date.parse(`${c.startDate}T00:00:00Z`)-Date.parse(`${cycles[i].startDate}T00:00:00Z`))/86400000))
  const average=lengths.length?Math.round(lengths.slice(-6).reduce((a,b)=>a+b,0)/Math.min(6,lengths.length)):null,last=cycles.at(-1)
  const next=last&&average?new Date(Date.parse(`${last.startDate}T00:00:00Z`)+average*86400000).toISOString().slice(0,10):null,today=new Date().toISOString().slice(0,10)
  const counts={};for(const cycle of cycles)for(const symptom of cycle.symptoms??[])counts[symptom]=(counts[symptom]??0)+1
  const currentDay=last?Math.floor((Date.now()-Date.parse(`${last.startDate}T00:00:00Z`))/86400000)+1:null,periodDays=last?Math.max(1,Math.floor((Date.parse(`${last.endDate}T00:00:00Z`)-Date.parse(`${last.startDate}T00:00:00Z`))/86400000)+1):null
  const phase=!last?'Follicular':currentDay<=periodDays?'Period':currentDay<=12?'Follicular':currentDay<=16?'Ovulation':'Luteal'
  const wellness=d.wellnessCheckins??[],avg=(key)=>{const values=wellness.map((row)=>row[key]).filter(Number.isFinite);return values.length?Math.round(values.reduce((a,b)=>a+b,0)/values.length*10)/10:null}
  const pc={};for(const entry of d.pcosEntries??[])for(const symptom of entry.symptoms??[])pc[symptom.name]=(pc[symptom.name]??0)+1
  return {profile:d.profile,cycle:{averageCycleLength:average,lastPeriodStart:last?.startDate??null,nextPeriodEstimate:next,estimatedPhase:phase,cycleDay:currentDay,history:cycles.map((c,i)=>({...c,durationDays:Math.floor((Date.parse(`${c.endDate}T00:00:00Z`)-Date.parse(`${c.startDate}T00:00:00Z`))/86400000)+1,cycleLengthDays:i?lengths[i-1]:null}))},analytics:{cycleCount:cycles.length,topCycleSymptoms:Object.entries(counts).sort((a,b)=>b[1]-a[1]).slice(0,5).map(([symptom,count])=>({symptom,count})),wellness:{checkinCount:wellness.length,averageStress:avg('stress'),averageSleepHours:avg('sleepHours'),averagePain:avg('pain')},pcos:{journalCount:(d.pcosEntries??[]).length,symptomFrequency:Object.entries(pc).sort((a,b)=>b[1]-a[1]).map(([symptom,count])=>({symptom,count}))},student:{eventCount:(d.studentEvents??[]).length,upcomingEvents:(d.studentEvents??[]).filter((e)=>e.date>=today).sort((a,b)=>a.date.localeCompare(b.date))}},today:{date:today,wellness:wellness.find((x)=>x.date===today)??null,dailyLog:(d.logs??[]).find((x)=>x.date===today)??null}}
}
export async function recommendations(client,userId){const d=await readUserData(client,userId),last=[...d.cycles].sort((a,b)=>a.startDate.localeCompare(b.startDate)).at(-1);let phase='Follicular';if(last){const day=Math.floor((Date.now()-Date.parse(`${last.startDate}T00:00:00Z`))/86400000)+1;const periodDays=Math.floor((Date.parse(`${last.endDate}T00:00:00Z`)-Date.parse(`${last.startDate}T00:00:00Z`))/86400000)+1;phase=day<=periodDays?'Period':day<=12?'Follicular':day<=16?'Ovulation':'Luteal'}return {phase,meals:getMeals(phase,d.profile.diet,d.nutritionPreferences??{})}}
export function validateNote(input,id){const note=input?.note??input,noteId=id??note?.id;if(!note||typeof note!=='object'||Array.isArray(note)||typeof noteId!=='string'||!noteId.trim()||noteId.length>100||!validDate(note.date)||typeof note.text!=='string'||!note.text.trim()||note.text.length>10000)bad('A valid note ID, date and text (up to 10,000 characters) are required.');return {id:noteId,date:note.date,text:note.text.trim()}}
export async function createNote(client,userId,note){const current=await listUserNotes(client,userId);if(current.some((x)=>x.id===note.id))throw new HttpError(409,'Note already exists.');return saveUserNote(client,userId,note)}
export async function updateNote(client,userId,note){const current=await listUserNotes(client,userId);if(!current.some((x)=>x.id===note.id))throw new HttpError(404,'Note not found.');return saveUserNote(client,userId,note)}
export async function deleteNote(client,userId,id){const rows=ensure(await client.from('user_notes').delete().eq('user_id',userId).eq('id',id).select('id'));return rows.length>0}
export async function assessments(client,userId){return listUserAssessments(client,userId)}
export async function saveAssessment(client,userId,input){const r=input?.assessment??input;if(!r||typeof r!=='object'||!Number.isInteger(r.score)||r.score<0||r.score>7||!['few','some','several'].includes(r.band)||!r.answers||typeof r.answers!=='object'||Array.isArray(r.answers)||Object.values(r.answers).some((v)=>typeof v!=='boolean')||typeof r.other!=='string'||r.other.length>5000||!Number.isFinite(Date.parse(r.completedAt??'')))bad('Assessment requires a supported score, band, answers and completedAt timestamp.');const record={id:`assessment-${r.completedAt}`,completedAt:r.completedAt,score:r.score,band:r.band,answers:r.answers,other:r.other};await saveUserRecord(client,userId,'pcos_results',record,{completed_at:record.completedAt});const d=await readUserData(client,userId);d.pcosResult=record;await saveSnapshot(client,userId,d);return record}
export async function deleteAssessment(client,userId,id){const removed=ensure(await client.from('pcos_results').delete().eq('user_id',userId).eq('id',id).select('id'));if(!removed.length)return false;const latest=(await assessments(client,userId))[0]??null;const d=await readUserData(client,userId);d.pcosResult=latest;await saveSnapshot(client,userId,d);return true}
export async function clear(client,userId){return clearUserData(client,userId)}
export function blankData(){return emptyUserData()}
