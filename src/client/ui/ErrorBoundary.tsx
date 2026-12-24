import { Component, type ReactNode } from "react";

type Props = { fallback: (retry: () => void) => ReactNode; resetOn?: unknown; children: ReactNode };

/**
 * Shows `fallback` in place of its children if they crash while drawing, instead of React taking the whole page away.
 * Put it below whatever holds unsaved work: state above it is kept (#93). React logs the crash to the console.
 * `resetOn`: what the children show. When it changes after a crash, they are tried again.
 */
export class ErrorBoundary extends Component<Props, { failed: boolean }> {
  state = { failed: false };
  static getDerivedStateFromError() { return { failed: true }; }
  componentDidUpdate(prev: Props, was: { failed: boolean }) {
    // was.failed: a change that itself caused the crash is not a reason to try again
    if (this.state.failed && was.failed && prev.resetOn !== this.props.resetOn) this.setState({ failed: false });
  }
  render() {
    return this.state.failed ? this.props.fallback(() => this.setState({ failed: false })) : this.props.children;
  }
}
