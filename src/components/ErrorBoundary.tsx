import React from 'react';

interface State {
  hasError: boolean;
  message: string;
}

export class ErrorBoundary extends React.Component<
  { children: React.ReactNode },
  State
> {
  constructor(props: { children: React.ReactNode }) {
    super(props);
    this.state = { hasError: false, message: '' };
  }

  static getDerivedStateFromError(error: Error): State {
    return { hasError: true, message: error.message || 'Unexpected application error' };
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen bg-[#09090b] text-zinc-100 flex items-center justify-center p-6">
          <div className="max-w-lg w-full border border-zinc-800 bg-zinc-900/70 rounded-xl p-8 space-y-4">
            <h2 className="text-xl font-semibold text-zinc-100">Something went wrong</h2>
            <p className="text-sm text-zinc-400 break-words font-mono">
              {this.state.message}
            </p>
            <button
              onClick={() => window.location.reload()}
              className="px-4 py-2 text-sm font-medium bg-amber-400 text-zinc-950 rounded-lg hover:bg-amber-300 transition-colors"
            >
              Reload videomaker
            </button>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}
