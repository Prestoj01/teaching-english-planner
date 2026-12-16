import { afterEach, describe, expect, it, vi } from 'vitest'
import { IMPORT_TOO_LARGE, MAX_IMPORT_BYTES, UNREADABLE_KEY, loadPlans, loadSettings, parseImport, savePlans, saveSettings, splitImport } from './storage'
import type { LessonPlan, LessonRequest } from './schema'
import { generateTemplatePlan } from './generator/templateGenerator'

function fakeStorage(setItem: (k: string, v: string) => void = () => {}) {
  const data = new Map<string, string>()
  return {
    getItem: (k: string) => data.get(k) ?? null,
    setItem: (k: string, v: string) => { setItem(k, v); data.set(k, v) },
    removeItem: (k: string) => data.delete(k),
  }
}

afterEach(() => vi.unstubAllGlobals())

describe('saving to localStorage', () => {
  it('reports success when the browser stores the data', () => {
    vi.stubGlobal('localStorage', fakeStorage())
    expect(savePlans([])).toBe(true)
    expect(saveSettings({ apiKey: '', model: 'claude-opus-5-5' })).toBe(true)
    expect(loadSettings().model).toBe('claude-opus-5-5')
  })
  it('returns false instead of throwing when storage is full or blocked', () => {
    vi.stubGlobal('localStorage', fakeStorage(() => { throw new DOMException('full', 'QuotaExceededError') }))
    expect(savePlans([])).toBe(false)
    expect(saveSettings({ apiKey: '', model: 'claude-opus-5-5' })).toBe(false)
  })
})

describe('loadPlans', () => {
  const request: LessonRequest = {
    topic: 'food', targetLanguage: 'some and any', level: 'A2', ageGroup: 'adults',
    focus: 'grammar', framework: 'PPP', durationMinutes: 45, classSize: 10, learnerL1: '', notes: '',
  }
  const good = (id: string): LessonPlan => ({
    ...generateTemplatePlan(request), id, createdAt: '2026-12-01', updatedAt: '2026-12-01', source: 'template', request, tags: [],
  })
  const withPlans = (value: string) => {
    const s = fakeStorage()
    s.setItem('esl-planner:plans:v1', value)
    vi.stubGlobal('localStorage', s)
    return s
  }

  it('loads every valid lesson', () => {
    withPlans(JSON.stringify([good('a'), good('b')]))
    expect(loadPlans().map((p) => p.id)).toEqual(['a', 'b'])
  })
  it('keeps the readable lessons when one is damaged, and sets the damaged one aside', () => {
    const broken = { ...good('b'), stages: [{ ...good('b').stages[0], minutes: 2.5 }] }
    const s = withPlans(JSON.stringify([good('a'), broken, good('c')]))
    expect(loadPlans().map((p) => p.id)).toEqual(['a', 'c'])
    const aside = JSON.parse(s.getItem(UNREADABLE_KEY) ?? '[]')
    expect(aside.map((p: LessonPlan) => p.id)).toEqual(['b'])
    loadPlans()
    expect(JSON.parse(s.getItem(UNREADABLE_KEY) ?? '[]')).toHaveLength(1)
  })
  it('sets aside data that is not JSON at all', () => {
    const s = withPlans('{oops')
    expect(loadPlans()).toEqual([])
    expect(JSON.parse(s.getItem(UNREADABLE_KEY) ?? '[]')).toEqual(['{oops'])
  })
  it('returns an empty list when nothing is saved', () => {
    vi.stubGlobal('localStorage', fakeStorage())
    expect(loadPlans()).toEqual([])
  })
})

describe('loadSettings', () => {
  const withSaved = (value: string) => {
    const s = fakeStorage()
    s.setItem('esl-planner:settings:v1', value)
    vi.stubGlobal('localStorage', s)
  }
  it('keeps a valid saved key and model', () => {
    withSaved(JSON.stringify({ apiKey: 'sk-ant-x', model: 'claude-haiku-5-5' }))
    expect(loadSettings()).toEqual({ apiKey: 'sk-ant-x', model: 'claude-haiku-5-5' })
  })
  it('falls back to the default model when the saved one is no longer offered', () => {
    withSaved(JSON.stringify({ apiKey: 'sk-ant-x', model: 'claude-retired-1' }))
    expect(loadSettings()).toEqual({ apiKey: 'sk-ant-x', model: 'claude-opus-5-5' })
  })
  it('ignores malformed values', () => {
    withSaved('null')
    expect(loadSettings()).toEqual({ apiKey: '', model: 'claude-opus-5-5' })
    withSaved(JSON.stringify({ apiKey: 42 }))
    expect(loadSettings().apiKey).toBe('')
    withSaved('{not json')
    expect(loadSettings().model).toBe('claude-opus-5-5')
  })
})

describe('parseImport', () => {
  it('rejects text that is not JSON or not lesson plans', () => {
    expect(() => parseImport('{not json')).toThrow('not valid JSON')
    expect(() => parseImport('[{"hello":1}]')).toThrow('does not contain lesson plans')
  })
  it('refuses a file over the size limit before parsing it', () => {
    expect(() => parseImport(' '.repeat(MAX_IMPORT_BYTES + 1))).toThrow(IMPORT_TOO_LARGE)
  })
  it('accepts an empty backup', () => {
    expect(parseImport('[]')).toEqual([])
  })
})

describe('splitImport', () => {
  const plan = (id: string) => ({ id }) as LessonPlan
  it('separates new lessons from ones already in the library', () => {
    const { fresh, overlapping } = splitImport([plan('a'), plan('b')], [plan('b'), plan('c')])
    expect(fresh.map((p) => p.id)).toEqual(['c'])
    expect(overlapping.map((p) => p.id)).toEqual(['b'])
  })
  it('treats everything as new in an empty library', () => {
    expect(splitImport([], [plan('a')]).overlapping).toEqual([])
  })
})
