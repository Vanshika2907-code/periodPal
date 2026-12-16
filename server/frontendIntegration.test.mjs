import test from 'node:test'
import assert from 'node:assert/strict'
import { askPeriodPal } from '../src/lib/askPeriodPal.ts'
import { apiRequest, downloadStoredExport, recordDelete, recordWrite } from '../src/lib/api.ts'
import { downloadPcosAnalyticsPdf } from '../src/lib/healthReport.ts'

test('frontend API helper sends consent only and surfaces server failures',async()=>{
  const original=globalThis.fetch
  try {
    const calls=[]
    globalThis.fetch=async(url,init)=>{calls.push({url,init,body:init?.body?JSON.parse(init.body):undefined});return Response.json({success:true,answer:'A general educational answer.',source:'Knowledge base',status:'matched',topicId:'cycle-basics',sections:{direct:'A cycle is a repeating pattern.'},relatedQuestions:[],sources:[]})}
    const conversationHistory=[{role:'user',content:'What is a cycle?'},{role:'assistant',content:'A cycle is a recurring pattern.',topicId:'cycle-basics'}]
    const reply=await askPeriodPal('How should I track my cycle?',{includeCycleContext:true,phase:'Luteal',dietPreference:'Vegan',recentSymptoms:['Fatigue']},conversationHistory)
    assert.equal(reply.source,'Knowledge base')
    assert.deepEqual(calls[0].body,{question:'How should I track my cycle?',includeCycleContext:true,conversationHistory})

    await recordWrite('cycles',{id:'c1',startDate:'2026-01-01',endDate:'2026-01-05'},false)
    await recordWrite('cycles',{id:'c1',startDate:'2026-01-01',endDate:'2026-01-06'},true)
    await recordDelete('cycles','c1')
    assert.deepEqual(calls.slice(1).map((call)=>[call.url,call.init.method]),[['/api/cycles','POST'],['/api/cycles/c1','PUT'],['/api/cycles/c1','DELETE']])

    globalThis.fetch=async()=>Response.json({success:false,error:'validation failed'},{status:400})
    await assert.rejects(apiRequest('/cycles'),/validation failed/)
    await assert.rejects(askPeriodPal('test',{includeCycleContext:false,phase:'',dietPreference:'',recentSymptoms:[]}),/validation failed/)
  } finally { globalThis.fetch=original }
})

test('data export and PDF helpers trigger downloadable files',async()=>{
  const oldFetch=globalThis.fetch,oldDocument=globalThis.document,oldWindow=globalThis.window,oldCreate=URL.createObjectURL,oldRevoke=URL.revokeObjectURL
  const downloads=[]
  globalThis.document={createElement:()=>({set href(value){this._href=value},get href(){return this._href},set download(value){this._download=value},get download(){return this._download},click(){downloads.push(this._download)}})}
  globalThis.window={setTimeout:()=>0}
  URL.createObjectURL=()=> 'blob:test'
  URL.revokeObjectURL=()=>{}
  try {
    globalThis.fetch=async()=>Response.json({success:true,exportedAt:'2026-01-08T12:00:00.000Z',data:{profile:{name:'Test'},cycles:[]}})
    await downloadStoredExport()
    downloadPcosAnalyticsPdf({from:'2026-01-01',to:'2026-01-08',entries:[]},'period-pal-test.pdf')
    assert.deepEqual(downloads,['period-pal-export-2026-01-08.json','period-pal-test.pdf'])
  } finally {
    globalThis.fetch=oldFetch
    if(oldDocument===undefined) delete globalThis.document; else globalThis.document=oldDocument
    if(oldWindow===undefined) delete globalThis.window; else globalThis.window=oldWindow
    URL.createObjectURL=oldCreate;URL.revokeObjectURL=oldRevoke
  }
})
