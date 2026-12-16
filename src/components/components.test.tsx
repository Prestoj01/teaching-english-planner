import { renderToString } from 'react-dom/server'
import { describe, expect, it } from 'vitest'
import { generateTemplatePlan } from '../generator/templateGenerator'
import type { LessonPlan, LessonRequest } from '../schema'
import { About } from './About'
import { formatClock, stageProgress } from './ClassroomMode'
import { DEFAULT_REQUEST, validateRequest } from './LessonForm'
import { Library } from './Library'
import { LoadBoundary } from './LoadBoundary'
import { Settings } from './Settings'
import { MiniTimeline, studentShare, Timeline } from './Timeline'

const base: LessonRequest = {
  topic: 'Travel', targetLanguage: 'present perfect', level: 'A2', ageGroup: 'adults',
  focus: 'grammar', framework: 'PPP', durationMinutes: 60, classSize: 12, learnerL1: 'Spanish', notes: '',
}
const make = (over: Partial<LessonRequest>, tags: string[] = [], id = 'a'): LessonPlan => {
  const request = { ...base, ...over }
  return { ...generateTemplatePlan(request), id, createdAt: '2026-11-01', updatedAt: '2026-11-01', source: 'template', request, tags }
}
const noop = () => {}
const saveOk = () => true

describe('timeline maths', () => {
  const stages = make({}).stages
  it('reports the share of time students are working', () => {
    const studentMin = stages.filter((s) => s.interaction !== 'T-Ss' && s.interaction !== 'T-S').reduce((a, s) => a + s.minutes, 0)
    expect(studentShare(stages)).toBe(Math.round((studentMin / 60) * 100))
  })
  it('handles an empty lesson without dividing by zero', () => {
    expect(studentShare([])).toBe(0)
  })
  it('renders one block per stage with a screen-reader description', () => {
    const html = renderToString(<Timeline stages={stages} />).replaceAll('<!-- -->', '')
    expect(html.match(/class="seg /g)).toHaveLength(stages.length)
    expect(html).toContain(`${stages[0].minutes} minutes`)
    expect(renderToString(<MiniTimeline stages={stages} />).match(/<span/g)).toHaveLength(stages.length)
  })
})

describe('classroom clock', () => {
  it('formats remaining and overtime', () => {
    expect(formatClock(540)).toBe('9:00')
    expect(formatClock(65.4)).toBe('1:05')
    expect(formatClock(-30)).toBe('−0:30')
  })
  it('measures progress through a stage, clamped to 0–1', () => {
    expect(stageProgress(600, 600)).toBe(0)
    expect(stageProgress(150, 600)).toBe(0.75)
    expect(stageProgress(-30, 600)).toBe(1)
  })
  it('treats a 0-minute stage as finished instead of returning NaN', () => {
    expect(stageProgress(0, 0)).toBe(1)
  })
})

describe('Library', () => {
  const plans = [make({}, ['Class 3B'], 'a'), make({ level: 'B1', focus: 'speaking', topic: 'Food' }, [], 'b')]
  const html = renderToString(<Library plans={plans} onOpen={noop} onDelete={noop} onDuplicate={noop} onImport={noop} />)
  it('shows each lesson as a card', () => {
    expect(html.match(/class="lesson-card/g)).toHaveLength(2)
  })
  it('offers filters only for values that exist', () => {
    expect(html).toContain('># <!-- -->Class 3B</button>')
    expect(html).toMatch(/aria-pressed="false"[^>]*>B1</)
    expect(html).not.toMatch(/>C2</)
  })
  it('labels the search box for screen readers', () => {
    expect(html).toContain('aria-label="Search your lessons"')
  })
  it('explains an empty search and offers a way back to every lesson', () => {
    const none = renderToString(<Library plans={plans} initialQuery="zebra" onOpen={noop} onDelete={noop} onDuplicate={noop} onImport={noop} />)
      .replaceAll('<!-- -->', '')
    expect(none).toContain('No lessons match &quot;zebra&quot;.')
    expect(none).toContain('Clear search and filters')
    expect(none).not.toContain('class="lesson-card')
  })
  it('shows the empty state with no lessons', () => {
    expect(renderToString(<Library plans={[]} onOpen={noop} onDelete={noop} onDuplicate={noop} onImport={noop} />)).toContain('Nothing saved yet')
  })
})

describe('Settings and About', () => {
  it('Settings shows whether AI is on', () => {
    expect(renderToString(<Settings settings={{ apiKey: '', model: 'claude-opus-5-5' }} onSave={saveOk} />)).toContain('AI is off')
    expect(renderToString(<Settings settings={{ apiKey: 'sk-ant-x', model: 'claude-opus-5-5' }} onSave={saveOk} />)).toContain('AI is on')
  })
  it('About lists all five frameworks', () => {
    const html = renderToString(<About />)
    for (const f of ['PPP', 'TTT', 'TBL', 'ESA', 'PDP']) expect(html).toContain(`>${f}<`)
  })
})

describe('lesson form validation', () => {
  const errorFor = (over: Partial<LessonRequest>) => {
    const r = validateRequest({ ...DEFAULT_REQUEST, ...over })
    return r.ok ? '' : r.error
  }
  it('accepts the default request and trims the topic', () => {
    const r = validateRequest({ ...DEFAULT_REQUEST, topic: '  Food  ' })
    expect(r.ok && r.request.topic).toBe('Food')
  })
  it('treats a topic of only spaces as missing', () => {
    expect(errorFor({ topic: '   ' })).toBe('Give the lesson a topic')
  })
  it('says which field to fix', () => {
    const r = validateRequest({ ...DEFAULT_REQUEST, classSize: 0 })
    expect(!r.ok && r.field).toBe('classSize')
    const t = validateRequest({ ...DEFAULT_REQUEST, topic: ' ' })
    expect(!t.ok && t.field).toBe('topic')
  })
  it('names the field and range in number errors', () => {
    expect(errorFor({ durationMinutes: 0 })).toBe('Lessons must be at least 15 minutes long')
    expect(errorFor({ durationMinutes: 500 })).toBe('Lessons can be at most 180 minutes long')
    expect(errorFor({ classSize: 0 })).toBe('Class size must be at least 1')
    expect(errorFor({ classSize: 2.5 })).toBe('Class size must be a whole number')
    expect(errorFor({ classSize: Number.NaN })).toBe('Enter how many students are in the class')
  })
})

describe('LoadBoundary', () => {
  it('renders its children when nothing has failed', () => {
    expect(renderToString(<LoadBoundary onDismiss={noop}><p>ok</p></LoadBoundary>)).toBe('<p>ok</p>')
  })
  it('switches to the failure note when a child throws', () => {
    expect(LoadBoundary.getDerivedStateFromError()).toEqual({ failed: true })
  })
})
