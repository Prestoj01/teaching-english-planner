import { afterEach, describe, expect, it, vi } from 'vitest'
import { IMPORT_TOO_LARGE, MAX_IMPORT_BYTES, loadSettings, parseImport, savePlans, saveSettings, splitImport } from './storage'
import type { LessonPlan } from './schema'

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
