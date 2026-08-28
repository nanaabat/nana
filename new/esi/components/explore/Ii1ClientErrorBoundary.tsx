"use client";

import { Component, type ErrorInfo, type ReactNode } from "react";

type Props = { children: ReactNode; label: string; fallback?: ReactNode; onError?: (error: Error) => void };
type State = { hasError: boolean };

export class Ii1ClientErrorBoundary extends Component<Props, State> {
  state: State = { hasError: false };
  static getDerivedStateFromError(): State {
    return { hasError: true };
  }
  componentDidCatch(error: Error, info: ErrorInfo) {
    console.error(`[ii1/${this.props.label}]`, error?.message ?? "unknown", info.componentStack);
    this.props.onError?.(error);
  }
  render() {
    if (this.state.hasError) {
      if (this.props.fallback !== undefined) return this.props.fallback;
      return (
        <div className="ii1-search__panel-error" role="alert">
          <p className="ii1-search__empty">
            {this.props.label} is unavailable.{" "}
            <button type="button" className="ii1-search__retry" onClick={() => this.setState({ hasError: false })}>
              Try again
            </button>
          </p>
        </div>
      );
    }
    return this.props.children;
  }
}
