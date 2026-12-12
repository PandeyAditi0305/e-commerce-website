import React from 'react';

interface ErrorBoundaryProps {
  children: React.ReactNode;
}

interface ErrorBoundaryState {
  hasError: boolean;
  message: string;
}

export class ErrorBoundary extends React.Component<ErrorBoundaryProps, ErrorBoundaryState> {
  constructor(props: ErrorBoundaryProps) {
    super(props);
    this.state = { hasError: false, message: '' };
  }

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    let parsedMessage = error.message;
    try {
      const info = JSON.parse(error.message) as { error?: string; operationType?: string; path?: string };
      if (info && info.error) {
        parsedMessage = `${info.error} (${info.operationType ?? 'read'} on ${info.path ?? 'database'})`;
      }
    } catch {
      // keep raw message
    }
    return { hasError: true, message: parsedMessage };
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen bg-[#F5F6F8] flex items-center justify-center p-6">
          <div className="max-w-md w-full bg-white border border-slate-200 rounded-xl p-8">
            <p className="text-xs font-medium text-[#B91C1C] tracking-wide mb-2">
              Service Interruption
            </p>
            <h1 className="text-xl font-semibold text-[#111318] mb-3">
              Unable to complete request
            </h1>
            <p className="text-sm text-slate-600 leading-relaxed mb-6 break-words">
              {this.state.message || 'An unexpected error occurred while connecting to the store database.'}
            </p>
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="px-4 py-2.5 text-sm font-medium text-white bg-[#111318] rounded-lg hover:bg-slate-800 transition-colors cursor-pointer"
            >
              Reload Storefront
            </button>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}
