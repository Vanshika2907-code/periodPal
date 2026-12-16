import { addDays, addMonths, differenceInCalendarDays, endOfMonth, format, getDay, parseISO, startOfMonth, subMonths } from 'date-fns'
import { useMemo, useState } from 'react'
import { CalendarDays, ChevronDown, ShieldCheck, Sparkles } from 'lucide-react'
import type { Cycle } from './types'
import './HistorySetup.css'

type PeriodMarker = 'start' | 'end'

function getPeriodRanges(markers: Record<string, PeriodMarker>) {
  const starts = Object.entries(markers)
    .filter(([, marker]) => marker === 'start')
    .map(([date]) => date)
    .sort((a, b) => a.localeCompare(b))

  return starts.map((startDate, index) => {
    const nextStart = starts[index + 1]
    const endDate = Object.entries(markers)
      .filter(([date, marker]) => marker === 'end' && date >= startDate && (!nextStart || date < nextStart))
      .map(([date]) => date)
      .sort((a, b) => a.localeCompare(b))[0]

    return { startDate, endDate: endDate ?? startDate }
  })
}

function buildCyclesFromMarkers(markers: Record<string, PeriodMarker>): Cycle[] {
  const ranges = getPeriodRanges(markers)

  return ranges.map(({ startDate, endDate }, index) => {
    const savedEndDate = endDate === startDate
      ? format(addDays(parseISO(startDate), 5), 'yyyy-MM-dd')
      : endDate
    return {
      id: `history-${Date.now()}-${index}`,
      startDate,
      endDate: savedEndDate,
      flow: 'Medium',
      pain: 0,
      symptoms: [],
      mood: 'Okay',
      energy: 'Steady',
    }
  })
}

export default function HistorySetup({ onSave, onSkip, onDemo }: { onSave: (name: string, diet: string, weight: string, height: string, age: string, healthConditions: string, cycles: Cycle[]) => void; onSkip: () => void; onDemo: () => void }) {
  const [name, setName] = useState('')
  const [diet, setDiet] = useState('Vegetarian')
  const [weight, setWeight] = useState('')
  const [height, setHeight] = useState('')
  const [age, setAge] = useState('')
  const [healthConditions, setHealthConditions] = useState('')
  const [monthCursor, setMonthCursor] = useState(new Date())
  const [selectedDate, setSelectedDate] = useState<string | null>(null)
  const [markers, setMarkers] = useState<Record<string, PeriodMarker>>({})
  const [error, setError] = useState('')

  const monthStart = startOfMonth(monthCursor)
  const monthEnd = endOfMonth(monthCursor)
  const dayOffset = (getDay(monthStart) + 6) % 7
  const daysInMonth = Array.from({ length: dayOffset + monthEnd.getDate() }, (_, index) => {
    const dayNumber = index - dayOffset + 1
    return dayNumber > 0 ? new Date(monthCursor.getFullYear(), monthCursor.getMonth(), dayNumber) : null
  })

  const estimatedDates = useMemo(() => {
    const starts = Object.entries(markers)
      .filter(([, marker]) => marker === 'start')
      .map(([date]) => date)
      .sort((a, b) => a.localeCompare(b))

    if (!starts.length) {
      return { nextPeriod: null, ovulation: null, fertility: new Set<string>() }
    }

    const cycleLengths = starts.slice(1).map((start, index) => differenceInCalendarDays(parseISO(start), parseISO(starts[index])))
    const averageCycle = cycleLengths.length
      ? Math.round(cycleLengths.reduce((total, length) => total + length, 0) / cycleLengths.length)
      : 28
    const lastStart = starts.at(-1)!
    const nextPeriod = format(addDays(parseISO(lastStart), averageCycle), 'yyyy-MM-dd')
    const ovulation = format(addDays(parseISO(nextPeriod), -14), 'yyyy-MM-dd')
    const fertility = new Set<string>()
    const ovulationDate = parseISO(ovulation)
    for (let offset = -2; offset <= 2; offset += 1) {
      fertility.add(format(addDays(ovulationDate, offset), 'yyyy-MM-dd'))
    }

    return { nextPeriod, ovulation, fertility }
  }, [markers])

  function save(event: React.FormEvent) {
    event.preventDefault()
    const cycles = buildCyclesFromMarkers(markers)
    if (!cycles.length) {
      setError('Choose at least one period start date on the calendar, or come back later.')
      return
    }
    onSave(name.trim() || 'Friend', diet, weight.trim(), height.trim(), age.trim(), healthConditions.trim(), cycles)
  }

  function setMarker(date: string, marker: PeriodMarker | null) {
    setMarkers((current) => {
      const next = { ...current }
      if (marker) next[date] = marker
      else delete next[date]
      return next
    })
    setError('')
  }

  return (
    <div className="history-setup-backdrop">
      <section className="history-setup" aria-labelledby="setup-title">
        <div className="setup-brand">
          <span>✿</span>
          <strong>period pal<span>.</span></strong>
          <small>YOUR CYCLE, UNDERSTOOD</small>
        </div>

        <div className="setup-intro">
          <span className="setup-kicker"><Sparkles size={14} /> YOUR PERSONAL STARTING POINT</span>
          <h1 id="setup-title">Let’s get to know<br />your cycle.</h1>
          <p>Share your health details and tap the dates that matter most so we can predict your rhythm with more context.</p>
        </div>

        <form onSubmit={save}>
          <div className="setup-profile">
            <label>
              Your name
              <input value={name} onChange={(event) => setName(event.target.value)} placeholder="What should we call you?" />
            </label>

            <label>
              Food preference
              <span className="setup-select-wrap">
                <select value={diet} onChange={(event) => setDiet(event.target.value)}>
                  <option>Vegetarian</option>
                  <option>Vegan</option>
                  <option>Eggetarian</option>
                  <option>Non-vegetarian</option>
                </select>
                <ChevronDown size={14} />
              </span>
            </label>

            <label>
              Body weight
              <input value={weight} onChange={(event) => setWeight(event.target.value)} placeholder="e.g. 58 kg" />
            </label>

            <label>
              Height
              <input value={height} onChange={(event) => setHeight(event.target.value)} placeholder="e.g. 165 cm" />
            </label>

            <label>
              Age
              <input value={age} onChange={(event) => setAge(event.target.value)} placeholder="e.g. 22" />
            </label>

            <label>
              Health conditions
              <input value={healthConditions} onChange={(event) => setHealthConditions(event.target.value)} placeholder="e.g. PCOS, anemia" />
            </label>
          </div>

          <div className="setup-period-heading">
            <div>
              <strong>Recent periods</strong>
              <small>Tap a date to note when your period started or ended.</small>
            </div>
            <span>CALENDAR VIEW</span>
          </div>

          <div className="setup-calendar-card">
            <div className="calendar-toolbar">
              <button type="button" className="calendar-nav" onClick={() => setMonthCursor((current) => subMonths(current, 1))}>‹</button>
              <strong>{format(monthCursor, 'MMMM yyyy')}</strong>
              <button type="button" className="calendar-nav" onClick={() => setMonthCursor((current) => addMonths(current, 1))}>›</button>
            </div>

            <div className="calendar-grid week-row">
              {['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'].map((day) => (
                <span key={day}>{day}</span>
              ))}
            </div>

            <div className="calendar-grid dates-grid">
              {daysInMonth.map((dateValue, index) => {
                if (!dateValue) return <span key={`empty-${index}`} className="calendar-day empty-day" />

                const dateKey = format(dateValue, 'yyyy-MM-dd')
                const marker = markers[dateKey]
                const isPeriod = getPeriodRanges(markers).some(({ startDate, endDate }) => dateKey >= startDate && dateKey <= endDate)
                const isOvulation = estimatedDates.ovulation === dateKey
                const isFertility = estimatedDates.fertility.has(dateKey) && !isOvulation
                const isEstimated = estimatedDates.nextPeriod === dateKey

                return (
                  <button
                    type="button"
                    key={dateKey}
                    className={['calendar-day', isPeriod ? 'is-period' : '', isOvulation ? 'is-ovulation' : '', isFertility ? 'is-fertility' : '', isEstimated ? 'is-estimated' : ''].filter(Boolean).join(' ')}
                    onClick={() => setSelectedDate(dateKey)}
                    aria-label={format(dateValue, 'MMMM d, yyyy')}
                  >
                    <span>{dateValue.getDate()}</span>
                    {marker && <i className={`marker-${marker}`} />}
                  </button>
                )
              })}
            </div>

            {selectedDate && (
              <div className="calendar-action-popover">
                <p>{format(parseISO(selectedDate), 'MMM d, yyyy')}</p>
                <div className="calendar-actions">
                  <button type="button" className="action-pill" onClick={() => { setMarker(selectedDate, 'start'); setSelectedDate(null) }}>
                    Period started
                  </button>
                  <button type="button" className="action-pill" onClick={() => { setMarker(selectedDate, 'end'); setSelectedDate(null) }}>
                    Period ended
                  </button>
                  <button type="button" className="action-pill quiet" onClick={() => { setMarker(selectedDate, null); setSelectedDate(null) }}>
                    Clear
                  </button>
                </div>
              </div>
            )}
          </div>

          {estimatedDates.ovulation && (
            <div className="ovulation-prediction">
              <span><i className="legend-ovulation" /> Estimated ovulation: <strong>{format(parseISO(estimatedDates.ovulation), 'MMMM d')}</strong></span>
              <button type="button" onClick={() => setMonthCursor(startOfMonth(parseISO(estimatedDates.ovulation!)))}>View date</button>
            </div>
          )}

          {error && <p className="setup-error" role="alert">{error}</p>}

          <div className="legend-row">
            <span><i className="legend-period" />Period</span>
            <span><i className="legend-ovulation" />Ovulation</span>
            <span><i className="legend-fertility" />Fertile window</span>
            <span><i className="legend-estimated" />Estimated next period</span>
          </div>

          <div className="setup-actions">
            <button type="submit" className="button-primary"><CalendarDays size={16} /> Build my cycle picture</button>
            <button type="button" className="button-ghost" onClick={onDemo}><Sparkles size={15} /> Explore with sample data</button>
          </div>
        </form>

        <div className="setup-bottom">
          <button type="button" className="setup-skip" onClick={onSkip}>I’ll add this later</button>
          <span><ShieldCheck size={14} /> Saved only in this browser</span>
        </div>
      </section>
    </div>
  )
}
