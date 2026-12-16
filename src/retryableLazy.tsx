import { lazy, type ComponentType, type LazyExoticComponent } from 'react'

/**
 * Like React.lazy, but recoverable. React.lazy remembers a failed download for good, so after one
 * network blip (or an old tab after a deploy) the same button keeps failing until the page is reloaded.
 * Calling retry() after a failure makes the next render download the chunk again; browsers do fetch a
 * failed dynamic import again when asked. retry() does nothing if the last attempt didn't fail.
 */
export function retryableLazy<P extends object>(load: () => Promise<ComponentType<P>>) {
  let failed = false
  let current: LazyExoticComponent<ComponentType<P>>
  const make = () => {
    failed = false
    current = lazy(() => load().then(
      (component) => ({ default: component }),
      (error: unknown) => { failed = true; throw error },
    ))
  }
  make()
  function Retryable(props: P) {
    const Current = current
    return <Current {...props} />
  }
  return Object.assign(Retryable, { retry: () => { if (failed) make() } })
}
