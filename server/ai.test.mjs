import test from 'node:test'
import assert from 'node:assert/strict'
import { answerPeriodQuestion, AIServiceError, buildConsentedContext } from './services/aiService.mjs'
import { matchPeriodQuestion } from './services/periodMatcher.mjs'
import { periodKnowledge } from './services/periodKnowledge.mjs'

test('Ask Period Pal uses local curated answers for equivalent late-period phrasings', () => {
  const phrases = ['Why am I getting periods late?', 'My period is delayed. Why?', 'Why are my periods irregular?', 'Is it normal to miss a period?']
  const results = phrases.map((question) => matchPeriodQuestion(question))
  assert.ok(results.every((result) => result.status === 'matched'))
  assert.ok(results.every((result) => result.topicId === 'irregular-periods'))
  assert.ok(results.every((result) => result.confidence >= 0.31))
})

test('matches paraphrased cramp questions and common misspellings', () => {
  const variations = ['Why does my stomach hurt during periods?', 'Why do I get cramps?', 'What causes period pain?', 'Why do I get crampz on my peroid?']
  const results = variations.map((question) => matchPeriodQuestion(question))
  assert.ok(results.every((result) => result.status === 'matched'))
  assert.ok(results.every((result) => ['cramps', 'cramps-worse', 'cramp-care'].includes(result.topicId)))
  assert.equal(matchPeriodQuestion('What can help with cramps?').topicId, 'cramp-care')
})

test('handles topic classification, synonyms, and multi-keyword queries', () => {
  assert.equal(matchPeriodQuestion('What does PCOD mean?').topicId, 'pcos-awareness')
  assert.equal(matchPeriodQuestion('What can I eat for iron during heavy periods?').topicId, 'iron-foods')
  assert.equal(matchPeriodQuestion('How often should I change a tampon?').topicId, 'pads-tampons-cups')
  assert.equal(matchPeriodQuestion('Can stress change my cycle?').topicId, 'stress-support')
})

test('supports greeting, thanks, emergency guidance, and low-confidence fallback', () => {
  assert.equal(matchPeriodQuestion('Hi!').status, 'greeting')
  assert.equal(matchPeriodQuestion('Thank you').status, 'greeting')
  assert.match(matchPeriodQuestion('I am fainting and having trouble breathing').answer, /urgent medical care now/i)
  const unsupported = matchPeriodQuestion('Can you help me solve this algebra equation?')
  assert.equal(unsupported.status, 'low-confidence')
  assert.ok(unsupported.relatedQuestions.length > 0)
  assert.equal(matchPeriodQuestion('period').status, 'low-confidence')
})

test('uses previous topic for short contextual follow-up and preserves bounded conversation context', () => {
  const first = matchPeriodQuestion('Why do I get period cramps?')
  const followup = matchPeriodQuestion('Why?', [{ role: 'assistant', content: first.answer, topicId: first.topicId }])
  assert.equal(followup.status, 'matched')
  assert.equal(followup.followup, true)
  assert.equal(followup.topicId, first.topicId)
  assert.equal(matchPeriodQuestion('Why?').status, 'low-confidence')
})

test('local answer structure includes actionable sections and reputable source links', () => {
  const answer = matchPeriodQuestion('What is PCOS?')
  assert.equal(answer.source, 'Knowledge base')
  assert.ok(answer.sections.direct && answer.answer.includes(answer.sections.direct))
  assert.ok(answer.sections.why && answer.sections.typical && answer.sections.care && answer.sections.seek)
  assert.ok(answer.sources.some((source) => source.url.startsWith('https://')))
  assert.ok(answer.relatedQuestions.length > 0)
  assert.ok(periodKnowledge.length >= 20)
})

test('does not make external calls even when provider keys exist in the environment', async () => {
  const names = ['AI_PROVIDER', 'GEMINI_API_KEY', 'GROQ_API_KEY', 'NVIDIA_API_KEY', 'ANTHROPIC_API_KEY']
  const old = Object.fromEntries(names.map((name) => [name, process.env[name]]))
  const oldFetch = globalThis.fetch
  let calls = 0
  try {
    process.env.AI_PROVIDER = 'nvidia'
    process.env.NVIDIA_API_KEY = 'test-only'
    globalThis.fetch = async () => { calls++; throw new Error('external network must not be used') }
    const reply = await answerPeriodQuestion('What can help with cramps?')
    assert.equal(reply.source, 'Knowledge base')
    assert.ok(['cramps', 'cramp-care'].includes(reply.topicId))
    assert.equal(calls, 0)
  } finally {
    globalThis.fetch = oldFetch
    for (const name of names) old[name] === undefined ? delete process.env[name] : process.env[name] = old[name]
  }
})

test('saved records are loaded only with explicit consent and summarize recorded values only', async () => {
  let loads = 0
  const data = {
    profile: { name: 'Private Name', diet: 'Private diet' },
    cycles: [{ startDate: '2026-01-01', endDate: '2026-01-05', flow: 'Private flow' }],
    logs: [{ date: '2026-01-02', symptoms: ['Cramps'], notes: 'Private note', mood: 'Private mood' }],
    pcosEntries: [{ date: '2026-01-02', symptoms: [{ name: 'Acne', severity: 2 }], notes: 'Private PCOS note' }],
  }
  const loader = async () => { loads++; return data }
  const general = await answerPeriodQuestion('What is PCOS?', false, loader)
  assert.equal(loads, 0)
  assert.equal(general.personalObservation, undefined)
  const personalized = await answerPeriodQuestion('What is PCOS?', true, loader)
  assert.equal(loads, 1)
  assert.match(personalized.personalObservation, /Cramps \(1 recorded time\)/)
  assert.match(personalized.personalObservation, /Acne \(1 recorded time\)/)
  assert.doesNotMatch(personalized.personalObservation, /Private Name|Private note|Private PCOS note|Private mood|Private diet/)
  assert.match(personalized.personalObservation, /summary of entries/i)
})

test('consented summary bounds account data and excludes private profile fields and notes', () => {
  const summary = buildConsentedContext({ profile: { name: 'Private Name' }, cycles: Array.from({ length: 20 }, (_, i) => ({ startDate: String(i), endDate: 'end', flow: 'private' })), logs: Array.from({ length: 80 }, (_, i) => ({ date: String(i), symptoms: ['Cramps'], notes: 'Private note' })) })
  assert.equal(summary.cycles.length, 12)
  assert.equal(summary.logs.length, 30)
  assert.equal(JSON.stringify(summary).includes('Private Name'), false)
  assert.equal(JSON.stringify(summary).includes('Private note'), false)
})

test('validates question input and handles no available context safely', async () => {
  await assert.rejects(answerPeriodQuestion(''), (error) => error instanceof AIServiceError && error.status === 400)
  await assert.rejects(answerPeriodQuestion('a'.repeat(1001)), (error) => error instanceof AIServiceError && error.status === 400)
  const noRecords = await answerPeriodQuestion('What is a cycle?', true, async () => ({}))
  assert.match(noRecords.personalObservation, /no cycle dates or symptom entries/i)
})
