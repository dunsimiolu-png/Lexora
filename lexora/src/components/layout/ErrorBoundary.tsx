import { Component, type ReactNode } from 'react';
import { AlertTriangle, RotateCcw } from 'lucide-react';
import { Button } from '../ui/Button';

interface ErrorBoundaryProps {
  children: ReactNode;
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
          browser — reloading will usually fix the display.
        </p>
        <p className="mt-3 font-mono text-xs break-all text-ink-muted">{this.state.error.message}</p>
        <div className="mt-5 flex justify-center">
          <Button variant="primary" icon={RotateCcw} onClick={this.handleReload}>
            Reload Lexora
          </Button>
        </div>
      </section>
    );
  }
}
