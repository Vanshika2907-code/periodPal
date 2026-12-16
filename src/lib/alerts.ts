import { differenceInCalendarDays, parseISO } from 'date-fns'
import type { Cycle, DailyLog } from '../types'

export type PatternAlert = { kind: 'irregularity' | 'symptoms'; title: string; message: string }

export function getAlerts(cycles: Cycle[], logs: DailyLog[]): PatternAlert[] {
  const alerts: PatternAlert[] = []
  const sorted = [...cycles].sort((a, b) => a.startDate.localeCompare(b.startDate))
  const lengths = sorted.slice(1).map((cycle, index) => differenceInCalendarDays(parseISO(cycle.startDate), parseISO(sorted[index].startDate)))
  const recent = lengths.slice(-3)
  const outOfRange = recent.filter((length) => length < 21 || length > 35).length >= 2
  const variable = recent.length >= 3 && Math.max(...recent) - Math.min(...recent) > 7
  const longGaps = recent.filter((length) => length > 45).length >= 2
  if (outOfRange || variable || longGaps) alerts.push({ kind: 'irregularity', title: 'Your cycles have been irregular recently.', message: 'Irregular periods can have many causes. PCOS is one possible cause. Would you like to check your PCOS awareness assessment?' })

  const relevant = new Set(['Acne', 'Hair thinning', 'Increased facial or body hair', 'Irregular periods', 'Missed periods'])
  const latest = logs.slice(-5)
  const counts = new Map<string, number>()
  latest.forEach((log) => log.symptoms.forEach((symptom) => { if (relevant.has(symptom)) counts.set(symptom, (counts.get(symptom) ?? 0) + 1) }))
  const repeated = [...counts.values()].filter((count) => count >= 2).length >= 2
  const frequent = [...counts.values()].some((count) => count >= 3)
  if (latest.length >= 3 && (repeated || frequent)) alerts.push({ kind: 'symptoms', title: 'We’ve noticed some patterns in your recent entries.', message: 'Some of these patterns can be associated with PCOS. This does not mean you have PCOS. There can be many other causes.' })
  return alerts
}