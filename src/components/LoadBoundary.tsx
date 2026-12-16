import { Component, type ReactNode } from 'react'
import { ErrorNote } from './ErrorNote'

/**
 * Wraps parts of the app that are downloaded on demand (classroom mode, handouts). If the download
 * fails (offline, or an old tab after the site was updated), this shows a note instead of letting
 * React unmount the whole app and lose the plan on screen.
 */
export class LoadBoundary extends Component<{ children: ReactNode; onDismiss: () => void }, { failed: boolean }> {
  state = { failed: false }

  static getDerivedStateFromError(): { failed: boolean } {
    return { failed: true }
  }

  componentDidCatch(error: unknown) {
    console.error('A part of the planner failed to load', error)
  }

  render() {
    if (!this.state.failed) return this.props.children
    return (
      <div className="no-print">
        <ErrorNote
          title="That part of the planner didn't load"
          message="Check your internet connection, then dismiss this note and try again. If the site was just updated, save your lesson, then reload the page."
          hint={null}
          onDismiss={() => { this.props.onDismiss(); this.setState({ failed: false }) }}
        />
      </div>
    )
  }
}
