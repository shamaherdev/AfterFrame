import { useEffect, useState } from 'react'
import {
  getBackdropUrl,
  getPosterUrl,
  formatRating,
  formatRuntime,
  FALLBACK_BACKDROP,
  FALLBACK_POSTER,
  FALLBACK_PORTRAIT,
  DEFAULT_WATCH_REGION,
} from '../utils/tmdbImages'
import { formatReleaseDate } from '../utils/date'
import { tmdbService } from '../services/tmdb'
import { getGenreNames } from '../utils/genres'
import { getProviderWatchUrl, PROVIDER_CATEGORIES } from '../utils/watchProviders'
import ScreenshotsGallery from './ScreenshotsGallery'
import './MovieDetailsModal.css'

export { DEFAULT_WATCH_REGION }

export default function MovieDetailsModal({
  movie,
  onClose,
  isWatchlisted,
  onToggleWatchlist,
  onWatchTrailer,
  onSelectMovie,
  onOpenPerson,
}) {
  // Prevent background body scrolling while modal is open & restore cleanly on close
  useEffect(() => {
    if (!movie) return

    const originalOverflow = document.body.style.overflow
    const originalPaddingRight = document.body.style.paddingRight
    const scrollbarWidth = window.innerWidth - document.documentElement.clientWidth

    if (scrollbarWidth > 0) {
      document.body.style.paddingRight = `${scrollbarWidth}px`
    }
    document.body.style.overflow = 'hidden'

    return () => {
      document.body.style.overflow = originalOverflow
      document.body.style.paddingRight = originalPaddingRight
    }
  }, [movie])

  // Close on Escape key
  useEffect(() => {
    const handleKeyDown = (e) => {
      if (e.key === 'Escape') onClose?.()
    }
    window.addEventListener('keydown', handleKeyDown)
    return () => window.removeEventListener('keydown', handleKeyDown)
  }, [onClose])

  if (!movie) return null

  // Key on movie.id ensures clean remount on selection change, eliminating stale backdrop flashes
  return (
    <MovieDetailsContent
      key={movie.id || movie.imdbID}
      movie={movie}
      onClose={onClose}
      isWatchlisted={isWatchlisted}
      onToggleWatchlist={onToggleWatchlist}
      onWatchTrailer={onWatchTrailer}
      onSelectMovie={onSelectMovie}
      onOpenPerson={onOpenPerson}
    />
  )
}

function MovieDetailsContent({
  movie,
  onClose,
  isWatchlisted,
  onToggleWatchlist,
  onWatchTrailer,
  onSelectMovie,
  onOpenPerson,
}) {
  const movieId = movie?.id

  // Active region resolution
  const activeRegion =
    (typeof window !== 'undefined' &&
      (localStorage.getItem('afterframe_watch_region') ||
        localStorage.getItem('user_region'))) ||
    DEFAULT_WATCH_REGION

  // Cache-hydrated initial states for instant frame-0 rendering on repeat views
  const cachedDetails = tmdbService.getCachedMovieDetails?.(movieId)
  const cachedCredits = tmdbService.getCachedMovieCredits?.(movieId)
  const cachedProviders = tmdbService.getCachedMovieWatchProviders?.(movieId)
  const cachedImages = tmdbService.getCachedMovieImages?.(movieId)
  const cachedSimilar = tmdbService.getCachedSimilarMovies?.(movieId)

  // Initial details state
  const [details, setDetails] = useState(() => ({ ...movie, ...(cachedDetails || {}) }))
  const [backdropError, setBackdropError] = useState(false)
  const [posterError, setPosterError] = useState(false)
  const [baseBackdropLoaded, setBaseBackdropLoaded] = useState(false)
  const [hiResLoaded, setHiResLoaded] = useState(false)

  // Independent progressive loading states
  const [cast, setCast] = useState(() => (cachedCredits?.cast ? cachedCredits.cast.slice(0, 8) : []))
  const [isCastLoading, setIsCastLoading] = useState(() => !cachedCredits)

  // Screenshots / stills state
  const [screenshots, setScreenshots] = useState(() => (cachedImages?.backdrops || []))
  const [isScreenshotsLoading, setIsScreenshotsLoading] = useState(() => !cachedImages)

  // Recommendations with progressive fallback hierarchy
  const [recommendations, setRecommendations] = useState(() => (cachedSimilar?.results ? cachedSimilar.results.slice(0, 7) : []))
  const [recommendationSource, setRecommendationSource] = useState('similar') // 'similar' | 'recommended' | 'discover' | 'popular'
  const [isRecsLoading, setIsRecsLoading] = useState(() => !cachedSimilar)
  const [recsError, setRecsError] = useState(false)

  const [providers, setProviders] = useState(() => {
    if (cachedProviders?.results) {
      return cachedProviders.results[activeRegion] || cachedProviders.results[DEFAULT_WATCH_REGION] || null
    }
    return null
  })
  const [isProvidersLoading, setIsProvidersLoading] = useState(() => !cachedProviders)

  const backdropSource = details.backdrop_path || details.poster_path

  // Background progressive enhancement: load high-res backdrop strictly AFTER initial w780 renders
  useEffect(() => {
    if (!backdropSource || backdropError || !baseBackdropLoaded) return
    let isCurrent = true
    const hiRes = getBackdropUrl(backdropSource, 'w1280')
    if (!hiRes || hiRes === FALLBACK_BACKDROP) return

    const img = new Image()
    img.src = hiRes
    img.onload = () => {
      if (isCurrent) setHiResLoaded(true)
    }
    img.onerror = () => {
      if (isCurrent) setHiResLoaded(false)
    }

    return () => {
      isCurrent = false
    }
  }, [backdropSource, backdropError, baseBackdropLoaded])

  // Parallelized Independent Secondary Requests with fault-tolerant cancellation
  useEffect(() => {
    if (!movieId) return
    const controller = new AbortController()
    const signal = controller.signal

    // 1. Initial details fetch (fetch full runtime, status, tagline, full genre list)
    tmdbService.getMovieDetails(movieId, signal)
      .then((res) => {
        if (res) {
          setDetails((prev) => ({ ...prev, ...(res.data || res) }))
        }
      })
      .catch((err) => {
        if (err.name !== 'AbortError') {
          console.warn(`[MovieDetails] Could not load detailed metadata for ${movieId}`, err)
        }
      })

    // 2. Independent Progressive Request: Principal Cast
    tmdbService.getMovieCredits(movieId, signal)
      .then((res) => {
        if (res) {
          const castList = res.cast || res.data?.cast || []
          setCast(castList.slice(0, 8))
        }
      })
      .catch((err) => {
        if (err.name !== 'AbortError') {
          console.warn(`[MovieDetails] Could not load credits for ${movieId}`, err)
        }
      })
      .finally(() => {
        setIsCastLoading(false)
      })

    // 3. Independent Progressive Request: Where to Watch / Streaming Providers
    tmdbService.getMovieWatchProviders(movieId, signal)
      .then((res) => {
        if (res) {
          const results = res.results || res.data?.results || {}
          setProviders(results[activeRegion] || results[DEFAULT_WATCH_REGION] || null)
        }
      })
      .catch((err) => {
        if (err.name !== 'AbortError') {
          console.warn(`[MovieDetails] Could not load watch providers for ${movieId}`, err)
        }
      })
      .finally(() => {
        setIsProvidersLoading(false)
      })

    // 4. Independent Progressive Request: Screenshots & Scene Stills
    tmdbService.getMovieImages(movieId, signal)
      .then((res) => {
        if (res && Array.isArray(res.backdrops)) {
          setScreenshots(res.backdrops)
        }
      })
      .catch((err) => {
        if (err.name !== 'AbortError') {
          console.warn(`[MovieDetails] Could not load screenshots for ${movieId}`, err)
        }
      })
      .finally(() => {
        setIsScreenshotsLoading(false)
      })

    // 5. Fallback Hierarchy for Recommendations / Similar Movies
    // Order: 1) TMDB Similar -> 2) TMDB Recommendations -> 3) Genre/Language Discover -> 4) Popular Movies -> 5) Explore Fallback
    async function loadRecommendationsWithFallbacks() {
      setIsRecsLoading(true)
      setRecsError(false)

      const dedupeAndFilter = (list) => {
        const seen = new Set()
        return (list || []).filter((item) => {
          if (!item || !item.id || item.id === movieId) return false
          if (seen.has(item.id)) return false
          seen.add(item.id)
          return true
        })
      }

      try {
        // Step 1: Directly similar movies
        try {
          const simRes = await tmdbService.getSimilarMovies(movieId, 1, signal)
          const simList = dedupeAndFilter(simRes?.results || simRes?.data?.results)
          if (simList.length > 0) {
            setRecommendations(simList.slice(0, 7))
            setRecommendationSource('similar')
            setIsRecsLoading(false)
            return
          }
        } catch (err) {
          if (err.name === 'AbortError') return
          console.warn(`[MovieDetails] Similar fetch error, continuing fallback`, err)
        }

        // Step 2: TMDB recommendations endpoint
        try {
          const recRes = await tmdbService.getMovieRecommendations(movieId, 1, signal)
          const recList = dedupeAndFilter(recRes?.results || recRes?.data?.results)
          if (recList.length > 0) {
            setRecommendations(recList.slice(0, 7))
            setRecommendationSource('recommended')
            setIsRecsLoading(false)
            return
          }
        } catch (err) {
          if (err.name === 'AbortError') return
          console.warn(`[MovieDetails] Recommendations fetch error, continuing fallback`, err)
        }

        // Step 3: Genre & Language based discovery
        try {
          const genreId = movie.genres?.[0]?.id || movie.genre_ids?.[0]
          const lang = movie.original_language
          if (genreId || lang) {
            const discRes = await tmdbService.discoverMovies(
              {
                genreId: genreId ? String(genreId) : undefined,
                originalLanguage: lang,
                sortBy: 'popularity.desc',
              },
              signal
            )
            const discList = dedupeAndFilter(discRes?.results || discRes?.data?.results)
            if (discList.length > 0) {
              setRecommendations(discList.slice(0, 7))
              setRecommendationSource('discover')
              setIsRecsLoading(false)
              return
            }
          }
        } catch (err) {
          if (err.name === 'AbortError') return
          console.warn(`[MovieDetails] Discover fallback error, continuing fallback`, err)
        }

        // Step 4: Popular movies fallback
        try {
          const popRes = await tmdbService.getPopular(1, signal)
          const popList = dedupeAndFilter(popRes?.results || popRes?.data?.results)
          if (popList.length > 0) {
            setRecommendations(popList.slice(0, 7))
            setRecommendationSource('popular')
            setIsRecsLoading(false)
            return
          }
        } catch (err) {
          if (err.name === 'AbortError') return
          console.warn(`[MovieDetails] Popular fallback error`, err)
        }

        // None of the tiers returned movies
        setRecommendations([])
        setIsRecsLoading(false)
      } catch (err) {
        if (err.name === 'AbortError') return
        console.warn(`[MovieDetails] Error executing recommendation fallback hierarchy`, err)
        setRecsError(true)
        setIsRecsLoading(false)
      }
    }

    loadRecommendationsWithFallbacks()

    return () => {
      controller.abort()
    }
  }, [movieId, activeRegion])

  const lowResBackdropUrl = backdropError ? FALLBACK_BACKDROP : getBackdropUrl(backdropSource, 'w780')
  const hiResBackdropUrl = backdropError ? null : getBackdropUrl(backdropSource, 'w1280')
  const posterSource = details.poster_path
  const posterUrl = posterError ? FALLBACK_POSTER : getPosterUrl(posterSource, 'w500')

  const formattedDate = formatReleaseDate(details.release_date || details.Year)
  const rating = formatRating(details.vote_average)
  const runtime = formatRuntime(details.runtime)
  const genres = (details.genres && details.genres.length > 0)
    ? details.genres.map((g) => g.name || g)
    : getGenreNames(details.genre_ids || [], undefined, 'movie')
  const title = details.title || details.Title || 'Untitled Film'

  const hasStreamProviders = providers?.flatrate && providers.flatrate.length > 0
  const hasFreeProviders = providers?.free && providers.free.length > 0
  const hasAdsProviders = providers?.ads && providers.ads.length > 0
  const hasRentProviders = providers?.rent && providers.rent.length > 0
  const hasBuyProviders = providers?.buy && providers.buy.length > 0
  const hasAnyProviders = PROVIDER_CATEGORIES.some((cat) => providers?.[cat.key]?.length > 0)

  const recommendationHeading =
    recommendationSource === 'similar'
      ? 'SIMILAR MOVIES'
      : recommendationSource === 'recommended'
      ? 'YOU MAY ALSO LIKE'
      : 'DISCOVER MORE'

  // Maximum seven cards in recommendation section
  const displayedRecs = recommendations.slice(0, 7)

  return (
    <div
      className="modal-backdrop-immersive"
      role="dialog"
      aria-modal="true"
      aria-labelledby="movie-details-title"
    >
      {/* 1. Full-Viewport Immersive Backdrop Artwork Layer */}
      <div className="fullscreen-backdrop-layer" aria-hidden="true">
        {lowResBackdropUrl && !backdropError ? (
          <>
            <img
              src={lowResBackdropUrl}
              alt=""
              className="fullscreen-backdrop-img base-backdrop"
              fetchPriority="high"
              decoding="async"
              onLoad={() => setBaseBackdropLoaded(true)}
              onError={() => setBackdropError(true)}
            />
            {hiResLoaded && hiResBackdropUrl && (
              <img
                src={hiResBackdropUrl}
                alt=""
                className="fullscreen-backdrop-img enhanced-backdrop"
                decoding="async"
                onError={() => setHiResLoaded(false)}
              />
            )}
          </>
        ) : (
          <div className="fullscreen-backdrop-fallback"></div>
        )}
        <div className="backdrop-gradient-linear"></div>
        <div className="backdrop-gradient-vignette"></div>
      </div>

      {/* 2. Scrollable Viewport Container */}
      <div
        className="cinematic-scroll-viewport"
        onClick={(e) => {
          if (e.target === e.currentTarget) onClose?.()
        }}
      >
        {/* 3. Translucent Editorial Information Panel */}
        <div className="cinematic-details-panel" onClick={(e) => e.stopPropagation()}>
          {/* Integrated Close Button pinned to upper-right corner */}
          <div className="panel-close-anchor">
            <button
              type="button"
              className="details-panel-close-btn"
              onClick={onClose}
              aria-label="Close movie details (Esc)"
              title="Close details (Esc)"
              autoFocus
            >
              <svg
                width="16"
                height="16"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2.5"
                strokeLinecap="round"
                strokeLinejoin="round"
                aria-hidden="true"
              >
                <line x1="18" y1="6" x2="6" y2="18" />
                <line x1="6" y1="6" x2="18" y2="18" />
              </svg>
            </button>
          </div>

          {/* Primary Details Area: Poster & Action Buttons Left, Editorial Narrative Right */}
          <div className="dossier-layout-grid">
            {/* Left Column: 2:3 Poster & Primary Actions */}
            <div className="dossier-poster-column">
              <div className="poster-frame">
                {posterUrl && !posterError ? (
                  <img
                    src={posterUrl}
                    alt={title}
                    className="dossier-poster-img"
                    onError={() => setPosterError(true)}
                  />
                ) : (
                  <div className="dossier-poster-fallback">
                    <div className="fallback-play-circle">
                      <svg width="22" height="22" viewBox="0 0 24 24" fill="#38BDF8">
                        <polygon points="5 3 19 12 5 21 5 3" />
                      </svg>
                    </div>
                    <span className="fallback-brand">AFTERFRAME</span>
                    <span className="fallback-text">NO POSTER AVAILABLE</span>
                  </div>
                )}
              </div>

              {/* Action Buttons Cluster */}
              <div className="poster-actions-cluster">
                <button
                  type="button"
                  className="btn btn-primary action-full-btn"
                  onClick={() => {
                    onClose?.()
                    onWatchTrailer?.(details)
                  }}
                >
                  <svg width="14" height="14" viewBox="0 0 24 24" fill="currentColor">
                    <polygon points="5 3 19 12 5 21 5 3" />
                  </svg>
                  <span>Play Trailer</span>
                </button>

                <button
                  type="button"
                  className={`btn btn-secondary action-full-btn ${isWatchlisted ? 'watchlist-active' : ''}`}
                  onClick={() => onToggleWatchlist?.(details)}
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
                  <span>{isWatchlisted ? 'Saved to Watchlist' : 'Add to Watchlist'}</span>
                </button>
              </div>
            </div>

            {/* Right Column: Editorial Narrative & Overview */}
            <div className="dossier-editorial-column">
              {/* Meta Eyebrow Badges */}
              <div className="dossier-eyebrow-row">
                <span className={`rating-pill ${rating === 'NR' ? 'not-rated-pill' : ''}`}>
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
                {details.vote_count ? (
                  <span className="eyebrow-meta-item">
                    {Number(details.vote_count).toLocaleString()} reviews
                  </span>
                ) : null}
                {formattedDate && formattedDate !== '—' && (
                  <span className="eyebrow-meta-item date-tag">{formattedDate}</span>
                )}
                {runtime && <span className="eyebrow-meta-item">{runtime}</span>}
                {details.status && (
                  <span className="status-badge">{details.status}</span>
                )}
              </div>

              {/* Cinematic Main Title */}
              <h1 id="movie-details-title" className="dossier-main-title">
                {title}
              </h1>

              {/* Tagline */}
              {details.tagline && (
                <p className="dossier-tagline">&ldquo;{details.tagline}&rdquo;</p>
              )}

              {/* Genres Chips */}
              {genres.length > 0 && (
                <div className="dossier-genre-chips" aria-label="Genres">
                  {genres.map((genre) => (
                    <span key={genre} className="details-genre-chip">
                      {genre}
                    </span>
                  ))}
                </div>
              )}

              {/* Overview Block */}
              <div className="dossier-overview-block">
                <span className="editorial-label">Overview</span>
                <p className="dossier-overview-text">
                  {details.overview || 'Overview currently unavailable.'}
                </p>
              </div>

              {/* Where to Watch Block (Flows naturally in right column beneath overview) */}
              <div className="dossier-providers-block">
                <div className="providers-header-row">
                  <span className="editorial-label">Where to Watch</span>
                  <span className="region-indicator">
                    Region: {activeRegion === 'IN' ? `India (${DEFAULT_WATCH_REGION})` : activeRegion}
                  </span>
                </div>

                {isProvidersLoading ? (
                  <div className="providers-loading-row">
                    <span className="mini-spinner" aria-hidden="true"></span>
                    <span>Checking streaming availability...</span>
                  </div>
                ) : hasAnyProviders ? (
                  <div className="providers-categories-list">
                    {PROVIDER_CATEGORIES.map((category) => {
                      const categoryProviders = providers[category.key]
                      if (!Array.isArray(categoryProviders) || categoryProviders.length === 0) {
                        return null
                      }
                      return (
                        <div className="provider-category-row" key={category.key}>
                          <span className="provider-type-label">{category.label}:</span>
                          <div className="provider-badges-group">
                            {categoryProviders.map((prov) => {
                              const watchUrl = getProviderWatchUrl(prov, title, 'movie', providers.link)
                              return (
                                <a
                                  key={prov.provider_id}
                                  href={watchUrl}
                                  target="_blank"
                                  rel="noopener noreferrer"
                                  className="provider-badge"
                                  title={`Watch ${title} on ${prov.provider_name}`}
                                  aria-label={`Watch ${title} on ${prov.provider_name} (opens in new tab)`}
                                >
                                  {prov.logo_path && (
                                    <img
                                      src={`https://image.tmdb.org/t/p/w92${prov.logo_path}`}
                                      alt={prov.provider_name}
                                      className="provider-logo"
                                      onError={(e) => { e.currentTarget.style.display = 'none' }}
                                    />
                                  )}
                                  <span className="provider-name">{prov.provider_name}</span>
                                </a>
                              )
                            })}
                          </div>
                        </div>
                      )
                    })}
                  </div>
                ) : (
                  <p className="no-providers-note">
                    No verified digital streaming, rental, or purchase providers are currently listed for this title in India.
                  </p>
                )}
              </div>
            </div>
          </div>

          {/* Full-Width Principal Cast Grid (Spans complete panel width) */}
          <div className="dossier-fullwidth-section dossier-cast-block">
            <span className="editorial-label">Principal Cast</span>
            {isCastLoading ? (
              <div className="cast-loading-row">
                <span className="mini-spinner" aria-hidden="true"></span>
                <span>Retrieving credited ensemble...</span>
              </div>
            ) : cast.length > 0 ? (
              <div className="cast-grid">
                {cast.map((actor) => {
                  const hasValidId = Boolean(actor.id)
                  const portraitSrc = actor.profile_path
                    ? `https://image.tmdb.org/t/p/w185${actor.profile_path}`
                    : FALLBACK_PORTRAIT

                  const handleClick = (e) => {
                    e.stopPropagation()
                    if (hasValidId && onOpenPerson) {
                      onOpenPerson(actor.id)
                    }
                  }

                  return (
                    <button
                      key={actor.id || actor.name}
                      type="button"
                      className={`cast-card ${hasValidId ? 'cast-card-clickable' : ''}`}
                      onClick={handleClick}
                      disabled={!hasValidId}
                      aria-label={hasValidId ? `View profile of ${actor.name}` : actor.name}
                    >
                      <img
                        src={portraitSrc}
                        alt={`Portrait of ${actor.name}`}
                        className="cast-profile-thumb"
                        onError={(e) => {
                          e.currentTarget.src = FALLBACK_PORTRAIT
                        }}
                      />
                      <div className="cast-card-info">
                        <span className="actor-real-name">{actor.name}</span>
                        {actor.character && (
                          <span className="actor-role">{actor.character}</span>
                        )}
                      </div>
                    </button>
                  )
                })}
              </div>
            ) : (
              <p className="no-cast-note">Cast details currently unavailable for this production.</p>
            )}
          </div>

          {/* Full-Width Theatrical Release & Language Metadata (Natural spacing below Cast) */}
          {(details.release_date || details.original_language) && (
            <div className="release-details-row fullwidth-meta-strip">
              {details.release_date && (
                <>
                  <span className="release-label">Theatrical Release:</span>
                  <span className="release-val">{formattedDate}</span>
                </>
              )}
              {details.release_date && details.original_language && (
                <span className="sep">•</span>
              )}
              {details.original_language && (
                <>
                  <span className="release-label">Original Language:</span>
                  <span className="release-val">{details.original_language.toUpperCase()}</span>
                </>
              )}
            </div>
          )}

          {/* Full-Width Screenshots / Scene Stills Gallery */}
          <ScreenshotsGallery
            images={screenshots}
            isLoading={isScreenshotsLoading}
            title={title}
            posterPath={details.poster_path || movie?.poster_path}
            backdropPath={details.backdrop_path || movie?.backdrop_path}
          />

          {/* Full-Width Recommendations / Similar Movies Gallery (7 Cards per row on desktop) */}
          <div className="dossier-fullwidth-section dossier-similar-block">
            <div className="similar-section-header">
              <span className="editorial-label">{recommendationHeading}</span>
            </div>

            {isRecsLoading ? (
              <div className="similar-loading-row">
                <span className="mini-spinner" aria-hidden="true"></span>
                <span>Discovering related cinema...</span>
              </div>
            ) : recommendations.length > 0 ? (
              <div className="similar-movies-grid">
                {displayedRecs.map((sim) => {
                  const simRating = formatRating(sim.vote_average)
                  const hasRating = simRating && simRating !== '0.0' && simRating !== '—'
                  return (
                    <button
                      key={sim.id}
                      type="button"
                      className="similar-movie-item"
                      onClick={() => onSelectMovie?.(sim)}
                      title={`Explore ${sim.title}`}
                    >
                      <div className="similar-thumb-wrap">
                        <img
                          src={getPosterUrl(sim.poster_path, 'w342')}
                          alt={sim.title}
                          className="similar-thumb-img"
                          onError={(e) => {
                            e.currentTarget.src = FALLBACK_POSTER
                          }}
                        />
                        {hasRating && (
                          <div className="similar-movie-rating-badge">
                            <svg width="8" height="8" viewBox="0 0 24 24" fill="currentColor">
                              <polygon points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2" />
                            </svg>
                            <span>{simRating}</span>
                          </div>
                        )}
                      </div>
                      <div className="similar-movie-info">
                        <span className="similar-movie-name">{sim.title}</span>
                        <span className="similar-movie-year">
                          {formatReleaseDate(sim.release_date)}
                        </span>
                      </div>
                    </button>
                  )
                })}
              </div>
            ) : (
              <div className="recommendations-fallback-card">
                <div className="fallback-card-content">
                  <span className="fallback-card-eyebrow">CINEMATIC DISCOVERY</span>
                  <h3 className="fallback-card-title">Explore Curated Cinema</h3>
                  <p className="fallback-card-desc">
                    Explore curated film movements, genre collections, and latest releases in our catalog.
                  </p>
                  <button
                    type="button"
                    className="btn btn-primary btn-sm fallback-explore-btn"
                    onClick={() => {
                      onClose?.()
                      window.location.hash = '#/genres'
                    }}
                  >
                    <span>Explore Movies</span>
                    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                      <line x1="5" y1="12" x2="19" y2="12" />
                      <polyline points="12 5 19 12 12 19" />
                    </svg>
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  )
}
