import { Component } from 'react'
import type { ErrorInfo, ReactNode } from 'react'

type Props = { children: ReactNode }
type State = { message: string }

/**
 * Without this a single render error leaves the child staring at a blank white page. The data is
 * never touched here — the fallback only explains what happened and offers a reload.
 */
export class ErrorBoundary extends Component<Props, State> {
  state: State = { message: '' }

  static getDerivedStateFromError(error: unknown): State {
    return { message: error instanceof Error ? error.message : String(error) }
  }

  componentDidCatch(error: Error, info: ErrorInfo) {
    console.error('LingoCat error:', error, info.componentStack)
  }

  render() {
    if (!this.state.message) return this.props.children
    return (
      <div className="crash-screen" role="alert">
        <div>🙀</div>
        <h1>Mruczek się potknął</h1>
        <p>Coś w aplikacji przestało działać, ale Twoje fiszki i nagrody są bezpieczne — nic nie zostało skasowane.</p>
        <button onClick={() => location.reload()}>Odśwież i wróć do gry</button>
        <details>
          <summary>Szczegóły techniczne</summary>
          <code>{this.state.message}</code>
        </details>
      </div>
    )
  }
}
