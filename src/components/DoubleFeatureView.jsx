import { useState, useEffect, useRef } from 'react'
import {
  PAIRING_APPROACHES,
  TV_PAIRING_APPROACHES,
  generateDoubleFeature,
  generateTVDoubleTake,
} from '../utils/doubleFeature'
import { getPosterUrl, getBackdropUrl, FALLBACK_POSTER, formatRating, formatRuntime, getReleaseYear, preloadBackdrop } from '../utils/tmdbImages'
import { TMDB_GENRES, TMDB_TV_GENRES } from '../utils/genres'
import { formatReleaseDate } from '../utils/date'
import DropdownSelect from './DropdownSelect'
import ReturnToSpotlightButton from './ReturnToSpotlightButton'
import './DoubleFeatureView.css'

export default function DoubleFeatureView({
  onOpenDetails,
  onOpenTrailer,
  watchlist = [],
  onToggleWatchlist,
  onBackToHome,
  catalogue = 'movies',
}) {
  const [scope, setScope] = useState(catalogue === 'series' ? 'series' : 'movies')
  const [approach, setApproach] = useState(catalogue === 'series' ? 'genre-companions' : 'director')
  const [preferredGenre, setPreferredGenre] = useState('')
  const [maxRuntime, setMaxRuntime] = useState('')
  const [minRating, setMinRating] = useState('7.0')
  const [discoveryLevel, setDiscoveryLevel] = useState('popular')
  const [seedOffset, setSeedOffset] = useState(0)

  const [loading, setLoading] = useState(false)
  const [pairData, setPairData] = useState(null)
  const [error, setError] = useState(null)
  const [preferencesOpen, setPreferencesOpen] = useState(false)

  // Staged / Draft state for Preferences Modal
  const [draftApproach, setDraftApproach] = useState(catalogue === 'series' ? 'genre-companions' : 'director')
  const [draftGenre, setDraftGenre] = useState('')
  const [draftRuntime, setDraftRuntime] = useState('')
  const [draftRating, setDraftRating] = useState('7.0')
  const [draftDiscovery, setDraftDiscovery] = useState('popular')

  const topRef = useRef(null)

  // Sync state whenever global catalogue changes
  useEffect(() => {
    const isSeries = catalogue === 'series'
    setScope(isSeries ? 'series' : 'movies')
    setApproach(isSeries ? 'genre-companions' : 'director')
    setDraftApproach(isSeries ? 'genre-companions' : 'director')
    setDraftGenre('')
    setPreferredGenre('')
  }, [catalogue])

  // Close modal on Escape key
  useEffect(() => {
    if (!preferencesOpen) return
    const handleKeyDown = (e) => {
      if (e.key === 'Escape') setPreferencesOpen(false)
    }
    window.addEventListener('keydown', handleKeyDown)
    return () => window.removeEventListener('keydown', handleKeyDown)
  }, [preferencesOpen])

  // Generate pair when approach, preferences, or seedOffset changes
  useEffect(() => {
    let isCurrent = true

    async function fetchPair() {
      setLoading(true)
      setError(null)
      try {
        if (scope === 'series') {
          if (approach === 'universe' || approach === 'director') {
            setPairData(null)
            setLoading(false)
            return
          }
          const result = await generateTVDoubleTake({
            approach,
            preferredGenre: preferredGenre || null,
            minRating: minRating ? Number(minRating) : null,
            seedOffset,
          })
          if (isCurrent) {
            setPairData(result)
            setLoading(false)
            if (result?.movie1) {
              const b1 = result.movie1.backdrop_path || result.movie1.poster_path
              if (b1) preloadBackdrop(b1, 'w780')
            }
            if (result?.movie2) {
              const b2 = result.movie2.backdrop_path || result.movie2.poster_path
              if (b2) preloadBackdrop(b2, 'w780')
            }
          }
        } else {
          const result = await generateDoubleFeature({
            approach,
            preferredGenre: preferredGenre || null,
            maxRuntime: maxRuntime ? Number(maxRuntime) : null,
            minRating: minRating ? Number(minRating) : null,
            discoveryLevel,
            seedOffset,
          })
          if (isCurrent) {
            setPairData(result)
            setLoading(false)
            if (result?.movie1) {
              const b1 = result.movie1.backdrop_path || result.movie1.poster_path
              if (b1) preloadBackdrop(b1, 'w780')
            }
            if (result?.movie2) {
              const b2 = result.movie2.backdrop_path || result.movie2.poster_path
              if (b2) preloadBackdrop(b2, 'w780')
            }
          }
        }
      } catch (err) {
        if (isCurrent) {
          console.error('[DoubleTakeView] Pairing failed:', err)
          setError(err.message || 'Unable to generate Double Take pairing. Please try again.')
          setLoading(false)
        }
      }
    }

    fetchPair()

    return () => {
      isCurrent = false
    }
  }, [approach, preferredGenre, maxRuntime, minRating, discoveryLevel, seedOffset, scope])

  const handleRegenerate = () => {
    setSeedOffset((prev) => prev + 1)
  }

  const handleOpenPreferences = () => {
    setDraftApproach(approach)
    setDraftGenre(preferredGenre)
    setDraftRuntime(maxRuntime)
    setDraftRating(minRating)
    setDraftDiscovery(discoveryLevel)
    setPreferencesOpen(true)
  }

  const handleCancelPreferences = () => {
    setPreferencesOpen(false)
  }

  const handleApplyPreferences = (e) => {
    e?.preventDefault()
    setApproach(draftApproach)
    setPreferredGenre(draftGenre)
    setMaxRuntime(draftRuntime)
    setMinRating(draftRating)
    setDiscoveryLevel(draftDiscovery)
    setSeedOffset((prev) => prev + 1)
    setPreferencesOpen(false)
  }

  const handleResetDraft = () => {
    setDraftApproach(scope === 'series' ? 'genre-companions' : 'director')
    setDraftGenre('')
    setDraftRuntime('')
    setDraftRating('7.0')
    setDraftDiscovery('popular')
  }

  const isMovieWatchlisted = (movieId) => {
    return watchlist.some((m) => (m.id || m.imdbID) === movieId)
  }

  return (
    <main className="sonara-double-feature-page" ref={topRef} role="main">
      {/* Header & Editorial Prologue */}
      <header className="df-header-section">
        <div className="container-max">
          <div className="df-top-nav-row">
            <ReturnToSpotlightButton onClick={onBackToHome} />
            <div className="df-kicker-pill section-eyebrow">
              <span className="section-eyebrow-dot" />
              <span className="section-eyebrow-text">
                {scope === 'series' ? 'CURATED TV MARATHON' : 'CURATED TWO-FILM PROGRAM'}
              </span>
            </div>
          </div>

          <div className="df-header-content">
            <h1 className="df-page-title">
              DOUBLE <span className="text-gradient-silver">TAKE</span>
            </h1>

            <p className="df-page-subtitle">
              Pairing complementary world cinema titles into intentional viewing sessions.
              Explore narrative sagas, director filmographies, tonal companions, and dynamic opposites.
            </p>

            {/* Approach Selector Ribbon */}
            <div className="df-approach-selector" role="tablist" aria-label="Double Take Pairing Approach">
              {(scope === 'series'
                ? [
                    { id: 'genre-companions', label: 'TV Genre Companions', tagline: 'Tonal Harmony' },
                    { id: 'contrast', label: 'TV Contrast Pair', tagline: 'Dynamic Opposites' },
                    { id: 'surprise', label: 'TV Surprise Pair', tagline: 'Eclectic Curation' },
                  ]
                : PAIRING_APPROACHES.filter((app) => ['director', 'genre-companions', 'surprise'].includes(app.id))
              ).map((app) => {
                const isActive = approach === app.id
                return (
                  <button
                    key={app.id}
                    type="button"
                    role="tab"
                    aria-selected={isActive}
                    className={`df-approach-tab ${isActive ? 'is-active' : ''}`}
                    onClick={() => {
                      setApproach(app.id)
                      setSeedOffset((prev) => prev + 1)
                    }}
                  >
                    <span className="df-tab-label">{app.label}</span>
                    <span className="df-tab-tagline">{app.tagline}</span>
                  </button>
                )
              })}
            </div>

            {/* Compact Filters & Controls Row: On one horizontal line at desktop widths */}
            <div className="df-controls-bar">
              <button
                type="button"
                className="btn btn-primary df-regenerate-btn"
                onClick={handleRegenerate}
                disabled={loading}
              >
                <svg
                  width="14"
                  height="14"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2.2"
                  className={loading ? 'spin-icon' : ''}
                >
                  <path d="M21.5 2v6h-6M2.5 22v-6h6M2 11.5a10 10 0 0 1 18.8-4.3M22 12.5a10 10 0 0 1-18.8 4.2" />
                </svg>
                <span>{loading ? 'Pairing Titles...' : 'Regenerate Pair'}</span>
              </button>

              <button
                type="button"
                className={`df-filter-toggle-btn ${preferencesOpen ? 'is-open' : ''}`}
                onClick={handleOpenPreferences}
                aria-expanded={preferencesOpen}
              >
                <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                  <line x1="4" y1="21" x2="4" y2="14" />
                  <line x1="4" y1="10" x2="4" y2="3" />
                  <line x1="12" y1="21" x2="12" y2="12" />
                  <line x1="12" y1="8" x2="12" y2="3" />
                  <line x1="20" y1="21" x2="20" y2="16" />
                  <line x1="20" y1="12" x2="20" y2="3" />
                  <line x1="1" y1="14" x2="7" y2="14" />
                  <line x1="9" y1="8" x2="15" y2="8" />
                  <line x1="17" y1="16" x2="23" y2="16" />
                </svg>
                <span>Adjust Preferences</span>
                {(preferredGenre || maxRuntime || minRating !== '7.0' || discoveryLevel !== 'popular') && (
                  <span className="df-filter-active-indicator" title="Active filters applied" />
                )}
              </button>
            </div>

            {/* Modal Preferences Dialog */}
            {preferencesOpen && (
              <div
                className="df-pref-modal-overlay"
                onClick={handleCancelPreferences}
                role="dialog"
                aria-modal="true"
                aria-labelledby="df-pref-modal-title"
              >
                <div className="df-pref-modal-box" onClick={(e) => e.stopPropagation()}>
                  <div className="df-pref-modal-header">
                    <div className="df-pref-header-title">
                      <span className="df-pref-dot" />
                      <h2 id="df-pref-modal-title">DOUBLE TAKE CURATION PREFERENCES</h2>
                    </div>
                    <button
                      type="button"
                      className="df-pref-close-btn"
                      onClick={handleCancelPreferences}
                      aria-label="Close preferences dialog"
                      title="Close preferences (Esc)"
                    >
                      <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                        <line x1="18" y1="6" x2="6" y2="18" />
                        <line x1="6" y1="6" x2="18" y2="18" />
                      </svg>
                    </button>
                  </div>

                  <form className="df-preferences-form" onSubmit={handleApplyPreferences}>
                    <div className="df-pref-grid">
                      <div className="df-pref-field">
                        <label htmlFor="df-pref-approach" className="df-pref-label">
                          Pairing Approach
                        </label>
                        <DropdownSelect
                          id="df-pref-approach"
                          label="Pairing Approach"
                          value={draftApproach}
                          options={(scope === 'series' ? TV_PAIRING_APPROACHES : PAIRING_APPROACHES).map((app) => ({
                            value: app.id,
                            label: `${app.label} — ${app.tagline}`,
                          }))}
                          onChange={(val) => setDraftApproach(val)}
                        />
                      </div>

                      <div className="df-pref-field">
                        <label htmlFor="df-pref-genre" className="df-pref-label">
                          Preferred Genre
                        </label>
                        <DropdownSelect
                          id="df-pref-genre"
                          label="Preferred Genre"
                          value={draftGenre}
                          options={[
                            { value: '', label: 'Any Genre' },
                            ...Object.entries(scope === 'series' ? TMDB_TV_GENRES : TMDB_GENRES).map(([id, name]) => ({
                              value: String(id),
                              label: name,
                            })),
                          ]}
                          onChange={(val) => setDraftGenre(val)}
                        />
                      </div>

                      {scope === 'movies' && (
                        <div className="df-pref-field">
                          <label htmlFor="df-pref-runtime" className="df-pref-label">
                            Max Combined Runtime
                          </label>
                          <DropdownSelect
                            id="df-pref-runtime"
                            label="Max Combined Runtime"
                            value={draftRuntime}
                            options={[
                              { value: '', label: 'Any Runtime' },
                              { value: '210', label: 'Under 3h 30m (210 min)' },
                              { value: '240', label: 'Under 4 hours (240 min)' },
                              { value: '270', label: 'Under 4h 30m (270 min)' },
                              { value: '300', label: 'Under 5 hours (300 min)' },
                            ]}
                            onChange={(val) => setDraftRuntime(val)}
                          />
                        </div>
                      )}

                      <div className="df-pref-field">
                        <label htmlFor="df-pref-rating" className="df-pref-label">
                          Minimum Rating
                        </label>
                        <DropdownSelect
                          id="df-pref-rating"
                          label="Minimum Rating"
                          value={draftRating}
                          options={[
                            { value: '', label: 'Any Rating' },
                            { value: '6.5', label: '6.5+' },
                            { value: '7.0', label: '7.0+ (Recommended)' },
                            { value: '7.5', label: '7.5+ (High Consensus)' },
                            { value: '8.0', label: '8.0+ (Masterworks)' },
                          ]}
                          onChange={(val) => setDraftRating(val)}
                        />
                      </div>

                      <div className="df-pref-field">
                        <label htmlFor="df-pref-level" className="df-pref-label">
                          Curation Focus
                        </label>
                        <DropdownSelect
                          id="df-pref-level"
                          label="Curation Focus"
                          value={draftDiscovery}
                          options={[
                            { value: 'popular', label: 'Popular Favorites & Classics' },
                            { value: 'discovery', label: 'Hidden Discoveries & Festival Works' },
                          ]}
                          onChange={(val) => setDraftDiscovery(val)}
                        />
                      </div>
                    </div>

                    <div className="df-pref-actions">
                      <button
                        type="button"
                        className="btn btn-secondary df-pref-cancel-btn"
                        onClick={handleCancelPreferences}
                      >
                        Cancel
                      </button>
                      <button
                        type="button"
                        className="btn btn-secondary df-pref-reset-btn"
                        onClick={handleResetDraft}
                      >
                        Reset Defaults
                      </button>
                      <button type="submit" className="btn btn-primary df-pref-apply-btn">
                        Apply &amp; Generate Pair
                      </button>
                    </div>
                  </form>
                </div>
              </div>
            )}
          </div>
        </div>
      </header>

      {/* Main Results Presentation */}
      <section className="df-results-container" aria-live="polite">
        <div className="container-max">
          {loading && (
            <div className="df-loading-skeleton" aria-label="Loading Double Take pairing">
              <div className="df-skeleton-meta" />
              <div className="df-skeleton-cards">
                <div className="df-skeleton-card" />
                <div className="df-skeleton-divider" />
                <div className="df-skeleton-card" />
              </div>
            </div>
          )}

          {!loading && error && (
            <div className="df-error-panel">
              <div className="df-error-icon">
                <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                  <circle cx="12" cy="12" r="10" />
                  <line x1="12" y1="8" x2="12" y2="12" />
                  <line x1="12" y1="16" x2="12.01" y2="16" />
                </svg>
              </div>
              <h3 className="df-error-title">Pairing Encountered An Issue</h3>
              <p className="df-error-message">{error}</p>
              <button type="button" className="btn btn-primary" onClick={handleRegenerate}>
                Try Another Pairing
              </button>
            </div>
          )}


          {!loading && !error && pairData && (
            <div className="df-pair-showcase">
              {/* Program Overview Banner */}
              <div className="df-program-banner">
                <div className="df-program-meta">
                  <span className="df-program-approach">{pairData.approach.label}</span>
                  <span className="df-program-sep">•</span>
                  <span className="df-program-runtime-tag">
                    <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                      <circle cx="12" cy="12" r="10" />
                      <polyline points="12 6 12 12 16 14" />
                    </svg>
                    <span>
                      {pairData.combinedRuntime.isAvailable
                        ? `${pairData.combinedRuntime.formatted} Combined Session`
                        : 'Combined Session'}
                    </span>
                  </span>
                </div>

                <p className="df-program-explanation">{pairData.explanation}</p>

                {pairData.combinedRuntime.isAvailable && (
                  <div className="df-runtime-breakdown">
                    <span>Feature 1: {formatRuntime(pairData.movie1.runtime)}</span>
                    <span className="df-dot-sep">•</span>
                    <span>Feature 2: {formatRuntime(pairData.movie2.runtime)}</span>
                    <span className="df-dot-sep">•</span>
                    <span className="df-total-mins">{pairData.combinedRuntime.subtext}</span>
                  </div>
                )}
              </div>

              {/* The Double-Take Pair Cards Container */}
              <div className="df-cards-grid">
                {/* Feature 1 */}
                <DoubleFeatureMovieCard
                  billPosition="FEATURE 1"
                  movie={pairData.movie1}
                  onOpenDetails={onOpenDetails}
                  onOpenTrailer={onOpenTrailer}
                  isWatchlisted={isMovieWatchlisted(pairData.movie1.id)}
                  onToggleWatchlist={onToggleWatchlist}
                />

                {/* Cinematic Intermission Bridge */}
                <div className="df-intermission-bridge" aria-hidden="true">
                  <div className="df-bridge-line" />
                  <div className="df-bridge-disc">
                    <span className="df-bridge-text">INTERMISSION</span>
                    <span className="df-bridge-plus">+</span>
                  </div>
                  <div className="df-bridge-line" />
                </div>

                {/* Feature 2 */}
                <DoubleFeatureMovieCard
                  billPosition="FEATURE 2"
                  movie={pairData.movie2}
                  onOpenDetails={onOpenDetails}
                  onOpenTrailer={onOpenTrailer}
                  isWatchlisted={isMovieWatchlisted(pairData.movie2.id)}
                  onToggleWatchlist={onToggleWatchlist}
                />
              </div>
            </div>
          )}
        </div>
      </section>
    </main>
  )
}

function DoubleFeatureMovieCard({
  billPosition,
  movie,
  onOpenDetails,
  onOpenTrailer,
  isWatchlisted,
  onToggleWatchlist,
}) {
  const [imageError, setImageError] = useState(false)

  const posterSource = movie?.poster_path
  const posterUrl = imageError || !posterSource ? FALLBACK_POSTER : getPosterUrl(posterSource, 'w500')
  const backdropSource = movie?.backdrop_path || movie?.poster_path
  const backdropUrl = backdropSource ? getBackdropUrl(backdropSource, 'w780') : null

  const title = movie?.name || movie?.title || movie?.Title || 'Untitled'
  const releaseYear = (movie?.first_air_date || movie?.release_date) ? (movie.first_air_date || movie.release_date).slice(0, 4) : '—'
  const formattedDate = formatReleaseDate(movie?.first_air_date || movie?.release_date)
  const rating = formatRating(movie?.vote_average)
  const runtime = movie?.seasons_info || formatRuntime(movie?.runtime)
  const genres = Array.isArray(movie?.genres)
    ? movie.genres.map((g) => g.name || g).slice(0, 3)
    : []

  return (
    <article className="df-film-card">
      {/* Background Ambience Backdrop */}
      {backdropUrl && (
        <div className="df-card-ambient-backdrop" style={{ backgroundImage: `url(${backdropUrl})` }} />
      )}

      {/* Bill Position Tag & Header Row */}
      <div className="df-card-top-bar">
        <div className="df-card-position-pill">
          <span className="df-pos-dot" />
          <span className="df-pos-label">{billPosition}</span>
        </div>
        {releaseYear !== '—' && <span className="df-card-year-tag">{releaseYear}</span>}
      </div>

      <div className="df-card-inner">
        {/* Poster Frame */}
        <div className="df-poster-frame" onClick={() => onOpenDetails?.(movie)} role="button" tabIndex={0} onKeyDown={(e) => e.key === 'Enter' && onOpenDetails?.(movie)} aria-label={`View details for ${title}`}>
          <img
            src={posterUrl}
            alt={`Poster for ${title}`}
            className="df-poster-img"
            loading="lazy"
            onError={() => setImageError(true)}
          />
          <div className="df-poster-overlay">
            <span className="df-view-details-hover">Click to Inspect</span>
          </div>
        </div>

        {/* Film Details Column */}
        <div className="df-details-column">
          <div className="df-title-row">
            <h2 className="df-film-title" onClick={() => onOpenDetails?.(movie)}>
              {title}
            </h2>
          </div>

          {/* Telemetry Specs */}
          <div className="df-specs-line">
            <span className={`df-spec-rating ${rating === 'NR' ? 'not-rated-pill' : ''}`}>
              {rating === 'NR' ? (
                <span>NOT RATED</span>
              ) : (
                <>
                  <svg width="11" height="11" viewBox="0 0 24 24" fill="currentColor">
                    <polygon points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2" />
                  </svg>
                  <span>{rating}</span>
                </>
              )}
            </span>

            <span className="df-spec-sep">•</span>
            <span className="df-spec-runtime">{runtime}</span>

            {formattedDate !== '—' && (
              <>
                <span className="df-spec-sep">•</span>
                <span className="df-spec-date">{formattedDate}</span>
              </>
            )}
          </div>

          {/* Genre Badges */}
          {genres.length > 0 && (
            <div className="df-genres-row">
              {genres.map((g) => (
                <span key={g} className="df-genre-chip">
                  {g}
                </span>
              ))}
            </div>
          )}

          {/* Synopsis */}
          <p className="df-synopsis">{movie?.overview || 'Explore complete cast, crew, and verified streaming details.'}</p>

          {/* Action Row */}
          <div className="df-actions-row">
            <button
              type="button"
              className="btn btn-primary df-btn-inspect"
              onClick={() => onOpenDetails?.(movie)}
            >
              <span>View Details</span>
              <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5">
                <line x1="5" y1="12" x2="19" y2="12" />
                <polyline points="12 5 19 12 12 19" />
              </svg>
            </button>

            <button
              type="button"
              className="btn btn-secondary df-btn-trailer"
              onClick={() => onOpenTrailer?.(movie)}
              title="Watch Trailer"
            >
              <svg width="12" height="12" viewBox="0 0 24 24" fill="currentColor">
                <polygon points="5 3 19 12 5 21 5 3" />
              </svg>
              <span>Trailer</span>
            </button>

            <button
              type="button"
              className={`btn-icon df-btn-bookmark ${isWatchlisted ? 'active' : ''}`}
              onClick={() => onToggleWatchlist?.(movie)}
              title={isWatchlisted ? 'Remove from Watchlist' : 'Add to Watchlist'}
              aria-label={isWatchlisted ? `Remove ${title} from Watchlist` : `Add ${title} to Watchlist`}
            >
              <svg
                width="14"
                height="14"
                viewBox="0 0 24 24"
                fill={isWatchlisted ? 'currentColor' : 'none'}
                stroke="currentColor"
                strokeWidth="2.2"
              >
                <path d="M19 21l-7-5-7 5V5a2 2 0 0 1 2-2h10a2 2 0 0 1 2 2z" />
              </svg>
            </button>
          </div>
        </div>
      </div>
    </article>
  )
}
