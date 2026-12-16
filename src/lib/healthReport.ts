import { jsPDF } from 'jspdf'
import type { PcosEntry } from '../types'

type ReportInput = { from: string; to: string; entries: PcosEntry[]; generatedAt?: Date }
type SymptomCount = { name: string; count: number }
type WeekCount = { start: string; count: number; symptoms: Record<string, number> }
export type PcosReportAnalytics = {
  from: string; to: string; generatedAt: string; entries: PcosEntry[]; daysTracked: number; occurrenceCount: number
  distinctSymptoms: number; symptoms: SymptomCount[]; daily: { date: string; count: number }[]; weeks: WeekCount[]
  severity: { label: string; count: number }[]; observations: string[]
}

const DAY_MS = 86_400_000
const palette = {
  ivory: [250, 250, 248] as const, sage: [207, 223, 196] as const, strawberry: [229, 184, 204] as const,
  azalea: [202, 34, 134] as const, evergreen: [39, 57, 29] as const, ink: [48, 54, 47] as const,
  muted: [112, 119, 106] as const, line: [226, 230, 221] as const, pale: [242, 245, 239] as const,
  rose: [235, 213, 222] as const, white: [255, 255, 255] as const,
}
const chartColors = [[202, 34, 134], [111, 143, 99], [222, 147, 174], [78, 105, 57], [176, 112, 145], [162, 185, 148], [231, 178, 93], [105, 126, 157], [202, 159, 107], [130, 100, 119], [128, 158, 155], [165, 151, 103]] as const
const asDate = (value: string) => new Date(`${value}T00:00:00.000Z`)
const isoDate = (value: Date) => value.toISOString().slice(0, 10)
const safeDate = (value: unknown) => typeof value === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(value) && !Number.isNaN(asDate(value).getTime())
const cleanText = (value: unknown) => typeof value === 'string' && value.trim() ? value.trim() : 'Not recorded'
const color = (doc: jsPDF, method: 'setTextColor' | 'setDrawColor' | 'setFillColor', value: readonly number[]) => doc[method](value[0], value[1], value[2])

function weekStart(date: string) {
  const day = asDate(date); day.setUTCDate(day.getUTCDate() - ((day.getUTCDay() + 6) % 7)); return isoDate(day)
}

export function buildPcosReportAnalytics(input: ReportInput): PcosReportAnalytics {
  if (!safeDate(input.from) || !safeDate(input.to) || input.from > input.to) throw new Error('Choose a valid report date range.')
  const entries = (Array.isArray(input.entries) ? input.entries : []).filter((entry) => entry && safeDate(entry.date) && entry.date >= input.from && entry.date <= input.to).map((entry) => ({ ...entry, symptoms: Array.isArray(entry.symptoms) ? entry.symptoms.filter((item) => item && typeof item.name === 'string' && item.name.trim()) : [] })).sort((a, b) => a.date.localeCompare(b.date) || a.id.localeCompare(b.id))
  const counts = new Map<string, number>(), byDay = new Map<string, number>(), byWeek = new Map<string, WeekCount>()
  const severityCount = [0, 0, 0, 0, 0]
  const trackedDates = new Set<string>()
  for (const entry of entries) {
    trackedDates.add(entry.date)
    if (!byDay.has(entry.date)) byDay.set(entry.date, 0)
    for (const symptom of entry.symptoms) {
      const name = symptom.name.trim()
      counts.set(name, (counts.get(name) ?? 0) + 1)
      byDay.set(entry.date, (byDay.get(entry.date) ?? 0) + 1)
      const start = weekStart(entry.date), group = byWeek.get(start) ?? { start, count: 0, symptoms: {} }
      group.count += 1; group.symptoms[name] = (group.symptoms[name] ?? 0) + 1; byWeek.set(start, group)
      if (Number.isInteger(symptom.severity) && symptom.severity >= 1 && symptom.severity <= 5) severityCount[symptom.severity - 1] += 1
    }
  }
  const symptoms = [...counts].map(([name, count]) => ({ name, count })).sort((a, b) => b.count - a.count || a.name.localeCompare(b.name))
  const total = symptoms.reduce((sum, item) => sum + item.count, 0)
  const weeks = [...byWeek.values()].sort((a, b) => a.start.localeCompare(b.start))
  const startMs = asDate(input.from).getTime(), endMs = asDate(input.to).getTime()
  const calendarDays = Math.floor((endMs - startMs) / DAY_MS) + 1
  const step = calendarDays > 20_000 ? Math.ceil(calendarDays / 20_000) : 1
  const daily: { date: string; count: number }[] = []
  for (let offset = 0; offset < calendarDays; offset += step) {
    const date = isoDate(new Date(startMs + offset * DAY_MS))
    let count = 0
    for (let extra = 0; extra < step && offset + extra < calendarDays; extra++) count += byDay.get(isoDate(new Date(startMs + (offset + extra) * DAY_MS))) ?? 0
    daily.push({ date, count })
  }
  const observations: string[] = []
  observations.push(total ? `Most frequently recorded: ${symptoms[0].name} (${symptoms[0].count} ${symptoms[0].count === 1 ? 'occurrence' : 'occurrences'}).` : 'No symptoms were recorded in this reporting period.')
  const repeated = symptoms.filter((item) => item.count > 1)
  observations.push(repeated.length ? `Repeated symptoms: ${repeated.map((item) => `${item.name} (${item.count})`).join(', ')}.` : total ? 'No symptom was recorded more than once.' : 'Repeated-symptom observations need recorded symptom entries.')
  const peak = [...weeks].sort((a, b) => b.count - a.count || a.start.localeCompare(b.start))[0]
  observations.push(peak ? `Highest recorded week began ${peak.start}: ${peak.count} symptom ${peak.count === 1 ? 'occurrence' : 'occurrences'}.` : 'No weekly symptom totals are available for this period.')
  if (total && calendarDays > 1) {
    const half = Math.floor(calendarDays / 2), first = daily.reduce((sum, item) => sum + (asDate(item.date).getTime() - startMs < half * DAY_MS ? item.count : 0), 0), second = total - first
    const direction = second > first ? 'higher' : second < first ? 'lower' : 'the same'
    observations.push(`Recorded occurrences were ${direction} in the second half than the first half (${second} vs ${first}). This compares entries only.`)
  }
  return { from: input.from, to: input.to, generatedAt: isoDate(input.generatedAt ?? new Date()), entries, daysTracked: trackedDates.size, occurrenceCount: total, distinctSymptoms: symptoms.length, symptoms, daily, weeks, severity: [{ label: 'Mild (1-2)', count: severityCount[0] + severityCount[1] }, { label: 'Moderate (3)', count: severityCount[2] }, { label: 'Severe (4-5)', count: severityCount[3] + severityCount[4] }], observations }
}

function addPageHeader(doc: jsPDF, title: string, page: number, total: number) {
  color(doc, 'setFillColor', palette.azalea); doc.roundedRect(14, 10, 7, 7, 2, 2, 'F')
  color(doc, 'setTextColor', palette.evergreen); doc.setFont('helvetica', 'bold'); doc.setFontSize(9); doc.text('PERIOD PAL', 25, 15.2)
  color(doc, 'setTextColor', palette.muted); doc.setFont('helvetica', 'normal'); doc.setFontSize(8); doc.text('PCOS SYMPTOM ANALYTICS', 196, 15.2, { align: 'right' })
  color(doc, 'setDrawColor', palette.line); doc.setLineWidth(0.25); doc.line(14, 20, 196, 20)
  color(doc, 'setDrawColor', palette.line); doc.line(14, 284, 196, 284)
  color(doc, 'setTextColor', palette.muted); doc.setFontSize(7.5); doc.text('PRIVATE HEALTH RECORD - share only with people you choose', 14, 290)
  doc.text(`${title}  |  ${page} / ${total}`, 196, 290, { align: 'right' })
}

function initPage(doc: jsPDF) { color(doc, 'setFillColor', palette.ivory); doc.rect(0, 0, 210, 297, 'F') }

function sectionTitle(doc: jsPDF, title: string, subtitle?: string, y = 31) {
  color(doc, 'setTextColor', palette.evergreen); doc.setFont('helvetica', 'bold'); doc.setFontSize(16); doc.text(title, 16, y)
  if (subtitle) { color(doc, 'setTextColor', palette.muted); doc.setFont('helvetica', 'normal'); doc.setFontSize(8.5); doc.text(subtitle, 16, y + 6) }
}

function paragraph(doc: jsPDF, value: string, x: number, y: number, width: number, size = 9, leading = 4.2) {
  const lines = doc.setFontSize(size).splitTextToSize(value, width) as string[]
  doc.text(lines, x, y, { lineHeightFactor: leading / size })
  return y + lines.length * leading
}

function card(doc: jsPDF, x: number, y: number, w: number, h: number, label: string, value: string, accent: readonly number[]) {
  color(doc, 'setFillColor', palette.white); color(doc, 'setDrawColor', palette.line); doc.roundedRect(x, y, w, h, 3, 3, 'FD')
  color(doc, 'setFillColor', accent); doc.roundedRect(x, y, 2, h, 1, 1, 'F')
  color(doc, 'setTextColor', palette.muted); doc.setFont('helvetica', 'bold'); doc.setFontSize(7.5); doc.text(label.toUpperCase(), x + 6, y + 8)
  color(doc, 'setTextColor', palette.evergreen); doc.setFont('helvetica', 'bold'); doc.setFontSize(20); doc.text(value, x + 6, y + 20)
}

function sectionPage(doc: jsPDF, title: string, subtitle: string) {
  doc.addPage(); initPage(doc); sectionTitle(doc, title, subtitle); return 48
}

function drawOverview(doc: jsPDF, data: PcosReportAnalytics) {
  sectionTitle(doc, 'Your symptom record', 'A clear summary of PCOS journal entries you recorded.', 35)
  color(doc, 'setTextColor', palette.muted); doc.setFontSize(9); doc.text(`Reporting period: ${data.from} to ${data.to}`, 16, 56); doc.text(`Generated: ${data.generatedAt}`, 16, 62)
  const w = 42.5, gap = 4, x0 = 16
  card(doc, x0, 75, w, 29, 'Days tracked', String(data.daysTracked), palette.sage)
  card(doc, x0 + w + gap, 75, w, 29, 'Symptom entries', String(data.occurrenceCount), palette.azalea)
  card(doc, x0 + 2 * (w + gap), 75, w, 29, 'Distinct symptoms', String(data.distinctSymptoms), palette.strawberry)
  card(doc, x0 + 3 * (w + gap), 75, w, 29, 'Journal entries', String(data.entries.length), palette.evergreen)
  color(doc, 'setFillColor', palette.pale); doc.roundedRect(16, 115, 178, 11, 2, 2, 'F')
  color(doc, 'setTextColor', palette.evergreen); doc.setFont('helvetica', 'bold'); doc.setFontSize(8); doc.text('SUMMARY OBSERVATIONS', 20, 122)
  let y = 136
  for (const observation of data.observations) {
    color(doc, 'setFillColor', palette.azalea); doc.circle(21, y - 1, 1, 'F')
    y = paragraph(doc, observation, 26, y, 162, 9, 4.5) + 5
  }
  color(doc, 'setFillColor', palette.pale); doc.roundedRect(16, Math.max(y + 1, 177), 178, 44, 3, 3, 'F')
  color(doc, 'setTextColor', palette.evergreen); doc.setFont('helvetica', 'bold'); doc.setFontSize(9); doc.text('How to read this report', 21, Math.max(y + 10, 188))
  const noteY = Math.max(y + 16, 194)
  paragraph(doc, 'Charts and observations count only the records in the selected period. Severity bands group the recorded 1-5 ratings as mild (1-2), moderate (3), and severe (4-5). Missing severity and notes remain unfilled. These summaries describe entries and do not diagnose or estimate medical severity.', 21, noteY, 167, 8, 3.8)
}

function drawDonut(doc: jsPDF, data: PcosReportAnalytics, cx: number, cy: number, radius: number) {
  const total = data.occurrenceCount
  if (!total) { color(doc, 'setDrawColor', palette.line); doc.setLineWidth(9); doc.circle(cx, cy, radius, 'S'); color(doc, 'setTextColor', palette.muted); doc.setFontSize(8); doc.text('No symptom entries', cx, cy + 1, { align: 'center' }); return }
  let angle = -90
  for (let i = 0; i < data.symptoms.length; i++) {
    const item = data.symptoms[i], span = item.count / total * 360, steps = Math.max(1, Math.ceil(span / 3)), end = angle + span
    color(doc, 'setFillColor', chartColors[i % chartColors.length])
    for (let s = 0; s < steps; s++) {
      const a1 = (angle + (end - angle) * s / steps) * Math.PI / 180, a2 = (angle + (end - angle) * (s + 1) / steps) * Math.PI / 180
      doc.triangle(cx, cy, cx + radius * Math.cos(a1), cy + radius * Math.sin(a1), cx + radius * Math.cos(a2), cy + radius * Math.sin(a2), 'F')
    }
    angle = end
  }
  color(doc, 'setFillColor', palette.ivory); doc.circle(cx, cy, radius * 0.58, 'F')
  color(doc, 'setTextColor', palette.evergreen); doc.setFont('helvetica', 'bold'); doc.setFontSize(16); doc.text(String(total), cx, cy - 1, { align: 'center' })
  color(doc, 'setTextColor', palette.muted); doc.setFont('helvetica', 'normal'); doc.setFontSize(7.5); doc.text('symptoms', cx, cy + 5, { align: 'center' })
}

function drawDistribution(doc: jsPDF, data: PcosReportAnalytics) {
  const y = sectionPage(doc, 'Symptom distribution', 'Each occurrence is counted once; percentages use total recorded symptom occurrences.')
  drawDonut(doc, data, 59, y + 43, 31)
  let ly = y + 11
  if (!data.symptoms.length) { color(doc, 'setTextColor', palette.muted); doc.setFontSize(9); doc.text('No symptoms were recorded in this period.', 103, ly); return }
  for (let i = 0; i < data.symptoms.length; i++) {
    const item = data.symptoms[i]
    color(doc, 'setFillColor', chartColors[i % chartColors.length]); doc.roundedRect(103, ly - 4, 3, 3, 0.8, 0.8, 'F')
    color(doc, 'setTextColor', palette.ink); doc.setFont('helvetica', 'bold'); doc.setFontSize(8.5); doc.text(item.name, 109, ly - 1)
    color(doc, 'setTextColor', palette.muted); doc.setFont('helvetica', 'normal'); doc.text(`${item.count}  |  ${Math.round(item.count / data.occurrenceCount * 100)}%`, 192, ly - 1, { align: 'right' })
    ly += 9
  }
  const after = Math.max(y + 91, ly + 4)
  color(doc, 'setDrawColor', palette.line); doc.line(16, after, 194, after)
  color(doc, 'setTextColor', palette.evergreen); doc.setFont('helvetica', 'bold'); doc.setFontSize(12); doc.text('Symptom frequency', 16, after + 12)
  color(doc, 'setTextColor', palette.muted); doc.setFont('helvetica', 'normal'); doc.setFontSize(8); doc.text('Ranked by number of recorded occurrences.', 16, after + 18)
  const rowTop = after + 28, rowGap = 7.5, labelX = 16, barX = 79, barMax = 95, max = Math.max(1, ...data.symptoms.map((s) => s.count))
  data.symptoms.forEach((item, i) => {
    const rowY = rowTop + i * rowGap
    color(doc, 'setTextColor', palette.ink); doc.setFontSize(7.5); doc.text(doc.splitTextToSize(item.name, 59).slice(0, 1), labelX, rowY + 3)
    color(doc, 'setFillColor', palette.pale); doc.roundedRect(barX, rowY, barMax, 4, 1, 1, 'F')
    color(doc, 'setFillColor', chartColors[i % chartColors.length]); doc.roundedRect(barX, rowY, Math.max(1.4, barMax * item.count / max), 4, 1, 1, 'F')
    color(doc, 'setTextColor', palette.evergreen); doc.setFont('helvetica', 'bold'); doc.text(String(item.count), 184, rowY + 3.3, { align: 'right' })
  })
}

function drawDailyTrend(doc: jsPDF, data: PcosReportAnalytics) {
  const y = sectionPage(doc, 'Daily symptom trends', 'Number of individual symptom entries per day in the selected reporting period.')
  if (!data.occurrenceCount) { color(doc, 'setTextColor', palette.muted); doc.setFontSize(9); doc.text('There are no symptom occurrences to chart.', 16, y + 8); return }
  const x = 25, top = y + 14, width = 164, height = 112, max = Math.max(1, ...data.daily.map((d) => d.count))
  for (let tick = 0; tick <= 4; tick++) {
    const value = max * tick / 4, yy = top + height - height * tick / 4
    color(doc, 'setDrawColor', palette.line); doc.setLineWidth(0.2); doc.line(x, yy, x + width, yy)
    color(doc, 'setTextColor', palette.muted); doc.setFontSize(7); doc.text(String(Math.round(value)), x - 4, yy + 1, { align: 'right' })
  }
  color(doc, 'setDrawColor', palette.evergreen); doc.setLineWidth(0.6); doc.line(x, top, x, top + height); doc.line(x, top + height, x + width, top + height)
  const series = data.daily, denominator = Math.max(1, series.length - 1)
  const points = series.map((item, i) => ({ x: x + width * i / denominator, y: top + height - height * item.count / max }))
  color(doc, 'setDrawColor', palette.azalea); doc.setLineWidth(0.8)
  for (let i = 1; i < points.length; i++) doc.line(points[i - 1].x, points[i - 1].y, points[i].x, points[i].y)
  for (let i = 0; i < points.length; i += Math.max(1, Math.ceil(points.length / 60))) { color(doc, 'setFillColor', palette.azalea); doc.circle(points[i].x, points[i].y, 0.8, 'F') }
  const labelStep = Math.max(1, Math.ceil((series.length - 1) / 6))
  for (let i = 0; i < series.length; i += labelStep) { const xx = x + width * i / denominator; color(doc, 'setTextColor', palette.muted); doc.setFontSize(6.5); doc.text(series[i].date.slice(5), xx, top + height + 7, { align: 'center' }) }
  color(doc, 'setTextColor', palette.muted); doc.setFontSize(8); doc.text('Symptom occurrences', 16, top - 5)
  paragraph(doc, data.daily.length >= 20_000 ? 'Very long date ranges are binned into readable intervals; each point totals the covered days.' : 'Dates without symptoms are shown as zero. This chart counts recorded items and does not imply a cause.', 16, top + height + 18, 178, 8, 3.8)
}

function drawSeverity(doc: jsPDF, data: PcosReportAnalytics) {
  const y = sectionPage(doc, 'Recorded severity', 'Existing 1-5 ratings grouped as mild (1-2), moderate (3), and severe (4-5).')
  const max = Math.max(1, ...data.severity.map((item) => item.count)), x = 58, w = 116
  data.severity.forEach((item, i) => {
    const yy = y + 13 + i * 28
    color(doc, 'setTextColor', palette.ink); doc.setFont('helvetica', 'bold'); doc.setFontSize(9); doc.text(item.label, 17, yy + 5)
    color(doc, 'setFillColor', palette.pale); doc.roundedRect(x, yy, w, 9, 2, 2, 'F')
    color(doc, 'setFillColor', [palette.sage, palette.strawberry, palette.azalea][i]); if (item.count) doc.roundedRect(x, yy, Math.max(2, w * item.count / max), 9, 2, 2, 'F')
    color(doc, 'setTextColor', palette.evergreen); doc.setFont('helvetica', 'bold'); doc.text(String(item.count), 184, yy + 6, { align: 'right' })
  })
  const missing = data.occurrenceCount - data.severity.reduce((sum, item) => sum + item.count, 0)
  color(doc, 'setTextColor', palette.muted); doc.setFont('helvetica', 'normal'); doc.setFontSize(8); doc.text(`${missing} occurrences have no usable severity rating.`, 17, y + 110)
  paragraph(doc, 'Severity groupings are descriptive labels for the ratings entered in the journal. They do not estimate PCOS severity.', 17, y + 119, 174, 8, 3.8)
}

function drawWeeklyPage(doc: jsPDF, data: PcosReportAnalytics, group: WeekCount[], index: number, totalGroups: number, topNames: string[]) {
  const y = sectionPage(doc, 'Weekly symptom frequency', totalGroups > 1 ? `Weeks ${index + 1}-${Math.min(index + group.length, data.weeks.length)} of ${data.weeks.length}. Stacked counts use the most frequent symptoms plus Other.` : 'Weekly totals are grouped by Monday-starting calendar weeks.')
  if (!group.length) { color(doc, 'setTextColor', palette.muted); doc.setFontSize(9); doc.text('No symptom occurrences were recorded by week.', 16, y + 8); return }
  const legend = [...topNames, ...(data.symptoms.length > topNames.length ? ['Other'] : [])]
  let lx = 17, ly = y + 4
  legend.forEach((name, i) => {
    color(doc, 'setTextColor', palette.muted); doc.setFontSize(6.6); const label = name.slice(0, 21); const itemWidth = doc.getTextWidth(label) + 11
    if (lx + itemWidth > 194) { ly += 5; lx = 17 }
    color(doc, 'setFillColor', chartColors[i % chartColors.length])
    doc.rect(lx, ly - 2.5, 3, 3, 'F'); doc.text(label, lx + 4, ly); lx += itemWidth
  })
  const chartX = 28, chartY = y + (ly > y + 4 ? 25 : 20), chartW = 158, chartH = 100, max = Math.max(1, ...group.map((week) => week.count)), slot = chartW / group.length, barW = Math.min(8, slot * 0.62)
  for (let tick = 0; tick <= 4; tick++) {
    const yy = chartY + chartH - chartH * tick / 4
    color(doc, 'setDrawColor', palette.line); doc.line(chartX, yy, chartX + chartW, yy)
    color(doc, 'setTextColor', palette.muted); doc.setFontSize(6.8); doc.text(String(Math.round(max * tick / 4)), chartX - 3, yy + 1, { align: 'right' })
  }
  group.forEach((week, wi) => {
    const bx = chartX + wi * slot + (slot - barW) / 2
    let used = 0
    legend.forEach((name, si) => {
      const count = name === 'Other' ? Math.max(0, week.count - topNames.reduce((sum, topName) => sum + (week.symptoms[topName] ?? 0), 0)) : week.symptoms[name] ?? 0
      const bh = chartH * count / max
      if (bh > 0) { color(doc, 'setFillColor', chartColors[si % chartColors.length]); doc.rect(bx, chartY + chartH - used - bh, barW, bh, 'F'); used += bh }
    })
    color(doc, 'setTextColor', palette.muted); doc.setFontSize(group.length > 8 ? 5.5 : 6.5); doc.text(week.start.slice(5), bx + barW / 2, chartY + chartH + 7, { align: 'center' })
    color(doc, 'setTextColor', palette.evergreen); doc.setFontSize(6.5); doc.text(String(week.count), bx + barW / 2, chartY + chartH - chartH * week.count / max - 2, { align: 'center' })
  })
  color(doc, 'setTextColor', palette.muted); doc.setFontSize(7.5); doc.text('Week beginning (YYYY-MM-DD)', chartX + chartW / 2, chartY + chartH + 14, { align: 'center' })
  let rowY = chartY + chartH + 27
  color(doc, 'setTextColor', palette.evergreen); doc.setFont('helvetica', 'bold'); doc.setFontSize(9); doc.text('Week totals', 17, rowY)
  rowY += 7
  for (const week of group) {
    color(doc, 'setTextColor', palette.ink); doc.setFont('helvetica', 'normal'); doc.setFontSize(8); doc.text(`${week.start}   ${week.count} occurrences`, 19, rowY); rowY += 6
  }
}

function tableHeader(doc: jsPDF, y: number) {
  color(doc, 'setFillColor', palette.evergreen); doc.roundedRect(15, y, 180, 8, 1.5, 1.5, 'F')
  color(doc, 'setTextColor', palette.white); doc.setFont('helvetica', 'bold'); doc.setFontSize(7); doc.text('DATE', 18, y + 5.3); doc.text('RECORDED SYMPTOMS / SEVERITY', 45, y + 5.3); doc.text('NOTES', 119, y + 5.3)
  return y + 8
}

function drawHistory(doc: jsPDF, data: PcosReportAnalytics) {
  let y = sectionPage(doc, 'Detailed symptom history', 'Date-wise symptom names, saved severity ratings, and notes.'); y = tableHeader(doc, y + 3)
  if (!data.entries.length) { color(doc, 'setTextColor', palette.muted); doc.setFontSize(8.5); doc.text('No journal entries were recorded in this period.', 18, y + 8); return }
  for (const entry of data.entries) {
    const symptoms = entry.symptoms.length ? entry.symptoms.map((item) => `${item.name}${Number.isInteger(item.severity) ? ` - ${item.severity}/5` : ' - severity not recorded'}${item.trend ? ` (${item.trend})` : ''}`).join('; ') : 'No symptoms selected'
    const cells = [entry.date, symptoms, cleanText(entry.notes)]
    const widths = [23, 68, 80]
    const chunks = cells.map((value, i) => doc.splitTextToSize(value, widths[i]) as string[])
    const maxChunks = Math.max(1, ...chunks.map((lines) => Math.ceil(lines.length / 5)))
    for (let chunk = 0; chunk < maxChunks; chunk++) {
      const rowLines = chunks.map((lines) => lines.slice(chunk * 5, chunk * 5 + 5)), lines = Math.max(1, ...rowLines.map((cell) => cell.length)), h = lines * 3.5 + 4
      if (y + h > 278) { doc.addPage(); initPage(doc); sectionTitle(doc, 'Detailed symptom history - continued', 'Entry rows continue in date order.', 31); y = tableHeader(doc, 43) }
      if ((chunk + 1) % 2) color(doc, 'setFillColor', palette.white); else color(doc, 'setFillColor', palette.pale)
      doc.rect(15, y, 180, h, 'F')
      color(doc, 'setTextColor', palette.ink); doc.setFont('helvetica', chunk === 0 ? 'bold' : 'normal'); doc.setFontSize(7)
      const rowValues = [chunk === 0 ? entry.date : `${entry.date} (continued)`, ...rowLines.slice(1)]
      doc.text(rowValues[0], 18, y + 5)
      for (let i = 0; i < rowLines[1].length; i++) doc.text(rowLines[1][i], 45, y + 5 + i * 3.5)
      for (let i = 0; i < rowLines[2].length; i++) doc.text(rowLines[2][i], 119, y + 5 + i * 3.5)
      y += h
    }
  }
}

function drawAppendix(doc: jsPDF, data: PcosReportAnalytics) {
  let y = sectionPage(doc, 'Raw data appendix', 'Complete saved PCOS journal values in the selected period; fields are reproduced as recorded.')
  if (!data.entries.length) { color(doc, 'setTextColor', palette.muted); doc.setFontSize(8.5); doc.text('No raw journal records are available for this period.', 16, y + 8); return }
  for (const entry of data.entries) {
    const fields: [string, string][] = [
      ['Record ID', cleanText(entry.id)], ['Date', cleanText(entry.date)], ['Started at', cleanText(entry.startedAt)],
      ['Symptoms', entry.symptoms?.length ? entry.symptoms.map((item) => `${item.name}; severity=${item.severity ?? 'not recorded'}; trend=${item.trend ?? 'not recorded'}`).join(' | ') : 'None recorded'],
      ['Notes', cleanText(entry.notes)], ['Mood', cleanText(entry.mood)], ['Energy', cleanText(entry.energy)],
      ['Sleep hours', entry.sleepHours == null ? 'Not recorded' : String(entry.sleepHours)], ['Exercise / movement', cleanText(entry.exercise)],
      ['Nutrition', cleanText(entry.nutrition)], ['Water glasses', entry.waterGlasses == null ? 'Not recorded' : String(entry.waterGlasses)], ['Medication / supplements', cleanText(entry.medication)],
    ]
    const textLines = fields.flatMap(([label, value]) => {
      const wrapped = doc.splitTextToSize(`${label}: ${value}`, 168) as string[]
      return wrapped.map((line) => ({ label, line }))
    })
    const boxHeight = Math.min(245, textLines.length * 4 + 15)
    if (y + Math.min(boxHeight, 225) > 278) { doc.addPage(); initPage(doc); sectionTitle(doc, 'Raw data appendix - continued', 'Complete saved record fields.', 31); y = 45 }
    color(doc, 'setFillColor', palette.pale); doc.roundedRect(15, y, 180, Math.min(boxHeight, 225), 2, 2, 'F')
    color(doc, 'setTextColor', palette.evergreen); doc.setFont('helvetica', 'bold'); doc.setFontSize(8.5); doc.text(`Journal record - ${entry.date}`, 19, y + 7)
    let cursor = y + 14
    color(doc, 'setTextColor', palette.ink); doc.setFont('helvetica', 'normal'); doc.setFontSize(7)
    for (const item of textLines) {
      if (cursor > 273) { doc.addPage(); initPage(doc); sectionTitle(doc, 'Raw data appendix - continued', `Continued record ${entry.date}.`, 31); cursor = 45; color(doc, 'setTextColor', palette.ink); doc.setFontSize(7) }
      doc.text(item.line, 19, cursor); cursor += 3.8
    }
    y = cursor + 7
  }
}

export function buildPcosAnalyticsPdf(input: ReportInput): { bytes: ArrayBuffer; analytics: PcosReportAnalytics } {
  const data = buildPcosReportAnalytics(input), doc = new jsPDF({ unit: 'mm', format: 'a4', compress: true })
  doc.setProperties({ title: 'Period Pal PCOS Symptom Analytics', subject: 'User-recorded PCOS journal analytics', creator: 'Period Pal' })
  initPage(doc)
  drawOverview(doc, data)
  drawDistribution(doc, data)
  drawDailyTrend(doc, data)
  drawSeverity(doc, data)
  const topNames = data.symptoms.slice(0, 4).map((item) => item.name), pageGroups: WeekCount[][] = []
  for (let i = 0; i < data.weeks.length; i += 12) pageGroups.push(data.weeks.slice(i, i + 12))
  if (!pageGroups.length) pageGroups.push([])
  pageGroups.forEach((weeks, index) => drawWeeklyPage(doc, data, weeks, index, pageGroups.length, topNames))
  drawHistory(doc, data)
  drawAppendix(doc, data)
  const pages = doc.getNumberOfPages()
  for (let page = 1; page <= pages; page++) { doc.setPage(page); addPageHeader(doc, 'PCOS report', page, pages) }
  return { bytes: doc.output('arraybuffer'), analytics: data }
}

export function downloadPcosAnalyticsPdf(input: ReportInput, filename = 'period-pal-pcos-symptom-analytics.pdf') {
  const { bytes } = buildPcosAnalyticsPdf(input)
  const blob = new Blob([bytes], { type: 'application/pdf' }), url = URL.createObjectURL(blob)
  const link = document.createElement('a'); link.href = url; link.download = filename; link.click()
  window.setTimeout(() => URL.revokeObjectURL(url), 1000)
}
