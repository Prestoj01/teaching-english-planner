import { afterEach, describe, expect, it, vi } from 'vitest'
import { loadSettings, savePlans, saveSettings } from './storage'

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
