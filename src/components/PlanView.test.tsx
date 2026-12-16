import { renderToString } from 'react-dom/server'
import { describe, expect, it } from 'vitest'
import { generateTemplatePlan } from '../generator/templateGenerator'
import type { LessonPlan, LessonRequest } from '../schema'
import { planToMarkdown } from '../export'
import { PlanView, wholeMinutes } from './PlanView'

const request: LessonRequest = {
  topic: 'food', targetLanguage: 'countable and uncountable nouns', level: 'A2', ageGroup: 'teens',
  focus: 'grammar', framework: 'TTT', durationMinutes: 45, classSize: 20, learnerL1: 'Arabic', notes: '',
}
const plan: LessonPlan = {
  ...generateTemplatePlan(request), id: 'x', createdAt: '2026-01-01', updatedAt: '2026-01-01', source: 'template', request, tags: [],
}

describe('PlanView', () => {
  it('renders every stage and the timing total', () => {
    const html = renderToString(<PlanView plan={plan} saved={false} onChange={() => {}} onSave={() => {}} />)
    for (const s of plan.stages) expect(html).toContain(s.aim)
    expect(html).toContain('45<!-- --> / <!-- -->45<!-- --> min')
  })
})

describe('wholeMinutes', () => {
  it('keeps whole numbers', () => {
    expect(wholeMinutes('12')).toBe(12)
  })
  it('rounds decimals, so a saved plan still matches the schema', () => {
    expect(wholeMinutes('2.5')).toBe(3)
    expect(wholeMinutes('7.2')).toBe(7)
  })
  it('turns an empty, negative or invalid value into 0', () => {
    expect(wholeMinutes('')).toBe(0)
    expect(wholeMinutes('-3')).toBe(0)
    expect(wholeMinutes('abc')).toBe(0)
  })
})

describe('planToMarkdown', () => {
  it('includes the key sections', () => {
    const md = planToMarkdown(plan)
    expect(md).toMatch(/^# /)
    expect(md).toContain('## Procedure')
    expect(md).toContain('## Anticipated problems & solutions')
  })
})
