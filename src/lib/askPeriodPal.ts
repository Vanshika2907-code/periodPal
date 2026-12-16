import { apiRequest } from './api.ts'

export type AskContext = { includeCycleContext: boolean; phase?: string; dietPreference?: string; recentSymptoms?: string[] }
export type AskSection = { title: string; text: string }
export type AskSuggestion = { id: string; title: string }
export type AskReply = {
  answer: string
  source: 'Knowledge base'
  sources: { title: string; url: string }[]
  sections?: Record<string, string>
  topicId?: string
  topicTitle?: string
  status?: 'matched' | 'low-confidence' | 'greeting'
  confidence?: number
  relatedQuestions?: AskSuggestion[]
  personalObservation?: string
  followup?: boolean
}

export async function askPeriodPal(question: string, context: AskContext, conversationHistory: { role: 'user' | 'assistant'; content: string; topicId?: string }[] = []): Promise<AskReply> {
  let result: Record<string, unknown>
  try {
    result = await apiRequest('/ask', {
      method: 'POST', body: JSON.stringify({ question, includeCycleContext: context.includeCycleContext, conversationHistory }),
      // Saved health history stays on the server; only the explicit consent flag crosses this boundary.
    })
  } catch (error) { throw error instanceof Error ? error : new Error('Ask Period Pal is temporarily unavailable. Please try again.') }
  if (typeof result?.answer !== 'string' || !result.answer.trim() || result.answer.length > 5000) throw new Error('Ask Period Pal received an invalid response. Please try again.')
  const sources = Array.isArray(result.sources) ? result.sources.flatMap((source) => {
    if (!source || typeof source !== 'object') return []
    const item = source as { title?: unknown; url?: unknown }
    if (typeof item.title !== 'string' || typeof item.url !== 'string' || !item.url.startsWith('https://')) return []
    return [{ title: item.title.slice(0, 120), url: item.url }]
  }).slice(0, 3) : []
  const sections = result.sections && typeof result.sections === 'object' ? Object.fromEntries(Object.entries(result.sections).filter((entry): entry is [string, string] => typeof entry[1] === 'string')) : undefined
  const relatedQuestions = Array.isArray(result.relatedQuestions) ? result.relatedQuestions.flatMap((item) => item && typeof item === 'object' && typeof (item as AskSuggestion).id === 'string' && typeof (item as AskSuggestion).title === 'string' ? [{ id: (item as AskSuggestion).id, title: (item as AskSuggestion).title }] : []).slice(0, 3) : []
  return {
    answer: result.answer.trim(), source: 'Knowledge base', sources,
    sections,
    topicId: typeof result.topicId === 'string' ? result.topicId : undefined,
    topicTitle: typeof result.topicTitle === 'string' ? result.topicTitle : undefined,
    status: result.status === 'matched' || result.status === 'greeting' ? result.status : 'low-confidence',
    confidence: typeof result.confidence === 'number' ? result.confidence : undefined,
    relatedQuestions,
    personalObservation: typeof result.personalObservation === 'string' ? result.personalObservation : undefined,
    followup: result.followup === true,
  }
}
