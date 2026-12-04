import { afterEach, describe, expect, it, vi } from 'vitest'
import { downloadFile, slugify } from './export'

afterEach(() => {
  vi.useRealTimers()
  vi.unstubAllGlobals()
  vi.restoreAllMocks()
})

describe('downloadFile', () => {
  it('starts the download before revoking the file URL', () => {
    vi.useFakeTimers()
    const link = { href: '', download: '', click: vi.fn() }
    vi.stubGlobal('document', { createElement: () => link })
    vi.spyOn(URL, 'createObjectURL').mockReturnValue('blob:test')
    const revoke = vi.spyOn(URL, 'revokeObjectURL').mockImplementation(() => {})

    downloadFile('plan.md', '# Plan', 'text/markdown')
    expect(link).toMatchObject({ href: 'blob:test', download: 'plan.md' })
    expect(link.click).toHaveBeenCalledOnce()
    expect(revoke).not.toHaveBeenCalled()

    vi.advanceTimersByTime(1000)
    expect(revoke).toHaveBeenCalledWith('blob:test')
  })
})

describe('slugify', () => {
  it('makes a safe file name and never returns an empty one', () => {
    expect(slugify('Travel: Present Perfect (A2)!')).toBe('travel-present-perfect-a2')
    expect(slugify('¿¡!!')).toBe('lesson')
  })
})
