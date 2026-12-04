import React from 'react'
import './ErrorBoundary.css'

export default class ErrorBoundary extends React.Component {
  constructor(props) {
    super(props)
    this.state = { hasError: false, error: null }
  }

  static getDerivedStateFromError(error) {
    return { hasError: true, error }
  }

  componentDidCatch(error, errorInfo) {
    console.error('[AfterFrame ErrorBoundary] Caught render error:', error, errorInfo)
  }

  handleReset = () => {
    this.setState({ hasError: false, error: null })
    if (this.props.onReset) {
      this.props.onReset()
    } else {
      window.location.hash = '#/'
    }
  }

  handleReload = () => {
    this.setState({ hasError: false, error: null })
    window.location.reload()
  }

  render() {
    if (this.state.hasError) {
      return (
        <section className="error-boundary-wrapper container-max" role="alert">
          <div className="error-boundary-card">
            <div className="error-boundary-icon-box">
              <svg
                width="28"
                height="28"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
                strokeLinecap="round"
                strokeLinejoin="round"
                aria-hidden="true"
              >
                <circle cx="12" cy="12" r="10" />
                <line x1="12" y1="8" x2="12" y2="12" />
                <line x1="12" y1="16" x2="12.01" y2="16" />
              </svg>
            </div>

            <div className="error-boundary-content">
              <span className="section-eyebrow">
                <span className="section-eyebrow-dot" />
                Presentation Safeguard
              </span>
              <h2 className="error-boundary-title">Encountered a Rendering Issue</h2>
              <p className="error-boundary-desc">
                {this.state.error?.message ||
                  'The requested catalogue view encountered an unexpected issue while rendering data. You can safely return to the spotlight or reload.'}
              </p>
            </div>

            <div className="error-boundary-actions">
              <button
                type="button"
                className="btn btn-primary"
                onClick={this.handleReset}
              >
                Return to Home Spotlight
              </button>
              <button
                type="button"
                className="btn btn-secondary"
                onClick={this.handleReload}
              >
                Reload Application
              </button>
            </div>
          </div>
        </section>
      )
    }

    return this.props.children
  }
}
