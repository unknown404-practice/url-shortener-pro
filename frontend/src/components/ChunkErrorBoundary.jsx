import { Component } from "react";

export default class ChunkErrorBoundary extends Component {
  constructor(props) {
    super(props);
    this.state = { hasError: false };
  }

  static getDerivedStateFromError() {
    return { hasError: true };
  }

  render() {
    if (this.state.hasError) {
      if (this.props.fallback) {
        return this.props.fallback;
      }
      return (
        <main className="se-container cyber-p-lg cyber-pt-xl cyber-pb-xl">
          <div className="cyber-alert cyber-alert--error" role="alert" style={{ maxWidth: "36rem", marginInline: "auto" }}>
            <div className="cyber-alert__body">
              <span className="cyber-alert__title">Module failed to load</span>
              <p style={{ margin: "0.25rem 0 0.75rem" }}>
                A required interface chunk could not be fetched. Reload the page to retry.
              </p>
              <button
                type="button"
                className="cyber-btn cyber-btn--sm cyber-btn--filled"
                onClick={() => window.location.reload()}
              >
                Reload
              </button>
            </div>
          </div>
        </main>
      );
    }

    return this.props.children;
  }
}
