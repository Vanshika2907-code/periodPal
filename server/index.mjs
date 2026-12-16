import { createApp } from './app.mjs'
import { authenticateAccessToken, supabaseConfig } from './supabaseClient.mjs'

const { url } = supabaseConfig()
const port=Number(process.env.PORT??8787)
const host=process.env.HOST??'127.0.0.1'
const app=createApp({verifyToken:authenticateAccessToken})
app.listen(port,host,()=>console.log(`Period Pal API connected to Supabase at ${url}; listening on ${host}:${port}`))
