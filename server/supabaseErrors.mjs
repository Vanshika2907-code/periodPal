export class SupabaseDatabaseError extends Error {
  constructor(category, code, message, status = 500) {
    super(message)
    this.name = 'SupabaseDatabaseError'
    this.category = category
    this.code = code
    this.status = status
  }
}

export function throwIfSupabaseError(result) {
  if (!result?.error) return result?.data
  const code = typeof result.error.code === 'string' ? result.error.code : 'UNKNOWN'
  const message = String(result.error.message ?? '')
  if (code === '42P01' || code === '42703' || code === 'PGRST204' || code === 'PGRST205' || /schema cache.*(table|column)|relation .* does not exist|column .* does not exist/i.test(message)) {
    throw new SupabaseDatabaseError('schema_missing', code, 'Supabase tables are unavailable. Apply the Period Pal migration to this project, then retry.', 503)
  }
  if (code === '42501' || /row-level security|permission denied/i.test(message)) {
    throw new SupabaseDatabaseError('permission_denied', code, 'Supabase denied this data operation. Check the signed-in user’s access and owner-scoped RLS policies.', 403)
  }
  if (code === '23505') throw new SupabaseDatabaseError('duplicate_record', code, 'A record with this ID already exists.', 409)
  throw new SupabaseDatabaseError('database_request_failed', code, 'Supabase could not complete this data operation. Check the database schema, grants, and server logs.', 500)
}
