import { addDays, differenceInCalendarDays, format, parseISO } from 'date-fns'
import type { Cycle, DailyLog, PcosEntry, WellnessCheckin } from '../types'

export type StudentEventCategory = 'Exam' | 'Assignment' | 'Presentation' | 'Submission' | 'Travel' | 'Event'
export type StudentChecklistItem = { id: string; title: string; done: boolean; custom?: boolean }
export type RescueTopic = { id: string; title: string; confidence: number; priority: 'high' | 'medium' | 'quick'; done: boolean }
export type RescueTask = { id: string; title: string; date: string; hours: number; priority: 'high' | 'medium' | 'quick'; done: boolean; topicId?: string }
export type ExamReflection = { preparedness: number; periodOverlap: boolean; symptoms: string[]; affectedPreparation: boolean; nextTime: string }
export type StudentEvent = {
  id: string; date: string; title: string; category: StudentEventCategory; time?: string
  checklist?: StudentChecklistItem[]; reminderDays?: number[]; useSymptomContext?: boolean; topics?: RescueTopic[]
  availableHours?: number; rescueTasks?: RescueTask[]; reflection?: ExamReflection
}
export type PredictedWindow = { start: string; end: string; index: number }
export type StudentAlert = { event: StudentEvent; level: 'CRITICAL' | 'HIGH' | 'WARNING' | 'PERSONALIZED'; periodStart: string; periodEnd: string; certainty: 'logged' | 'estimated'; detail: string }
export type SymptomRecord = { date: string; symptoms: string[] }

export function predictPeriodWindows(nextDate: string | null, average: number | null, periodDays = 5, monthsAhead = 4): PredictedWindow[] {
  if (!nextDate || !average || average < 15 || average > 60) return []
  const windows: PredictedWindow[] = []
  const first = parseISO(nextDate)
  for (let index = 0; index < 6; index += 1) {
    const startDate = addDays(first, index * average)
    if (differenceInCalendarDays(startDate, first) > monthsAhead * 31) break
    const start = format(startDate, 'yyyy-MM-dd')
    windows.push({ start, end: format(addDays(startDate, Math.max(1, Math.min(8, periodDays)) - 1), 'yyyy-MM-dd'), index })
  }
  return windows
}

function dateWithin(date: string, start: string, end: string) { return date >= start && date <= end }
function daysApart(a: string, b: string) { return Math.abs(differenceInCalendarDays(parseISO(a), parseISO(b))) }

function personalSymptomOffsets(cycles: Cycle[], records: SymptomRecord[]) {
  const offsets = new Set<number>()
  for (const cycle of cycles) {
    const start = parseISO(cycle.startDate)
    for (const record of records) {
      if (!record.symptoms.length) continue
      const offset = differenceInCalendarDays(parseISO(record.date), start)
      if (offset >= 0 && offset <= 7) offsets.add(offset)
    }
  }
  return [...offsets]
}

export function symptomRecordsFromHistory(logs: DailyLog[], checkins: WellnessCheckin[], entries: PcosEntry[], events: StudentEvent[] = []): SymptomRecord[] {
  return [
    ...logs.map((row) => ({ date: row.date, symptoms: row.symptoms ?? [] })),
    ...checkins.map((row) => ({ date: row.date, symptoms: row.symptoms ?? [] })),
    ...entries.map((row) => ({ date: row.date, symptoms: (row.symptoms ?? []).map((item) => item.name) })),
    ...events.filter((event) => event.reflection?.periodOverlap && event.reflection.symptoms.length > 0).map((event) => ({ date: event.date, symptoms: event.reflection!.symptoms })),
  ]
}

export function buildStudentPlan(
  events: StudentEvent[],
  prediction: { nextDate: string | null; average: number | null },
  periodDays = 5,
  cycles: Cycle[] = [],
  history: SymptomRecord[] = [],
  today = format(new Date(), 'yyyy-MM-dd'),
) {
  const exams = events.filter((event) => event.category === 'Exam' && event.date >= today).sort((a, b) => a.date.localeCompare(b.date))
  const upcoming = events.filter((event) => event.date >= today).sort((a, b) => a.date.localeCompare(b.date))
  const windows = predictPeriodWindows(prediction.nextDate, prediction.average, periodDays)
  const alerts: StudentAlert[] = []
  const symptomOffsets = personalSymptomOffsets(cycles, history)
  const examsByWindow = new Map<number, StudentEvent[]>()
  for (const exam of exams) {
    const personallyRelevant = exam.useSymptomContext ? windows.find((window) => symptomOffsets.some((offset) => daysApart(exam.date, format(addDays(parseISO(window.start), offset), 'yyyy-MM-dd')) <= 1)) : undefined
    const addPersonalAlert = (window: PredictedWindow) => alerts.push({ event: exam, level: 'PERSONALIZED', periodStart: window.start, periodEnd: window.end, certainty: 'estimated', detail: 'Your past records include symptoms at a similar point in earlier recorded cycles. This is not a prediction that symptoms will happen again.' })
    const logged = cycles.find((cycle) => dateWithin(exam.date, cycle.startDate, cycle.endDate))
    if (logged) {
      alerts.push({ event: exam, level: 'CRITICAL', periodStart: logged.startDate, periodEnd: logged.endDate, certainty: 'logged', detail: 'This exam falls during a period date you logged.' })
      if (personallyRelevant) addPersonalAlert(personallyRelevant)
      continue
    }
    const predicted = windows.find((window) => dateWithin(exam.date, window.start, window.end))
    if (predicted) {
      alerts.push({ event: exam, level: 'HIGH', periodStart: predicted.start, periodEnd: predicted.end, certainty: 'estimated', detail: 'This date overlaps an estimated period window based on your cycle history.' })
      examsByWindow.set(predicted.index, [...(examsByWindow.get(predicted.index) ?? []), exam])
      if (personallyRelevant) addPersonalAlert(personallyRelevant)
      continue
    }
    const near = windows.find((window) => daysApart(exam.date, window.start) <= 3 || daysApart(exam.date, window.end) <= 3)
    if (near) alerts.push({ event: exam, level: 'WARNING', periodStart: near.start, periodEnd: near.end, certainty: 'estimated', detail: 'This exam is within three days of an estimated period window.' })
    if (personallyRelevant) addPersonalAlert(personallyRelevant)
  }
  const multipleExamWindows = [...examsByWindow].filter(([, group]) => group.length > 1).map(([index, group]) => ({ window: windows[index], exams: group }))
  const suggestions = alerts.some((alert) => alert.level === 'CRITICAL' || alert.level === 'HIGH')
    ? ['Finish high-priority topics before the exam week where possible.', 'Keep revision plans flexible and protect time for rest.', 'Prepare only the exam essentials and comfort items you usually use.']
    : upcoming.length ? ['Keep your study schedule realistic and leave room to adjust.', 'Use your own check-ins to choose the kind of study task that fits today.']
      : ['Add an exam date to see study reminders and estimated cycle context.']
  const summary = !prediction.nextDate
    ? 'Cycle estimates need at least two logged period start dates. Your academic planner works without them.'
    : alerts.some((alert) => alert.level === 'CRITICAL') ? 'An upcoming exam overlaps with period dates already in your log.'
      : alerts.some((alert) => alert.level === 'HIGH') ? 'An upcoming exam may overlap with an estimated period window.'
        : upcoming.length ? 'No upcoming exam currently overlaps with a logged or estimated period window.' : 'Add upcoming exam dates to check for possible conflicts.'
  return { upcoming, exams, windows, alerts, multipleExamWindows, overlap: [...new Set(alerts.filter((alert) => alert.level === 'CRITICAL' || alert.level === 'HIGH').map((alert) => alert.event))], suggestions, summary }
}

export function buildEnergySuggestion(checkin?: WellnessCheckin | null) {
  if (!checkin) return { title: 'Choose a study pace that feels manageable', detail: 'An optional check-in can help shape today’s suggestions. You can always ignore or change them.', blockMinutes: 40 }
  if (checkin.concentration <= 2) return { title: 'Try a shorter focus block', detail: 'Your concentration check-in was low. Consider one 20-minute task, then pause and decide whether to continue.', blockMinutes: 20 }
  if (checkin.energy === 'Low' || checkin.energy === 'Very low') return { title: 'Keep today’s task light', detail: 'Your energy check-in was low. A short review or a few practice questions may feel more manageable.', blockMinutes: 25 }
  if (checkin.pain >= 5) return { title: 'Keep the plan flexible', detail: 'You noted discomfort today. Choose a smaller task or take a break if that works better for you.', blockMinutes: 20 }
  if (checkin.concentration >= 4 && checkin.energy === 'High') return { title: 'A focused practice block may fit today', detail: 'Your check-in suggests you feel focused and energised. A longer practice session is optional.', blockMinutes: 60 }
  return { title: 'Use a steady study block', detail: 'A short review followed by a pause is one option. Adjust the pace to suit yourself.', blockMinutes: 35 }
}

export function generateRescueSchedule(event: StudentEvent, today = format(new Date(), 'yyyy-MM-dd')): RescueTask[] {
  const daysLeft = differenceInCalendarDays(parseISO(event.date), parseISO(today))
  if (daysLeft <= 0) return []
  const availableDays = daysLeft
  const hoursPerDay = Math.max(0.5, Math.min(12, event.availableHours ?? 2))
  const topics = (event.topics ?? []).filter((topic) => !topic.done).slice().sort((a, b) => {
    const rank = { high: 0, medium: 1, quick: 2 }
    return rank[a.priority] - rank[b.priority] || a.confidence - b.confidence
  })
  const majorTopics = topics.filter((topic) => topic.priority !== 'quick')
  const quickTopics = topics.filter((topic) => topic.priority === 'quick')
  const candidates: Omit<RescueTask, 'date'>[] = [
    ...majorTopics.map((topic) => ({ id: `topic-${topic.id}`, topicId: topic.id, title: `Finish: ${topic.title}`, hours: topic.priority === 'high' ? 1 : 0.75, priority: topic.priority, done: false })),
    { id: 'practice-questions', title: 'Practice questions', hours: 0.75, priority: 'high', done: false },
    ...quickTopics.map((topic) => ({ id: `topic-${topic.id}`, topicId: topic.id, title: `Quick revision: ${topic.title}`, hours: 0.5, priority: 'quick' as const, done: false })),
    { id: 'final-review', title: 'Review key notes', hours: 0.5, priority: 'medium', done: false },
    ...(daysLeft >= 3 && hoursPerDay >= 1.5 ? [{ id: 'mock-test', title: 'Mock test, if time allows', hours: 1, priority: 'quick' as const, done: false }] : []),
  ]
  const schedule: RescueTask[] = []
  const dailyTotals = new Map<string, number>()
  for (const [index, task] of candidates.entries()) {
    let placed = false
    for (let offset = 0; offset < availableDays; offset += 1) {
      const date = format(addDays(parseISO(today), offset), 'yyyy-MM-dd')
      const total = dailyTotals.get(date) ?? 0
      if (total + task.hours <= hoursPerDay + 0.001) {
        schedule.push({ ...task, id: `${task.id}-${index}`, date })
        dailyTotals.set(date, total + task.hours)
        placed = true
        break
      }
    }
    if (!placed) break
  }
  return schedule
}
