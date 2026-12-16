import assert from 'node:assert/strict'
import test from 'node:test'
import type { Cycle, WellnessCheckin } from '../types'
import { buildEnergySuggestion, buildStudentPlan, generateRescueSchedule, predictPeriodWindows, type StudentEvent } from './studentPlanner.ts'

const cycle = (id: string, startDate: string, endDate: string): Cycle => ({ id, startDate, endDate, flow: 'Medium', pain: 2, symptoms: ['Cramps'], mood: 'Okay', energy: 'Steady' })
const exam = (id: string, date: string): StudentEvent => ({ id, date, title: `Exam ${id}`, category: 'Exam' })

test('detects logged, estimated, nearby, and personalized cycle exam context', () => {
  const cycles = [cycle('old', '2026-03-01', '2026-03-05'), cycle('logged', '2026-05-02', '2026-05-06')]
  const exams = [exam('logged', '2026-05-04'), exam('predicted', '2026-05-12'), exam('near', '2026-05-07'), { ...exam('personal', '2026-05-13'), useSymptomContext: true }, exam('outside', '2026-05-30')]
  const history = [{ date: '2026-03-04', symptoms: ['Fatigue'] }]
  const result = buildStudentPlan(exams, { nextDate: '2026-05-10', average: 35 }, 5, cycles, history, '2026-05-01')
  assert.ok(result.alerts.some((alert) => alert.event.id === 'logged' && alert.level === 'CRITICAL' && alert.certainty === 'logged'))
  assert.ok(result.alerts.some((alert) => alert.event.id === 'predicted' && alert.level === 'HIGH' && alert.certainty === 'estimated'))
  assert.ok(result.alerts.some((alert) => alert.event.id === 'near' && alert.level === 'WARNING'))
  assert.ok(result.alerts.some((alert) => alert.event.id === 'personal' && alert.level === 'PERSONALIZED'))
  assert.ok(!result.alerts.some((alert) => alert.event.id === 'outside'))
  const withoutConsent = buildStudentPlan([exam('private', '2026-05-13')], { nextDate: '2026-05-10', average: 35 }, 5, cycles, history, '2026-05-01')
  assert.ok(!withoutConsent.alerts.some((alert) => alert.level === 'PERSONALIZED'))
})

test('handles missing or irregular cycle predictions while retaining logged overlaps', () => {
  const result = buildStudentPlan([exam('logged', '2026-05-04')], { nextDate: null, average: null }, 5, [cycle('c', '2026-05-02', '2026-05-06')], [], '2026-05-01')
  assert.equal(result.windows.length, 0)
  assert.equal(result.alerts[0]?.level, 'CRITICAL')
  assert.match(result.summary, /at least two logged period start dates/)
  assert.equal(predictPeriodWindows('2026-05-10', null).length, 0)
})

test('tracks multiple exams in a forecast window', () => {
  const result = buildStudentPlan([exam('a', '2026-05-11'), exam('b', '2026-05-13')], { nextDate: '2026-05-10', average: 28 }, 5, [], [], '2026-05-01')
  assert.equal(result.multipleExamWindows[0]?.exams.length, 2)
})

test('energy suggestions respond to optional check-in values and can be overridden', () => {
  const checkin: WellnessCheckin = { id: 'today', date: '2026-05-01', energy: 'Low', mood: 'Okay', concentration: 2, stress: 2, sleepHours: 7, sleepQuality: 'Okay', pain: 6, productivity: 2, symptoms: [], notes: '' }
  assert.equal(buildEnergySuggestion(checkin).blockMinutes, 20)
  assert.equal(buildEnergySuggestion().blockMinutes, 40)
})

test('rescue schedule respects available hours and exam time limits', () => {
  const short = { ...exam('short', '2026-05-02'), availableHours: 0.5, topics: [{ id: 'topic', title: 'Hard module', confidence: 1, priority: 'high' as const, done: false }] }
  const schedule = generateRescueSchedule(short, '2026-05-01')
  assert.ok(schedule.every((task) => task.date < short.date))
  assert.ok(schedule.reduce((sum, task) => sum + task.hours, 0) <= 0.5)
  assert.ok(schedule.length <= 1)
  const timeToPrepare = { ...exam('time', '2026-05-04'), availableHours: 4, topics: [{ id: 'hard', title: 'Hard unit', confidence: 1, priority: 'high' as const, done: false }, { id: 'quick', title: 'Formulae', confidence: 3, priority: 'quick' as const, done: false }] }
  const priorities = generateRescueSchedule(timeToPrepare, '2026-05-01').map((task) => task.title)
  assert.ok(priorities.indexOf('Finish: Hard unit') < priorities.indexOf('Practice questions'))
  assert.ok(priorities.indexOf('Practice questions') < priorities.indexOf('Quick revision: Formulae'))
})
