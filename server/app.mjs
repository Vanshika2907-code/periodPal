import express from 'express'
import { existsSync } from 'node:fs'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import apiRoutes from './routes/apiRoutes.mjs'
import { createAuthMiddleware } from './authMiddleware.mjs'
import { AIServiceError } from './services/aiService.mjs'
import { SupabaseDatabaseError } from './supabaseErrors.mjs'

const projectRoot = resolve(dirname(fileURLToPath(import.meta.url)), '..')

export function createApp({ verifyToken, frontendDirectory = join(projectRoot, 'dist') }) {
  if (typeof verifyToken !== 'function') throw new TypeError('A Supabase access-token verifier is required.')
  const app=express()
  app.disable('x-powered-by')
  app.use(express.json({limit:'10mb',strict:true}))
  app.use((req,res,next)=>{res.set('Cache-Control','no-store');next()})
  app.get('/api/health',(req,res)=>res.json({success:true,status:'ok'}))
  app.use('/api',createAuthMiddleware(verifyToken))
  app.use('/api',apiRoutes)
  app.use('/api',(req,res)=>res.status(404).json({success:false,error:'API route not found.'}))
  const indexFile = join(frontendDirectory, 'index.html')
  if (existsSync(indexFile)) {
    app.use(express.static(frontendDirectory, { index: false, fallthrough: true }))
    app.get(/.*/, (req,res,next)=>{
      if (!req.accepts('html')) return next()
      return res.sendFile(indexFile, (error)=>{ if (error) next(error) })
    })
  }
  app.use((req,res)=>res.status(404).json({success:false,error:'Route not found.'}))
  app.use((error,req,res,next)=>{
    if(res.headersSent)return next(error)
    const status=error?.type==='entity.too.large'?413:error instanceof SyntaxError?400:Number(error?.status)|| (error instanceof AIServiceError?error.status:500)
    if(status>=500)console.error('API request failed.',{method:req.method,path:req.path,category:error instanceof SupabaseDatabaseError?error.category:'internal_error',code:typeof error?.code==='string'?error.code:undefined})
    const message=error instanceof SupabaseDatabaseError?error.message:status>=500?'The request could not be completed.':error.message||'Invalid request.'
    res.status(status).json({success:false,error:message,...(error instanceof SupabaseDatabaseError?{errorCode:error.code,category:error.category}:{})})
  })
  return app
}
