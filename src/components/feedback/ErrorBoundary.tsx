import { Component, type ErrorInfo, type ReactNode } from 'react';
import { reportError } from '@/lib/reportError';
import { ErrorState } from './ErrorState';

interface Props {
  children: ReactNode;
  /** Custom fallback. Receives the error and a reset function. */
  fallback?: (props: { error: Error; reset: () => void }) => ReactNode;
  /** When any of these change, a tripped boundary resets automatically (e.g. route path, filters). */
  resetKeys?: unknown[];
  onReset?: () => void;
  /** Used in logs to identify which boundary caught the error. */
  name?: string;
}

interface State {
  error: Error | null;
}

const changed = (a: unknown[] = [], b: unknown[] = []) =>
  a.length !== b.length || a.some((item, i) => !Object.is(item, b[i]));

/**
 * Catches render/lifecycle errors in its subtree so one broken widget
 * cannot blank the whole app. Used at three levels: app root, page, widget.
 */
export class ErrorBoundary extends Component<Props, State> {
  state: State = { error: null };

  static getDerivedStateFromError(error: unknown): State {
    return { error: error instanceof Error ? error : new Error(String(error)) };
  }

  componentDidCatch(error: Error, info: ErrorInfo) {
    reportError(error, { boundary: this.props.name, componentStack: info.componentStack });
  }

  componentDidUpdate(prev: Props) {
    if (this.state.error && changed(prev.resetKeys, this.props.resetKeys)) this.reset();
  }

  reset = () => {
    this.props.onReset?.();
    this.setState({ error: null });
  };

  render() {
    const { error } = this.state;
    if (!error) return this.props.children;
    if (this.props.fallback) return this.props.fallback({ error, reset: this.reset });
    return (
      <ErrorState
        title="This section failed to load"
        message="An unexpected error occurred while displaying this section."
        onRetry={this.reset}
      />
    );
  }
}
