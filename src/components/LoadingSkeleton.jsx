export default function LoadingSkeleton() {
  return (
    <div className="skeleton-hero-wrapper" aria-label="Loading cinematic catalog" role="status">
      <div className="container-max skeleton-container">
        <div className="skeleton-inner">
          <div className="skeleton-badge skeleton"></div>
          <div className="skeleton-title skeleton"></div>
          <div className="skeleton-subtitle skeleton"></div>
          <div className="skeleton-paragraph skeleton"></div>
          <div className="skeleton-buttons">
            <div className="skeleton-btn skeleton"></div>
            <div className="skeleton-btn skeleton"></div>
          </div>
        </div>
      </div>

      <style>{`
        .skeleton-hero-wrapper {
          min-height: 80vh;
          display: flex;
          align-items: center;
          padding: 8rem 0 4rem;
          background: var(--bg-canvas);
          border-bottom: 1px solid var(--border-subtle);
        }
        .skeleton-container {
          width: 100%;
        }
        .skeleton-inner {
          width: 100%;
          display: flex;
          flex-direction: column;
          gap: 1.25rem;
          max-width: 44rem;
        }
        .skeleton-badge {
          width: 9rem;
          height: 1.75rem;
          border-radius: var(--radius-full);
        }
        .skeleton-title {
          width: 75%;
          height: 4rem;
          border-radius: var(--radius-sm);
        }
        .skeleton-subtitle {
          width: 45%;
          height: 1.25rem;
          border-radius: var(--radius-xs);
        }
        .skeleton-paragraph {
          width: 90%;
          height: 4.5rem;
          border-radius: var(--radius-sm);
        }
        .skeleton-buttons {
          display: flex;
          gap: 1rem;
          margin-top: 0.5rem;
        }
        .skeleton-btn {
          width: 10rem;
          height: 2.85rem;
          border-radius: var(--radius-full);
        }
      `}</style>
    </div>
  )
}
