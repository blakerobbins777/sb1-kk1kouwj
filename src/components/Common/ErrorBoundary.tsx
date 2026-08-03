import { Component, ReactNode } from 'react';
import { RefreshCw } from 'lucide-react';

interface Props {
  children: ReactNode;
}

interface State {
  hasError: boolean;
}

export class ErrorBoundary extends Component<Props, State> {
  state: State = { hasError: false };

  static getDerivedStateFromError(): State {
    return { hasError: true };
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-dvh bg-bg-base flex items-center justify-center p-6">
          <div className="text-center max-w-sm">
            <div
              className="w-14 h-14 rounded-full flex items-center justify-center mx-auto mb-5"
              style={{
                background: 'rgba(255,59,59,0.08)',
                border: '1px solid rgba(255,59,59,0.3)',
              }}
            >
              <RefreshCw size={22} style={{ color: '#FF3B3B' }} />
            </div>
            <h2 className="text-lg font-display font-bold text-text-primary mb-2">
              Something went wrong
            </h2>
            <p className="text-sm font-mono text-text-muted mb-6">
              An unexpected error occurred. Refreshing the page should resolve the issue.
            </p>
            <button
              onClick={() => window.location.reload()}
              className="px-5 py-2.5 rounded-xl text-sm font-display font-bold transition-all"
              style={{
                background: 'linear-gradient(135deg, #00C8FF, #39FF14)',
                color: '#000',
                boxShadow: '0 0 16px rgba(0,200,255,0.3)',
              }}
            >
              Reload Page
            </button>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}
