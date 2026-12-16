import { createClient } from '@supabase/supabase-js'

export function supabaseConfig(env = process.env) {
  const url = env.SUPABASE_URL || env.VITE_SUPABASE_URL
  const key = env.SUPABASE_PUBLISHABLE_KEY || env.SUPABASE_ANON_KEY || env.VITE_SUPABASE_PUBLISHABLE_KEY || env.VITE_SUPABASE_ANON_KEY
  if (!url || !key) throw new Error('Supabase is not configured. Set the project URL and publishable/anon key in the server environment.')
  return { url, key }
}

export function createUserClient(accessToken, env = process.env) {
  const { url, key } = supabaseConfig(env)
  return createClient(url, key, {
    auth: { autoRefreshToken: false, persistSession: false, detectSessionInUrl: false },
    global: { headers: { Authorization: `Bearer ${accessToken}` } },
  })
}

export async function authenticateAccessToken(accessToken, env = process.env) {
  const client = createUserClient(accessToken, env)
  const { data, error } = await client.auth.getUser(accessToken)
  if (error || !data?.user?.id) return null
  return { user: data.user, client }
}
