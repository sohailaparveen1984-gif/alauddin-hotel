import React from 'react';

interface State {
  hasError: boolean;
}

export class ErrorBoundary extends React.Component<
  { children: React.ReactNode },
  State
> {
  state: State = { hasError: false };

  static getDerivedStateFromError(): State {
    return { hasError: true };
  }

  componentDidCatch(error: Error) {
    console.error('UI ErrorBoundary caught:', error.message);
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen bg-[#FFF8E9] text-[#291B17] flex flex-col items-center justify-center px-6 text-center">
          <h1 className="font-serif text-4xl font-semibold text-[#641D26] mb-3">
            Something went amiss
          </h1>
          <p className="text-sm text-[#291B17]/75 max-w-md mb-6">
            An unexpected display issue occurred. Please reload the page to return to Alauddin Hotel.
          </p>
          <button
            type="button"
            onClick={() => window.location.reload()}
            className="px-6 py-2.5 border border-[#291B17] text-xs tracking-[0.18em] uppercase hover:bg-[#641D26] hover:text-[#FFF8E9] hover:border-[#641D26] transition-colors"
          >
            Reload Page
          </button>
        </div>
      );
    }
    return this.props.children;
  }
}
