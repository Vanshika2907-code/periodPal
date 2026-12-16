import express from 'express'
import apiRoutes from './routes/apiRoutes.mjs'
import { createAuthMiddleware } from './authMiddleware.mjs'
import { AIServiceError } from './services/aiService.mjs'

export function createApp({ verifyToken }) {
  if (typeof verifyToken !== 'function') throw new TypeError('A Supabase access-token verifier is required.')
  const app=express()
  app.disable('x-powered-by')
  app.use(express.json({limit:'10mb',strict:true}))
  app.use((req,res,next)=>{res.set('Cache-Control','no-store');next()})
  app.get('/api/health',(req,res)=>res.json({success:true,status:'ok'}))
  app.use('/api',createAuthMiddleware(verifyToken))
  app.use('/api',apiRoutes)
  app.use((req,res)=>res.status(404).json({success:false,error:'Route not found.'}))
  app.use((error,req,res,next)=>{
    if(res.headersSent)return next(error)
    const status=error?.type==='entity.too.large'?413:error instanceof SyntaxError?400:Number(error?.status)|| (error instanceof AIServiceError?error.status:500)
    if(status>=500)console.error('API request failed.')
    res.status(status).json({success:false,error:status>=500?'The request could not be completed.':error.message||'Invalid request.'})
  })
  return app
}
