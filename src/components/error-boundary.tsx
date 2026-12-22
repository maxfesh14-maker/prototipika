import { Component, type ErrorInfo, type ReactNode } from 'react';
import { AlertTriangle, RotateCcw } from 'lucide-react';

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
    return {
      hasError: true,
      message: error.message || 'Произошла непредвиденная ошибка интерфейса.',
    };
  }

  componentDidCatch(error: Error, info: ErrorInfo) {
    console.error('ErrorBoundary caught:', error, info.componentStack);
  }

  handleReset = () => {
    this.setState({ hasError: false, message: '' });
  };

  render() {
    if (!this.state.hasError) {
      return this.props.children;
    }

    let friendly = this.state.message;
    try {
      const parsed = JSON.parse(this.state.message) as { error?: string };
      if (parsed.error) {
        friendly = `Ошибка доступа к данным: ${parsed.error}`;
      }
    } catch {
      // Keep original message
    }

    return (
      <div className="flex min-h-screen items-center justify-center bg-background p-6 text-foreground">
        <div className="w-full max-w-md rounded-xl border border-white/10 bg-card p-6">
          <div className="flex items-center gap-2.5 text-destructive">
            <AlertTriangle className="h-5 w-5 shrink-0" />
            <h1 className="text-base font-semibold text-white">Что-то пошло не так</h1>
          </div>
          <p className="mt-3 text-sm leading-relaxed text-white/60">{friendly}</p>
          <button
            type="button"
            onClick={this.handleReset}
            className="mt-5 inline-flex h-9 items-center gap-2 rounded-md bg-primary px-4 text-sm font-semibold text-primary-foreground transition-colors hover:bg-acid/90"
          >
            <RotateCcw className="h-4 w-4" />
            Попробовать снова
          </button>
        </div>
      </div>
    );
  }
}
