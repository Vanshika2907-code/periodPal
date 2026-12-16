import { matchPeriodQuestion } from './periodMatcher.mjs'

// Kept for the existing Express error handler and API request validation.
export class AIServiceError extends Error {
  constructor(message, status = 502) { super(message); this.status = status }
}

export function buildConsentedContext(data = {}) {
  const cycles = Array.isArray(data.cycles) ? data.cycles.slice(-12).map(({ startDate, endDate }) => ({ startDate, endDate })) : []
  const logs = [...(Array.isArray(data.logs) ? data.logs : []), ...(Array.isArray(data.pcosEntries) ? data.pcosEntries : [])]
    .slice(-30).map((item) => ({ date: item.date, symptoms: (Array.isArray(item.symptoms) ? item.symptoms : []).map((symptom) => typeof symptom === 'string' ? symptom : symptom?.name).filter((name) => typeof name === 'string').slice(0, 8) }))
  return { cycles, logs }
}

function personalObservation(context) {
  if (!context.cycles.length && !context.logs.length) return 'You chose to include your saved records, but there are no cycle dates or symptom entries available to summarize yet.'
  const dates = new Set(context.logs.map((log) => log.date).filter(Boolean))
  const counts = new Map()
  for (const log of context.logs) for (const name of log.symptoms) counts.set(name, (counts.get(name) ?? 0) + 1)
  const symptomSummary = [...counts.entries()].sort((a, b) => b[1] - a[1]).slice(0, 3).map(([name, count]) => `${name} (${count} recorded ${count === 1 ? 'time' : 'times'})`)
  const bits = []
  if (context.cycles.length) bits.push(`${context.cycles.length} saved cycle ${context.cycles.length === 1 ? 'date entry' : 'date entries'}`)
  if (dates.size) bits.push(`${dates.size} distinct day${dates.size === 1 ? '' : 's'} with logged symptoms`)
  if (symptomSummary.length) bits.push(`recorded symptom names: ${symptomSummary.join(', ')}`)
  return `From your saved records only: ${bits.join('; ')}. This is a summary of entries, not a prediction, diagnosis, or explanation of cause.`
}

export async function answerPeriodQuestion(question, includeCycleContext = false, loadConsentedData = async () => ({}), conversationHistory = []) {
  if (typeof question !== 'string' || !question.trim() || question.length > 1000) throw new AIServiceError('Enter a question between 1 and 1000 characters.', 400)

  // This assistant is intentionally deterministic and offline. API keys in the
  // environment are ignored; no provider SDK, fetch, or network call is used.
  const reply = matchPeriodQuestion(question.trim(), Array.isArray(conversationHistory) ? conversationHistory.slice(-12) : [])
  if (includeCycleContext === true) {
    const context = buildConsentedContext(await loadConsentedData())
    reply.personalObservation = personalObservation(context)
  }
  return reply
}
