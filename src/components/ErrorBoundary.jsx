import { Component } from 'react';
import { CrossIcon } from './icons.jsx';

/**
 * Top-level React error boundary (RL-4).
 * Never displays stack traces; lets the user reset only the current draft
 * while keeping History and Dictionary intact.
 */
export default class ErrorBoundary extends Component {
  constructor(props) {
    super(props);
    this.state = { hasError: false };
    this.handleReset = this.handleReset.bind(this);
  }

  static getDerivedStateFromError() {
    return { hasError: true };
  }

  componentDidCatch() {
    // Error details stay out of the UI per RL-4.
  }

  handleReset() {
    if (typeof this.props.onReset === 'function') {
      this.props.onReset();
    }
    this.setState({ hasError: false });
  }

  render() {
    if (this.state.hasError) {
      return (
        <main className="error-boundary-shell">
          <section className="error-boundary-card" role="alert">
            <p className="error-boundary-message">
              <CrossIcon size={18} className="notice-inline-icon" />
              <span>Something went wrong. Use Reset to start again.</span>
            </p>
            <button
              type="button"
              className="btn btn-primary fx-ripple"
              onClick={this.handleReset}
            >
              Reset
            </button>
          </section>
        </main>
      );
    }

    return this.props.children;
  }
}
