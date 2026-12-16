import test from 'node:test'
import assert from 'node:assert/strict'
import { randomUUID } from 'node:crypto'
import { createClient } from '@supabase/supabase-js'

const {SUPABASE_URL:url,SUPABASE_PUBLISHABLE_KEY:key,SUPABASE_TEST_USER_A_TOKEN:tokenA,SUPABASE_TEST_USER_B_TOKEN:tokenB}=process.env
const configured=Boolean(url&&key&&tokenA&&tokenB)
const client=(token)=>createClient(url,key,{auth:{autoRefreshToken:false,persistSession:false},global:token?{headers:{Authorization:`Bearer ${token}`}}:{}})

test('real Supabase RLS isolates two users for SELECT INSERT UPDATE and DELETE',{skip:!configured&&'Configure project URL, publishable key and two existing test-account access tokens.'},async()=>{
  const a=client(tokenA),b=client(tokenB),anonymous=client(null)
  const [identityA,identityB]=await Promise.all([a.auth.getUser(tokenA),b.auth.getUser(tokenB)])
  assert.ok(identityA.data.user?.id);assert.ok(identityB.data.user?.id);assert.notEqual(identityA.data.user.id,identityB.data.user.id)
  const userA=identityA.data.user.id,userB=identityB.data.user.id,created=[]
  const id=(prefix,userId)=>`${prefix}-${userId}-${randomUUID()}`
  const fixtures={
    cycles:(key,owner)=>({id:key,user_id:owner,start_date:'2026-01-01',end_date:'2026-01-05',payload:{id:key,startDate:'2026-01-01',endDate:'2026-01-05',symptoms:[]},symptoms_json:[],created_at:new Date().toISOString(),updated_at:new Date().toISOString()}),
    daily_logs:(key,owner)=>({id:key,user_id:owner,entry_date:'2026-01-02',payload:{id:key,date:'2026-01-02',symptoms:[]},symptoms_json:[],created_at:new Date().toISOString(),updated_at:new Date().toISOString()}),
    wellness_checkins:(key,owner)=>({id:key,user_id:owner,entry_date:'2026-01-02',payload:{id:key,date:'2026-01-02'},created_at:new Date().toISOString(),updated_at:new Date().toISOString()}),
    pcos_results:(key,owner)=>({id:key,user_id:owner,completed_at:'2026-01-02T00:00:00.000Z',payload:{id:key,completedAt:'2026-01-02T00:00:00.000Z'},created_at:new Date().toISOString(),updated_at:new Date().toISOString()}),
    pcos_symptoms:(key,owner)=>({id:key,user_id:owner,entry_date:'2026-01-02',payload:{id:key,date:'2026-01-02'},created_at:new Date().toISOString(),updated_at:new Date().toISOString()}),
    student_events:(key,owner)=>({id:key,user_id:owner,event_date:'2026-01-02',title:'RLS test',category:'Exam',payload:{id:key,date:'2026-01-02',title:'RLS test',category:'Exam'},created_at:new Date().toISOString(),updated_at:new Date().toISOString()}),
    saved_meals:(key,owner)=>({id:key,user_id:owner,payload:{id:key,name:'RLS test'},created_at:new Date().toISOString(),updated_at:new Date().toISOString()}),
    user_notes:(key,owner)=>({id:key,user_id:owner,entry_date:'2026-01-02',payload:{id:key,date:'2026-01-02',text:'RLS test'},created_at:new Date().toISOString(),updated_at:new Date().toISOString()}),
    app_settings:(key,owner)=>({id:key,user_id:owner,setting_key:key,payload:true,created_at:new Date().toISOString(),updated_at:new Date().toISOString()}),
  }
  try{
    for(const [table,make] of Object.entries(fixtures)){
      const idA=id('rls-a',userA),idB=id('rls-b',userB),rowA=make(idA,userA),rowB=make(idB,userB)
      assert.equal((await a.from(table).insert(rowA)).error,null,`${table} own insert`)
      assert.equal((await b.from(table).insert(rowB)).error,null,`${table} second-user insert`)
      created.push([table,idA,idB])
      assert.deepEqual((await a.from(table).select('id').eq('id',idA)).data.map((row)=>row.id),[idA],`${table} own select`)
      assert.deepEqual((await a.from(table).select('id').eq('id',idB)).data,[],`${table} cross-user select`)
      assert.ok((await a.from(table).insert(make(id('forged',userA),userB))).error,`${table} forged insert denied`)
      assert.deepEqual((await a.from(table).update({payload:{tampered:true}}).eq('id',idB).select('id')).data,[],`${table} cross-user update denied`)
      assert.deepEqual((await a.from(table).delete().eq('id',idB).select('id')).data,[],`${table} cross-user delete denied`)
      assert.equal((await b.from(table).select('id').eq('id',idB).single()).data.id,idB,`${table} second-user row retained`)
    }
    for(const table of ['profiles','nutrition_preferences','app_state']){
      const row=await b.from(table).select('id,user_id').eq('user_id',userB).single();assert.equal(row.data.user_id,userB)
      assert.deepEqual((await a.from(table).select('id').eq('user_id',userB)).data,[])
      assert.deepEqual((await a.from(table).update({payload:{tampered:true}}).eq('user_id',userB).select('id')).data,[])
      assert.deepEqual((await a.from(table).delete().eq('user_id',userB).select('id')).data,[])
    }
    assert.ok((await a.from('profiles').insert({id:userB,user_id:userB,payload:{}})).error)
    const publicRead=await anonymous.from('cycles').select('id');assert.ok(publicRead.error||publicRead.data.length===0)
  }finally{
    for(const [table,idA,idB] of created){await a.from(table).delete().eq('user_id',userA).eq('id',idA);await b.from(table).delete().eq('user_id',userB).eq('id',idB)}
  }
})
