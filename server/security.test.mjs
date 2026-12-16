import test from 'node:test'
import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import { supabaseConfig } from './supabaseClient.mjs'

test('cloud schema enables owner-scoped RLS CRUD policies on every SQLite logical table',async()=>{
  const sql=await readFile(new URL('../supabase/migrations/202612130001_initial_period_pal.sql',import.meta.url),'utf8')
  const tables=['users','profiles','cycles','daily_logs','wellness_checkins','pcos_results','pcos_symptoms','student_events','nutrition_preferences','saved_meals','user_notes','app_settings','app_state']
  for(const table of tables){
    assert.ok(sql.includes(`create table if not exists public.${table} `),`${table} schema missing`)
    assert.ok(sql.includes('alter table public.%I enable row level security'))
    for(const operation of ['select','insert','update','delete'])assert.ok(sql.includes(`for ${operation} to authenticated`),`${operation} policy missing`)
  }
  assert.match(sql,/\(select auth\.uid\(\)\) = user_id/)
  assert.match(sql,/with check \(\(select auth\.uid\(\)\) = user_id\)/)
  assert.match(sql,/after insert on auth\.users/)
  assert.match(sql,/begin_legacy_import/)
})

test('runtime server uses a publishable key and user token; secret key is confined to explicit importer',async()=>{
  const runtime=await readFile(new URL('./supabaseClient.mjs',import.meta.url),'utf8')
  const importer=await readFile(new URL('./migrateSupabase.mjs',import.meta.url),'utf8')
  assert.match(runtime,/SUPABASE_PUBLISHABLE_KEY/)
  assert.match(runtime,/SUPABASE_ANON_KEY/)
  assert.match(runtime,/VITE_SUPABASE_PUBLISHABLE_KEY/)
  assert.match(runtime,/Authorization: `Bearer \$\{accessToken\}`/)
  assert.doesNotMatch(runtime,/SUPABASE_SECRET_KEY/)
  assert.match(importer,/SUPABASE_SECRET_KEY/)
  assert.match(importer,/readOnly: true/)
})

test('server accepts canonical and legacy public Supabase environment names',()=>{
  assert.deepEqual(supabaseConfig({SUPABASE_URL:'https://project.supabase.co',SUPABASE_PUBLISHABLE_KEY:'public-key'}),{url:'https://project.supabase.co',key:'public-key'})
  assert.deepEqual(supabaseConfig({SUPABASE_URL:'https://project.supabase.co',SUPABASE_ANON_KEY:'public-key'}),{url:'https://project.supabase.co',key:'public-key'})
  assert.deepEqual(supabaseConfig({VITE_SUPABASE_URL:'https://project.supabase.co',VITE_SUPABASE_PUBLISHABLE_KEY:'public-key'}),{url:'https://project.supabase.co',key:'public-key'})
  assert.deepEqual(supabaseConfig({VITE_SUPABASE_URL:'https://project.supabase.co',VITE_SUPABASE_ANON_KEY:'public-key'}),{url:'https://project.supabase.co',key:'public-key'})
})
