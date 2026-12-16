import { createInterface } from 'node:readline'
import { healthKnowledgeTool, searchHealthKnowledge } from '../services/healthKnowledge.mjs'

// Minimal MCP stdio endpoint for local MCP hosts. This server exposes public,
// curated knowledge only; it never connects to Supabase or reads user records.
const supportedVersions = new Set(['2025-11-25', '2025-06-18', '2025-03-26', '2024-11-05'])
const input = createInterface({ input: process.stdin, crlfDelay: Infinity })

function send(message) { process.stdout.write(`${JSON.stringify(message)}\n`) }
function error(id, code, message) { send({ jsonrpc: '2.0', id, error: { code, message } }) }

input.on('line', (line) => {
  let message
  try { message = JSON.parse(line) } catch { error(null, -32700, 'Parse error'); return }
  const { id, method, params = {} } = message
  if (typeof method !== 'string') { error(id ?? null, -32600, 'Invalid request'); return }
  if (method.startsWith('notifications/')) return
  if (method === 'initialize') {
    const requested = params.protocolVersion
    const protocolVersion = supportedVersions.has(requested) ? requested : '2025-06-18'
    if (id !== undefined) {
      send({ jsonrpc: '2.0', id, result: { protocolVersion, capabilities: { tools: { listChanged: false } }, serverInfo: { name: 'period-pal-health-knowledge', version: '1.0.0' } } })
    }
    return
  }
  if (method === 'ping') { send({ jsonrpc: '2.0', id, result: {} }); return }
  if (method === 'tools/list') {
    send({ jsonrpc: '2.0', id, result: { tools: [{ ...healthKnowledgeTool, annotations: { readOnlyHint: true, openWorldHint: false } }] } })
    return
  }
  if (method === 'tools/call') {
    if (!params || params.name !== healthKnowledgeTool.name || typeof params.arguments?.query !== 'string' || !params.arguments.query.trim() || params.arguments.query.length > 300) {
      error(id, -32602, 'Invalid tool name or arguments'); return
    }
    const results = searchHealthKnowledge(params.arguments.query)
    send({ jsonrpc: '2.0', id, result: { content: [{ type: 'text', text: JSON.stringify(results) }] } })
    return
  }
  error(id ?? null, -32601, 'Method not found')
})
