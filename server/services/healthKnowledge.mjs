import { searchPeriodKnowledge } from './periodMatcher.mjs'

export function searchHealthKnowledge(query, limit = 3) {
  return searchPeriodKnowledge(query, limit)
}

export const healthKnowledgeTool = {
  name: 'search_health_knowledge',
  description: 'Search Period Pal’s curated public health education knowledge base. Returns short educational passages with source links and does not access personal records.',
  inputSchema: {
    type: 'object',
    properties: { query: { type: 'string', minLength: 1, maxLength: 300 } },
    required: ['query'],
    additionalProperties: false,
  },
}
