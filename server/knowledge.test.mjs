import test from 'node:test'
import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { searchHealthKnowledge } from './services/healthKnowledge.mjs'

test('RAG returns a small set of relevant paraphrased passages with authoritative links',()=>{
  const cramps=searchHealthKnowledge('severe period cramps')
  assert.ok(cramps.length > 0 && cramps.length <= 3)
  assert.equal(cramps[0].title,'NHS: Period pain')
  assert.ok(cramps.every((source)=>source.url.startsWith('https://')))
  assert.ok(searchHealthKnowledge('Indian meals and nutrition').some((source)=>source.title.includes('ICMR')))
})

test('health knowledge endpoint speaks MCP stdio and exposes no personal data tools',()=>{
  const messages=[
    {jsonrpc:'2.0',id:1,method:'initialize',params:{protocolVersion:'2025-06-18',capabilities:{},clientInfo:{name:'test',version:'1'}}},
    {jsonrpc:'2.0',method:'notifications/initialized'},
    {jsonrpc:'2.0',id:2,method:'tools/list'},
    {jsonrpc:'2.0',id:3,method:'tools/call',params:{name:'search_health_knowledge',arguments:{query:'PCOS'}}},
  ]
  const child=spawnSync(process.execPath,['server/mcp/healthKnowledgeServer.mjs'],{input:messages.map((item)=>JSON.stringify(item)).join('\n')+'\n',encoding:'utf8',timeout:5000})
  assert.equal(child.status,0,child.stderr)
  const replies=child.stdout.trim().split(/\r?\n/).map((line)=>JSON.parse(line))
  assert.equal(replies.length,3)
  assert.equal(replies[0].result.serverInfo.name,'period-pal-health-knowledge')
  const tools=replies[1].result.tools
  assert.deepEqual(tools.map((tool)=>tool.name),['search_health_knowledge'])
  const results=JSON.parse(replies[2].result.content[0].text)
  assert.ok(results.some((source)=>source.title.includes('PCOS')))
})
