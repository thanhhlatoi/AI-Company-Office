import { Component, type ErrorInfo, type ReactNode } from 'react'

interface Props {
  children: ReactNode
  fallback?: ReactNode
  onReset?: () => void
  label?: string
  resetKey?: unknown
}

interface State { failed: boolean; resetKey: unknown }

/** Chặn lỗi render/lifecycle trong một vùng để phần còn lại của ứng dụng vẫn dùng được. */
export class ErrorBoundary extends Component<Props, State> {
  state: State = { failed: false, resetKey: this.props.resetKey }

  static getDerivedStateFromError(): Partial<State> { return { failed: true } }

  static getDerivedStateFromProps(props: Props, state: State): Partial<State> | null {
    return state.resetKey !== props.resetKey ? { failed: false, resetKey: props.resetKey } : null
  }

  componentDidCatch(error: Error, info: ErrorInfo) {
    console.error('[UI]', this.props.label ?? 'Không rõ vùng', error, info.componentStack)
  }

  private reset = () => {
    this.setState({ failed: false, resetKey: this.props.resetKey })
    this.props.onReset?.()
  }

  render() {
    if (!this.state.failed) return this.props.children
    if (this.props.fallback) return this.props.fallback
    return (
      <div role="alert" className="flex min-h-28 flex-col items-center justify-center gap-3 bg-red-50 p-4 text-center text-sm text-red-900">
        <span>Vùng này gặp lỗi và không thể hiển thị.</span>
        <button onClick={this.reset} className="rounded bg-red-700 px-3 py-1.5 font-medium text-white hover:bg-red-800">Thử lại</button>
      </div>
    )
  }
}
