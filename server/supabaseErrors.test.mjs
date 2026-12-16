import test from 'node:test'
import assert from 'node:assert/strict'
import { throwIfSupabaseError, SupabaseDatabaseError } from './supabaseErrors.mjs'

test('classifies missing tables and RLS denials without returning provider error details', () => {
  assert.throws(() => throwIfSupabaseError({ error: { code: 'PGRST205', message: "Could not find table public.app_state; sensitive-detail" } }), (error) => error instanceof SupabaseDatabaseError && error.category === 'schema_missing' && error.status === 503 && !error.message.includes('sensitive-detail'))
  assert.throws(() => throwIfSupabaseError({ error: { code: '42501', message: 'new row violates row-level security policy' } }), (error) => error.category === 'permission_denied' && error.status === 403)
  assert.throws(() => throwIfSupabaseError({ error: { code: '23505', message: 'duplicate' } }), (error) => error.category === 'duplicate_record' && error.status === 409)
  assert.equal(throwIfSupabaseError({ data: { id: 'ok' }, error: null }).id, 'ok')
})
