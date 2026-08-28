"use client";

import { Component, type ErrorInfo, type ReactNode } from "react";

type Props = {
  children: ReactNode;
  /** Stable id for logging only (never shown). */
  itemId?: string;
};

type State = { failed: boolean };

/**
 * Isolate one Home/Explore card so a bad post cannot take down the whole feed
 * via the segment error.tsx boundary.
 */
export class Ii1FeedItemBoundary extends Component<Props, State> {
  state: State = { failed: false };

  static getDerivedStateFromError(): State {
    return { failed: true };
  }

  componentDidCatch(error: Error, info: ErrorInfo) {
    if (typeof console !== "undefined" && console.error) {
      console.error("[Ii1FeedItemBoundary]", this.props.itemId ?? "?", error.message, info.componentStack);
    }
  }

  render() {
    if (this.state.failed) {
      return (
        <div className="ii1-feed__item-fallback" role="status">
          <p className="ii1-feed__item-fallback-title">Could not show this post</p>
          <p className="ii1-feed__item-fallback-body">Skip it and keep scrolling, or refresh Ladder.</p>
          <button
            type="button"
            className="ii1-feed__item-fallback-btn"
            onClick={() => this.setState({ failed: false })}
          >
            Try again
          </button>
        </div>
      );
    }
    return this.props.children;
  }
}
