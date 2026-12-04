import { useEffect, useState } from 'react'
import { tmdbService } from '../services/tmdb'
import { pickBestTrailer } from '../utils/trailer'

export default function TrailerModal({ movie, onClose }) {
  const [video, setVideo] = useState(null)
  const [status, setStatus] = useState('loading') // 'loading' | 'success' | 'unavailable' | 'error'
  const [errorMessage, setErrorMessage] = useState(null)
  const [retryCount, setRetryCount] = useState(0)
  const [iframeLoaded, setIframeLoaded] = useState(false)

  const movieId = movie?.id
  const isTv = movie?.media_type === 'tv' || (!movie?.title && !!movie?.name)

  useEffect(() => {
    if (!movieId) {
      return
    }

    let isCancelled = false

    async function loadTrailer() {
      setStatus('loading')
      setErrorMessage(null)
      setVideo(null)
      setIframeLoaded(false)

      try {
        const res = isTv
          ? await tmdbService.getTVVideos(movieId)
          : await tmdbService.getMovieVideos(movieId)
        if (isCancelled) return

        const videos = res?.results || res?.data?.results || []
        const selected = pickBestTrailer(videos)

        if (selected) {
          setVideo(selected)
          setStatus('success')
        } else {
          setVideo(null)
          setStatus('unavailable')
        }
      } catch (err) {
        if (isCancelled) return
        console.error(`[TrailerModal] Failed to fetch trailer for ${isTv ? 'series' : 'movie'} ${movieId}:`, err)
        setErrorMessage(
          err.userMessage || 'Unable to load trailer. Please verify network connectivity.'
        )
        setStatus('error')
      }
    }

    loadTrailer()

    return () => {
      isCancelled = true
    }
  }, [movieId, isTv, retryCount])

  // Keyboard navigation: Escape key closes modal
  useEffect(() => {
    const handleKeyDown = (e) => {
      if (e.key === 'Escape') onClose?.()
    }
    window.addEventListener('keydown', handleKeyDown)
    return () => window.removeEventListener('keydown', handleKeyDown)
  }, [onClose])

  if (!movie) return null

  const title = movie.title || movie.name || movie.Title || (isTv ? 'Series' : 'Movie')

  return (
    <div
      className="modal-backdrop"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-labelledby="trailer-modal-title"
    >
      <div className="modal-dialog trailer-dialog" onClick={(e) => e.stopPropagation()}>
        {/* Header Bar */}
        <div className="modal-header">
          <div className="modal-title-cluster">
            <span className="badge badge-amber">Official Video</span>
            <h3 id="trailer-modal-title" className="modal-film-title">
              {title}
            </h3>
            {video?.name && (
              <span className="video-subtitle" title={video.name}>
                — {video.name}
              </span>
            )}
          </div>
          <div className="modal-header-actions">
            {video?.key && (
              <a
                href={`https://www.youtube.com/watch?v=${video.key}`}
                target="_blank"
                rel="noopener noreferrer"
                className="btn-outline btn-xs external-yt-btn"
                title="Watch on YouTube (external link)"
              >
                Watch on YouTube ↗
              </a>
            )}
            <button
              type="button"
              className="modal-close-btn"
              onClick={onClose}
              aria-label="Close trailer dialog"
              title="Close trailer (Esc)"
            >
              <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                <line x1="18" y1="6" x2="6" y2="18" />
                <line x1="6" y1="6" x2="18" y2="18" />
              </svg>
            </button>
          </div>
        </div>

        {/* Video Player Frame Container */}
        <div className="trailer-frame-container">
          {status === 'loading' && (
            <div className="trailer-state-box">
              <div className="trailer-spinner"></div>
              <p className="state-text">Fetching official trailer for &ldquo;{title}&rdquo;...</p>
            </div>
          )}

          {status === 'success' && video?.key && (
            <>
              {!iframeLoaded && (
                <div className="trailer-loading-overlay">
                  <div className="trailer-spinner"></div>
                  <p className="state-text">Buffering YouTube stream...</p>
                </div>
              )}
              <iframe
                src={`https://www.youtube-nocookie.com/embed/${video.key}?autoplay=1&rel=0`}
                title={`${title} — ${video.name || 'Official Video'}`}
                className="trailer-iframe"
                allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                allowFullScreen
                onLoad={() => setIframeLoaded(true)}
              ></iframe>
            </>
          )}

          {status === 'unavailable' && (
            <div className="trailer-state-box">
              <div className="state-icon-circle">
                <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                  <polygon points="23 7 16 12 23 17 23 7" />
                  <rect x="1" y="5" width="15" height="14" rx="2" ry="2" />
                  <line x1="1" y1="1" x2="23" y2="23" />
                </svg>
              </div>
              <h4 className="state-title">Trailer Unavailable</h4>
              <p className="state-desc">
                No official trailer or teaser is currently indexed for &ldquo;{title}&rdquo;.
              </p>
            </div>
          )}

          {status === 'error' && (
            <div className="trailer-state-box">
              <div className="state-icon-circle error-circle">
                <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                  <circle cx="12" cy="12" r="10" />
                  <line x1="12" y1="8" x2="12" y2="12" />
                  <line x1="12" y1="16" x2="12.01" y2="16" />
                </svg>
              </div>
              <h4 className="state-title">Unable to Load Trailer</h4>
              <p className="state-desc">{errorMessage}</p>
              <button
                type="button"
                className="btn btn-secondary btn-sm"
                onClick={() => setRetryCount((c) => c + 1)}
              >
                Retry Request
              </button>
            </div>
          )}
        </div>
      </div>

      <style>{`
        .modal-backdrop {
          position: fixed;
          inset: 0;
          z-index: 200;
          background: rgba(7, 7, 9, 0.94);
          backdrop-filter: blur(16px);
          -webkit-backdrop-filter: blur(16px);
          display: flex;
          align-items: safe center;
          justify-content: center;
          padding: max(0.75rem, env(safe-area-inset-top)) 1rem;
          overflow-y: auto;
          animation: modal-fade 0.2s ease-out;
        }
        @keyframes modal-fade {
          from { opacity: 0; }
          to { opacity: 1; }
        }
        .trailer-dialog {
          background: var(--bg-surface, #090a0f);
          border: 1px solid var(--border-subtle, rgba(255, 255, 255, 0.1));
          border-radius: var(--radius-xl, 24px);
          width: 100%;
          max-width: 56rem;
          max-height: calc(100dvh - 1.5rem);
          overflow-y: auto;
          display: flex;
          flex-direction: column;
          box-shadow: 0 32px 64px -16px rgba(0, 0, 0, 0.95);
        }
        @media (max-height: 500px) {
          .modal-backdrop {
            padding: 0.5rem 0.75rem;
          }
          .trailer-dialog {
            max-height: calc(100dvh - 1rem);
            border-radius: var(--radius-lg, 18px);
          }
          .modal-header {
            padding: 0.55rem 1rem;
          }
          .trailer-frame-container {
            max-height: calc(100dvh - 4.5rem);
            width: auto;
            max-width: 100%;
            margin: 0 auto;
          }
        }
        .modal-header {
          display: flex;
          align-items: center;
          justify-content: space-between;
          padding: 1rem 1.5rem;
          background: var(--bg-canvas, #050608);
          border-bottom: 1px solid var(--border-subtle, rgba(255, 255, 255, 0.08));
          gap: 1rem;
        }
        .modal-title-cluster {
          display: flex;
          align-items: center;
          gap: 0.75rem;
          overflow: hidden;
        }
        .modal-film-title {
          font-family: var(--font-display);
          font-size: 1.15rem;
          font-weight: 700;
          color: #ffffff;
          white-space: nowrap;
          overflow: hidden;
          text-overflow: ellipsis;
          text-transform: uppercase;
        }
        .video-subtitle {
          font-family: var(--font-mono);
          font-size: 0.75rem;
          color: var(--text-muted);
          white-space: nowrap;
          overflow: hidden;
          text-overflow: ellipsis;
          display: none;
        }
        @media (min-width: 640px) {
          .video-subtitle {
            display: inline;
          }
        }
        .modal-header-actions {
          display: flex;
          align-items: center;
          gap: 0.75rem;
          flex-shrink: 0;
        }
        .external-yt-btn {
          font-family: var(--font-mono);
          font-size: 0.6875rem;
          padding: 0.4rem 0.85rem;
          text-decoration: none;
          color: #a1a1aa;
          border: 1px solid rgba(255, 255, 255, 0.1);
          border-radius: var(--radius-full);
          white-space: nowrap;
          transition: all var(--transition-fast);
          text-transform: uppercase;
          letter-spacing: 0.08em;
        }
        .external-yt-btn:hover {
          color: #ffffff;
          border-color: var(--accent-cyan);
          background: var(--accent-cyan-soft);
        }
        .modal-close-btn {
          background: none;
          border: none;
          color: #a1a1aa;
          cursor: pointer;
          width: 2rem;
          height: 2rem;
          border-radius: var(--radius-full);
          display: flex;
          align-items: center;
          justify-content: center;
          transition: all var(--transition-fast);
          flex-shrink: 0;
        }
        @media (max-width: 767px), (pointer: coarse) {
          .modal-close-btn {
            min-width: 2.75rem;
            min-height: 2.75rem;
          }
        }
        .modal-close-btn:hover {
          color: #ffffff;
          background: rgba(255, 255, 255, 0.1);
        }
        .trailer-frame-container {
          position: relative;
          width: 100%;
          aspect-ratio: 16 / 9;
          background: #000;
          display: flex;
          align-items: center;
          justify-content: center;
        }
        .trailer-loading-overlay {
          position: absolute;
          inset: 0;
          z-index: 5;
          background: #000;
          display: flex;
          flex-direction: column;
          align-items: center;
          justify-content: center;
          gap: 0.75rem;
          pointer-events: none;
        }
        .trailer-iframe {
          width: 100%;
          height: 100%;
          border: none;
        }
        .trailer-state-box {
          display: flex;
          flex-direction: column;
          align-items: center;
          justify-content: center;
          gap: 0.85rem;
          padding: 2.5rem;
          text-align: center;
          max-width: 28rem;
        }
        .state-icon-circle {
          width: 3.5rem;
          height: 3.5rem;
          border-radius: 50%;
          background: rgba(18, 19, 23, 0.9);
          border: 1px solid var(--border-subtle);
          display: flex;
          align-items: center;
          justify-content: center;
          color: var(--accent-cyan);
          margin-bottom: 0.25rem;
        }
        .state-icon-circle.error-circle {
          color: var(--status-rose);
          border-color: rgba(244, 63, 94, 0.3);
        }
        .state-title {
          font-family: var(--font-display);
          font-size: 1.25rem;
          font-weight: 700;
          color: #ffffff;
          margin: 0;
          text-transform: uppercase;
        }
        .state-desc {
          font-size: 0.875rem;
          color: var(--text-muted);
          line-height: 1.5;
          margin: 0;
        }
        .trailer-spinner {
          width: 2.25rem;
          height: 2.25rem;
          border-radius: 50%;
          border: 2px solid rgba(56, 189, 248, 0.2);
          border-top-color: var(--accent-cyan);
          animation: spin 0.8s linear infinite;
        }
        @keyframes spin {
          to { transform: rotate(360deg); }
        }
        .state-text {
          font-family: var(--font-mono);
          font-size: 0.8125rem;
          color: var(--text-secondary);
        }
      `}</style>
    </div>
  )
}
