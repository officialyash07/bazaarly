import { Component, type ErrorInfo, type ReactNode } from 'react';
import { Button } from './Button';

interface Props {
  children: ReactNode;
}

interface State {
  hasError: boolean;
  message: string;
}

export class ErrorBoundary extends Component<Props, State> {
  state: State = { hasError: false, message: '' };

  static getDerivedStateFromError(error: Error): State {
    return { hasError: true, message: error.message || 'Unexpected UI error' };
  }

  componentDidCatch(error: Error, info: ErrorInfo) {
    console.error('Bazaarly ErrorBoundary caught:', error, info);
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="mx-auto my-20 max-w-lg rounded-[2px] border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-8 text-center">
          <p className="font-mono-code text-xs uppercase tracking-widest text-[var(--accent-primary)]">
            Something went wrong
          </p>
          <h2 className="mt-2 font-serif-display text-3xl text-[var(--text-primary)]">
            We encountered an unexpected issue
          </h2>
          <p className="mt-3 text-sm text-[var(--text-secondary)]">
            {this.state.message}
          </p>
          <div className="mt-6 flex justify-center gap-3">
            <Button
              variant="primary"
              onClick={() => {
                this.setState({ hasError: false, message: '' });
                window.location.href = '/';
              }}
            >
              Return Home
            </Button>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}
