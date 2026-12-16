import { useState } from 'react'
import type { FormEvent } from 'react'
import { supabase } from './lib/supabase'

export default function AuthPage({configured,recovery=false,onRecoveryComplete}:{configured:boolean;recovery?:boolean;onRecoveryComplete?:()=>void}) {
  const [mode,setMode]=useState<'login'|'signup'|'forgot'|'update'>(recovery?'update':'login')
  const [email,setEmail]=useState('')
  const [password,setPassword]=useState('')
  const [confirmation,setConfirmation]=useState('')
  const [message,setMessage]=useState('')
  const [error,setError]=useState('')
  const [busy,setBusy]=useState(false)
  async function submit(event:FormEvent){
    event.preventDefault();setError('');setMessage('');if(!supabase)return
    if(password.length<8&&mode!=='forgot')return setError('Use a password with at least 8 characters.')
    if(mode==='update'&&password!==confirmation)return setError('The passwords do not match.')
    setBusy(true)
    try{
      if(mode==='signup'){
        const {data,error}=await supabase.auth.signUp({email:email.trim(),password,options:{emailRedirectTo:window.location.origin}})
        if(error)throw error
        if(data.session)setMessage('Your account is ready. Opening Period Pal…')
        else setMessage('Check your email for a confirmation link. After confirming, return here to sign in.')
      }else if(mode==='login'){
        const {error}=await supabase.auth.signInWithPassword({email:email.trim(),password});if(error)throw error
      }else if(mode==='forgot'){
        const {error}=await supabase.auth.resetPasswordForEmail(email.trim(),{redirectTo:window.location.origin});if(error)throw error
        setMessage('If an account uses that email, Supabase will send a password reset link.')
      }else{
        const {error}=await supabase.auth.updateUser({password});if(error)throw error
        setMessage('Your password was updated.');onRecoveryComplete?.()
      }
    }catch(cause){
      const text=cause instanceof Error?cause.message:''
      setError(/invalid login credentials/i.test(text)?'Email or password was not recognized.':/already registered/i.test(text)?'An account already uses this email. Try signing in.':/email not confirmed/i.test(text)?'Confirm your email using the link we sent, then sign in.':text||'Authentication could not be completed. Please try again.')
    }finally{setBusy(false)}
  }
  const title=mode==='signup'?'Create your account':mode==='forgot'?'Reset your password':mode==='update'?'Choose a new password':'Welcome back'
  return <main className="auth-shell"><section className="auth-card" aria-labelledby="auth-title"><div className="auth-mark" aria-hidden="true">✿</div><p className="auth-kicker">PERIOD PAL</p><h1 id="auth-title">{configured?title:'Cloud setup needed'}</h1><p className="auth-intro">{configured?'Your cycle history, kept private to your account.':'Add your Supabase project settings to enable secure accounts.'}</p>
    {!configured?<div className="auth-message">Set `VITE_SUPABASE_URL` and `VITE_SUPABASE_PUBLISHABLE_KEY` in `.env`, and set `SUPABASE_URL` and `SUPABASE_PUBLISHABLE_KEY` for the backend. Then restart the app.</div>:<form onSubmit={submit}>
      {mode!=='update'&&<label>Email<input type="email" autoComplete="email" value={email} onChange={(e)=>setEmail(e.target.value)} required /></label>}
      {mode!=='forgot'&&<label>{mode==='update'?'New password':'Password'}<input type="password" autoComplete={mode==='signup'?'new-password':mode==='update'?'new-password':'current-password'} value={password} onChange={(e)=>setPassword(e.target.value)} minLength={8} required /></label>}
      {mode==='update'&&<label>Confirm new password<input type="password" autoComplete="new-password" value={confirmation} onChange={(e)=>setConfirmation(e.target.value)} minLength={8} required /></label>}
      {error&&<p className="auth-error" role="alert">{error}</p>}{message&&<p className="auth-message" role="status">{message}</p>}
      <button className="auth-submit" disabled={busy}>{busy?'Please wait…':mode==='signup'?'Create account':mode==='forgot'?'Send reset link':mode==='update'?'Update password':'Sign in'}</button>
    </form>}
    {configured&&<div className="auth-links">{mode==='login'&&<><button onClick={()=>setMode('forgot')}>Forgot password?</button><span>New to Period Pal? <button onClick={()=>setMode('signup')}>Create an account</button></span></>}{mode==='signup'&&<span>Already have an account? <button onClick={()=>setMode('login')}>Sign in</button></span>}{mode==='forgot'&&<button onClick={()=>setMode('login')}>Back to sign in</button>}{mode==='update'&&!recovery&&<button onClick={()=>setMode('login')}>Back to sign in</button>}</div>}
    <p className="auth-privacy">Your records are stored in your account. Period Pal provides educational wellness information, not a diagnosis.</p>
  </section></main>
}
