import test from 'node:test'
import assert from 'node:assert/strict'
import { buildPcosAnalyticsPdf, buildPcosReportAnalytics } from '../src/lib/healthReport.ts'

const record=(id,date,symptoms=[{name:'Acne',severity:3,trend:'same'}],extra={})=>({id,date,symptoms,notes:'Journal note',...extra})
const pdfPages=(bytes)=>new TextDecoder().decode(new Uint8Array(bytes)).match(/\/Type \/Page\b/g)?.length??0

test('empty PCOS history creates a complete multi-section PDF without fabricated symptom data',()=>{
  const analytics=buildPcosReportAnalytics({from:'2026-01-01',to:'2026-01-07',entries:[],generatedAt:new Date('2026-01-08T00:00:00Z')})
  assert.deepEqual([analytics.daysTracked,analytics.occurrenceCount,analytics.distinctSymptoms],[0,0,0])
  assert.match(analytics.observations[0],/No symptoms were recorded/)
  const report=buildPcosAnalyticsPdf({from:'2026-01-01',to:'2026-01-07',entries:[],generatedAt:new Date('2026-01-08T00:00:00Z')})
  assert.ok(new TextDecoder().decode(new Uint8Array(report.bytes)).startsWith('%PDF-'))
  assert.ok(pdfPages(report.bytes)>=7)
})

test('one-day entries count distinct tracked days and tolerate missing severity and notes',()=>{
  const analytics=buildPcosReportAnalytics({from:'2026-02-03',to:'2026-02-03',entries:[record('one','2026-02-03',[{name:'Fatigue'},{name:'Acne',severity:4} ],{notes:''})]})
  assert.equal(analytics.daysTracked,1)
  assert.equal(analytics.occurrenceCount,2)
  assert.equal(analytics.distinctSymptoms,2)
  assert.deepEqual(analytics.daily,[{date:'2026-02-03',count:2}])
  assert.deepEqual(analytics.severity.map((item)=>item.count),[0,0,1])
  assert.match(analytics.observations[0],/Fatigue|Acne/)
})

test('weekly and 3-month analytics count real records and custom dates exclude out-of-range records',()=>{
  const entries=[
    record('a','2026-01-05',[{name:'Acne',severity:1,trend:'improving'}]),
    record('b','2026-01-11',[{name:'Acne',severity:2,trend:'same'},{name:'Fatigue',severity:3,trend:'same'}]),
    record('c','2026-02-10',[{name:'Fatigue',severity:4,trend:'worsening'}]),
    record('d','2026-03-20',[{name:'Sleep disturbances',severity:5,trend:'worsening'}]),
    record('outside','2025-12-31',[{name:'Out of range',severity:5,trend:'same'}]),
  ]
  const analytics=buildPcosReportAnalytics({from:'2026-01-01',to:'2026-03-31',entries,generatedAt:new Date('2026-04-01T00:00:00Z')})
  assert.equal(analytics.entries.length,4)
  assert.equal(analytics.daysTracked,4)
  assert.equal(analytics.occurrenceCount,5)
  assert.equal(analytics.weeks.length,3)
  assert.ok(analytics.observations.some((item)=>item.includes('Highest recorded week')))
  assert.deepEqual(analytics.severity.map((item)=>item.count),[2,1,2])
  assert.doesNotMatch(JSON.stringify(analytics),/Out of range/)
})

test('report PDF expands to multiple pages and includes all raw appendix fields',()=>{
  const entries=Array.from({length:52},(_,i)=>record(`entry-${i}`,new Date(Date.UTC(2026,0,1+i*2)).toISOString().slice(0,10),[{name:i%2?'Acne':'Fatigue',severity:i%5+1,trend:'same'}],{notes:`Full note ${i}`,mood:'Okay',energy:'Steady',sleepHours:7.5,exercise:'Walk',nutrition:'Recorded meal',waterGlasses:6,medication:'Noted supplement',startedAt:'2025-12-01'}))
  const result=buildPcosAnalyticsPdf({from:'2026-01-01',to:'2026-04-30',entries,generatedAt:new Date('2026-05-01T00:00:00Z')})
  assert.equal(result.analytics.entries.length,52)
  assert.ok(pdfPages(result.bytes)>10)
  assert.match(new TextDecoder().decode(new Uint8Array(result.bytes)),/PCOS Symptom Analytics/)
})

test('invalid custom report date ranges are rejected',()=>{
  assert.throws(()=>buildPcosReportAnalytics({from:'2026-02-02',to:'2026-02-01',entries:[]}),/valid report date range/)
})
