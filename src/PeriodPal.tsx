import { useEffect, useMemo, useState } from 'react'
import type { ChangeEvent, FormEvent, ReactNode } from 'react'
import { AnimatePresence, motion } from 'framer-motion'
import { Area, AreaChart, Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import { Activity, ArrowLeft, ArrowRight, BookOpen, CalendarDays, Check, ChevronRight, Circle, CircleHelp, Drumstick, Droplets, Egg, Flower2, Heart, Leaf, LogOut, Menu, MessageCircleQuestion, Plus, RefreshCw, Settings2, ShieldCheck, Soup, Sparkles, Sun, Waves, X } from 'lucide-react'
import { differenceInCalendarDays, format, parseISO, subDays, subMonths } from 'date-fns'
import { getAlerts } from './lib/alerts'
import { getCycleSummary, getPhase, getPhaseForDate, getPrediction } from './lib/cycleLogic'
import { buildInsight, buildNutrition } from './lib/nutrition'
import StudentModePage from './StudentMode'
import { getMeals } from './lib/indianMeals'
import { addBloomverseActivity } from './lib/bloomverseProgress'
import { apiRequest, downloadStoredExport, recordDelete, recordWrite } from './lib/api'
import type { IndianMeal } from './lib/indianMeals'
import type { Cycle, DailyLog, Page, PcosEntry as PCOSEntry, PCOSResult, Phase, StudentEvent, UserData, WellnessCheckin } from './types'
import AskPeriodPal from './AskPeriodPal'
import PcosDiscovery from './PcosDiscovery'
import HistorySetup from './HistorySetup'
import './NutritionMeals.css'
import './PeriodPal.css'
import './PinkTheme.css'
import './IconFixes.css'

const blank: UserData = { profile: { name: 'Friend', diet: 'Vegetarian', weight: '', height: '', age: '', healthConditions: '' }, cycles: [], logs: [], pcosResult: null, studentEvents: [], setupComplete: false, wellnessCheckins: [], pcosEntries: [], savedMeals: [], nutritionPreferences: { allergies: [], dislikes: [], budget: 'any' }, completedSuggestions: [], savedSuggestions: [] }
const tabs: { id: Page; label: string; icon: typeof Sun }[] = [
  { id: 'home', label: 'Today', icon: Sun }, { id: 'tracker', label: 'Cycle tracker', icon: CalendarDays },
  { id: 'nutrition', label: 'Nutrition', icon: Leaf }, { id: 'student', label: 'Student mode', icon: BookOpen }, { id: 'insights', label: 'Ask Period Pal', icon: MessageCircleQuestion }, { id: 'pcos', label: 'Awareness check', icon: Heart },
]
const symptoms = ['Cramps', 'Bloating', 'Headache', 'Fatigue', 'Acne', 'Increased facial or body hair', 'Hair thinning', 'Mood swings', 'Back pain', 'Cravings', 'Nausea', 'Irregular periods', 'Missed periods']
const assessment = [
  { heading: 'Periods', questions: ['Are your periods frequently irregular?', 'Do you often miss periods?', 'Has your cycle changed significantly?'] },
  { heading: 'Skin & hair', questions: ['Have you experienced persistent acne?', 'Have you noticed increased facial or body hair?', 'Have you noticed hair thinning?'] },
  { heading: 'Other information', questions: ['Is there relevant family history?'] },
]
const questions = assessment.flatMap((section) => section.questions)

function makeDemo(): UserData {
  const starts = ['2026-02-15', '2026-03-28', '2026-05-03', '2026-06-20', '2026-07-29', '2026-09-05']
  const symptomSets = [['Cramps', 'Fatigue', 'Acne'], ['Bloating', 'Hair thinning', 'Fatigue'], ['Cramps', 'Acne', 'Hair thinning'], ['Fatigue', 'Acne'], ['Cramps', 'Hair thinning', 'Mood swings'], ['Fatigue', 'Acne', 'Hair thinning']]
  const cycles: Cycle[] = starts.map((startDate, i) => ({ id: `demo-${i}`, startDate, endDate: format(new Date(parseISO(startDate).getTime() + 4 * 86400000), 'yyyy-MM-dd'), flow: i === 5 ? 'Medium' : 'Heavy', pain: i % 2 ? 5 : 6, symptoms: symptomSets[i], mood: i % 2 ? 'Low' : 'Tender', energy: 'Low' }))
  const logs: DailyLog[] = cycles.map((cycle) => ({ id: `log-${cycle.id}`, date: cycle.startDate, symptoms: cycle.symptoms, mood: cycle.mood, energy: cycle.energy, pain: cycle.pain }))
  const studentEvents: StudentEvent[] = [
    { id: 'demo-evt-1', date: '2026-10-03', title: 'Assignment', category: 'Assignment' },
    { id: 'demo-evt-2', date: '2026-10-07', title: 'Presentation', category: 'Presentation' },
    { id: 'demo-evt-3', date: '2026-10-09', title: 'DBMS Exam', category: 'Exam' },
  ]
  return { profile: { name: 'Aanya', diet: 'Vegetarian', weight: '58 kg', height: '165 cm', age: '22', healthConditions: 'None noted' }, cycles, logs, pcosResult: null, studentEvents, setupComplete: true }
}

export default function PeriodPal({ onLogout }: { onLogout: () => Promise<void> }) {
  const [data, setData] = useState<UserData>(() => structuredClone(blank))
  const [dataReady, setDataReady] = useState(false)
  const [syncStatus, setSyncStatus] = useState<'loading' | 'saving' | 'saved' | 'error'>('loading')
  const [loadError, setLoadError] = useState('')
  const [setupOpen, setSetupOpen] = useState(() => data.cycles.length === 0 && !data.setupComplete)
  const [page, setPageValue] = useState<Page>('home')
  const [modal, setModal] = useState(false)
  const [editingCycle, setEditingCycle] = useState<Cycle | null>(null)
  const [askOpen, setAskOpen] = useState(false)
  const [menu, setMenu] = useState(false)
  const [toast, setToast] = useState('')
  const [dismissed, setDismissed] = useState<Record<string, string>>({})
  const [name, setName] = useState(data.profile.name)
  const [diet, setDiet] = useState(data.profile.diet)
  const [weight, setWeight] = useState(data.profile.weight)
  const [height, setHeight] = useState(data.profile.height)
  const [age, setAge] = useState(data.profile.age)
  const [healthConditions, setHealthConditions] = useState(data.profile.healthConditions)
  useEffect(() => {
    let active = true
    void apiRequest<{ data: UserData; initialized: boolean }>('/data').then(async ({ data: stored, initialized }) => {
      if (!active) return
      if (initialized) {
        const hydrated = { ...blank, ...stored, profile: { ...blank.profile, ...stored.profile }, wellnessCheckins: stored.wellnessCheckins ?? [], pcosEntries: stored.pcosEntries ?? [], savedMeals: stored.savedMeals ?? [], nutritionPreferences: stored.nutritionPreferences ?? blank.nutritionPreferences, completedSuggestions: stored.completedSuggestions ?? [], savedSuggestions: stored.savedSuggestions ?? [] }
        setData(hydrated); setSetupOpen(hydrated.cycles.length === 0 && !hydrated.setupComplete)
        setName(hydrated.profile.name); setDiet(hydrated.profile.diet); setWeight(hydrated.profile.weight); setHeight(hydrated.profile.height); setAge(hydrated.profile.age); setHealthConditions(hydrated.profile.healthConditions)
      }
      else if (active) setData(blank)
      if (active) { setSyncStatus('saved'); setDataReady(true) }
    }).catch((error: unknown) => { if (active) { setLoadError(error instanceof Error ? error.message : 'Unknown server error.'); setSyncStatus('error') } })
    return () => { active = false }
  }, [])
  const summary = useMemo(() => getCycleSummary(data.cycles), [data.cycles])
  const prediction = useMemo(() => getPrediction(data.cycles), [data.cycles])
  const phase = getPhase(data.cycles)
  const bloomMeals = useMemo(() => {
    const available = (['Period', 'Follicular', 'Ovulation', 'Luteal'] as Phase[]).flatMap((cyclePhase) => getMeals(cyclePhase, data.profile.diet, data.nutritionPreferences ?? {}))
    return [...new Map(available.map((meal) => [meal.id, meal])).values()]
  }, [data.profile.diet, data.nutritionPreferences])
  const alerts = useMemo(() => getAlerts(data.cycles, data.logs).filter((alert) => !dismissed[alert.kind] || differenceInCalendarDays(new Date(), parseISO(dismissed[alert.kind])) >= 7), [data.cycles, data.logs, dismissed])
  const nutrition = useMemo(() => buildNutrition(phase, data), [phase, data])
  const insight = useMemo(() => buildInsight(data, phase), [data, phase])
  const today = new Date()
  const day = summary.lastStart ? Math.max(1, differenceInCalendarDays(today, parseISO(summary.lastStart)) + 1) : 1
  const activeTab = tabs.find((tab) => tab.id === page)

  function setPage(next: Page) { if (next === 'insights') { setAskOpen(true); return } setPageValue(next) }
  function showToast(text: string) { setToast(text); window.setTimeout(() => setToast(''), 2800) }
  function showSaveError(error: unknown, fallback: string) { setSyncStatus('error'); showToast(error instanceof Error ? error.message : fallback) }
  async function logout(){try{await onLogout()}catch(error){showSaveError(error,'Could not sign out. Please try again.')}}
  async function loadDemo() { const demo=makeDemo();try{await apiRequest('/data',{method:'PUT',body:JSON.stringify({data:demo})});setData(demo);setSetupOpen(false);setPage('home');showToast('Sample cycle history is ready to explore.')}catch(error){showSaveError(error,'Could not load sample data.')} }
  async function reset() {
    if (!window.confirm('Delete all Period Pal records from your account? This cannot be undone.')) return
    try { 
      await apiRequest('/data', { method: 'DELETE' })
      setData({ ...blank, profile: { ...blank.profile }, cycles: [], logs: [], studentEvents: [], wellnessCheckins: [], pcosEntries: [], savedMeals: [] }); setSetupOpen(true); setName(blank.profile.name); setDiet(blank.profile.diet); setWeight(blank.profile.weight); setHeight(blank.profile.height); setAge(blank.profile.age); setHealthConditions(blank.profile.healthConditions); setPage('home'); setSyncStatus('saved'); showToast('Your saved data was deleted.')
    } catch (error) { showSaveError(error, 'Could not delete your saved data.') }
  }
  async function saveHistory(name: string, diet: string, weight: string, height: string, age: string, healthConditions: string, cycles: Cycle[]) {
    const logs: DailyLog[] = cycles.map((cycle) => ({ id: `history-log-${cycle.id}`, date: cycle.startDate, symptoms: [], mood: 'Okay', energy: 'Steady', pain: 0 }))
    const next={ ...blank, profile: { name, diet, weight, height, age, healthConditions }, cycles, logs, studentEvents: data.studentEvents, setupComplete: true }
    try{await apiRequest('/data',{method:'PUT',body:JSON.stringify({data:next})});setData(next);setName(name);setDiet(diet);setWeight(weight);setHeight(height);setAge(age);setHealthConditions(healthConditions);setSetupOpen(false);showToast('Your cycle history is ready. Predictions are estimates.')}catch(error){showSaveError(error,'Could not save your cycle history.')}
  }
  async function skipHistory(){try{await apiRequest('/settings',{method:'PUT',body:JSON.stringify({setupComplete:true})});setData((current)=>({...current,setupComplete:true}));setSetupOpen(false)}catch(error){showSaveError(error,'Could not save setup preferences.')}}
  async function saveStudentEvent(event: StudentEvent) { const existing = data.studentEvents.some((item) => item.id === event.id); try { await recordWrite('student-events', event, existing); setData((current) => ({ ...current, studentEvents: [...current.studentEvents.filter((item) => item.id !== event.id), event].sort((a, b) => a.date.localeCompare(b.date)) })); showToast(existing ? 'Exam plan updated.' : 'Student event saved.') } catch (error) { showSaveError(error, 'Could not save the event.') } }
  async function removeStudentEvent(id: string) { try { await recordDelete('student-events', id); setData((current) => ({ ...current, studentEvents: current.studentEvents.filter((event) => event.id !== id) })); showToast('Student event deleted.') } catch (error) { showSaveError(error, 'Could not delete the event.') } }
  function dismiss(kind: string) { setDismissed((current) => ({ ...current, [kind]: new Date().toISOString() })) }
  async function saveCycle(cycle: Cycle, log: DailyLog) {
    try { 
      await recordWrite('cycles', cycle, data.cycles.some((entry) => entry.id === cycle.id))
      await recordWrite('logs', log, data.logs.some((entry) => entry.id === log.id))
      setData((current) => ({ ...current, cycles: [...current.cycles.filter((entry) => entry.id !== cycle.id), cycle].sort((a, b) => a.startDate.localeCompare(b.startDate)), logs: [...current.logs.filter((entry) => entry.id !== log.id), log] }))
      setModal(false); setEditingCycle(null); setPage('tracker'); showToast('Your cycle entry was saved.')
    } catch (error) { showSaveError(error, 'Could not save the cycle entry.') }
  }
  async function deleteCycle(id: string) {
    try { 
      await recordDelete('cycles', id)
      const periodLogId = `period-${id}`
      if (data.logs.some((entry) => entry.id === periodLogId)) await recordDelete('logs', periodLogId)
      setData((current) => ({ ...current, cycles: current.cycles.filter((entry) => entry.id !== id), logs: current.logs.filter((entry) => entry.id !== periodLogId) }))
      showToast('Cycle entry deleted.')
    } catch (error) { showSaveError(error, 'Could not delete the cycle entry.') }
  }
  async function saveCheckin(checkin: WellnessCheckin) {
    const existing = (data.wellnessCheckins ?? []).find((entry) => entry.date === checkin.date)
    const persisted = existing ? { ...checkin, id: existing.id } : checkin
    const log: DailyLog = { id: `daily-${checkin.date}`, date: checkin.date, symptoms: checkin.symptoms, mood: checkin.mood, energy: checkin.energy, pain: checkin.pain, concentration: checkin.concentration, stress: checkin.stress, sleepHours: checkin.sleepHours, sleepQuality: checkin.sleepQuality, productivity: checkin.productivity, notes: checkin.notes }
    try { 
      await recordWrite('wellness-checkins', persisted, Boolean(existing))
      await recordWrite('logs', log, data.logs.some((entry) => entry.id === log.id))
    setData((current) => {
      const checkins = [...(current.wellnessCheckins ?? []).filter((entry) => entry.date !== persisted.date), persisted].sort((a, b) => a.date.localeCompare(b.date))
      return { ...current, wellnessCheckins: checkins, logs: [...current.logs.filter((entry) => entry.date !== log.date), log].sort((a, b) => a.date.localeCompare(b.date)) }
    })
      showToast('Your daily check-in was saved.')
    } catch (error) { showSaveError(error, 'Could not save your check-in.') }
  }
  async function toggleSuggestion(id: string, action: 'done' | 'save') {
    const key = action === 'done' ? 'completedSuggestions' : 'savedSuggestions'
    const values = data[key] ?? []
    const next = values.includes(id) ? values.filter((value) => value !== id) : [...values, id]
    try { await apiRequest('/settings', { method: 'PUT', body: JSON.stringify({ [key]: next }) }); setData((current) => ({ ...current, [key]: next })) }
    catch (error) { showSaveError(error, 'Could not save that setting.') }
  }
  async function completeLearningActivity(id: string): Promise<boolean> {
    const current = data.completedSuggestions ?? []
    if (current.includes(id)) return true
    const next = addBloomverseActivity(current, id)
    try { await apiRequest('/settings', { method: 'PUT', body: JSON.stringify({ completedSuggestions: next }) }); setData((value) => ({ ...value, completedSuggestions: next })); return true }
    catch (error) { showSaveError(error, 'Could not save your learning progress.'); return false }
  }
  async function savePcosEntry(entry: PCOSEntry) {
    const existing = (data.pcosEntries ?? []).find((value) => value.id === entry.id || value.date === entry.date)
    const persisted = existing ? { ...entry, id: existing.id } : entry
    try { 
      await recordWrite('pcos-entries', persisted, Boolean(existing))
      setData((current) => ({ ...current, pcosEntries: [...(current.pcosEntries ?? []).filter((value) => value.date !== persisted.date && value.id !== persisted.id), persisted].sort((a, b) => a.date.localeCompare(b.date)) }))
      showToast('Your PCOS journal entry was saved.')
    } catch (error) { showSaveError(error, 'Could not save the journal entry.') }
  }
  async function deletePcosEntry(id: string) { try { await recordDelete('pcos-entries', id); setData((current) => ({ ...current, pcosEntries: (current.pcosEntries ?? []).filter((entry) => entry.id !== id) })); showToast('Journal entry deleted.') } catch (error) { showSaveError(error, 'Could not delete the journal entry.') } }
  async function saveAssessmentResult(result: PCOSResult) {
    try { 
      await apiRequest('/pcos/assessments', { method: 'POST', body: JSON.stringify({ assessment: result }) })
      setData((current) => ({ ...current, pcosResult: result })); showToast('Your awareness summary was saved.')
    } catch (error) { showSaveError(error, 'Could not save the awareness summary.') }
  }
  async function saveNutritionPreferences(nutritionPreferences: NonNullable<UserData['nutritionPreferences']>) {
    try { await apiRequest('/preferences', { method: 'PUT', body: JSON.stringify({ preferences: nutritionPreferences }) }); setData((current) => ({ ...current, nutritionPreferences })) }
    catch (error) { showSaveError(error, 'Could not save nutrition preferences.') }
  }
  async function toggleSavedMeal(meal: IndianMeal) {
    const existing = (data.savedMeals ?? []).some((saved) => saved.id === meal.id)
    try { 
      if (existing) await recordDelete('saved-meals', meal.id)
      else await recordWrite('saved-meals', { id: meal.id, name: meal.name }, false)
      setData((current) => ({ ...current, savedMeals: existing ? (current.savedMeals ?? []).filter((saved) => saved.id !== meal.id) : [...(current.savedMeals ?? []), { id: meal.id, name: meal.name }] }))
    } catch (error) { showSaveError(error, 'Could not update saved meals.') }
  }
  async function saveProfile() {
    const profile = { name: name.trim() || 'Friend', diet, weight, height, age, healthConditions }
    try { await apiRequest('/profile', { method: 'PUT', body: JSON.stringify({ profile }) }); setData((current) => ({ ...current, profile })); showToast('Your profile was saved.') }
    catch (error) { showSaveError(error, 'Could not save your profile.') }
  }
  async function exportData() {
    try { await downloadStoredExport(); showToast('Your JSON export was downloaded.') }
    catch (error) { showSaveError(error, 'Could not export your saved data.') }
  }
  async function backupData() {
    try { 
      const result = await apiRequest<{ backup: unknown; createdAt: string }>('/backup', { method: 'POST' })
      const url = URL.createObjectURL(new Blob([JSON.stringify(result.backup, null, 2)], { type: 'application/json' }))
      const link = document.createElement('a'); link.href = url; link.download = `period-pal-backup-${result.createdAt.slice(0,10)}.json`; link.click(); window.setTimeout(()=>URL.revokeObjectURL(url),1000)
      showToast('Your account backup was downloaded.')
    } catch (error) { showSaveError(error, 'Could not create a database backup.') }
  }
  async function restoreData(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0]; if (!file) return
    try {
      const backup = JSON.parse(await file.text()) as { data?: UserData }
      const dataToRestore = backup.data ?? (backup as unknown as UserData)
      await apiRequest('/restore', { method: 'POST', body: JSON.stringify({ backup: { data: dataToRestore } }) })
      const fresh = await apiRequest<{ data: UserData }>('/data')
      setData({ ...blank, ...fresh.data, profile: { ...blank.profile, ...fresh.data.profile } }); showToast('Backup data was restored to your account.')
    } catch (error) { showSaveError(error, 'Could not restore this backup.') }
    finally { event.target.value = '' }
  }

  if(!dataReady){const needsSignIn=/session is invalid or expired|sign in to continue/i.test(loadError);return <div className="auth-loading" role="status"><section><p>{syncStatus==='error'?<>We could not load your account data. Check your connection and try again. {loadError}</>:'Loading your account data...'}</p>{syncStatus==='error'&&<button className="auth-submit" onClick={()=>needsSignIn?void logout():window.location.reload()}>{needsSignIn?'Sign in again':'Try again'}</button>}</section></div>}

  return <div className="pp-shell">
    <div className="ambient-decor" aria-hidden="true">
      <span className="decor-heart decor-one"><Heart /></span><span className="decor-flower decor-two"><Flower2 /></span>
      <span className="decor-heart decor-three"><Heart /></span><span className="decor-flower decor-four"><Sparkles /></span>
      <span className="decor-heart decor-five"><Heart /></span><span className="decor-flower decor-six"><Flower2 /></span>
      <span className="decor-heart decor-seven"><Heart /></span><span className="decor-flower decor-eight"><Sparkles /></span>
    </div>
    <aside className={`pp-sidebar ${menu ? 'is-open' : ''}`}>
      <button className="pp-brand" onClick={() => setPage('home')}><span className="brand-flower"><Flower2 size={21} /></span><span>period pal<span className="brand-dot">.</span><small>YOUR CYCLE, UNDERSTOOD</small></span></button>
      <p className="nav-caption">YOUR SPACE</p>
      <nav className="pp-nav" aria-label="Main navigation">{tabs.map(({ id, label, icon: Icon }) => <button key={id} className={`pp-nav-link ${page === id || (id === 'insights' && askOpen) ? 'current' : ''}`} onClick={() => { setPage(id); setMenu(false) }}><Icon size={18} strokeWidth={1.8} /><span>{label}</span>{id === 'pcos' && alerts.length > 0 && <i className="nav-unread" />}</button>)}</nav>
      <div className="sidebar-reassurance"><span><ShieldCheck size={17} /></span><strong>Your health journey is personal.</strong><small>Your data stays in your account.</small></div>
      <div className="sidebar-account"><button className={`pp-nav-link ${page === 'settings' ? 'current' : ''}`} onClick={() => { setPage('settings'); setMenu(false) }}><Settings2 size={18} /><span>Settings</span></button><div className="account-row"><span className="account-avatar">{data.profile.name.slice(0, 1).toUpperCase()}</span><div><strong>{data.profile.name}</strong><small>{data.profile.diet}</small></div><button className="tiny-icon" aria-label="Open settings" onClick={() => setPage('settings')}><ChevronRight size={16} /></button></div></div>
    </aside>
    {menu && <button className="pp-scrim" aria-label="Close menu" onClick={() => setMenu(false)} />}
    <main className="pp-main">
      <header className="pp-topbar"><button className="tiny-icon mobile-menu" aria-label="Open menu" onClick={() => setMenu(true)}><Menu size={20} /></button><div className="crumb">Your space <ChevronRight size={13} /> <span>{askOpen ? 'Ask Period Pal' : activeTab?.label ?? 'Settings'}</span></div><div className="top-right"><small className={`data-sync ${syncStatus}`} role="status" aria-live="polite">{syncStatus === 'loading' ? 'Loading saved data' : syncStatus === 'saving' ? 'Saving' : syncStatus === 'error' ? 'Sync needs attention' : 'Saved'}</small><span>{format(today, 'EEEE, MMMM d')}</span><button className="account-avatar" aria-label="Open settings" onClick={() => setPage('settings')}>{data.profile.name.slice(0, 1).toUpperCase()}</button></div></header>
      <div className="pp-content"><AnimatePresence mode="wait">
        {page === 'home' && <PageFrame key="home"><div className="welcome-line"><div><p className="eyebrow">{format(today, 'EEEE, MMMM d').toUpperCase()}</p><h1>A little check-in, {data.profile.name} <span className="welcome-spark"><Sparkles size={21} /></span></h1><p className="welcome-copy">Your cycle is part of your story. Let’s see where you are today.</p></div><button className="button-primary" onClick={() => setModal(true)}><Plus size={17} /> Log your cycle</button></div>
          {data.cycles.length === 0 && <div className="first-visit"><div className="first-visit-icon"><Sparkles size={19} /></div><div><strong>Let’s start with your first entry.</strong><p>Log a period to get a personal prediction, or load sample data to explore the full website.</p></div><button className="button-quiet" onClick={loadDemo}><Sparkles size={15} /> Load sample</button></div>}
          <div className="home-grid"><section className="panel cycle-panel"><div className="cycle-panel-head"><div><p className="eyebrow">YOUR CYCLE, TODAY</p><h2>{phase} phase</h2></div><span className={`phase-label phase-${phase.toLowerCase()}`}><i />{phase}</span></div><div className="cycle-panel-main"><div className={`cycle-orbit phase-${phase.toLowerCase()}`} style={{ '--orbit-progress': `${Math.min(96, Math.max(24, day / (summary.average ?? 28) * 100))}%` } as React.CSSProperties}><div className="orbit-center"><small>DAY</small><strong>{day}</strong><span>of your cycle</span></div><i /></div><div className="cycle-facts"><Fact icon={<Droplets size={16} />} tone="pink" label="Next period in" value={prediction.daysUntil == null ? 'Waiting for logs' : `${prediction.daysUntil} days`} detail={prediction.nextDate ? format(parseISO(prediction.nextDate), 'MMM d') : ''} /><Fact icon={<Waves size={16} />} tone="green" label="Average cycle" value={summary.average ? `${summary.average} days` : 'Building your baseline'} /><Fact icon={<Activity size={16} />} tone="lilac" label="Last period" value={summary.lastStart ? format(parseISO(summary.lastStart), 'MMM d') : 'Not logged yet'} /></div></div><div className="phase-key"><span><i className="key-period" />Period</span><span><i className="key-follicular" />Follicular</span><span><i className="key-ovulation" />Ovulation</span><span><i className="key-luteal" />Luteal</span></div></section><section className="panel calendar-panel"><div className="section-head"><div><p className="eyebrow">YOUR RHYTHM</p><h3>Explore your dates</h3></div><button className="tiny-icon" aria-label="Open cycle tracker" onClick={() => setPage('tracker')}><CalendarDays size={17} /></button></div><MiniCalendar cycles={data.cycles} /><div className="calendar-legend"><span><i /> Period days</span><span><i /> Today</span></div></section></div>
          {!!alerts.length && <div className="alert-stack">{alerts.map((alert) => <section className={`pattern-alert ${alert.kind}`} key={alert.kind}><span className="alert-icon"><Sparkles size={18} /></span><div><strong>{alert.title}</strong><p>{alert.message}</p><button className="text-action" onClick={() => setPage('pcos')}>Take the PCOS Awareness Check <ArrowRight size={14} /></button></div><button className="alert-dismiss" aria-label="Dismiss for seven days" title="Maybe later | hide for 7 days" onClick={() => dismiss(alert.kind)}><X size={16} /></button></section>)}</div>}
          <div className="section-head section-head-lower"><div><p className="eyebrow">A QUESTION ON YOUR MIND?</p><h2>Need a little guidance?</h2></div><button className="text-action" onClick={() => setPage('insights')}>Ask Period Pal</button></div><div className="home-lower"><section className="panel ask-home-card"><div className="card-kicker"><span className="round-icon rose"><Sparkles size={16} /></span><span>ASK PERIOD PAL</span></div><h3>A gentle place to ask about periods, cycle changes, symptoms, and everyday wellbeing.</h3><p>A little guidance can go a long way.</p><button className="text-action" onClick={() => setPage('insights')}>Ask a question</button></section><section className="panel nourishment-card"><div className="card-kicker"><span className="round-icon sage"><Leaf size={16} /></span><span>NOURISHMENT, NOT RULES</span></div><h3>Something good for today</h3><p>{nutrition.tip}</p><div className="food-tags">{nutrition.foods.slice(0, 3).map((food) => <span key={food.name}>{food.emoji} {food.name}</span>)}</div><button className="text-action" onClick={() => setPage('nutrition')}>Today’s nutrition <ArrowRight size={14} /></button></section></div><Safety /></PageFrame>}
        {page === 'tracker' && <PageFrame key="tracker"><PageTitle eyebrow="YOUR CYCLE, YOUR WAY" title="Cycle tracker" text="A little record today can make tomorrow feel more predictable." action={<button className="button-primary" onClick={() => { setEditingCycle(null); setModal(true) }}><Plus size={17} /> Log a period</button>} /><div className="stat-grid"><Stat label="Average cycle" value={summary.average ? `${summary.average} days` : '-'} icon={<RefreshCw size={17} />} /><Stat label="Periods logged" value={`${data.cycles.length}`} icon={<CalendarDays size={17} />} /><Stat label="Next period" value={prediction.nextDate ? format(parseISO(prediction.nextDate), 'MMM d') : '-'} icon={<Droplets size={17} />} /></div><div className="tracker-grid"><section className="panel chart-panel"><div className="section-head"><div><p className="eyebrow">OVER TIME</p><h3>Cycle length</h3></div><span className="chart-label">DAYS</span></div>{summary.lengths.length ? <div className="chart-area"><ResponsiveContainer width="100%" height="100%"><AreaChart data={summary.lengths} margin={{ top: 10, right: 8, left: -18, bottom: 0 }}><defs><linearGradient id="cycleWash" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stopColor="#c77f86" stopOpacity={.25} /><stop offset="95%" stopColor="#c77f86" stopOpacity={0} /></linearGradient></defs><CartesianGrid stroke="#eee7e1" vertical={false} /><XAxis dataKey="label" tickLine={false} axisLine={false} tick={{ fill: '#968780', fontSize: 11 }} /><YAxis domain={[15, 55]} ticks={[20, 30, 40, 50]} tickLine={false} axisLine={false} tick={{ fill: '#968780', fontSize: 11 }} /><Tooltip contentStyle={{ borderRadius: 10, borderColor: '#eee7e1', fontSize: 12 }} formatter={(value) => [`${value} days`, 'Cycle length']} /><Area type="monotone" dataKey="length" stroke="#be777d" strokeWidth={2.5} fill="url(#cycleWash)" activeDot={{ r: 5, fill: '#be777d', stroke: '#fff' }} /></AreaChart></ResponsiveContainer></div> : <Empty text="Log a few periods to see your cycle rhythm take shape." />}</section><section className="panel prediction-card"><p className="eyebrow">A GENTLE ESTIMATE</p><span className="prediction-mark"><CalendarDays size={20} /></span><h3>{prediction.nextDate ? format(parseISO(prediction.nextDate), 'MMMM d') : 'Your next date is taking shape'}</h3><p>Predicted next period</p><div className="prediction-rule" /><div className="prediction-row"><span>Estimated cycle</span><strong>{summary.average ? `${summary.average} days` : 'Waiting for logs'}</strong></div><small>Based on your recent entries. Predictions may vary.</small></section></div><section className="panel history-panel"><div className="section-head"><div><p className="eyebrow">YOUR RECORD</p><h3>Cycle history</h3></div><button className="button-quiet" onClick={loadDemo}><Sparkles size={15} /> Load demo data</button></div>{data.cycles.length ? <div className="history-list">{[...data.cycles].reverse().map((cycle, index, items) => <CycleRow key={cycle.id} cycle={cycle} next={items[index + 1]} onEdit={() => { setEditingCycle(cycle); setModal(true) }} onDelete={() => { if (window.confirm('Delete this cycle entry?')) deleteCycle(cycle.id) }} />)}</div> : <Empty text="Your cycle history will appear here after your first log." />}</section><Safety /></PageFrame>}
        {page === 'nutrition' && <NutritionPage phase={phase} nutrition={nutrition} data={data} onPreferences={saveNutritionPreferences} onToggleMeal={toggleSavedMeal} />}
        {page === 'student' && <StudentModePage events={data.studentEvents} cycles={data.cycles} logs={data.logs} checkins={data.wellnessCheckins ?? []} pcosEntries={data.pcosEntries ?? []} nextDate={prediction.nextDate} average={summary.average} onSaveEvent={saveStudentEvent} onRemoveEvent={removeStudentEvent} onSaveCheckin={saveCheckin} />}
        {page === 'insights' && <PageFrame key="insights"><PageTitle eyebrow="PATTERNS, WITH KINDNESS" title="Your Period Pal insights" text="Little observations from your logs, not conclusions about your health." /><section className="panel featured-insight"><div className="card-kicker"><span className="round-icon rose"><Sparkles size={17} /></span><span>PERSONAL TO YOUR LOGS</span></div><h2>{insight.title}</h2><p>{insight.body}</p><div className="pattern-chips">{insight.patterns.length ? insight.patterns.map((pattern) => <span key={pattern}>{pattern}</span>) : <span>More entries help reveal what repeats</span>}</div></section><div className="insight-columns"><section className="panel overview-card"><p className="eyebrow">CYCLE OVERVIEW</p><h3>What your cycles show</h3><div className="big-metric">{summary.average ?? '-'} <small>day average</small></div><p>{summary.lengths.length > 1 ? `Based on ${summary.lengths.length} logged cycle intervals. Cycle lengths can naturally vary from person to person.` : 'Log a second period to begin comparing cycle lengths.'}</p></section><section className="panel symptom-card"><p className="eyebrow">RECENT SYMPTOMS</p><h3>What you’ve been noting</h3>{summary.topSymptoms.length ? summary.topSymptoms.map(({ name: symptom, count }) => <div className="symptom-bar" key={symptom}><span>{symptom}</span><i><b style={{ width: `${Math.min(100, count / Math.max(1, data.logs.length) * 100)}%` }} /></i><small>{count}</small></div>) : <p>Symptoms you log can appear here, so you can notice what repeats over time.</p>}</section></div><div className="gentle-note"><CircleHelp size={17} /><p>Patterns are not diagnoses. Period Pal offers general wellness information, not medical advice. Consider discussing concerns with a healthcare professional.</p></div><Safety /></PageFrame>}
        {page === 'pcos' && <PageFrame key="pcos"><PcosPage saved={data.pcosResult} entries={data.pcosEntries ?? []} onSaveEntry={savePcosEntry} onDeleteEntry={deletePcosEntry} onSave={saveAssessmentResult} beforeExport={async()=>undefined} learningCompleted={data.completedSuggestions ?? []} onCompleteLearning={completeLearningActivity} meals={bloomMeals} savedMealIds={(data.savedMeals ?? []).map((meal) => meal.id)} onToggleMeal={toggleSavedMeal} onOpenNutrition={() => setPageValue('nutrition')} /><Safety /></PageFrame>}
        {page === 'settings' && <PageFrame key="settings"><PageTitle eyebrow="YOUR SPACE" title="Settings" text="Make Period Pal feel a little more like yours." /><section className="panel settings-panel"><div className="setting-row"><div><h3>Your name</h3><p>Used to make your check-in personal.</p></div><input value={name} onChange={(event) => setName(event.target.value)} aria-label="Your name" /></div><div className="setting-row"><div><h3>Food preference</h3><p>We’ll use this to tailor your suggestions.</p></div><select value={diet} onChange={(event) => setDiet(event.target.value)} aria-label="Food preference"><option>Vegetarian</option><option>Vegan</option><option>Eggetarian</option><option>Non-vegetarian</option></select></div><div className="setting-row"><div><h3>Body weight</h3><p>Helpful for understanding patterns and general wellbeing.</p></div><input value={weight} onChange={(event) => setWeight(event.target.value)} placeholder="e.g. 58 kg" aria-label="Body weight" /></div><div className="setting-row"><div><h3>Height</h3><p>Useful context for health tracking.</p></div><input value={height} onChange={(event) => setHeight(event.target.value)} placeholder="e.g. 165 cm" aria-label="Height" /></div><div className="setting-row"><div><h3>Age</h3><p>Used to contextualise cycle changes.</p></div><input value={age} onChange={(event) => setAge(event.target.value)} placeholder="e.g. 22" aria-label="Age" /></div><div className="setting-row"><div><h3>Health conditions</h3><p>Helpful to note if you want to discuss your cycle with a clinician.</p></div><input value={healthConditions} onChange={(event) => setHealthConditions(event.target.value)} placeholder="e.g. PCOS, anemia" aria-label="Health conditions" /></div><button className="button-primary" onClick={saveProfile}><Check size={16} /> Save preferences</button></section><section className="panel settings-panel settings-actions"><div className="setting-row"><div><h3>Export my data</h3><p>Download a JSON copy of your saved profile, cycle history and logs.</p></div><button className="button-quiet" onClick={() => void exportData()}><ArrowRight size={15} /> Download JSON</button></div><div className="setting-row"><div><h3>Create database backup</h3><p>Save a recoverable SQLite copy on this device.</p></div><button className="button-quiet" onClick={() => void backupData()}><ArrowRight size={15} /> Back up now</button></div><div className="setting-row"><div><h3>Restore account backup</h3><p>Choose a Period Pal JSON export or backup to merge into this account.</p></div><input type="file" accept="application/json,.json" aria-label="Choose a Period Pal backup" onChange={(event) => void restoreData(event)} /></div><div className="setting-row"><div><h3>Demo mode</h3><p>Explore six months of sample cycle and symptom patterns.</p></div><button className="button-quiet" onClick={loadDemo}><Sparkles size={15} /> Load demo data</button></div><div className="setting-row"><div><h3>Sign out</h3><p>End this account session on this device.</p></div><button className="button-quiet" onClick={() => void logout()}><LogOut size={15} /> Sign out</button></div><div className="setting-row"><div><h3>Reset local data</h3><p>Remove saved records and profile data from your account.</p></div><button className="button-quiet reset-button" onClick={reset}><RefreshCw size={15} /> Reset data</button></div></section><div className="privacy-card"><ShieldCheck size={18} /><div><strong>Your data stays in your account.</strong><p>Your records are stored in your private Supabase account and loaded when you sign in.</p></div></div><Safety /></PageFrame>}
    </AnimatePresence>
      {page === 'home' && <HomeWellness phase={phase} data={data} onSave={saveCheckin} onToggleSuggestion={toggleSuggestion} />}
    </div>
    </main>
    <AnimatePresence>{askOpen && <AskPeriodPal onClose={() => setAskOpen(false)} phase={phase} diet={data.profile.diet} recentSymptoms={data.logs.slice(-5).flatMap((log) => log.symptoms)} />}</AnimatePresence>
    {setupOpen && <HistorySetup onSave={saveHistory} onSkip={skipHistory} onDemo={loadDemo} />}
    <nav className="mobile-dock" aria-label="Mobile navigation">{tabs.map(({ id, icon: Icon }) => <button key={id} className={page === id || (id === 'insights' && askOpen) ? 'active' : ''} onClick={() => setPage(id)} aria-label={tabs.find((tab) => tab.id === id)?.label}><Icon size={19} /><span>{({ home: 'Today', tracker: 'Log', nutrition: 'Food', student: 'Study', insights: 'Ask', pcos: 'Check' } as const)[id as keyof typeof labels]}</span></button>)}</nav>
    <AnimatePresence>{modal && <LogModal key={editingCycle?.id ?? 'new-cycle'} existing={editingCycle ?? undefined} onClose={() => { setModal(false); setEditingCycle(null) }} onSave={saveCycle} />}</AnimatePresence>
    <AnimatePresence>{toast && <motion.div className={`toast-pop ${syncStatus === 'error' ? 'toast-error' : ''}`} role="status" initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: 8 }}>{syncStatus === 'error' ? <CircleHelp size={15} /> : <Check size={15} />}{toast}</motion.div>}</AnimatePresence>
  </div>
}

const labels = { home: 'Today', tracker: 'Log', nutrition: 'Food', student: 'Study', insights: 'Ask', pcos: 'Check' }
function PageFrame({ children }: { children: ReactNode }) { return <motion.div className="page-frame" initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -4 }} transition={{ duration: .22 }}>{children}</motion.div> }
function PageTitle({ eyebrow, title, text, action }: { eyebrow: string; title: string; text: string; action?: ReactNode }) { return <div className="page-title"><div><p className="eyebrow">{eyebrow}</p><h1>{title}</h1><p>{text}</p></div>{action}</div> }
function Fact({ icon, tone, label, value, detail }: { icon: ReactNode; tone: string; label: string; value: string; detail?: string }) { return <div className="cycle-fact"><span className={`fact-icon ${tone}`}>{icon}</span><div><small>{label}</small><strong>{value}{detail && <em> | {detail}</em>}</strong></div></div> }

function NutritionPage({ phase, nutrition, data, onPreferences, onToggleMeal }: { phase: Phase; nutrition: ReturnType<typeof buildNutrition>; data: UserData; onPreferences: (preferences: NonNullable<UserData['nutritionPreferences']>) => void; onToggleMeal: (meal: IndianMeal) => void }) {
  const preferences = data.nutritionPreferences ?? { allergies: [], dislikes: [], budget: 'any' as const }
  const [allergyText, setAllergyText] = useState(preferences.allergies.join(', '))
  const [dislikeText, setDislikeText] = useState(preferences.dislikes.join(', '))
  const meals = getMeals(phase, data.profile.diet, preferences)
  const savedIds = new Set((data.savedMeals ?? []).map((meal) => meal.id))
  return <PageFrame key="nutrition"><PageTitle eyebrow="FOOD THAT FEELS LIKE CARE" title="Today’s nourishment" text="Affordable Indian meal ideas, filtered for your preferences. Suggestions are general wellness ideas, not treatment." />
    <section className="panel food-hero"><div><span className="phase-label"><i />{phase} phase · estimate</span><h2>Good food,<br /><em>no rules.</em></h2><p>{nutrition.tip}</p><span className="diet-note"><Leaf size={14} /> Thoughtful ideas for {data.profile.diet.toLowerCase()}</span></div><div className="food-illustration" aria-hidden="true"><span className="illustration-sun" /><span className="illustration-bowl"><Soup size={52} strokeWidth={1.5} /></span><i><Flower2 size={21} /></i></div></section>
    <section className="panel meal-section-head"><div><p className="eyebrow">YOUR FOOD PREFERENCES</p><h2>Make these ideas work for you</h2><p>Diet follows your profile setting. Add ingredients to avoid and choose a budget.</p></div></section>
    <section className="panel settings-panel nutrition-filters"><div className="setting-row"><label>Ingredients to avoid<input value={allergyText} onChange={(event) => setAllergyText(event.target.value)} placeholder="e.g. peanuts, dairy" /></label><label>Foods you dislike<input value={dislikeText} onChange={(event) => setDislikeText(event.target.value)} placeholder="e.g. mushrooms" /></label></div><div className="setting-row"><label>Budget<select value={preferences.budget} onChange={(event) => onPreferences({ ...preferences, budget: event.target.value as NonNullable<UserData['nutritionPreferences']>['budget'] })}><option value="any">Any budget</option><option value="low">Affordable</option><option value="medium">Include medium budget</option></select></label><button className="button-primary" onClick={() => onPreferences({ ...preferences, allergies: allergyText.split(',').map((item) => item.trim()).filter(Boolean), dislikes: dislikeText.split(',').map((item) => item.trim()).filter(Boolean) })}>Apply food filters</button></div></section>
    <div className="section-head section-head-lower"><div><p className="eyebrow">BASED ON YOUR ESTIMATED PHASE</p><h2>Meal ideas for your {phase.toLowerCase()} phase</h2></div><span className="tag">{meals.length} IDEAS</span></div>
    {(['Breakfast', 'Lunch', 'Dinner', 'Snack'] as const).map((mealType) => <section key={mealType}><div className="section-head"><h3>{mealType}</h3></div><div className="meal-grid">{meals.filter((meal) => meal.meal === mealType).map((meal, index) => <article className={`panel meal-card meal-tone-${index % 4}`} key={meal.id}><div className="meal-card-top"><span aria-hidden="true">{meal.diet === 'non-vegetarian' ? <Drumstick /> : meal.diet === 'egg' ? <Egg /> : <Leaf />}</span><small>{meal.budget === 'low' ? 'Affordable' : 'Medium budget'} · {meal.diet}</small></div><h3>{meal.name}</h3><p>{meal.detail}</p><small>{meal.tags.join(' · ')}</small><button className="button-quiet" onClick={() => onToggleMeal(meal)}>{savedIds.has(meal.id) ? <><Heart size={14} fill="currentColor" /> Saved meal</> : <><Heart size={14} /> Save meal</>}</button></article>)}</div>{!meals.some((meal) => meal.meal === mealType) && <p className="weekly-empty">No {mealType.toLowerCase()} suggestions match these filters.</p>}</section>)}
    <section className="panel ai-note"><span className="round-icon lilac"><Sparkles size={17} /></span><div><p className="eyebrow">SAVED MEALS</p><h3>Your favourites</h3><p>{(data.savedMeals ?? []).length ? (data.savedMeals ?? []).map((meal) => meal.name).join(' | ') : 'Save ideas to keep them close.'}</p></div></section>
    <section className="section-head section-head-lower"><div><p className="eyebrow">A FEW IDEAS TO CONSIDER</p><h2>Everyday nourishment</h2></div><span className="tag">GENERAL WELLNESS</span></section><div className="food-grid">{nutrition.foods.map((food, index) => <article className={`panel food-card food-tone-${index % 4}`} key={food.name}><span className="food-emoji">{food.emoji}</span><h3>{food.name}</h3><p>{food.note}</p></article>)}</div><Safety /></PageFrame>
}

function HomeWellness({ phase, data, onSave, onToggleSuggestion }: { phase: Phase; data: UserData; onSave: (entry: WellnessCheckin) => void; onToggleSuggestion: (id: string, action: 'done' | 'save') => void }) {
  const today = format(new Date(), 'yyyy-MM-dd')
  const todayCheckin = (data.wellnessCheckins ?? []).find((entry) => entry.date === today)
  const weekStart = new Date(); weekStart.setDate(weekStart.getDate() - 6)
  const week = (data.wellnessCheckins ?? []).filter((entry) => parseISO(entry.date) >= weekStart)
  const average = (read: (entry: WellnessCheckin) => number) => week.length ? (week.reduce((sum, entry) => sum + read(entry), 0) / week.length).toFixed(1) : '-'
  const ideas: Record<Phase, { id: string; title: string; detail: string }[]> = {
    Period: [{ id: 'period-breaks', title: 'Make space for breaks', detail: 'If it feels helpful, try a short pause between tasks.' }, { id: 'period-hydration', title: 'Keep a drink nearby', detail: 'Choose water, tea, or another drink you enjoy.' }, { id: 'period-movement', title: 'Try gentle movement', detail: 'Stretch or take a short walk only if comfortable.' }],
    Follicular: [{ id: 'follicular-plan', title: 'Pick one priority', detail: 'Choose a task that matters and make a small first step.' }, { id: 'follicular-movement', title: 'Explore movement', detail: 'Try an activity that feels enjoyable today.' }, { id: 'follicular-meal', title: 'Build a satisfying plate', detail: 'Add a protein, grain, and vegetable you like.' }],
    Ovulation: [{ id: 'ovulation-check', title: 'Check in with yourself', detail: 'Notice what feels comfortable and adjust your plans accordingly.' }, { id: 'ovulation-water', title: 'Pause for hydration', detail: 'Keep fluids accessible through your day.' }, { id: 'ovulation-outdoors', title: 'Get a little fresh air', detail: 'A brief outdoor break can create a change of pace.' }],
    Luteal: [{ id: 'luteal-routine', title: 'Keep a steady routine', detail: 'A familiar sleep and meal rhythm may feel supportive.' }, { id: 'luteal-task', title: 'Break work into steps', detail: 'Try one focused block followed by a short break.' }, { id: 'luteal-calm', title: 'Make room to unwind', detail: 'Choose a calming activity that works for you.' }],
  }
  return <section className="wellness-dashboard"><div className="wellness-section-heading"><div><p className="eyebrow">A GENTLE DAILY RHYTHM</p><h2>Make today feel a little better</h2><p>Ideas are optional and can be adapted to what feels right for you.</p></div><span className="phase-label"><i />{phase} phase | estimate</span></div><div className="wellness-columns">
    <section className="panel checkin-panel"><div className="section-head"><div><p className="eyebrow">TODAY’S CHECK-IN</p><h3>{format(new Date(), 'EEEE, MMMM d')}</h3></div><span className="wellness-icon"><Flower2 size={20} /></span></div><WellnessForm key={`${today}-${todayCheckin?.id ?? 'new'}`} existing={todayCheckin} onSave={onSave} />{todayCheckin && <p className="saved-note">Saved today · {todayCheckin.mood} mood · {todayCheckin.energy.toLowerCase()} energy</p>}</section>
    <div className="wellness-right-column"><section className="panel suggestions-panel"><div className="section-head"><div><p className="eyebrow">MAKE TODAY BETTER</p><h3>Small ideas to consider</h3></div></div><div className="suggestion-list">{ideas[phase].map((item) => { const done = (data.completedSuggestions ?? []).includes(item.id); const saved = (data.savedSuggestions ?? []).includes(item.id); return <article className={`suggestion-item ${done ? 'is-done' : ''}`} key={item.id}><span className="suggestion-flower"><Flower2 size={18} /></span><div><strong>{item.title}</strong><p>{item.detail}</p><div className="suggestion-actions"><button type="button" onClick={() => onToggleSuggestion(item.id, 'done')}>{done ? <><Check size={13} /> Completed</> : 'Mark complete'}</button><button type="button" onClick={() => onToggleSuggestion(item.id, 'save')}>{saved ? <><Heart size={13} fill="currentColor" /> Saved</> : <><Heart size={13} /> Save for later</>}</button></div></div></article> })}</div></section>
      <section className="panel weekly-panel"><div className="section-head"><div><p className="eyebrow">LAST 7 DAYS</p><h3>Your check-in rhythm</h3></div></div>{week.length ? <><p className="weekly-count">{week.length} check-in{week.length === 1 ? '' : 's'} recorded</p><div className="weekly-metrics"><span><small>Mood</small><strong>{average((entry) => entry.mood === 'Good' ? 5 : entry.mood === 'Okay' ? 3 : 1)}/5</strong></span><span><small>Energy</small><strong>{average((entry) => entry.energy === 'High' ? 5 : entry.energy === 'Steady' ? 3 : 1)}/5</strong></span><span><small>Productivity</small><strong>{average((entry) => entry.productivity)}/5</strong></span></div></> : <p className="weekly-empty">Daily check-ins can help you reflect on your own patterns over time.</p>}</section>
    </div></div></section>
}

function WellnessForm({ existing, onSave }: { existing?: WellnessCheckin; onSave: (entry: WellnessCheckin) => void }) {
  const today = format(new Date(), 'yyyy-MM-dd')
  const [mood, setMood] = useState(existing?.mood ?? 'Okay'); const [energy, setEnergy] = useState(existing?.energy ?? 'Steady')
  const [concentration, setConcentration] = useState(existing?.concentration ?? 3); const [stress, setStress] = useState(existing?.stress ?? 2)
  const [sleepHours, setSleepHours] = useState(existing?.sleepHours ?? 7); const [sleepQuality, setSleepQuality] = useState(existing?.sleepQuality ?? 'Okay')
  const [pain, setPain] = useState(existing?.pain ?? 0); const [productivity, setProductivity] = useState(existing?.productivity ?? 3)
  const [symptoms, setSymptoms] = useState(existing?.symptoms ?? []); const [notes, setNotes] = useState(existing?.notes ?? '')
  const options = ['Cramps', 'Bloating', 'Headache', 'Fatigue', 'Stress', 'Cravings']
  function submit(event: FormEvent) { event.preventDefault(); onSave({ id: existing?.id ?? `checkin-${today}`, date: today, energy, mood, concentration, stress, sleepHours, sleepQuality, pain, productivity, symptoms, notes: notes.trim() }) }
  const range = (label: string, value: number, setValue: (n: number) => void, min = 1, max = 5) => <label className="checkin-range"><span>{label}<b>{value}/{max}</b></span><input type="range" min={min} max={max} value={value} onChange={(event) => setValue(Number(event.target.value))} /></label>
  return <form className="wellness-form" onSubmit={submit}><div className="wellness-selects"><label>Mood<select value={mood} onChange={(event) => setMood(event.target.value)}><option>Good</option><option>Okay</option><option>Low</option><option>Anxious</option><option>Tender</option></select></label><label>Energy<select value={energy} onChange={(event) => setEnergy(event.target.value)}><option>High</option><option>Steady</option><option>Low</option><option>Very low</option></select></label><label>Sleep quality<select value={sleepQuality} onChange={(event) => setSleepQuality(event.target.value)}><option>Good</option><option>Okay</option><option>Poor</option></select></label><label>Hours slept<input type="number" min="0" max="24" step="0.5" value={sleepHours} onChange={(event) => setSleepHours(Number(event.target.value))} /></label></div><div className="checkin-ranges">{range('Concentration', concentration, setConcentration)}{range('Stress', stress, setStress)}{range('Pain / discomfort', pain, setPain, 0, 10)}{range('Productivity', productivity, setProductivity)}</div><fieldset className="checkin-symptoms"><legend>Anything you noticed?</legend>{options.map((item) => <label key={item}><input type="checkbox" checked={symptoms.includes(item)} onChange={() => setSymptoms((current) => current.includes(item) ? current.filter((value) => value !== item) : [...current, item])} />{item}</label>)}</fieldset><label className="checkin-notes">Personal note<textarea rows={2} value={notes} onChange={(event) => setNotes(event.target.value)} placeholder="Anything you’d like to remember?" /></label><button className="button-primary" type="submit"><Check size={15} /> Save today’s check-in</button></form>
}

function MiniCalendar({ cycles }: { cycles: Cycle[] }) {
  const [month, setMonth] = useState(() => new Date())
  const [selected, setSelected] = useState(() => format(new Date(), 'yyyy-MM-dd'))
  const now = new Date(); const offset = (new Date(month.getFullYear(), month.getMonth(), 1).getDay() + 6) % 7; const length = new Date(month.getFullYear(), month.getMonth() + 1, 0).getDate()
  const periods = new Set(cycles.flatMap((cycle) => { const dates: string[] = []; const start = parseISO(cycle.startDate); const end = parseISO(cycle.endDate); for (let date = new Date(start); date <= end; date.setDate(date.getDate() + 1)) dates.push(format(date, 'yyyy-MM-dd')); return dates }))
  return <div className="mini-calendar"><div className="mini-calendar-nav"><button className="tiny-icon" aria-label="Previous month" onClick={() => setMonth(new Date(month.getFullYear(), month.getMonth() - 1, 1))}>‹</button><strong>{format(month, 'MMMM yyyy')}</strong><button className="tiny-icon" aria-label="Next month" onClick={() => setMonth(new Date(month.getFullYear(), month.getMonth() + 1, 1))}>›</button></div><div className="weekdays">{'MTWTFSS'.split('').map((day, i) => <span key={`${day}${i}`}>{day}</span>)}</div><div className="month-days">{Array.from({ length: offset }, (_, i) => <span key={`empty${i}`} />)}{Array.from({ length }, (_, i) => { const date = i + 1; const dateKey = format(new Date(month.getFullYear(), month.getMonth(), date), 'yyyy-MM-dd'); return <button type="button" aria-pressed={selected === dateKey} className={`${periods.has(dateKey) ? 'is-period' : ''} ${dateKey === format(now, 'yyyy-MM-dd') ? 'is-today' : ''} ${selected === dateKey ? 'is-selected' : ''}`} key={date} onClick={() => setSelected(dateKey)}>{date}</button> })}</div><p className="mini-calendar-selected">{format(parseISO(selected), 'EEEE, MMM d')} | {periods.has(selected) ? 'logged period' : `${getPhaseForDate(parseISO(selected), cycles)} phase estimate`}</p></div>
}
function Stat({ label, value, icon }: { label: string; value: string; icon: ReactNode }) { return <div className="panel stat-card"><span>{icon}</span><div><small>{label}</small><strong>{value}</strong></div></div> }
function CycleRow({ cycle, next, onEdit, onDelete }: { cycle: Cycle; next?: Cycle; onEdit: () => void; onDelete: () => void }) { const length = next ? differenceInCalendarDays(parseISO(next.startDate), parseISO(cycle.startDate)) : null; return <div className="cycle-row"><span className="row-drop"><Droplets size={15} /></span><div className="cycle-row-name"><strong>{format(parseISO(cycle.startDate), 'MMM d')} - {format(parseISO(cycle.endDate), 'MMM d, yyyy')}</strong><small>{cycle.symptoms.slice(0, 3).join(' | ') || 'No symptoms noted'}</small></div><span className="flow-pill">{cycle.flow} flow</span><span className="row-cycle-length">{length ? `${length} days` : 'Latest'}</span><span className="row-pain">Pain {cycle.pain}/10</span><button className="button-quiet" onClick={onEdit}>Edit</button><button className="button-quiet" onClick={onDelete}>Delete</button></div> }
function Empty({ children, text }: { children?: string; text?: string }) { return <div className="empty-state"><CalendarDays size={20} /><p>{children ?? text}</p></div> }
function Safety() { return <footer className="safety"><ShieldCheck size={14} /><span>Period Pal offers general wellness information, not medical advice.</span><i>|</i><span>Your records are stored locally in this browser and the app’s SQLite database.</span></footer> }

function LogModal({ onClose, onSave, existing }: { onClose: () => void; onSave: (cycle: Cycle, log: DailyLog) => void; existing?: Cycle }) {
  const [start, setStart] = useState(existing?.startDate ?? format(new Date(), 'yyyy-MM-dd')); const [end, setEnd] = useState(existing?.endDate ?? format(new Date(), 'yyyy-MM-dd'))
  const [flow, setFlow] = useState<Cycle['flow']>(existing?.flow ?? 'Medium'); const [pain, setPain] = useState(existing?.pain ?? 2); const [selected, setSelected] = useState<string[]>(existing?.symptoms ?? []); const [mood, setMood] = useState(existing?.mood ?? 'Okay'); const [energy, setEnergy] = useState(existing?.energy ?? 'Steady')
  function submit(event: FormEvent) { event.preventDefault(); if (end < start || differenceInCalendarDays(parseISO(end), parseISO(start)) > 14) return; const id = existing?.id ?? crypto.randomUUID(); const cycle: Cycle = { id, startDate: start, endDate: end, flow, pain, symptoms: selected, mood, energy }; onSave(cycle, { id: `period-${id}`, date: start, symptoms: selected, mood, energy, pain }) }
  return <motion.div className="modal-backdrop" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onMouseDown={(event) => { if (event.target === event.currentTarget) onClose() }}><motion.div className="log-dialog" role="dialog" aria-modal="true" aria-labelledby="log-title" initial={{ opacity: 0, y: 14 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: 8 }}><div className="dialog-heading"><div><p className="eyebrow">A MOMENT FOR YOU</p><h2 id="log-title">Log your period</h2></div><button className="tiny-icon" aria-label="Close dialog" onClick={onClose}><X size={19} /></button></div><form onSubmit={submit}><div className="form-columns"><label>Period started<input type="date" required value={start} onChange={(event) => setStart(event.target.value)} /></label><label>Period ended<input type="date" required min={start} value={end} onChange={(event) => setEnd(event.target.value)} /></label></div><fieldset><legend>Flow</legend><div className="flow-options">{(['Light', 'Medium', 'Heavy'] as const).map((option) => <button type="button" key={option} className={flow === option ? 'selected' : ''} onClick={() => setFlow(option)}><Droplets size={15} />{option}</button>)}</div></fieldset><label className="pain-range">Pain or cramps <span>{pain}/10</span><input type="range" min="0" max="10" value={pain} onChange={(event) => setPain(Number(event.target.value))} /></label><fieldset><legend>Anything you noticed?</legend><div className="symptom-options">{symptoms.map((symptom) => <button type="button" key={symptom} className={selected.includes(symptom) ? 'selected' : ''} onClick={() => setSelected((current) => current.includes(symptom) ? current.filter((item) => item !== symptom) : [...current, symptom])}>{selected.includes(symptom) && <Check size={13} />}{symptom}</button>)}</div></fieldset><div className="form-columns"><label>Mood<select value={mood} onChange={(event) => setMood(event.target.value)}><option>Okay</option><option>Good</option><option>Tender</option><option>Low</option><option>Anxious</option></select></label><label>Energy<select value={energy} onChange={(event) => setEnergy(event.target.value)}><option>Steady</option><option>High</option><option>Low</option><option>Very low</option></select></label></div><div className="dialog-footer"><span><ShieldCheck size={14} /> Stored on this device</span><button className="button-primary" type="submit"><Check size={16} /> Save entry</button></div></form></motion.div></motion.div>
}

function PcosPage({ saved, entries, onSave, onSaveEntry, onDeleteEntry, beforeExport, learningCompleted, onCompleteLearning, meals, savedMealIds, onToggleMeal, onOpenNutrition }: { saved: PCOSResult | null; entries: PCOSEntry[]; onSave: (result: PCOSResult) => void; onSaveEntry: (entry: PCOSEntry) => void; onDeleteEntry: (id: string) => void; beforeExport: () => Promise<void>; learningCompleted: string[]; onCompleteLearning: (id: string) => Promise<boolean>; meals: IndianMeal[]; savedMealIds: string[]; onToggleMeal: (meal: IndianMeal) => void; onOpenNutrition: () => void }) {
  const [view, setView] = useState<'landing' | 'tracker' | 'learn' | 'check'>('landing')
  const [answers, setAnswers] = useState<Record<string, boolean>>({}); const [other, setOther] = useState(''); const [step, setStep] = useState(0); const [result, setResult] = useState<PCOSResult | null>(saved)
  const score = questions.reduce((total, question) => total + (answers[question] ? 1 : 0), 0)
  const band: PCOSResult['band'] = score <= 2 ? 'few' : score <= 4 ? 'some' : 'several'
  const copy = band === 'few' ? 'You haven’t reported many features commonly associated with PCOS. Continue tracking your cycles and symptoms.' : band === 'some' ? 'You’ve reported some features that can be associated with PCOS. This does not mean you have PCOS. Consider discussing your symptoms with a healthcare professional.' : 'You’ve reported several features associated with PCOS. Because these symptoms can have multiple causes, consider discussing them with a healthcare professional.'
  function finish() { const next: PCOSResult = { score, band, answers, other, completedAt: new Date().toISOString() }; setResult(next); onSave(next) }
  if (view === 'landing') return <>
    <PageTitle eyebrow="AWARENESS, SUPPORT & LEARNING" title="Your PCOS space" text="Choose the path that feels useful today. This space supports tracking and learning; it cannot diagnose PCOS." />
    <section className="panel pcos-landing-intro"><div className="pcos-landing-copy"><span className="pcos-kicker"><Heart size={13} /> AWARENESS WITHOUT ASSUMPTIONS</span><h2>Start wherever you are.</h2><p>Keep a personal record, explore trusted basics, or simply reflect on what you’ve noticed. There’s no right order.</p><div className="pcos-landing-tags"><span>Private journal</span><span>Plain language</span><span>Your pace</span></div></div><div className="pcos-landing-art" aria-hidden="true"><span className="pcos-art-orbit" /><Heart size={34} /><i><Flower2 size={22} /></i></div></section>
    <div className="pcos-path-heading"><div><p className="eyebrow">EXPLORE YOUR OPTIONS</p><h2>What would help today?</h2></div><span>Choose a path to continue</span></div>
    <div className="pcos-path-grid">
      <button className="panel pcos-path-card" onClick={() => setView('tracker')}><span className="pcos-path-top"><span className="pcos-path-symbol"><Activity size={20} /></span><span className="pcos-path-step">01 | TRACK</span></span><p className="eyebrow">PERSONAL JOURNAL</p><h2>I have PCOS</h2><p>Track symptoms, daily wellbeing, and notes. Review your history and prepare a date-range report for a healthcare visit.</p><span className="pcos-path-tags"><i>Symptom ratings</i><i>Health report</i><i>Editable history</i></span><span className="pcos-path-action">Open my journal <ArrowRight size={15} /></span></button>
      <button className="panel pcos-path-card learn-path" onClick={() => setView('learn')}><span className="pcos-path-top"><span className="pcos-path-symbol"><BookOpen size={20} /></span><span className="pcos-path-step">02 | LEARN</span></span><p className="eyebrow">LEARN & EXPLORE</p><h2>I want to learn</h2><p>Explore hormone basics, PCOS information, common myths, and an optional symptom-awareness checklist.</p><span className="pcos-path-tags"><i>Hormones</i><i>Myths & FAQs</i><i>Reflection checklist</i></span><span className="pcos-path-action">Explore the learning space <ArrowRight size={15} /></span></button>
    </div>
    <section className="panel pcos-safety-note"><span className="pcos-safety-icon"><ShieldCheck size={18} /></span><div><strong>Information and reflection, never diagnosis.</strong><p>Symptoms can have many causes. A qualified healthcare professional can assess your history and discuss diagnosis.</p></div><button className="button-quiet" onClick={() => setView('check')}>Open awareness check <ArrowRight size={14} /></button></section>
  </>
  if (view === 'tracker') return <PcosTracker entries={entries} onBack={() => setView('landing')} onSave={onSaveEntry} onDelete={onDeleteEntry} beforeExport={beforeExport} />
  if (view === 'learn') return <PcosDiscovery onBack={() => setView('landing')} onCheck={() => setView('check')} completed={learningCompleted} onComplete={onCompleteLearning} meals={meals} savedMealIds={savedMealIds} onToggleMeal={onToggleMeal} onOpenNutrition={onOpenNutrition} />
  function printSummary() { const checked = questions.filter((question) => answers[question]); const text = `Awareness only. This is not a diagnosis.\n\nReported patterns (${score}):\n${checked.length ? checked.map((question) => `- ${question}`).join('\n') : 'No yes responses'}\n\nAdditional notes: ${other || 'None shared'}\n\nConsider discussing any concerns with a healthcare professional.`; const printWindow = window.open('', '_blank', 'width=700,height=760'); if (printWindow) { printWindow.document.write(`<html><head><title>Period Pal Awareness Summary</title><style>body{font:16px/1.6 Georgia,serif;max-width:680px;margin:48px auto;color:#473632}h1{font-size:26px}pre{white-space:pre-wrap;font:inherit}</style></head><body><h1>Period Pal Awareness Summary</h1><pre>${text.replaceAll('&', '&amp;').replaceAll('<', '&lt;')}</pre><script>window.print()</script></body></html>`); printWindow.document.close() } }
  return <><PageTitle eyebrow="AWARENESS, NOT DIAGNOSIS" title="PCOS Awareness Check" text="A private moment to reflect on patterns you may have noticed. Symptoms can have many possible causes." action={<button className="button-quiet" onClick={() => setView('landing')}><ArrowLeft size={14} /> PCOS paths</button>} /><div className="pcos-grid"><section className="panel pcos-aside"><span className="awareness-icon"><Heart size={22} /></span><p className="eyebrow">A GENTLE SELF-CHECK</p><h2>Understanding can start with noticing.</h2><p>This check is for awareness only. It cannot tell you whether you have PCOS. Your answers stay on this device.</p><div><ShieldCheck size={15} />Not a diagnosis or medical advice.</div></section><section className="panel assessment-panel"><div className="assessment-top"><div><p className="eyebrow">YOUR REFLECTION</p><h2>A few things to consider</h2></div><span>{step + 1} / 3</span></div><div className="progress-track"><i style={{ width: `${(step + 1) / 3 * 100}%` }} /></div><AnimatePresence mode="wait"><motion.div key={step} initial={{ opacity: 0, x: 8 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: -6 }} transition={{ duration: .18 }}><div className="question-section"><h3>{assessment[step].heading}</h3>{assessment[step].questions.map((question) => <div className="question-row" key={question}><span>{question}</span><div>{['Yes', 'No'].map((choice) => <button key={choice} className={answers[question] === (choice === 'Yes') ? 'chosen' : ''} onClick={() => setAnswers((current) => ({ ...current, [question]: choice === 'Yes' }))}>{choice}</button>)}</div></div>)}</div>{step === 2 && <label className="extra-note">Anything else you’d like to mention?<textarea rows={3} value={other} onChange={(event) => setOther(event.target.value)} placeholder="Share only what feels comfortable" /></label>}</motion.div></AnimatePresence><div className="assessment-controls">{step > 0 ? <button className="button-quiet" onClick={() => setStep(step - 1)}>Back</button> : <span />}{step < 2 ? <button className="button-primary" onClick={() => setStep(step + 1)}>Continue <ArrowRight size={15} /></button> : <button className="button-primary" onClick={finish}>See my summary <ArrowRight size={15} /></button>}</div>{result && <div className={`assessment-result result-${result.band}`}><div className="result-title"><span><Circle size={12} fill="currentColor" /></span><div><p className="eyebrow">YOUR AWARENESS SUMMARY</p><h3>{result.band === 'few' ? 'Few associated patterns' : result.band === 'some' ? 'Some associated patterns' : 'Several associated patterns'}</h3></div></div><p>{result === saved && result.completedAt !== '' && result.score === score && result.band === band ? copy : result.band === 'few' ? 'You haven’t reported many features commonly associated with PCOS. Continue tracking your cycles and symptoms.' : result.band === 'some' ? 'You’ve reported some features that can be associated with PCOS. This does not mean you have PCOS. Consider discussing your symptoms with a healthcare professional.' : 'You’ve reported several features associated with PCOS. Because these symptoms can have multiple causes, consider discussing them with a healthcare professional.'}</p><div className="result-bottom"><button className="button-quiet" onClick={printSummary}><ArrowRight size={14} /> Share this summary with my doctor</button><small>{result.score} of 7 responses marked yes</small></div></div>}</section></div></>
}

const pcosSymptomOptions = ['Acne and skin changes', 'Hair thinning', 'Increased facial or body hair', 'Bloating', 'Weight changes', 'Fatigue', 'Mood changes', 'Irregular periods', 'Pelvic discomfort', 'Sleep disturbances', 'Food cravings', 'Other']

function PcosTracker({ entries, onBack, onSave, onDelete, beforeExport }: { entries: PCOSEntry[]; onBack: () => void; onSave: (entry: PCOSEntry) => void; onDelete: (id: string) => void; beforeExport: () => Promise<void> }) {
  const [editing, setEditing] = useState<PCOSEntry | null>(null)
  const [reportStatus, setReportStatus] = useState('')
  const [rangeMode, setRangeMode] = useState<'last7' | 'last30' | 'last3months' | 'all' | 'custom'>('last30')
  const [from, setFrom] = useState(() => format(subDays(new Date(), 29), 'yyyy-MM-dd'))
  const [to, setTo] = useState(format(new Date(), 'yyyy-MM-dd'))
  const filtered = entries.filter((entry) => entry.date >= from && entry.date <= to)
  const symptomStats = pcosSymptomOptions.map((name) => ({ name: name.replace(' and skin changes', ''), count: filtered.reduce((sum, entry) => sum + entry.symptoms.filter((symptom) => symptom.name === name).length, 0) })).filter((item) => item.count > 0).sort((a, b) => b.count - a.count)
  function selectReportRange(value: typeof rangeMode) {
    setRangeMode(value)
    const today = new Date(), end = format(today, 'yyyy-MM-dd')
    if (value === 'custom') return
    if (value === 'all') {
      const dates = entries.map((entry) => entry.date).filter((date) => /^\d{4}-\d{2}-\d{2}$/.test(date)).sort()
      setFrom(dates[0] ?? end); setTo(dates.at(-1) ?? end); return
    }
    const start = value === 'last7' ? subDays(today, 6) : value === 'last30' ? subDays(today, 29) : subMonths(today, 3)
    setFrom(format(start, 'yyyy-MM-dd')); setTo(end)
  }
  async function exportReport() {
    if (from > to) return
    setReportStatus('Preparing your consolidated PDF...')
    try {
      await beforeExport()
      const { downloadPcosAnalyticsPdf } = await import('./lib/healthReport')
      downloadPcosAnalyticsPdf({ from, to, entries: filtered }, `period-pal-pcos-symptom-analytics-${from}-to-${to}.pdf`)
      setReportStatus('Your PDF is ready with charts, observations, detailed history, and the complete raw-data appendix.')
    } catch (error) { setReportStatus(error instanceof Error ? error.message : 'Could not create the report. Please try again.') }
  }
  return <><PageTitle eyebrow="YOUR PERSONAL JOURNAL" title="PCOS symptom journal" text="Record what you notice over time and bring your own history to a healthcare visit." action={<button className="button-quiet" onClick={onBack}><ArrowLeft size={14} /> PCOS paths</button>} />
    <div className="pcos-journal-grid"><section className="panel pcos-entry-panel"><div className="section-head"><div><p className="eyebrow">DAILY TRACKING</p><h3>{editing ? 'Edit journal entry' : 'How are you feeling today?'}</h3></div></div><PcosEntryForm key={editing?.id ?? 'new-pcos-entry'} existing={editing ?? undefined} onSave={(entry) => { onSave(entry); setEditing(null) }} onCancel={editing ? () => setEditing(null) : undefined} /></section>
      <section className="panel pcos-report-panel"><p className="eyebrow">SHARE YOUR RECORD</p><h3>PCOS symptom analytics report</h3><p>One downloadable PDF includes the overview, every chart, descriptive observations, detailed history, and a complete raw-data appendix.</p><label className="report-preset">Reporting period<select value={rangeMode} onChange={(event) => selectReportRange(event.target.value as typeof rangeMode)}><option value="last7">Last 7 days</option><option value="last30">Last 30 days</option><option value="last3months">Last 3 months</option><option value="all">All available records</option><option value="custom">Custom date range</option></select></label>{rangeMode === 'custom' && <div className="report-range"><label>From<input type="date" value={from} max={to} onChange={(event) => setFrom(event.target.value)} /></label><label>To<input type="date" value={to} min={from} onChange={(event) => setTo(event.target.value)} /></label></div>}<button className="button-primary" disabled={from > to} onClick={() => void exportReport()}><ArrowRight size={15} /> Download complete PDF</button>{reportStatus && <small className="report-status" role="status">{reportStatus}</small>}<small>Includes recorded journal fields for this authenticated account and selected dates. All data stays in one PDF. Observations describe entries and do not diagnose.</small></section></div>
    <div className="pcos-analysis-grid"><section className="panel pcos-analysis-card"><p className="eyebrow">YOUR SELECTED RANGE</p><h3>Symptom frequency</h3>{symptomStats.length ? <div className="pcos-chart"><ResponsiveContainer width="100%" height="100%"><BarChart data={symptomStats.slice(0, 8)} layout="vertical" margin={{ top: 4, right: 12, left: 0, bottom: 0 }}><CartesianGrid stroke="#edf0e8" horizontal={false} /><XAxis type="number" allowDecimals={false} tick={{ fontSize: 9, fill: '#897d78' }} /><YAxis type="category" dataKey="name" width={105} tick={{ fontSize: 8, fill: '#746762' }} /><Tooltip /><Bar dataKey="count" fill="#CA2286" radius={[0, 5, 5, 0]} /></BarChart></ResponsiveContainer></div> : <p className="weekly-empty">Journal entries in this date range will build a symptom frequency view.</p>}<p className="gentle-caption">This chart counts your entries. It does not identify medical causes.</p></section><section className="panel pcos-analysis-card"><p className="eyebrow">HISTORY</p><h3>Recent journal entries</h3>{entries.length ? <div className="pcos-entry-history">{[...entries].reverse().map((entry) => <article key={entry.id}><div><strong>{format(parseISO(entry.date), 'MMM d, yyyy')}</strong><p>{entry.symptoms.map((symptom) => `${symptom.name} | ${symptom.severity}/5 | ${symptom.trend}`).join(' | ') || 'Wellbeing note'}</p>{entry.notes && <small>"{entry.notes}"</small>}</div><div className="pcos-entry-actions"><button type="button" onClick={() => setEditing(entry)}>Edit</button><button type="button" onClick={() => { if (window.confirm('Delete this journal entry?')) onDelete(entry.id) }}>Delete</button></div></article>)}</div> : <p className="weekly-empty">Your entries will appear here. You can edit or remove them later.</p>}</section></div>
    <p className="gentle-note"><ShieldCheck size={16} /> This journal is for your own records and discussion with a healthcare professional. It does not diagnose PCOS or show what caused a symptom.</p>
  </>
}

function PcosEntryForm({ existing, onSave, onCancel }: { existing?: PCOSEntry; onSave: (entry: PCOSEntry) => void; onCancel?: () => void }) {
  const [date, setDate] = useState(existing?.date ?? format(new Date(), 'yyyy-MM-dd'))
  const [selected, setSelected] = useState(existing?.symptoms.map((symptom) => symptom.name) ?? [])
  const [severity, setSeverity] = useState(existing?.symptoms[0]?.severity ?? 2)
  const [symptomSeverities, setSymptomSeverities] = useState<Record<string, number>>(() => Object.fromEntries(existing?.symptoms.map((item) => [item.name, item.severity]) ?? []))
  const [trend, setTrend] = useState<PCOSEntry['symptoms'][number]['trend']>(existing?.symptoms[0]?.trend ?? 'same')
  const [startedAt, setStartedAt] = useState(existing?.startedAt ?? '')
  const [notes, setNotes] = useState(existing?.notes ?? '')
  const [mood, setMood] = useState(existing?.mood ?? 'Okay'); const [energy, setEnergy] = useState(existing?.energy ?? 'Steady')
  const [sleepHours, setSleepHours] = useState(existing?.sleepHours ?? 7); const [exercise, setExercise] = useState(existing?.exercise ?? '')
  const [nutrition, setNutrition] = useState(existing?.nutrition ?? ''); const [waterGlasses, setWaterGlasses] = useState(existing?.waterGlasses ?? 0)
  const [medication, setMedication] = useState(existing?.medication ?? '')
  function submit(event: FormEvent) { event.preventDefault(); if (!date || !selected.length) return; onSave({ id: existing?.id ?? crypto.randomUUID(), date, symptoms: selected.map((name) => ({ name, severity: symptomSeverities[name] ?? severity, trend })), startedAt: startedAt || undefined, notes: notes.trim(), mood, energy, sleepHours, exercise, nutrition, waterGlasses, medication }) }
  return <form className="pcos-entry-form" onSubmit={submit}><label>Date<input type="date" value={date} onChange={(event) => setDate(event.target.value)} required /></label><fieldset className="pcos-symptoms-select"><legend>Symptoms you noticed <small>Select any that apply</small></legend>{pcosSymptomOptions.map((symptom) => <label key={symptom}><input type="checkbox" checked={selected.includes(symptom)} onChange={() => setSelected((current) => current.includes(symptom) ? current.filter((value) => value !== symptom) : [...current, symptom])} />{symptom}</label>)}</fieldset>{selected.length > 0 && <fieldset><legend>Severity for each symptom</legend>{selected.map((symptom) => <label key={symptom}>{symptom} | {symptomSeverities[symptom] ?? severity}/5<input type="range" min="1" max="5" value={symptomSeverities[symptom] ?? severity} onChange={(event) => setSymptomSeverities((current) => ({ ...current, [symptom]: Number(event.target.value) }))} /></label>)}</fieldset>}<div className="pcos-form-columns"><label>Severity (shared rating)<span>{severity}/5</span><input type="range" min="1" max="5" value={severity} onChange={(event) => setSeverity(Number(event.target.value))} /></label><label>Recent trend<select value={trend} onChange={(event) => setTrend(event.target.value as PCOSEntry['symptoms'][number]['trend'])}><option value="improving">Improving</option><option value="same">About the same</option><option value="worsening">Worsening</option></select></label><label>When did this begin?<input type="date" value={startedAt} onChange={(event) => setStartedAt(event.target.value)} /></label><label>Mood<select value={mood} onChange={(event) => setMood(event.target.value)}><option>Good</option><option>Okay</option><option>Low</option><option>Anxious</option></select></label><label>Energy<select value={energy} onChange={(event) => setEnergy(event.target.value)}><option>High</option><option>Steady</option><option>Low</option><option>Very low</option></select></label><label>Sleep hours<input type="number" min="0" max="24" step="0.5" value={sleepHours} onChange={(event) => setSleepHours(Number(event.target.value))} /></label><label>Exercise / movement<input value={exercise} onChange={(event) => setExercise(event.target.value)} placeholder="Optional" /></label><label>Food / nutrition notes<input value={nutrition} onChange={(event) => setNutrition(event.target.value)} placeholder="Optional" /></label><label>Water (glasses)<input type="number" min="0" max="50" value={waterGlasses} onChange={(event) => setWaterGlasses(Number(event.target.value))} /></label><label>Medication or supplements<input value={medication} onChange={(event) => setMedication(event.target.value)} placeholder="Optional" /></label></div><label className="checkin-notes">Personal notes<textarea rows={3} value={notes} onChange={(event) => setNotes(event.target.value)} placeholder="What would you like to remember?" /></label><div className="pcos-entry-form-actions">{onCancel && <button type="button" className="button-quiet" onClick={onCancel}>Cancel edit</button>}<button type="submit" className="button-primary" disabled={!selected.length}><Check size={15} /> {existing ? 'Update entry' : 'Save journal entry'}</button></div><small>Each symptom has its own severity rating. The trend applies to the selected symptoms and this entry can be edited later.</small></form>
}

