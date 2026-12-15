import { Component, type ReactNode } from 'react';
import { AlertTriangle, RotateCcw } from 'lucide-react';
import { Button } from '../ui/Button';

interface ErrorBoundaryProps {
  children: ReactNode;
  /** When this changes, a caught error clears (navigation retries). */
  resetKey?: string;
}

interface ErrorBoundaryState {
  error: Error | null;
}

/**
 * Last-resort guard around page content. The scheduler fails fast on
 * invariant violations (by design — bugs should be loud in development),
 * so without a boundary a single bad schedule would blank the app.
 * Reloading re-reads persisted state, which is validated on load.
 */
export class ErrorBoundary extends Component<ErrorBoundaryProps, ErrorBoundaryState> {
  state: ErrorBoundaryState = { error: null };

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    return { error };
  }

  componentDidCatch(error: Error): void {
    console.error('Lexora render error:', error);
  }

  componentDidUpdate(prevProps: ErrorBoundaryProps): void {
    if (this.state.error && prevProps.resetKey !== this.props.resetKey) {
      this.setState({ error: null });
    }
  }

  private handleRetry = (): void => {
    this.setState({ error: null });
  };

  private handleReload = (): void => {
    window.location.reload();
  };

  render(): ReactNode {
    if (!this.state.error) return this.props.children;
    return (
      <section
        role="alert"
        className="mx-auto max-w-md rounded-2xl border border-lexora-error/30 bg-surface p-6 text-center shadow-sm"
      >
        <AlertTriangle aria-hidden="true" className="mx-auto size-8 text-lexora-error" />
        <h2 className="mt-3 text-lg font-extrabold text-ink-primary">Something went wrong</h2>
        <p className="mt-2 text-sm leading-relaxed text-ink-secondary">
          A part of Lexora hit an unexpected error. Your saved words are still in this
          browser — try again, or reload if the problem persists.
        </p>
        <div className="mt-5 flex flex-wrap justify-center gap-3">
          <Button variant="primary" onClick={this.handleRetry}>
            Try again
          </Button>
          <Button variant="secondary" icon={RotateCcw} onClick={this.handleReload}>
            Reload Lexora
          </Button>
        </div>
      </section>
    );
  }
}
