import { differenceInCalendarDays, parseISO } from 'date-fns'
import type { Cycle, Phase } from '../types'

export function getCycleSummary(cycles: Cycle[]) {
  const sorted = [...cycles].sort((a, b) => a.startDate.localeCompare(b.startDate))
  const lengths = sorted.slice(1).map((cycle, index) => ({
    label: parseISO(cycle.startDate).toLocaleDateString('en-US', { month: 'short' }),
    length: differenceInCalendarDays(parseISO(cycle.startDate), parseISO(sorted[index].startDate)),
  }))
  const recent = lengths.slice(-6).map((entry) => entry.length)
  const average = recent.length ? Math.round(recent.reduce((sum, value) => sum + value, 0) / recent.length) : null
  const symptomCounts = new Map<string, number>()
  cycles.forEach((cycle) => cycle.symptoms.forEach((symptom) => symptomCounts.set(symptom, (symptomCounts.get(symptom) ?? 0) + 1)))
  return { lengths, average, lastStart: sorted.at(-1)?.startDate ?? null, topSymptoms: [...symptomCounts].map(([name, count]) => ({ name, count })).sort((a, b) => b.count - a.count).slice(0, 5) }
}

export function getPrediction(cycles: Cycle[]) {
  const summary = getCycleSummary(cycles)
  if (!summary.lastStart || !summary.average) return { nextDate: null, daysUntil: null }
  const next = parseISO(summary.lastStart)
  next.setDate(next.getDate() + summary.average)
  return { nextDate: next.toISOString().slice(0, 10), daysUntil: Math.max(0, differenceInCalendarDays(next, new Date())) }
}

export function getPhase(cycles: Cycle[]): Phase {
  const last = [...cycles].sort((a, b) => a.startDate.localeCompare(b.startDate)).at(-1)
  if (!last) return 'Follicular'
  const day = differenceInCalendarDays(new Date(), parseISO(last.startDate)) + 1
  const periodDays = differenceInCalendarDays(parseISO(last.endDate), parseISO(last.startDate)) + 1
  if (day <= periodDays) return 'Period'
  if (day <= 12) return 'Follicular'
  if (day <= 16) return 'Ovulation'
  return 'Luteal'
}

export function getPhaseForDate(targetDate: Date, cycles: Cycle[]): Phase {
  const sorted = [...cycles].sort((a, b) => a.startDate.localeCompare(b.startDate))
  const latest = sorted.at(-1)
  if (!latest) return 'Follicular'
  const summary = getCycleSummary(sorted)
  const length = summary.average ?? 28
  const rawDay = differenceInCalendarDays(targetDate, parseISO(latest.startDate))
  const cycleDay = ((rawDay % length) + length) % length + 1
  const periodDuration = Math.max(1, differenceInCalendarDays(parseISO(latest.endDate), parseISO(latest.startDate)) + 1)
  if (cycleDay <= periodDuration) return 'Period'
  if (cycleDay <= 12) return 'Follicular'
  if (cycleDay <= 16) return 'Ovulation'
  return 'Luteal'
}
