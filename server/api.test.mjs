import test from 'node:test'
import assert from 'node:assert/strict'
import { createServer } from 'node:http'
import { createApp } from './app.mjs'

class MemoryQuery {
  constructor(client,table){this.client=client;this.table=table;this.mode='select';this.filters=[];this.rows=[];this.cardinality='many';this.sort=null;this.returnRows=false}
  select(_fields,_options){this.returnRows=true;return this}
  eq(key,value){this.filters.push([key,value]);return this}
  order(key,{ascending=true}={}){this.sort=[key,ascending];return this}
  upsert(rows){this.mode='upsert';this.rows=Array.isArray(rows)?rows:[rows];return this}
  insert(rows){this.mode='upsert';this.rows=Array.isArray(rows)?rows:[rows];return this}
  delete(){this.mode='delete';return this}
  update(row){this.mode='update';this.rows=[row];return this}
  maybeSingle(){this.cardinality='maybe';return this.execute()}
  single(){this.cardinality='single';return this.execute()}
  async execute(){
    const store=this.client.store;let table=store.get(this.table)??[]
    const visible=(row)=>row.user_id===this.client.userId&&this.filters.every(([key,value])=>row[key]===value)
    if(this.mode==='select'){
      let data=table.filter(visible)
      if(this.sort)data=[...data].sort((a,b)=>String(a[this.sort[0]]).localeCompare(String(b[this.sort[0]]))*(this.sort[1]?1:-1))
      if(this.cardinality==='maybe')return {data:data[0]??null,error:null}
      if(this.cardinality==='single')return data.length===1?{data:data[0],error:null}:{data:null,error:{message:'Expected one row'}}
      return {data,error:null}
    }
    if(this.mode==='upsert'){
      if(this.rows.some((row)=>row.user_id!==this.client.userId))return {data:null,error:{message:'Row-level security policy violation'}}
      const changed=[]
      for(const row of this.rows){const index=table.findIndex((candidate)=>candidate.user_id===this.client.userId&&candidate.id===row.id);if(index<0){table.push({...row});changed.push({...row})}else{table[index]={...table[index],...row};changed.push({...table[index]})}}
      store.set(this.table,table);return {data:this.returnRows?(this.cardinality==='single'?changed[0]:changed):null,error:null}
    }
    if(this.mode==='delete'){
      const deleted=table.filter(visible);table=table.filter((row)=>!visible(row));store.set(this.table,table)
      return {data:this.returnRows?deleted:null,error:null}
    }
    return {data:null,error:null}
  }
  then(resolve,reject){return this.execute().then(resolve,reject)}
}
class MemoryClient {
  constructor(userId){this.userId=userId;this.store=new Map()}
  from(table){return new MemoryQuery(this,table)}
}

test('private APIs require a verified bearer token and scope records to that identity',async(t)=>{
  const users={tokenA:{id:'user-a'},tokenB:{id:'user-b'}}
  const clients={ 'user-a':new MemoryClient('user-a'), 'user-b':new MemoryClient('user-b') }
  const app=createApp({verifyToken:async(token)=>users[token]?{user:users[token],client:clients[users[token].id]}:null})
  const server=createServer(app),address=await new Promise((resolve)=>server.listen(0,'127.0.0.1',()=>resolve(server.address())))
  t.after(()=>new Promise((resolve)=>{server.close(resolve);server.closeAllConnections()}))
  const base=`http://127.0.0.1:${address.port}/api`
  async function request(user,path,method='GET',body){const response=await fetch(`${base}${path}`,{method,signal:AbortSignal.timeout(3000),headers:{...(user?{authorization:`Bearer ${user}`}:{ } ),...(body?{'content-type':'application/json'}:{})},body:body?JSON.stringify(body):undefined});return {status:response.status,json:await response.json()}}
  assert.equal((await request(null,'/cycles')).status,401)
  assert.equal((await request('expired','/cycles')).status,401)
  assert.equal((await fetch(`${base}/health`)).status,200)
  let guide=await request('tokenA','/ask','POST',{question:'What is PCOS?'})
  assert.equal(guide.status,200);assert.equal(guide.json.source,'Knowledge base');assert.equal(guide.json.topicId,'pcos-awareness')
  guide=await request('tokenA','/ask','POST',{question:'Why?',conversationHistory:[{role:'assistant',content:guide.json.answer,topicId:guide.json.topicId}]})
  assert.equal(guide.status,200);assert.equal(guide.json.followup,true);assert.equal(guide.json.topicId,'pcos-awareness')
  const record={id:'cycle-shared-id',startDate:'2026-01-01',endDate:'2026-01-05',flow:'Medium',pain:2,symptoms:['Cramps'],user_id:'user-b'}
  let result=await request('tokenA','/cycles','POST',{record});assert.equal(result.status,201);assert.equal(result.json.data.id,record.id)
  result=await request('tokenA','/cycles/cycle-shared-id');assert.equal(result.status,200)
  result=await request('tokenB','/cycles');assert.deepEqual(result.json.data,[])
  result=await request('tokenB','/cycles/cycle-shared-id');assert.equal(result.status,404)
  result=await request('tokenB','/cycles/cycle-shared-id','PUT',{record:{...record,flow:'Heavy'}});assert.equal(result.status,404)
  result=await request('tokenB','/cycles/cycle-shared-id','DELETE');assert.equal(result.status,404)
  result=await request('tokenB','/cycles','POST',{record:{...record,id:'own-id',user_id:'user-a'}});assert.equal(result.status,201)
  assert.equal(clients['user-b'].store.get('cycles').find((row)=>row.id==='own-id').user_id,'user-b')
  result=await request('tokenA','/profile','PUT',{profile:{name:'Account A',diet:'Vegan'}});assert.equal(result.json.data.name,'Account A')
  result=await request('tokenB','/profile');assert.equal(result.json.data.name,'Friend')
  result=await request('tokenA','/preferences','PUT',{preferences:{allergies:['peanuts'],dislikes:[],budget:'low'}});assert.equal(result.json.data.budget,'low')
  result=await request('tokenA','/settings','PUT',{setupComplete:true,savedSuggestions:['stretch'],completedSuggestions:['pcosQuest:guide:cycle','pcosQuest:daily:2026-12-17']});assert.equal(result.json.data.setupComplete,true);assert.deepEqual(result.json.data.completedSuggestions,['pcosQuest:guide:cycle','pcosQuest:daily:2026-12-17'])
  result=await request('tokenA','/settings');assert.deepEqual(result.json.data.completedSuggestions,['pcosQuest:guide:cycle','pcosQuest:daily:2026-12-17'])
  result=await request('tokenB','/settings');assert.deepEqual(result.json.data.completedSuggestions,[])
  const records={
    logs:{path:'daily-logs',record:{id:'log-a',date:'2026-01-02',symptoms:['Fatigue'],mood:'Okay',energy:'Low',pain:1}},
    wellness:{path:'wellness-checkins',record:{id:'wellness-a',date:'2026-01-02',mood:'Okay',energy:'Steady',sleepHours:7,stress:2,pain:0,symptoms:[],notes:'Rested'}},
    pcos:{path:'pcos-entries',record:{id:'pcos-a',date:'2026-01-03',symptoms:[{name:'Acne',severity:2,trend:'same'}],notes:'Journal'}},
    event:{path:'student-events',record:{id:'event-a',date:'2026-01-04',title:'Exam',category:'Exam',time:'09:30',reminderDays:[14,7],useSymptomContext:true,checklist:[{id:'id-card',title:'College ID',done:false}],topics:[{id:'topic-1',title:'Revision',confidence:2,priority:'high',done:false}],availableHours:2,rescueTasks:[{id:'task-1',title:'Review topic',date:'2026-01-02',hours:1,priority:'high',done:false}],reflection:{preparedness:4,periodOverlap:false,symptoms:[],affectedPreparation:false,nextTime:''}}},
    meal:{path:'saved-meals',record:{id:'meal-a',name:'Poha'}},
  }
  for(const {path,record:item} of Object.values(records)){result=await request('tokenA',`/${path}`,'POST',{record:item});assert.equal(result.status,201,`${path}: ${JSON.stringify(result.json)}`)}
  const ownContext=await request('tokenA','/ask','POST',{question:'What is PCOS?',includeCycleContext:true})
  assert.match(ownContext.json.personalObservation,/Fatigue|Acne/)
  const otherContext=await request('tokenB','/ask','POST',{question:'What is PCOS?',includeCycleContext:true})
  assert.doesNotMatch(otherContext.json.personalObservation,/Fatigue|Acne/)
  result=await request('tokenA','/student-events/event-a');assert.deepEqual(result.json.data.checklist,[{id:'id-card',title:'College ID',done:false}]);assert.equal(result.json.data.time,'09:30')
  assert.equal(result.json.data.reflection.preparedness,4);assert.equal(result.json.data.rescueTasks[0].hours,1)
  result=await request('tokenA','/student-events','POST',{record:{id:'bad-time',date:'2026-01-04',title:'Invalid exam',category:'Exam',time:'99:99'}});assert.equal(result.status,400)
  result=await request('tokenB','/student-events/event-a');assert.equal(result.status,404)
  result=await request('tokenA','/student-events/event-a','PUT',{record:{checklist:[{id:'id-card',title:'College ID',done:true}]}});assert.equal(result.status,200);assert.equal(result.json.data.checklist[0].done,true);assert.equal(result.json.data.topics[0].title,'Revision')
  result=await request('tokenB','/pcos-entries');assert.deepEqual(result.json.data,[])
  result=await request('tokenA','/cycles/cycle-shared-id','PUT',{record:{flow:'Heavy'}});assert.equal(result.status,200);assert.equal(result.json.data.flow,'Heavy')
  result=await request('tokenA','/cycles?from=2026-01-01&to=2026-01-31');assert.equal(result.json.data.length,1)
  result=await request('tokenA','/cycles?from=2026-02-31');assert.equal(result.status,400)
  result=await request('tokenA','/notes','POST',{id:'note-a',date:'2026-01-05',text:'Bring notes'});assert.equal(result.status,201)
  result=await request('tokenA','/notes/note-a','PUT',{date:'2026-01-06',text:'Updated'});assert.equal(result.status,200)
  result=await request('tokenA','/pcos/assessments','POST',{assessment:{score:2,band:'some',answers:{Acne:true},other:'',completedAt:'2026-01-07T12:00:00.000Z'}});assert.equal(result.status,201)
  result=await request('tokenA','/pcos/assessments');assert.equal(result.json.data.length,1)
  result=await request('tokenA','/dashboard');assert.equal(result.json.data.analytics.pcos.journalCount,1);assert.equal(result.json.data.analytics.student.eventCount,1)
  result=await request('tokenB','/student-events/event-a','DELETE');assert.equal(result.status,404)
  result=await request('tokenA','/student-events/event-a','DELETE');assert.equal(result.status,200)
  result=await request('tokenA','/nutrition/recommendations');assert.ok(result.json.data.meals.length>0)
  result=await request('tokenA','/export');assert.equal(result.status,200);for(const key of ['cycles','logs','wellnessCheckins','pcosEntries','studentEvents','savedMeals','notes','pcosAssessments'])assert.ok(Array.isArray(result.json.data[key]),`export includes ${key}`)
  result=await request('tokenA','/backup','POST');assert.equal(result.status,200);assert.equal(result.json.backup.userId,'user-a')
  result=await request('tokenA','/data','DELETE');assert.equal(result.status,200)
  result=await request('tokenA','/data');assert.equal(result.json.data.cycles.length,0)
  result=await request('tokenB','/cycles');assert.deepEqual(result.json.data.map((row)=>row.id),['own-id'])
  result=await request('tokenA','/restore','POST',{backup:{userId:'user-b',data:{profile:{name:'Restored',diet:'Vegetarian'},cycles:[record],logs:[],studentEvents:[]}}});assert.equal(result.status,200)
  result=await request('tokenA','/cycles/cycle-shared-id');assert.equal(result.status,200)
  result=await request('tokenB','/cycles');assert.deepEqual(result.json.data.map((row)=>row.id),['own-id'])
})
