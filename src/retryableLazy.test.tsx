import { Suspense } from 'react'
import { prerenderToNodeStream } from 'react-dom/static'
import { describe, expect, it } from 'vitest'
import { retryableLazy } from './retryableLazy'

/** Renders to HTML, waiting for lazy components; errors inside Suspense come back as the fallback. */
async function render(node: React.ReactNode): Promise<string> {
  const { prelude } = await prerenderToNodeStream(<Suspense fallback={<p>fallback</p>}>{node}</Suspense>, { onError: () => {} })
  let html = ''
  for await (const chunk of prelude) html += chunk
  return html
}

describe('retryableLazy', () => {
  it('downloads again after retry() once a download has failed', async () => {
    let calls = 0
    const Hello = retryableLazy(async () => {
      calls++
      if (calls === 1) throw new Error('offline')
      return ({ name }: { name: string }) => <p>Hello {name}</p>
    })
    expect(await render(<Hello name="class" />)).toContain('fallback')
    Hello.retry()
    expect(await render(<Hello name="class" />)).toContain('Hello <!-- -->class')
    expect(calls).toBe(2)
  })

  it('keeps a loaded component instead of downloading it again', async () => {
    let calls = 0
    const Hi = retryableLazy(async () => { calls++; return () => <p>Hi</p> })
    expect(await render(<Hi />)).toContain('Hi')
    Hi.retry()
    expect(await render(<Hi />)).toContain('Hi')
    expect(calls).toBe(1)
  })
})
