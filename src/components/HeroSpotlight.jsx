import { useState, useEffect } from 'react'
import {
  getBackdropUrl,
  formatRating,
  formatRuntime,
  FALLBACK_BACKDROP,
} from '../utils/tmdbImages'
import { formatReleaseDate } from '../utils/date'
import { getGenreNames } from '../utils/genres'

export default function HeroSpotlight({
  movie,
  onOpenDetails,
  onOpenTrailer,
  isWatchlisted,
  onToggleWatchlist,
}) {
  const [imageError, setImageError] = useState(false)
  const [baseLoaded, setBaseLoaded] = useState(false)
  const [hiResLoaded, setHiResLoaded] = useState(false)

  const backdropSource = movie?.backdrop_path || movie?.poster_path
  const baseBackdropUrl = imageError ? FALLBACK_BACKDROP : getBackdropUrl(backdropSource, 'w780')
  const hiResBackdropUrl = imageError ? null : getBackdropUrl(backdropSource, 'w1280')

  // Progressive image upgrade
  useEffect(() => {
    if (!movie || !hiResBackdropUrl || imageError || !baseLoaded) return
    let isCurrent = true
    const img = new Image()
    img.src = hiResBackdropUrl
    img.onload = () => {
      if (isCurrent) setHiResLoaded(true)
    }
    return () => {
      isCurrent = false
    }
  }, [movie, hiResBackdropUrl, imageError, baseLoaded])

  if (!movie) return null

  const isSeries =
    movie.media_type === 'tv' ||
    Boolean(movie.name && !movie.title) ||
    Boolean(movie.first_air_date && !movie.release_date)
  const title = movie.title || movie.name || 'Featured Title'
  const rawDate = movie.release_date || movie.first_air_date
  const formattedDate = formatReleaseDate(rawDate)
  const rating = formatRating(movie.vote_average)
  const runtime = formatRuntime(movie.runtime)

  // Real genres from TMDB
  const genres = movie.genres
    ? movie.genres.map((g) => g.name || g)
    : getGenreNames(movie.genre_ids, 3, isSeries ? 'tv' : 'movie')

  const overview =
    movie.overview ||
    (isSeries
      ? 'Explore verified seasons, episodes, cast, and trailers for this featured television series.'
      : 'Explore verified cast, crew, production details and official theatrical trailers for this featured cinematic release.')

  const scrollToNext = () => {
    const el = document.getElementById('trending') || document.getElementById('continuous-resonance')
    if (el) el.scrollIntoView({ behavior: 'smooth' })
  }

  return (
    <section className="sonara-hero-spotlight" aria-label={isSeries ? 'Featured Series Spotlight' : 'Featured Film Spotlight'} key={movie.id}>
      {/* Dynamic Cinematic Backdrop Artwork Layer with Progressive Enhancement */}
      <div className="hero-backdrop-frame" aria-hidden="true">
        {baseBackdropUrl && !imageError ? (
          <>
            <img
              src={baseBackdropUrl}
              alt=""
              className="hero-backdrop-img base"
              fetchPriority="high"
              decoding="async"
              onLoad={() => setBaseLoaded(true)}
              onError={() => setImageError(true)}
            />
            {hiResLoaded && (
              <img
                src={hiResBackdropUrl}
                alt=""
                className="hero-backdrop-img enhanced"
                decoding="async"
              />
            )}
          </>
        ) : (
          <div className="hero-backdrop-fallback" />
        )}

        {/* Restrained gradient overlays preserving artwork clarity and text legibility */}
        <div className="hero-overlay-left" />
        <div className="hero-overlay-bottom" />
      </div>

      <div className="container-max hero-inner-container">
        <div className="hero-editorial-body">
          {/* Genre / Spotlight Category Pill */}
          <div className="hero-category-badge">
            <span className="hero-badge-dot" />
            <span className="hero-category-text">{genres[0] || (isSeries ? 'Featured Series' : 'Featured Film')}</span>
          </div>

          {/* Monumental Editorial Headline in Plus Jakarta Sans */}
          <h1 className="hero-title">
            <span className="text-gradient-silver">{title}</span>
          </h1>

          {/* Specs Telemetry Ribbon in Space Grotesk */}
          <div className="hero-specs-row">
            <span className={`specs-rating ${rating === 'NR' ? 'not-rated-pill' : ''}`}>
              {rating === 'NR' ? (
                <span>NOT RATED</span>
              ) : (
                <>
                  <svg width="12" height="12" viewBox="0 0 24 24" fill="currentColor">
                    <polygon points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2" />
                  </svg>
                  <span>{rating}</span>
                </>
              )}
            </span>

            {formattedDate && formattedDate !== '—' && (
              <>
                <span className="specs-sep">•</span>
                <span className="specs-date">{formattedDate}</span>
              </>
            )}

            {runtime && (
              <>
                <span className="specs-sep">•</span>
                <span className="specs-runtime">{runtime}</span>
              </>
            )}

            {genres.length > 1 && (
              <>
                <span className="specs-sep">•</span>
                <span className="specs-genres">{genres.slice(1, 3).join(' / ')}</span>
              </>
            )}
          </div>

          {/* Factual Movie Synopsis */}
          <p className="hero-synopsis">{overview}</p>

          {/* Primary Action Button Row */}
          <div className="hero-actions-row">
            <button
              type="button"
              className="btn btn-primary hero-btn-main"
              onClick={() => onOpenDetails?.(movie)}
            >
              <span>View Details</span>
              <svg
                width="13"
                height="13"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2.5"
                strokeLinecap="round"
                strokeLinejoin="round"
              >
                <line x1="5" y1="12" x2="19" y2="12" />
                <polyline points="12 5 19 12 12 19" />
              </svg>
            </button>

            <button
              type="button"
              className="btn btn-secondary hero-btn-trailer"
              onClick={() => onOpenTrailer?.(movie)}
            >
              <svg width="13" height="13" viewBox="0 0 24 24" fill="currentColor">
                <polygon points="5 3 19 12 5 21 5 3" />
              </svg>
              <span>Watch Trailer</span>
            </button>

            <button
              type="button"
              className={`btn-icon ${isWatchlisted ? 'active' : ''}`}
              onClick={() => onToggleWatchlist?.(movie)}
              title={isWatchlisted ? 'Remove from Watchlist' : 'Add to Watchlist'}
              aria-label={isWatchlisted ? `Remove ${movie.title} from Watchlist` : `Add ${movie.title} to Watchlist`}
            >
              <svg
                width="16"
                height="16"
                viewBox="0 0 24 24"
                fill={isWatchlisted ? 'currentColor' : 'none'}
                stroke="currentColor"
                strokeWidth="2.2"
                strokeLinecap="round"
                strokeLinejoin="round"
              >
                <path d="M19 21l-7-5-7 5V5a2 2 0 0 1 2-2h10a2 2 0 0 1 2 2z" />
              </svg>
            </button>
          </div>
        </div>
      </div>

      {/* Bottom Telemetry & Scroll Indicator Strip */}
      <div className="hero-footer-strip">
        <div className="container-max hero-footer-inner">
          <div className="hero-telemetry-items">
            <div className="telemetry-item">
              <div className="telemetry-value">{rating === 'NR' ? 'NR' : `${rating} / 10`}</div>
              <div className="telemetry-key">RATING</div>
            </div>
            <div className="telemetry-sep" />
            <div className="telemetry-item">
              <div className="telemetry-value">
                {movie.vote_count ? Number(movie.vote_count).toLocaleString() : 'HIGH'}
              </div>
              <div className="telemetry-key">VOTE COUNT</div>
            </div>
            <div className="telemetry-sep" />
            <div className="telemetry-item">
              <div className="telemetry-value">{movie.release_date?.slice(0, 4) || '2026'}</div>
              <div className="telemetry-key">RELEASE YEAR</div>
            </div>
          </div>

          <button
            type="button"
            onClick={scrollToNext}
            className="hero-scroll-btn"
            aria-label="Scroll to browse movie collections"
          >
            <span className="scroll-btn-label">SCROLL TO DISCOVER</span>
            <div className="scroll-btn-icon">
              <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5">
                <line x1="12" y1="5" x2="12" y2="19" />
                <polyline points="19 12 12 19 5 12" />
              </svg>
            </div>
          </button>
        </div>
      </div>

      <style>{`
        .sonara-hero-spotlight {
          position: relative;
          min-height: 85vh;
          display: flex;
          flex-direction: column;
          justify-content: space-between;
          padding-top: 6.5rem;
          padding-bottom: 0;
          overflow: hidden;
          background-color: var(--bg-primary);
          border-bottom: none;
        }

        @media (min-width: 1024px) {
          .sonara-hero-spotlight {
            min-height: 90vh;
          }
        }

        /* Backdrop Artwork */
        .hero-backdrop-frame {
          position: absolute;
          inset: 0;
          z-index: 0;
          pointer-events: none;
          overflow: hidden;
        }

        .hero-backdrop-img {
          position: absolute;
          inset: 0;
          width: 100%;
          height: 100%;
          object-fit: cover;
          object-position: center 25%;
          filter: brightness(0.88) contrast(1.04);
          transform: scale(1);
          transition: transform 0.8s cubic-bezier(0.25, 1, 0.5, 1), opacity 0.6s ease;
        }

        .sonara-hero-spotlight:hover .hero-backdrop-img {
          transform: scale(1.025);
        }

        .hero-backdrop-img.base {
          z-index: 1;
        }

        .hero-backdrop-img.enhanced {
          z-index: 2;
          animation: heroFadeIn 0.5s ease-out forwards;
        }

        @keyframes heroFadeIn {
          from { opacity: 0; }
          to { opacity: 1; }
        }

        .hero-backdrop-fallback {
          width: 100%;
          height: 100%;
          background: radial-gradient(circle at 65% 35%, rgba(30, 41, 59, 0.4) 0%, #070709 85%);
        }

        /* Restrained Gradient Scrims preserving artwork visibility */
        .hero-overlay-left {
          position: absolute;
          inset: 0;
          z-index: 3;
          background: linear-gradient(
            to right,
            rgba(7, 7, 9, 0.92) 0%,
            rgba(7, 7, 9, 0.72) 30%,
            rgba(7, 7, 9, 0.25) 58%,
            rgba(7, 7, 9, 0) 100%
          );
          transition: opacity 0.6s ease;
        }

        .sonara-hero-spotlight:hover .hero-overlay-left {
          opacity: 0.97;
        }

        .hero-overlay-bottom {
          position: absolute;
          inset: 0;
          z-index: 3;
          background: linear-gradient(
            to top,
            #070709 0%,
            rgba(7, 7, 9, 0.92) 18%,
            rgba(7, 7, 9, 0.5) 42%,
            transparent 75%
          );
        }

        /* Content Container */
        .hero-inner-container {
          position: relative;
          z-index: 10;
          width: 100%;
          flex: 1;
          display: flex;
          align-items: center;
          padding-top: 1.5rem;
          padding-bottom: 1.5rem;
        }

        .hero-editorial-body {
          max-width: 44rem;
          display: flex;
          flex-direction: column;
          align-items: flex-start;
          text-align: left;
        }

        /* Category Pill */
        .hero-category-badge {
          display: inline-flex;
          align-items: center;
          gap: 0.55rem;
          padding: 0.35rem 0.85rem;
          border-radius: var(--radius-full);
          background: rgba(9, 10, 15, 0.75);
          border: 1px solid rgba(255, 255, 255, 0.1);
          backdrop-filter: blur(12px);
          -webkit-backdrop-filter: blur(12px);
          font-family: var(--font-mono);
          font-size: 0.6875rem;
          font-weight: 600;
          letter-spacing: 0.18em;
          text-transform: uppercase;
          color: var(--accent-cyan);
          margin-bottom: 1.5rem;
        }

        .hero-badge-dot {
          width: 0.4rem;
          height: 0.4rem;
          border-radius: 50%;
          background: var(--accent-cyan);
          box-shadow: 0 0 10px rgba(56, 189, 248, 0.9);
        }

        .hero-category-text {
          color: var(--accent-cyan);
        }

        /* Hero Title */
        .hero-title {
          font-family: var(--font-display);
          font-size: 2.75rem;
          font-weight: 800;
          letter-spacing: -0.04em;
          line-height: 1.05;
          margin-bottom: 1rem;
          text-transform: uppercase;
        }

        @media (min-width: 640px) {
          .hero-title {
            font-size: 3.75rem;
          }
        }

        @media (min-width: 1024px) {
          .hero-title {
            font-size: 4.75rem;
          }
        }

        /* Specs Ribbon */
        .hero-specs-row {
          display: flex;
          align-items: center;
          gap: 0.65rem;
          flex-wrap: wrap;
          font-family: var(--font-mono);
          font-size: 0.8125rem;
          color: #a1a1aa;
          margin-bottom: 1.25rem;
        }

        .specs-rating {
          display: inline-flex;
          align-items: center;
          gap: 0.35rem;
          color: var(--accent-cyan);
          font-weight: 700;
        }

        .specs-sep {
          color: #3f3f46;
        }

        .specs-date, .specs-runtime {
          color: #e4e4e7;
          font-weight: 500;
        }

        .specs-genres {
          color: #71717a;
        }

        /* Synopsis */
        .hero-synopsis {
          font-size: 0.9375rem;
          line-height: 1.65;
          color: #a1a1aa;
          margin-bottom: 2rem;
          max-width: 38rem;
          font-weight: 400;
          display: -webkit-box;
          -webkit-line-clamp: 3;
          -webkit-box-orient: vertical;
          overflow: hidden;
        }

        @media (min-width: 768px) {
          .hero-synopsis {
            font-size: 1.0625rem;
            -webkit-line-clamp: 4;
          }
        }

        /* Actions */
        .hero-actions-row {
          display: flex;
          align-items: center;
          gap: 0.85rem;
          flex-wrap: wrap;
          margin-bottom: 1.5rem;
        }

        .hero-btn-main {
          padding: 0.85rem 1.85rem;
        }

        .hero-btn-trailer {
          padding: 0.85rem 1.65rem;
        }

        /* Bottom Telemetry Composition (Unified over Artwork) */
        .hero-footer-strip {
          position: relative;
          z-index: 10;
          width: 100%;
          background: transparent;
          border-top: none;
          padding: 0 0 2rem 0;
        }

        .hero-footer-inner {
          display: flex;
          align-items: center;
          justify-content: space-between;
          gap: 1.25rem;
          flex-wrap: wrap;
        }

        .hero-telemetry-items {
          display: flex;
          align-items: center;
          gap: 1rem;
          flex-wrap: wrap;
        }

        @media (min-width: 640px) {
          .hero-telemetry-items {
            gap: 1.75rem;
          }
        }

        .telemetry-item {
          display: flex;
          flex-direction: column;
        }

        .telemetry-value {
          font-family: var(--font-mono);
          font-size: 0.875rem;
          font-weight: 700;
          color: #ffffff;
          text-shadow: 0 1px 3px rgba(0, 0, 0, 0.9);
        }

        @media (min-width: 640px) {
          .telemetry-value {
            font-size: 0.9375rem;
          }
        }

        .telemetry-key {
          font-family: var(--font-mono);
          font-size: 0.5625rem;
          letter-spacing: 0.18em;
          text-transform: uppercase;
          color: #a1a1aa;
          margin-top: 2px;
          text-shadow: 0 1px 2px rgba(0, 0, 0, 0.8);
        }

        .telemetry-sep {
          width: 1px;
          height: 1.25rem;
          background: rgba(255, 255, 255, 0.12);
        }

        .hero-scroll-btn {
          display: flex;
          align-items: center;
          gap: 0.65rem;
          background: none;
          border: none;
          color: #a1a1aa;
          cursor: pointer;
          padding: 0;
          margin-left: auto;
          transition: color 0.2s ease;
          text-shadow: 0 1px 2px rgba(0, 0, 0, 0.8);
        }

        .hero-scroll-btn:hover {
          color: #ffffff;
        }

        .scroll-btn-label {
          font-family: var(--font-mono);
          font-size: 0.625rem;
          letter-spacing: 0.2em;
          text-transform: uppercase;
        }

        .scroll-btn-icon {
          width: 1.75rem;
          height: 1.75rem;
          border-radius: 50%;
          border: 1px solid rgba(255, 255, 255, 0.1);
          background: rgba(18, 19, 23, 0.9);
          display: flex;
          align-items: center;
          justify-content: center;
          transition: all 0.2s ease;
        }

        .hero-scroll-btn:hover .scroll-btn-icon {
          border-color: var(--accent-cyan);
          transform: translateY(2px);
          color: var(--accent-cyan);
        }

        .sonara-hero-spotlight:hover .hero-btn-main {
          box-shadow: 0 0 25px -4px rgba(56, 189, 248, 0.45);
          border-color: rgba(56, 189, 248, 0.7);
        }

        .sonara-hero-spotlight:hover .hero-btn-trailer {
          border-color: rgba(255, 255, 255, 0.35);
          background: rgba(255, 255, 255, 0.08);
        }

        @media (prefers-reduced-motion: reduce) {
          .hero-backdrop-img {
            transform: none !important;
            transition: none !important;
          }
          .sonara-hero-spotlight:hover .hero-backdrop-img {
            transform: none !important;
          }
        }
      `}</style>
    </section>
  )
}
