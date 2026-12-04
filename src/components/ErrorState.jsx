export default function ErrorState({
  title = 'Connection Interrupted',
  message = 'Unable to connect to the movie database. Please check your internet connection and try again.',
  onRetry,
}) {
  return (
    <div className="error-state-card" role="alert">
      <div className="error-icon-box">
        <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
          <circle cx="12" cy="12" r="10" />
          <line x1="12" y1="8" x2="12" y2="12" />
          <line x1="12" y1="16" x2="12.01" y2="16" />
        </svg>
      </div>

      <div className="error-text-block">
        <h3 className="error-heading">{title}</h3>
        <p className="error-desc">{message}</p>
      </div>

      {onRetry && (
        <button type="button" className="btn btn-secondary error-retry-btn" onClick={onRetry}>
          <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
            <polyline points="23 4 23 10 17 10" />
            <path d="M20.49 15a9 9 0 1 1-2.12-9.36L23 10" />
          </svg>
          <span>Try Again</span>
        </button>
      )}

      <style>{`
        .error-state-card {
          margin: 3.5rem auto;
          max-width: 36rem;
          padding: 2.5rem 2rem;
          background: var(--bg-surface);
          border: 1px solid rgba(244, 63, 94, 0.25);
          border-radius: var(--radius-xl);
          display: flex;
          flex-direction: column;
          align-items: center;
          text-align: center;
          gap: 1.25rem;
          box-shadow: 0 16px 36px -12px rgba(0, 0, 0, 0.7);
        }
        .error-icon-box {
          width: 3.5rem;
          height: 3.5rem;
          border-radius: 50%;
          background: rgba(244, 63, 94, 0.1);
          border: 1px solid rgba(244, 63, 94, 0.25);
          display: flex;
          align-items: center;
          justify-content: center;
          color: var(--status-rose);
        }
        .error-text-block {
          display: flex;
          flex-direction: column;
          gap: 0.45rem;
        }
        .error-heading {
          font-family: var(--font-display);
          font-size: 1.35rem;
          font-weight: 700;
          color: #ffffff;
          margin: 0;
          text-transform: uppercase;
        }
        .error-desc {
          font-size: 0.875rem;
          color: var(--text-muted);
          line-height: 1.6;
          margin: 0;
          max-width: 28rem;
        }
        .error-retry-btn {
          font-size: 0.75rem;
        }
      `}</style>
    </div>
  )
}
