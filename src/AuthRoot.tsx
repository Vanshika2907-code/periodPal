import { useEffect, useState } from 'react'
import type { Session } from '@supabase/supabase-js'
import { supabase, supabaseConfigured } from './lib/supabase'
import { setAccessToken } from './lib/api'
import AuthPage from './AuthPage'
import PeriodPal from './PeriodPal'
import './AuthPage.css'

export default function AuthRoot() {
  const [session,setSession]=useState<Session|null>(null)
  const [ready,setReady]=useState(!supabaseConfigured)
  const [recovering,setRecovering]=useState(false)
  useEffect(()=>{
    if(!supabase)return
    let active=true
    void supabase.auth.getSession().then(({data})=>{if(active){setSession(data.session);setAccessToken(data.session?.access_token??null);setReady(true)}}).catch(()=>{if(active){setSession(null);setAccessToken(null);setReady(true)}})
    const {data:{subscription}}=supabase.auth.onAuthStateChange((event,next)=>{
      setSession(next);setAccessToken(next?.access_token??null)
      if(event==='PASSWORD_RECOVERY')setRecovering(true)
      if(event==='SIGNED_OUT'){setRecovering(false);setAccessToken(null)}
    })
    return ()=>{active=false;subscription.unsubscribe()}
  },[])
  if(!ready)return <div className="auth-loading" role="status">Loading your secure session…</div>
  if(!supabaseConfigured||!supabase)return <AuthPage configured={false} />
  if(recovering)return <AuthPage configured recovery onRecoveryComplete={()=>setRecovering(false)} />
  if(!session)return <AuthPage configured />
  const authClient=supabase
  return <PeriodPal key={session.user.id} onLogout={async()=>{try{await authClient.auth.signOut({scope:'local'})}finally{setSession(null);setAccessToken(null)}}} />
}
