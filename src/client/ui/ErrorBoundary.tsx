import { Component, type ReactNode } from "react";

/**
 * Shows `fallback` in place of its children if they crash while drawing, instead of React taking the whole page away.
 * Put it below whatever holds unsaved work: state above it is kept (#93). React logs the crash to the console.
 */
export class ErrorBoundary extends Component<{ fallback: (retry: () => void) => ReactNode; children: ReactNode }, { failed: boolean }> {
  state = { failed: false };
  static getDerivedStateFromError() { return { failed: true }; }
  render() {
    return this.state.failed ? this.props.fallback(() => this.setState({ failed: false })) : this.props.children;
  }
}
