import { useEffect, useMemo, useRef, useState } from 'react'
import { motion } from 'framer-motion'
import { ArrowLeft, ArrowRight, BookOpen, Check, CircleHelp, Copy, Droplets, Dumbbell, Flower2, Heart, HeartPulse, Leaf, MessageCircleQuestion, RotateCcw, Send, ShieldCheck, Sparkles, ThumbsDown, ThumbsUp, Utensils, X } from 'lucide-react'
import { askPeriodPal, type AskReply } from './lib/askPeriodPal'
import './AskPeriodPal.css'

type Message = {
  role: 'user' | 'assistant'
  text: string
  source?: string
  sources?: { title: string; url: string }[]
  sections?: Record<string, string>
  topicId?: string
  topicTitle?: string
  relatedQuestions?: { id: string; title: string }[]
  personalObservation?: string
  rating?: 'up' | 'down'
}

const topics = [
  { id: 'cycle', title: 'Understand My Cycle', description: 'Cycle basics and phases', icon: Leaf, questions: ['How does the menstrual cycle work?', 'What are the four cycle phases?', 'What should I track?'] },
  { id: 'pcos', title: 'PCOS & Hormones', description: 'Learn the terms and signs', icon: HeartPulse, questions: ['What is PCOS?', 'What are common PCOS symptoms?', 'What does insulin resistance mean?'] },
  { id: 'period', title: 'Period Problems', description: 'Pain, timing and symptoms', icon: Flower2, questions: ['Why might my period be late?', 'What can help with cramps?', 'When should I ask for help?'] },
  { id: 'nutrition', title: 'Nutrition & Food', description: 'Practical everyday nourishment', icon: Utensils, questions: ['What is a balanced Indian meal?', 'Which foods contain iron?', 'Are there foods I should avoid on my period?'] },
  { id: 'wellness', title: 'Fitness & Wellness', description: 'Movement, sleep and stress', icon: Dumbbell, questions: ['Can I exercise during my period?', 'How can I support sleep and recovery?', 'Can stress affect my cycle?'] },
  { id: 'hygiene', title: 'Menstrual Hygiene', description: 'Products and comfort', icon: Droplets, questions: ['How do I choose a period product?', 'What is normal vaginal discharge?', 'How often should I change products?'] },
]

const allSuggestions = [...new Set(topics.flatMap((topic) => topic.questions))]

export default function AskPeriodPal({ onClose }: { onClose: () => void; phase?: string; diet?: string; recentSymptoms?: string[] }) {
  const [messages, setMessages] = useState<Message[]>([])
  const [question, setQuestion] = useState('')
  const [pending, setPending] = useState(false)
  const [requestError, setRequestError] = useState('')
  const [includeContext, setIncludeContext] = useState(false)
  const [activeTopic, setActiveTopic] = useState<string | null>(null)
  const [showTopics, setShowTopics] = useState(false)
  const [copied, setCopied] = useState<number | null>(null)
  const feed = useRef<HTMLDivElement>(null)

  useEffect(() => {
    const previous = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    function onKeyDown(event: KeyboardEvent) { if (event.key === 'Escape') onClose() }
    window.addEventListener('keydown', onKeyDown)
    return () => { document.body.style.overflow = previous; window.removeEventListener('keydown', onKeyDown) }
  }, [onClose])
  useEffect(() => { feed.current?.scrollTo({ top: feed.current.scrollHeight, behavior: 'smooth' }) }, [messages, pending, showTopics])

  async function sendQuestion(value: string) {
    const clean = value.trim().slice(0, 1000)
    if (!clean || pending) return
    setQuestion('')
    setActiveTopic(null)
    setShowTopics(false)
    setMessages((current) => [...current, { role: 'user', text: clean }])
    setRequestError('')
    setPending(true)
    try {
      const conversationHistory = messages.slice(-10).map(({ role, text, topicId }) => ({ role, content: text, ...(topicId ? { topicId } : {}) }))
      const reply = await askPeriodPal(clean, { includeCycleContext: includeContext }, conversationHistory)
      setMessages((current) => [...current, makeAssistantMessage(reply)])
    } catch (error) { setRequestError(error instanceof Error ? error.message : 'Ask Period Pal is temporarily unavailable.') }
    finally { setPending(false) }
  }

  function submit(event: React.FormEvent) { event.preventDefault(); void sendQuestion(question) }
  const matchingSuggestions = useMemo(() => {
    const needle = question.toLowerCase().trim()
    if (needle.length < 2) return []
    return allSuggestions.filter((item) => item.toLowerCase().includes(needle) || needle.split(/\s+/).some((word) => word.length > 2 && item.toLowerCase().includes(word))).slice(0, 4)
  }, [question])
  const selectedTopic = topics.find((topic) => topic.id === activeTopic)

  async function copyAnswer(text: string, index: number) {
    try {
      await navigator.clipboard.writeText(text)
      setCopied(index)
      window.setTimeout(() => setCopied((current) => current === index ? null : current), 1600)
    } catch { setRequestError('Copy is unavailable in this browser. You can select the answer text to copy it.') }
  }

  return <motion.div className="ask-backdrop" role="dialog" aria-modal="true" aria-labelledby="ask-title" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onMouseDown={(event) => { if (event.target === event.currentTarget) onClose() }}>
    <motion.section className="ask-window" initial={{ opacity: 0, y: 12, scale: .99 }} animate={{ opacity: 1, y: 0, scale: 1 }} exit={{ opacity: 0, y: 8, scale: .99 }}>
      <header className="ask-header">
        <button className="ask-back" onClick={onClose}><ArrowLeft size={16} /> Back</button>
        <div className="ask-title-wrap"><span className="ask-brand-icon"><MessageCircleQuestion size={18} /></span><div><p className="eyebrow">YOUR PERIOD WELLNESS GUIDE</p><h2 id="ask-title">Ask Period Pal</h2></div></div>
        <button className="ask-close" aria-label="Close Ask Period Pal" onClick={onClose}><X size={19} /></button>
      </header>
      <div className="ask-columns">
        <div className="ask-chat-column">
          <div className="ask-status"><span><i /> LOCAL HEALTH GUIDE</span><small>Educational information · not medical advice</small></div>
          <div className="ask-feed" ref={feed} aria-live="polite">
            {!messages.length && <section className="ask-empty-state">
              <span className="ask-empty-mark"><Sparkles size={19} /></span>
              <p className="ask-greeting">Hi! I'm here to help you understand your menstrual health.</p>
              <p className="ask-empty-copy">Explore a topic or type a question in your own words. Answers come from Period Pal’s curated health guide.</p>
              <div className="ask-topic-grid" aria-label="Browse health topics">
                {topics.map(({ id, title, description, icon: Icon }) => <button className={`ask-topic-card ${activeTopic === id ? 'active' : ''}`} key={id} onClick={() => { setActiveTopic(activeTopic === id ? null : id); setShowTopics(false) }}>
                  <span><Icon size={17} /></span><strong>{title}</strong><small>{description}</small><ArrowRight size={13} className="ask-topic-arrow" />
                </button>)}
              </div>
              {selectedTopic && <div className="ask-topic-questions"><span>EXPLORE {selectedTopic.title.toUpperCase()}</span>{selectedTopic.questions.map((prompt) => <button key={prompt} onClick={() => void sendQuestion(prompt)}>{prompt}<ArrowRight size={13} /></button>)}</div>}
              <div className="ask-suggested"><span>SUGGESTED QUESTIONS</span>{['Why might my period be late?', 'What can help with cramps?', 'What is PCOS?'].map((prompt) => <button key={prompt} onClick={() => void sendQuestion(prompt)}>{prompt}</button>)}</div>
            </section>}
            {messages.map((message, index) => <div key={`${message.role}-${index}`} className={`ask-message ${message.role}`}>
              <span className="ask-message-icon">{message.role === 'assistant' ? <Sparkles size={14} /> : 'YOU'}</span>
              <div className="ask-bubble">
                {message.role === 'user' ? <p>{message.text}</p> : <>
                  {message.topicTitle && <strong className="ask-answer-title">{message.topicTitle}</strong>}
                  {message.sections ? <div className="ask-answer-sections">{Object.entries(message.sections).map(([key, text]) => <section key={key}><h4>{sectionTitle(key)}</h4><p>{text}</p></section>)}</div> : <p>{message.text}</p>}
                  {message.personalObservation && <div className="ask-personal-observation"><ShieldCheck size={14} /><p><strong>Your saved records</strong><br />{message.personalObservation}</p></div>}
                  {message.source && <small className="ask-source-label">{message.source}</small>}
                  {message.sources?.length ? <small className="ask-references">Sources: {message.sources.map((source, sourceIndex) => <span key={`${source.url}-${sourceIndex}`}>{sourceIndex > 0 ? ' · ' : ''}<a href={source.url} target="_blank" rel="noreferrer">{source.title}</a></span>)}</small> : null}
                  <div className="ask-answer-actions"><button onClick={() => void copyAnswer(message.text, index)} aria-label="Copy answer">{copied === index ? <Check size={13} /> : <Copy size={13} />}{copied === index ? 'Copied' : 'Copy'}</button><button className={message.rating === 'up' ? 'selected' : ''} aria-label="This answer was helpful" onClick={() => setMessages((current) => current.map((item, itemIndex) => itemIndex === index ? { ...item, rating: item.rating === 'up' ? undefined : 'up' } : item))}><ThumbsUp size={13} /></button><button className={message.rating === 'down' ? 'selected' : ''} aria-label="This answer was not helpful" onClick={() => setMessages((current) => current.map((item, itemIndex) => itemIndex === index ? { ...item, rating: item.rating === 'down' ? undefined : 'down' } : item))}><ThumbsDown size={13} /></button></div>
                  {message.relatedQuestions?.length ? <div className="ask-related"><span>RELATED QUESTIONS</span>{message.relatedQuestions.map((item) => <button key={item.id} disabled={pending} onClick={() => void sendQuestion(item.title)}>{item.title}<ArrowRight size={12} /></button>)}</div> : null}
                </>}
              </div>
            </div>)}
            {showTopics && <div className="ask-browse-panel"><strong>Browse topics</strong><div>{topics.map(({ id, title, icon: Icon }) => <button key={id} onClick={() => { setShowTopics(false); setActiveTopic(id) }}><Icon size={15} />{title}</button>)}</div></div>}
            {pending && <div className="ask-message assistant"><span className="ask-message-icon"><Sparkles size={14} /></span><div className="ask-bubble ask-thinking"><i /><i /><i /><span>Searching the health guide</span></div></div>}
          </div>
          <div className="ask-prompts"><span>QUICK ACCESS</span><button onClick={() => setShowTopics((value) => !value)}><BookOpen size={13} /> Browse topics</button>{messages.length > 0 && <button disabled={pending} onClick={() => { setMessages([]); setQuestion(''); setActiveTopic(null); setShowTopics(false); setRequestError('') }}><RotateCcw size={13} /> Clear chat</button>}</div>
          {matchingSuggestions.length > 0 && !pending && <div className="ask-typeahead" role="listbox" aria-label="Suggested questions">{matchingSuggestions.map((item) => <button type="button" role="option" key={item} onClick={() => void sendQuestion(item)}><SearchIcon />{item}</button>)}</div>}
          {requestError && <p className="ask-request-error" role="alert">{requestError}</p>}
          <form className="ask-form" onSubmit={submit}>
            <label className="ask-sr-only" htmlFor="period-question">Your period-related question</label>
            <textarea id="period-question" maxLength={1000} rows={2} value={question} onChange={(event) => setQuestion(event.target.value)} onKeyDown={(event) => { if (event.key === 'Enter' && !event.shiftKey) { event.preventDefault(); void sendQuestion(question) } }} placeholder="Ask about your cycle, symptoms, PCOS, wellbeing..." />
            <div className="ask-form-row"><label className="ask-context"><input type="checkbox" checked={includeContext} onChange={(event) => setIncludeContext(event.target.checked)} /><span>Include a summary of my saved cycle and symptom records</span></label><span className="ask-count">{question.length}/1000</span><button className="ask-send" type="submit" disabled={!question.trim() || pending}>{pending ? 'Searching' : 'Ask'}<Send size={14} /></button></div>
          </form>
          <p className="ask-privacy"><ShieldCheck size={14} /> Answers are retrieved from a local Period Pal guide. No question or health record is sent to an AI provider. Your records are summarized only when you opt in.</p>
        </div>
        <aside className="ask-side">
          <div className="ask-side-card"><span className="ask-side-icon"><CircleHelp size={18} /></span><p className="eyebrow">A GENTLE REMINDER</p><h3>There’s no silly question.</h3><p>Period Pal shares general educational information. It cannot diagnose, prescribe, or replace a healthcare professional.</p></div>
          <div className="ask-side-card ask-library-card"><span className="ask-side-icon"><BookOpen size={17} /></span><p className="eyebrow">YOUR GUIDE INCLUDES</p><ul><li>Cycle and period changes</li><li>PCOS and hormone awareness</li><li>Nutrition and everyday care</li><li>Hygiene and seeking help</li></ul></div>
          <div className="ask-urgent"><strong>Need help right away?</strong><p>Severe pain, very heavy bleeding, fainting, or trouble breathing can need urgent care. Contact a trusted adult, healthcare professional, or local emergency service.</p></div>
        </aside>
      </div>
    </motion.section>
  </motion.div>
}

function makeAssistantMessage(reply: AskReply): Message {
  return { role: 'assistant', text: reply.answer, source: reply.source, sources: reply.sources, sections: reply.sections, topicId: reply.topicId, topicTitle: reply.topicTitle, relatedQuestions: reply.relatedQuestions, personalObservation: reply.personalObservation }
}

function sectionTitle(key: string) {
  const names: Record<string, string> = { direct: 'The short answer', why: 'Why it can happen', typical: 'What can be typical', care: 'Things you can try', seek: 'When to get support' }
  return names[key] ?? key
}

function SearchIcon() { return <Heart size={13} aria-hidden="true" /> }
