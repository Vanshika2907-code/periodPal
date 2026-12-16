import { knowledgeById, periodKnowledge } from './periodKnowledge.mjs'

const typoMap = new Map(Object.entries({ peroid: 'period', peirod: 'period', menstral: 'menstrual', menstural: 'menstrual', crampz: 'cramps', crampes: 'cramps', irreglar: 'irregular', irregularr: 'irregular', pcosd: 'pcos', pcos: 'pcos', hormons: 'hormones', dischage: 'discharge', dischrg: 'discharge', nutrtion: 'nutrition', hygeine: 'hygiene', exersize: 'exercise', excercise: 'exercise', ovulaton: 'ovulation', preiod: 'period' }))
const synonymMap = new Map([
  ['periods', 'period'], ['menstruation', 'period'], ['menstrual', 'period'], ['cycle', 'period'], ['cycles', 'period'],
  ['delayed', 'late'], ['delay', 'late'], ['missed', 'miss'], ['skipped', 'miss'], ['skip', 'miss'], ['absent', 'miss'],
  ['stomach', 'abdomen'], ['belly', 'abdomen'], ['tummy', 'abdomen'], ['hurt', 'pain'], ['hurts', 'pain'], ['ache', 'pain'], ['aches', 'pain'], ['cramps', 'cramp'],
  ['doctor', 'clinician'], ['gynecologist', 'clinician'], ['gynaecologist', 'clinician'],
  ['workout', 'exercise'], ['walk', 'movement'], ['yoga', 'movement'], ['food', 'nutrition'], ['eating', 'nutrition'],
  ['pad', 'product'], ['pads', 'product'], ['tampons', 'tampon'], ['cups', 'cup'],
  ['pcod', 'pcos'], ['pmos', 'pcos'], ['poly-cystic', 'pcos'], ['fibre', 'fiber'],
])
const stopWords = new Set(['the', 'and', 'for', 'are', 'was', 'were', 'with', 'from', 'that', 'this', 'what', 'when', 'where', 'why', 'how', 'can', 'could', 'should', 'would', 'does', 'did', 'about', 'during', 'your', 'you', 'my', 'i', 'am', 'is', 'it', 'to', 'of', 'on', 'in', 'a', 'an', 'do', 'me', 'tell', 'explain', 'please', 'help', 'get', 'getting', 'happen', 'happens'])

export function normalizeQuestion(value) {
  return String(value ?? '').toLowerCase().normalize('NFKD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9]+/g, ' ').trim().split(/\s+/).filter(Boolean).map((word) => typoMap.get(word) ?? word)
}

function canonicalTokens(value) {
  return normalizeQuestion(value).map((word) => synonymMap.get(word) ?? word).filter((word) => word.length > 1 && !stopWords.has(word))
}

function recentTopic(history) {
  if (!Array.isArray(history)) return null
  for (const item of history.slice(-8).reverse()) {
    if (item?.role === 'assistant' && typeof item.topicId === 'string' && knowledgeById.has(item.topicId)) return item.topicId
  }
  return null
}

function entryText(entry) {
  return [entry.title, ...entry.phrases, ...entry.keywords, entry.category].join(' ').toLowerCase()
}

function scoreEntry(tokens, normalizedText, entry) {
  const entryWords = new Set(canonicalTokens(entryText(entry)))
  const unique = [...new Set(tokens)]
  const overlap = unique.filter((token) => entryWords.has(token))
  const coverage = overlap.length / Math.max(unique.length, 1)
  const specificity = overlap.filter((token) => token.length >= 5).length
  const titleWords = new Set(canonicalTokens(entry.title))
  const distinctTerm = unique.some((token) => ['iron', 'pcos', 'insulin', 'tampon', 'cup', 'discharge', 'spotting', 'cramp', 'ovulation', 'fibre', 'fiber'].includes(token) && titleWords.has(token))
  const phraseHit = entry.phrases.some((phrase) => {
    const phraseTokens = canonicalTokens(phrase)
    if (phraseTokens.length < 2) return false
    return phraseTokens.every((token) => tokens.includes(token)) || normalizedText.includes(normalizeQuestion(phrase).join(' '))
  })
  const categoryHit = canonicalTokens(entry.category).some((token) => tokens.includes(token))
  const intentBoost = entry.id === 'cramp-care' && overlap.some((token) => ['cramp', 'period', 'pain', 'abdomen'].includes(token)) && /\b(help|relief|comfort|what can i do)\b/.test(normalizedText) ? 0.5 : 0
  return Math.min(1, coverage * 0.57 + Math.min(specificity, 2) * 0.075 + (phraseHit ? 0.26 : 0) + (categoryHit ? 0.05 : 0) + (distinctTerm ? 0.4 : 0) + intentBoost)
}

const generalRelated = ['cycle-basics', 'pcos-awareness', 'when-to-seek-care']
const menstrualSource = knowledgeById.get('cycle-basics').sources[0]
function relatedQuestions(entry) {
  return (entry?.related ?? generalRelated).map((id) => knowledgeById.get(id)).filter(Boolean).slice(0, 3).map(({ id, title }) => ({ id, title }))
}

function formatAnswer(entry) {
  const sections = [
    { title: 'The short answer', text: entry.answer.direct },
    { title: 'Why it can happen', text: entry.answer.why },
    { title: 'What can be typical', text: entry.answer.typical },
    { title: 'Things you can try', text: entry.answer.care },
    { title: 'When to get support', text: entry.answer.seek },
  ]
  return sections.map(({ title, text }) => `${title}\n${text}`).join('\n\n')
}

export function matchPeriodQuestion(question, history = []) {
  const normalized = normalizeQuestion(question).join(' ')
  const lower = normalized.toLowerCase()
  const tokens = canonicalTokens(question)
  if (tokens.length > 100) return { status: 'low-confidence', confidence: 0, answer: 'Please enter a shorter question about menstrual health, PCOS awareness, wellbeing, nutrition, or hygiene.', source: 'Knowledge base', sources: [], relatedQuestions: generalRelated.map((id) => ({ id, title: knowledgeById.get(id).title })) }

  if (/^(hi|hello|hey|good morning|good afternoon|good evening|hiya|namaste)$/.test(lower)) {
    return { status: 'greeting', confidence: 1, answer: "Hi! I'm here to help you understand your menstrual health. Choose a topic or ask me a question.", source: 'Knowledge base', sources: [menstrualSource], relatedQuestions: generalRelated.map((id) => ({ id, title: knowledgeById.get(id).title })) }
  }
  if (/^(thanks|thank you|thx|okay thanks|that helps)$/.test(lower)) {
    return { status: 'greeting', confidence: 1, answer: 'You’re welcome. You can ask another question or choose one of the related topics below.', source: 'Knowledge base', sources: [], relatedQuestions: generalRelated.map((id) => ({ id, title: knowledgeById.get(id).title })) }
  }

  const contextId = recentTopic(history)
  if (/\b(faint(?:ing)?|trouble breathing|short of breath|soaking through|very heavy bleeding|severe pain|feel unsafe)\b/.test(lower)) {
    const entry = knowledgeById.get('when-to-seek-care')
    return { status: 'matched', topicId: entry.id, confidence: 0.98, answer: 'This guide cannot assess an emergency. Severe pain, fainting, trouble breathing, or very heavy bleeding with weakness or faintness can need urgent attention. Please contact local emergency services or urgent medical care now, and tell a trusted adult if you can.', sections: { direct: 'This guide cannot assess an emergency. Severe pain, fainting, trouble breathing, or very heavy bleeding with weakness or faintness can need urgent attention.', seek: 'Please contact local emergency services or urgent medical care now, and tell a trusted adult if you can.' }, topicTitle: 'Urgent support', source: 'Knowledge base', sources: entry.sources, relatedQuestions: [] }
  }
  const shortFollowup = tokens.length <= 3 && /^(why|how|what|and|normal|help|more|when|then|really|is it|what now|what can i do|what about me)$/.test(lower)
  if (contextId && shortFollowup) {
    const entry = knowledgeById.get(contextId)
    return { status: 'matched', topicId: entry.id, confidence: 0.75, answer: formatAnswer(entry), sections: entry.answer, topicTitle: entry.title, source: 'Knowledge base', sources: entry.sources, relatedQuestions: relatedQuestions(entry), followup: true }
  }
  if (!tokens.length) return { status: 'low-confidence', confidence: 0, answer: 'Please enter a question about menstrual health, PCOS awareness, wellbeing, nutrition, or hygiene.', source: 'Knowledge base', sources: [], relatedQuestions: generalRelated.map((id) => ({ id, title: knowledgeById.get(id).title })) }
  if (tokens.length === 1 && ['period', 'cycle', 'symptom', 'health', 'food', 'pain'].includes(tokens[0])) return { status: 'low-confidence', confidence: 0.18, answer: 'Could you make your question a little more specific? For example, you can ask about cycle timing, cramps, nutrition, PCOS awareness, or hygiene.', source: 'Knowledge base', sources: [], relatedQuestions: generalRelated.map((id) => ({ id, title: knowledgeById.get(id).title })) }

  const ranked = periodKnowledge.map((entry) => ({ entry, score: scoreEntry(tokens, normalized, entry) })).sort((a, b) => b.score - a.score || a.entry.id.localeCompare(b.entry.id))
  const top = ranked[0]
  const second = ranked[1]
  const margin = top.score - (second?.score ?? 0)
  const confidence = Math.round(Math.min(0.99, top.score * 0.83 + Math.min(margin, 0.35) * 0.35) * 100) / 100
  if (!top || confidence < 0.27 || (tokens.length > 2 && margin < 0.025 && top.score < 0.55)) {
    const suggestions = ranked.slice(0, 3).filter((item) => item.score > 0.05).map(({ entry }) => ({ id: entry.id, title: entry.title }))
    const suggested = suggestions.length ? suggestions : generalRelated.map((id) => ({ id, title: knowledgeById.get(id).title }))
    return { status: 'low-confidence', confidence, answer: 'I’m not sure I understood that as a menstrual-health question. Could you rephrase it or pick a topic below? I can help with cycle basics, period changes, PCOS awareness, nutrition, wellbeing, and menstrual hygiene.', source: 'Knowledge base', sources: [], relatedQuestions: suggested }
  }
  const { entry } = top
  return { status: 'matched', topicId: entry.id, confidence, answer: formatAnswer(entry), sections: entry.answer, topicTitle: entry.title, source: 'Knowledge base', sources: entry.sources, relatedQuestions: relatedQuestions(entry) }
}

export function searchPeriodKnowledge(query, limit = 3) {
  const tokens = canonicalTokens(query)
  if (!tokens.length) return []
  return periodKnowledge.map((entry) => ({ entry, score: scoreEntry(tokens, normalizeQuestion(query).join(' '), entry) }))
    .filter(({ score }) => score >= 0.2).sort((a, b) => b.score - a.score || a.entry.id.localeCompare(b.entry.id)).slice(0, Math.max(1, Math.min(3, Number(limit) || 3)))
    .map(({ entry }) => ({ id: entry.id, title: entry.sources[0]?.title ?? entry.title, url: entry.sources[0]?.url ?? menstrualSource.url, text: `${entry.answer.direct} ${entry.answer.why} ${entry.answer.seek}` }))
}
