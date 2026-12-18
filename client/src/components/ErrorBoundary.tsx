import { Component, type ReactNode } from 'react';
export class GlobalErrorBoundary extends Component<{ children: ReactNode }> {
  state = { failed: false };
  static getDerivedStateFromError() {
    return { failed: true };
  }
  render() {
    return this.state.failed ? (
      <main className="center">
        <h1>Unable to open this page</h1>
        <button onClick={() => location.reload()}>Reload page</button>
        <a href="/">Return home</a>
      </main>
    ) : (
      this.props.children
    );
  }
}
