import { useEffect, useState, useRef } from 'react'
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
import { formatDateDDMMYYYY } from '../utils/date'
import { tmdbService } from '../services/tmdb'
import { getProviderWatchUrl, PROVIDER_CATEGORIES } from '../utils/watchProviders'
import { getGenreNames } from '../utils/genres'
import ScreenshotsGallery from './ScreenshotsGallery'
import './MovieDetailsModal.css'
import './SeriesDetailsModal.css'

// Episode Still image helper with fallback
function getEpisodeStillUrl(path) {
  if (!path || typeof path !== 'string' || path.trim() === '' || path === 'null') {
    return null
  }
  return `https://image.tmdb.org/t/p/w300${path.startsWith('/') ? path : `/${path}`}`
}

// Clean season label helper according to TMDB season specs
function formatSeasonLabel(season, seriesName = '') {
  if (!season) return 'Season 1'
  const num = season.season_number
  if (num === 0) {
    return 'Specials'
  }
  const rawName = (season.name || '').trim()
  const cleanSeries = (seriesName || '').trim().toLowerCase()

  // If no name, or matches series title, or matches series title + number (e.g. "Link Click", "Link Click 2")
  if (!rawName || rawName.toLowerCase() === cleanSeries || rawName.toLowerCase().startsWith(cleanSeries)) {
    return `Season ${num}`
  }

  // If it's already "Season X", keep consistent
  if (/^season\s*\d+$/i.test(rawName)) {
    return `Season ${num}`
  }

  return `Season ${num}`
}

function formatEpisodeCount(count) {
  if (typeof count !== 'number' || count <= 0) return ''
  return `${count} ${count === 1 ? 'episode' : 'episodes'}`
}

/**
 * Custom Accessible Modern Season Dropdown matching AfterFrame Liquid Glass Aesthetic
 */
function CustomSeasonSelector({ seasons = [], selectedSeasonNumber, onSelectSeason, seriesName = '' }) {
  const [isOpen, setIsOpen] = useState(false)
  const dropdownRef = useRef(null)

  // Close on outside click
  useEffect(() => {
    function handleClickOutside(e) {
      if (dropdownRef.current && !dropdownRef.current.contains(e.target)) {
        setIsOpen(false)
      }
    }
    if (isOpen) {
      document.addEventListener('mousedown', handleClickOutside)
      return () => document.removeEventListener('mousedown', handleClickOutside)
    }
  }, [isOpen])

  // Keyboard navigation & Escape
  useEffect(() => {
    function handleKeyDown(e) {
      if (!isOpen) return
      if (e.key === 'Escape') {
        setIsOpen(false)
      } else if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
        e.preventDefault()
        const currentIndex = seasons.findIndex((s) => s.season_number === selectedSeasonNumber)
        const nextIndex = e.key === 'ArrowDown'
          ? Math.min(seasons.length - 1, currentIndex + 1)
          : Math.max(0, currentIndex - 1)
        if (seasons[nextIndex]) {
          onSelectSeason(seasons[nextIndex].season_number)
        }
      }
    }
    window.addEventListener('keydown', handleKeyDown)
    return () => window.removeEventListener('keydown', handleKeyDown)
  }, [isOpen, seasons, selectedSeasonNumber, onSelectSeason])

  const selectedSeason = seasons.find((s) => s.season_number === selectedSeasonNumber) || seasons[0] || {}
  const selectedLabel = formatSeasonLabel(selectedSeason, seriesName)
  const selectedCount = formatEpisodeCount(selectedSeason.episode_count)

  return (
    <div className="season-select-wrapper custom-season-select-wrapper" id="series-season-select" ref={dropdownRef}>
      <button
        type="button"
        id="series-season-select-trigger"
        className={`custom-season-trigger ${isOpen ? 'is-open' : ''}`}
        onClick={() => setIsOpen((prev) => !prev)}
        aria-haspopup="listbox"
        aria-expanded={isOpen}
        aria-label={`Select season. Currently selected: ${selectedLabel}${selectedCount ? ` (${selectedCount})` : ''}`}
      >
        <span className="season-trigger-label">{selectedLabel}</span>
        {selectedCount && (
          <span className="season-trigger-badge">{selectedCount}</span>
        )}
        <svg
          className={`season-trigger-chevron ${isOpen ? 'is-rotated' : ''}`}
          width="12"
          height="12"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="2.5"
          strokeLinecap="round"
          strokeLinejoin="round"
          aria-hidden="true"
        >
          <polyline points="6 9 12 15 18 9" />
        </svg>
      </button>

      {isOpen && (
        <div
          className="custom-season-dropdown-panel"
          role="listbox"
          aria-label="Available series seasons"
        >
          {seasons.map((s) => {
            const isSelected = s.season_number === selectedSeasonNumber
            const label = formatSeasonLabel(s, seriesName)
            const count = formatEpisodeCount(s.episode_count)

            return (
              <button
                key={s.id || s.season_number}
                type="button"
                role="option"
                aria-selected={isSelected}
                className={`season-dropdown-option ${isSelected ? 'is-selected' : ''}`}
                onClick={() => {
                  onSelectSeason(s.season_number)
                  setIsOpen(false)
                }}
              >
                <div className="option-label-group">
                  <span className="option-season-name">{label}</span>
                  {count && <span className="option-season-count">{count}</span>}
                </div>
                {isSelected && (
                  <span className="option-check-icon" aria-hidden="true">
                    <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
                      <polyline points="20 6 9 17 4 12" />
                    </svg>
                  </span>
                )}
              </button>
            )
          })}
        </div>
      )}
    </div>
  )
}

export default function SeriesDetailsModal({
  series,
  onClose,
  isWatchlisted,
  onToggleWatchlist,
  onWatchTrailer,
  onSelectSeries,
  onOpenPerson,
}) {
  // Prevent background body scrolling while modal is open & restore cleanly on close
  useEffect(() => {
    if (!series) return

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
  }, [series])

  // Close on Escape key
  useEffect(() => {
    const handleKeyDown = (e) => {
      if (e.key === 'Escape') onClose?.()
    }
    window.addEventListener('keydown', handleKeyDown)
    return () => window.removeEventListener('keydown', handleKeyDown)
  }, [onClose])

  if (!series) return null

  return (
    <SeriesDetailsContent
      key={series.id}
      series={series}
      onClose={onClose}
      isWatchlisted={isWatchlisted}
      onToggleWatchlist={onToggleWatchlist}
      onWatchTrailer={onWatchTrailer}
      onSelectSeries={onSelectSeries}
      onOpenPerson={onOpenPerson}
    />
  )
}

function SeriesDetailsContent({
  series,
  onClose,
  isWatchlisted,
  onToggleWatchlist,
  onWatchTrailer,
  onSelectSeries,
  onOpenPerson,
}) {
  const seriesId = series?.id

  // Active region resolution
  const activeRegion =
    (typeof window !== 'undefined' &&
      (localStorage.getItem('afterframe_watch_region') ||
        localStorage.getItem('user_region'))) ||
    DEFAULT_WATCH_REGION

  // Cache-hydrated initial states for instant frame-0 rendering on repeat views
  const cachedDetails = tmdbService.getCachedTVDetails?.(seriesId)
  const cachedCredits = tmdbService.getCachedTVCredits?.(seriesId)
  const cachedProviders = tmdbService.getCachedTVWatchProviders?.(seriesId)
  const cachedImages = tmdbService.getCachedTVImages?.(seriesId)
  const cachedSimilar = tmdbService.getCachedTVSimilar?.(seriesId)

  const [details, setDetails] = useState(() => ({ ...series, ...(cachedDetails || {}) }))
  const [backdropError, setBackdropError] = useState(false)
  const [posterError, setPosterError] = useState(false)
  const [baseBackdropLoaded, setBaseBackdropLoaded] = useState(false)
  const [hiResLoaded, setHiResLoaded] = useState(false)

  // Progressive states
  const [cast, setCast] = useState(() => (cachedCredits?.cast ? cachedCredits.cast.slice(0, 8) : []))
  const [isCastLoading, setIsCastLoading] = useState(() => !cachedCredits)

  // Screenshots / stills state
  const [screenshots, setScreenshots] = useState(() => (cachedImages?.backdrops || []))
  const [isScreenshotsLoading, setIsScreenshotsLoading] = useState(() => !cachedImages)

  // Recommendations with progressive fallback hierarchy
  const [similarSeries, setSimilarSeries] = useState(() => (cachedSimilar?.results ? cachedSimilar.results.slice(0, 7) : []))
  const [recommendationSource, setRecommendationSource] = useState('recommended') // 'recommended' | 'similar' | 'discover' | 'popular'
  const [isSimilarLoading, setIsSimilarLoading] = useState(() => !cachedSimilar)
  const [similarError, setSimilarError] = useState(false)

  const [providers, setProviders] = useState(() => {
    if (cachedProviders?.results) {
      return cachedProviders.results[activeRegion] || cachedProviders.results[DEFAULT_WATCH_REGION] || null
    }
    return null
  })
  const [isProvidersLoading, setIsProvidersLoading] = useState(() => !cachedProviders)

  // Season & Episodes State
  const [selectedSeasonNumber, setSelectedSeasonNumber] = useState(() => {
    if (Array.isArray(cachedDetails?.seasons) && cachedDetails.seasons.length > 0) {
      const firstNonSpecial = cachedDetails.seasons.find((s) => s.season_number > 0) || cachedDetails.seasons[0]
      return firstNonSpecial.season_number
    }
    return 1
  })
  const [seasonData, setSeasonData] = useState({}) // Cache: { [seasonNum]: seasonObj }
  const [isSeasonLoading, setIsSeasonLoading] = useState(false)
  const [seasonError, setSeasonError] = useState(null)
  const [expandedEpisodes, setExpandedEpisodes] = useState({}) // { [epId]: boolean }
  const [isEpisodesExpanded, setIsEpisodesExpanded] = useState(false)

  const backdropSource = details.backdrop_path || details.poster_path

  // Progressive image upgrade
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
    if (!seriesId) return
    const controller = new AbortController()
    const signal = controller.signal

    // 1. Initial TV details fetch
    tmdbService.getTVDetails(seriesId, signal)
      .then((res) => {
        if (res) {
          const data = res.data || res
          setDetails((prev) => ({ ...prev, ...data }))

          // Auto-select first real season if not already set or defaulted to 1 when season 1 doesn't exist
          if (Array.isArray(data.seasons) && data.seasons.length > 0) {
            setSelectedSeasonNumber((prev) => {
              const hasPrev = data.seasons.some((s) => s.season_number === prev)
              if (hasPrev) return prev
              const firstNonSpecial = data.seasons.find((s) => s.season_number > 0) || data.seasons[0]
              return firstNonSpecial.season_number
            })
          }
        }
      })
      .catch((err) => {
        if (err.name !== 'AbortError') {
          console.warn(`[SeriesDetails] Could not load detailed TV metadata for ${seriesId}`, err)
        }
      })

    // 2. Independent Progressive Request: Principal Cast
    tmdbService.getTVCredits(seriesId, signal)
      .then((res) => {
        if (res) {
          const castList = res.cast || res.data?.cast || []
          setCast(castList.slice(0, 8))
        }
      })
      .catch((err) => {
        if (err.name !== 'AbortError') {
          console.warn(`[SeriesDetails] Could not load credits for ${seriesId}`, err)
        }
      })
      .finally(() => {
        setIsCastLoading(false)
      })

    // 3. Independent Progressive Request: Where to Watch / Streaming Providers
    tmdbService.getTVWatchProviders(seriesId, signal)
      .then((res) => {
        if (res) {
          const results = res.results || res.data?.results || {}
          setProviders(results[activeRegion] || results[DEFAULT_WATCH_REGION] || null)
        }
      })
      .catch((err) => {
        if (err.name !== 'AbortError') {
          console.warn(`[SeriesDetails] Could not load watch providers for ${seriesId}`, err)
        }
      })
      .finally(() => {
        setIsProvidersLoading(false)
      })

    // 4. Independent Progressive Request: Screenshots & Scene Stills
    tmdbService.getTVImages(seriesId, signal)
      .then((res) => {
        if (res && Array.isArray(res.backdrops)) {
          setScreenshots(res.backdrops)
        }
      })
      .catch((err) => {
        if (err.name !== 'AbortError') {
          console.warn(`[SeriesDetails] Could not load screenshots for ${seriesId}`, err)
        }
      })
      .finally(() => {
        setIsScreenshotsLoading(false)
      })

    // 5. Fallback Hierarchy for Series Recommendations
    // Order: 1) Recommendations / Similar -> 2) TV Discover by genre & language -> 3) Popular TV -> 4) Explore Fallback
    async function loadSimilarWithFallbacks() {
      setIsSimilarLoading(true)
      setSimilarError(false)

      const dedupeAndFilter = (list) => {
        const seen = new Set()
        return (list || []).filter((item) => {
          if (!item || !item.id || item.id === seriesId) return false
          if (seen.has(item.id)) return false
          seen.add(item.id)
          return true
        })
      }

      try {
        // Step 1: TMDB TV Recommendations endpoint
        try {
          const recRes = await tmdbService.getTVRecommendations(seriesId, 1, signal)
          const recList = dedupeAndFilter(recRes?.results || recRes?.data?.results)
          if (recList.length > 0) {
            setSimilarSeries(recList.slice(0, 7))
            setRecommendationSource('recommended')
            setIsSimilarLoading(false)
            return
          }
        } catch (err) {
          if (err.name === 'AbortError') return
          // Continue to similar
        }

        // Step 1b: TMDB TV Similar endpoint
        try {
          const simRes = await tmdbService.getTVSimilar(seriesId, 1, signal)
          const simList = dedupeAndFilter(simRes?.results || simRes?.data?.results)
          if (simList.length > 0) {
            setSimilarSeries(simList.slice(0, 7))
            setRecommendationSource('similar')
            setIsSimilarLoading(false)
            return
          }
        } catch (err) {
          if (err.name === 'AbortError') return
          // Continue to discover
        }

        // Step 2: Discover TV by genre and language
        try {
          const genreId = series.genres?.[0]?.id || series.genre_ids?.[0]
          const lang = series.original_language
          if (genreId || lang) {
            const discRes = await tmdbService.discoverTV(
              {
                genreId: genreId ? String(genreId) : undefined,
                originalLanguage: lang,
                sortBy: 'popularity.desc',
              },
              signal
            )
            const discList = dedupeAndFilter(discRes?.results || discRes?.data?.results)
            if (discList.length > 0) {
              setSimilarSeries(discList.slice(0, 7))
              setRecommendationSource('discover')
              setIsSimilarLoading(false)
              return
            }
          }
        } catch (err) {
          if (err.name === 'AbortError') return
          console.warn(`[SeriesDetails] Discover TV fallback error`, err)
        }

        // Step 3: Popular TV series fallback
        try {
          const popRes = await tmdbService.getPopularTV(1, signal)
          const popList = dedupeAndFilter(popRes?.results || popRes?.data?.results)
          if (popList.length > 0) {
            setSimilarSeries(popList.slice(0, 7))
            setRecommendationSource('popular')
            setIsSimilarLoading(false)
            return
          }
        } catch (err) {
          if (err.name === 'AbortError') return
          console.warn(`[SeriesDetails] Popular TV fallback error`, err)
        }

        // None yielded results
        setSimilarSeries([])
        setIsSimilarLoading(false)
      } catch (err) {
        if (err.name === 'AbortError') return
        console.warn(`[SeriesDetails] Error executing series recommendation fallback hierarchy`, err)
        setSimilarError(true)
        setIsSimilarLoading(false)
      }
    }

    loadSimilarWithFallbacks()

    return () => {
      controller.abort()
    }
  }, [seriesId, activeRegion])

  // 6. Load Episodes on-demand strictly when expanded or season changes while expanded
  useEffect(() => {
    if (!isEpisodesExpanded || !seriesId || selectedSeasonNumber === null || selectedSeasonNumber === undefined) return
    if (seasonData[selectedSeasonNumber]) return // Already cached

    const controller = new AbortController()
    const signal = controller.signal
    setIsSeasonLoading(true)
    setSeasonError(null)

    async function fetchSeason() {
      try {
        const res = await tmdbService.getTVSeason(seriesId, selectedSeasonNumber, signal)
        setSeasonData((prev) => ({
          ...prev,
          [selectedSeasonNumber]: res.data || res,
        }))
      } catch (err) {
        if (err.name === 'AbortError') return
        console.error(`[SeriesDetails] Error fetching season ${selectedSeasonNumber}`, err)
        setSeasonError('Unable to load episodes for this season. Please check connection and retry.')
      } finally {
        setIsSeasonLoading(false)
      }
    }

    fetchSeason()
    return () => {
      controller.abort()
    }
  }, [seriesId, selectedSeasonNumber, isEpisodesExpanded, seasonData])

  const lowResBackdropUrl = backdropError ? FALLBACK_BACKDROP : getBackdropUrl(backdropSource, 'w780')
  const hiResBackdropUrl = backdropError ? null : getBackdropUrl(backdropSource, 'w1280')
  const posterSource = details.poster_path
  const posterUrl = posterError ? FALLBACK_POSTER : getPosterUrl(posterSource, 'w500')

  const title = details.name || details.original_name || 'Untitled TV Series'
  const firstAirYear = details.first_air_date ? details.first_air_date.slice(0, 4) : '—'
  const lastAirYear = details.last_air_date ? details.last_air_date.slice(0, 4) : ''
  const yearSpan = lastAirYear && lastAirYear !== firstAirYear ? `${firstAirYear} – ${lastAirYear}` : firstAirYear
  const rating = formatRating(details.vote_average)
  const genres =
    details.genres && details.genres.length > 0
      ? details.genres.map((g) => g.name || g)
      : getGenreNames(details.genre_ids, undefined, 'tv')
  const episodeRuntime = details.episode_run_time?.[0] ? formatRuntime(details.episode_run_time[0]) : null

  const seasonsList = Array.isArray(details.seasons) ? details.seasons : []
  const currentSeason = seasonData[selectedSeasonNumber]
  const episodesList = Array.isArray(currentSeason?.episodes) ? currentSeason.episodes : []

  const hasStreamProviders = providers?.flatrate && providers.flatrate.length > 0
  const hasFreeProviders = providers?.free && providers.free.length > 0
  const hasAdsProviders = providers?.ads && providers.ads.length > 0
  const hasRentProviders = providers?.rent && providers.rent.length > 0
  const hasBuyProviders = providers?.buy && providers.buy.length > 0
  const hasAnyProviders = PROVIDER_CATEGORIES.some((cat) => providers?.[cat.key]?.length > 0)

  const normalizedSeriesForWatchlist = {
    ...details,
    media_type: 'tv',
    title: title,
    name: title,
    first_air_date: details.first_air_date || '',
    release_date: details.first_air_date || '',
  }

  const recommendationHeading =
    recommendationSource === 'recommended' || recommendationSource === 'similar'
      ? 'RECOMMENDED SERIES'
      : 'YOU MAY ALSO LIKE'

  // Maximum seven cards in recommendation section
  const displayedSimilar = similarSeries.slice(0, 7)

  return (
    <div
      className="modal-backdrop-immersive"
      role="dialog"
      aria-modal="true"
      aria-labelledby="series-details-title"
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
          {/* Close button pinned to upper-right */}
          <div className="panel-close-anchor">
            <button
              type="button"
              className="details-panel-close-btn"
              onClick={onClose}
              aria-label="Close series details (Esc)"
              title="Close details (Esc)"
              autoFocus
            >
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                <line x1="18" y1="6" x2="6" y2="18" />
                <line x1="6" y1="6" x2="18" y2="18" />
              </svg>
            </button>
          </div>

          {/* Primary Layout Grid: Poster & Actions Left, Editorial Narrative Right */}
          <div className="dossier-layout-grid">
            {/* Left Column: Poster & Primary Actions */}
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
                    <span className="fallback-text">SERIES PREVIEW</span>
                  </div>
                )}
              </div>

              {/* Primary Action Buttons */}
              <div className="poster-actions-cluster">
                <button
                  type="button"
                  className="btn btn-primary action-full-btn"
                  onClick={() => {
                    onClose?.()
                    onWatchTrailer?.(normalizedSeriesForWatchlist)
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
                  onClick={() => onToggleWatchlist?.(normalizedSeriesForWatchlist)}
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

            {/* Right Column: Editorial Narrative & Specs */}
            <div className="dossier-editorial-column">
              {/* Eyebrow row with telemetry pills */}
              <div className="dossier-eyebrow-row dossier-meta-ribbon">
                <span className={`rating-pill meta-badge-group rating-badge ${rating === 'NR' ? 'not-rated-pill' : ''}`}>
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
                {yearSpan && yearSpan !== '—' && (
                  <span className="eyebrow-meta-item date-tag">{yearSpan}</span>
                )}
                {details.number_of_seasons ? (
                  <span className="eyebrow-meta-item">
                    {details.number_of_seasons} Season{details.number_of_seasons > 1 ? 's' : ''}
                  </span>
                ) : null}
                {episodeRuntime && (
                  <span className="eyebrow-meta-item">{episodeRuntime} / ep</span>
                )}
                {details.status && (
                  <span className="status-badge">{details.status}</span>
                )}
              </div>

              {/* Series Title */}
              <h1 id="series-details-title" className="dossier-main-title">
                {title}
              </h1>

              {/* Tagline */}
              {details.tagline && (
                <p className="dossier-tagline">&ldquo;{details.tagline}&rdquo;</p>
              )}

              {/* TV Genres */}
              {genres.length > 0 && (
                <div className="dossier-genre-chips dossier-genres-list" aria-label="Genres">
                  {genres.map((g) => (
                    <span key={g} className="details-genre-chip genre-pill">
                      {g}
                    </span>
                  ))}
                </div>
              )}

              {/* Series Overview */}
              <div className="dossier-overview-block">
                <span className="editorial-label">Overview</span>
                <p className="dossier-overview-text">
                  {details.overview || 'Overview currently unavailable.'}
                </p>
              </div>

              {/* Where to Watch Block (Flows naturally in right column beneath overview) */}
              <div className="dossier-providers-block dossier-providers-box">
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
                              const watchUrl = getProviderWatchUrl(prov, title, 'tv', providers.link)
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
                    No verified digital streaming subscriptions currently detected in your region. Check back for distribution updates.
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
                <span>Retrieving credited cast...</span>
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
              <p className="no-cast-note">Cast details currently unavailable for this series.</p>
            )}
          </div>

          {/* Full-Width Series Metadata Strip (First Air Date, Original Language, Network) */}
          {(details.first_air_date || details.original_language || (details.networks && details.networks.length > 0)) && (
            <div className="release-details-row fullwidth-meta-strip">
              {details.first_air_date && (
                <>
                  <span className="release-label">First Air Date:</span>
                  <span className="release-val">{formatDateDDMMYYYY(details.first_air_date)}</span>
                </>
              )}
              {details.original_language && (
                <>
                  <span className="sep">•</span>
                  <span className="release-label">Original Language:</span>
                  <span className="release-val">{details.original_language.toUpperCase()}</span>
                </>
              )}
              {details.networks && details.networks.length > 0 && (
                <>
                  <span className="sep">•</span>
                  <span className="release-label">Network:</span>
                  <span className="release-val">{details.networks.map((n) => n.name).join(', ')}</span>
                </>
              )}
            </div>
          )}

          {/* Full-Width Seasons & Episodes Explorer (Single season selector control beside View/Hide Episodes) */}
          <div className="dossier-fullwidth-section series-episodes-explorer">
            <div className="explorer-header-summary">
              <div className="explorer-title-col">
                <span className="editorial-label">Seasons &amp; Episodes</span>
                <div className="explorer-summary-stats">
                  <span className="summary-stat-badge">
                    {details.number_of_seasons || seasonsList.length || 1} {((details.number_of_seasons || seasonsList.length || 1) === 1) ? 'Season' : 'Seasons'}
                  </span>
                  {details.number_of_episodes ? (
                    <>
                      <span className="stat-sep">•</span>
                      <span className="summary-stat-badge">{details.number_of_episodes} Episodes</span>
                    </>
                  ) : null}
                </div>
              </div>

              <div className="explorer-controls-col">
                {seasonsList.length > 0 && (
                  <CustomSeasonSelector
                    seasons={seasonsList}
                    selectedSeasonNumber={selectedSeasonNumber}
                    onSelectSeason={(num) => setSelectedSeasonNumber(num)}
                    seriesName={details.name || details.original_name || ''}
                  />
                )}

                {/* Single consistent View Episodes / Hide Episodes Toggle */}
                <button
                  type="button"
                  className="btn btn-secondary btn-sm ep-toggle-btn"
                  onClick={() => setIsEpisodesExpanded((prev) => !prev)}
                  aria-expanded={isEpisodesExpanded}
                >
                  <span>{isEpisodesExpanded ? 'HIDE EPISODES' : 'VIEW EPISODES'}</span>
                  <svg
                    className={`ep-toggle-chevron ${isEpisodesExpanded ? 'is-rotated' : ''}`}
                    width="12"
                    height="12"
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="2.5"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    aria-hidden="true"
                  >
                    <polyline points="6 9 12 15 18 9" />
                  </svg>
                </button>
              </div>
            </div>

            {/* Expanded Episodes Drawer (Single season selector remains beside toggle in header above) */}
            {isEpisodesExpanded && (
              <div className="explorer-expanded-content">

                {/* Season Metadata Banner */}
                {currentSeason && (
                  <div className="current-season-meta">
                    <span className="current-season-title">
                      {formatSeasonLabel(currentSeason, details.name || details.original_name || '')}
                      {currentSeason.episode_count ? ` · ${formatEpisodeCount(currentSeason.episode_count)}` : ''}
                    </span>
                    {currentSeason.air_date && (
                      <span className="current-season-date">
                        Premiered {formatDateDDMMYYYY(currentSeason.air_date)}
                      </span>
                    )}
                    {currentSeason.overview && (
                      <p className="current-season-overview">{currentSeason.overview}</p>
                    )}
                  </div>
                )}

                {/* Episodes List Container */}
                <div className="episodes-list-container">
                  {isSeasonLoading ? (
                    <div className="episodes-loading-state">
                      <div className="episodes-skeleton-row" />
                      <div className="episodes-skeleton-row" />
                      <div className="episodes-skeleton-row" />
                      <div className="episodes-skeleton-row" />
                    </div>
                  ) : seasonError ? (
                    <div className="episodes-error-state">
                      <p>{seasonError}</p>
                      <button
                        type="button"
                        className="btn btn-secondary btn-sm"
                        onClick={() => {
                          setSeasonData((prev) => {
                            const next = { ...prev }
                            delete next[selectedSeasonNumber]
                            return next
                          })
                        }}
                      >
                        Retry Loading Season
                      </button>
                    </div>
                  ) : episodesList.length === 0 ? (
                    <div className="episodes-empty-state">
                      <p>No episode records available for this season.</p>
                    </div>
                  ) : (
                    <div className="episodes-cards-list">
                      {episodesList.map((ep) => {
                        const stillUrl = getEpisodeStillUrl(ep.still_path)
                        const epAirDate = formatDateDDMMYYYY(ep.air_date)
                        const epRuntime = ep.runtime ? `${ep.runtime}m` : null
                        const epKey = ep.id || ep.episode_number
                        const isExpanded = Boolean(expandedEpisodes[epKey])
                        const hasLongOverview = ep.overview && ep.overview.length > 120

                        return (
                          <article key={epKey} className="episode-card compact-ep-row">
                            <div className="episode-still-frame">
                              {stillUrl ? (
                                <img
                                  src={stillUrl}
                                  alt={ep.name}
                                  className="episode-still-img"
                                  loading="lazy"
                                />
                              ) : (
                                <div className="episode-still-fallback">
                                  <span className="fallback-ep-num">E{ep.episode_number}</span>
                                </div>
                              )}
                              <span className="episode-num-badge">E{ep.episode_number}</span>
                            </div>

                            <div className="episode-card-body">
                              <div className="episode-header-line">
                                <h4 className="episode-title">
                                  {ep.episode_number}. {ep.name || `Episode ${ep.episode_number}`}
                                </h4>
                                <div className="episode-telemetry">
                                  {epAirDate && <span className="ep-date">{epAirDate}</span>}
                                  {epRuntime && (
                                    <>
                                      <span className="ep-sep">•</span>
                                      <span className="ep-runtime">{epRuntime}</span>
                                    </>
                                  )}
                                  {ep.vote_average > 0 && (
                                    <>
                                      <span className="ep-sep">•</span>
                                      <span className="ep-rating">★ {ep.vote_average.toFixed(1)}</span>
                                    </>
                                  )}
                                </div>
                              </div>
                              <p className={`episode-synopsis ${isExpanded ? 'is-expanded' : ''}`}>
                                {ep.overview || 'No episode description available.'}
                              </p>
                              {hasLongOverview && (
                                <button
                                  type="button"
                                  className="ep-expand-toggle-btn"
                                  onClick={() =>
                                    setExpandedEpisodes((prev) => ({
                                      ...prev,
                                      [epKey]: !prev[epKey],
                                    }))
                                  }
                                >
                                  {isExpanded ? 'Show Less' : 'More'}
                                </button>
                              )}
                            </div>
                          </article>
                        )
                      })}
                    </div>
                  )}
                </div>
              </div>
            )}
          </div>

          {/* Full-Width Screenshots / Scene Stills Gallery */}
          <ScreenshotsGallery
            images={screenshots}
            isLoading={isScreenshotsLoading}
            title={title}
            posterPath={details.poster_path || series?.poster_path}
          />

          {/* Full-Width Recommended Series Gallery (7-Col responsive grid on desktop) */}
          <div className="dossier-fullwidth-section dossier-similar-block series-recommendations-section">
            <div className="similar-section-header">
              <span className="editorial-label">{recommendationHeading}</span>
            </div>

            {isSimilarLoading ? (
              <div className="similar-loading-row">
                <span className="mini-spinner" aria-hidden="true"></span>
                <span>Discovering related television...</span>
              </div>
            ) : similarSeries.length > 0 ? (
              <div className="similar-series-grid">
                {displayedSimilar.map((sim) => {
                  const simTitle = sim.name || sim.title || 'Series'
                  const simAirYear = sim.first_air_date ? sim.first_air_date.slice(0, 4) : ''
                  const simRating = formatRating(sim.vote_average)
                  const hasRating = simRating && simRating !== '0.0' && simRating !== '—'
                  return (
                    <button
                      key={sim.id}
                      type="button"
                      className="similar-series-card"
                      onClick={() => onSelectSeries?.({ ...sim, media_type: 'tv' })}
                      title={`Explore ${simTitle}`}
                    >
                      <div className="similar-series-poster-box">
                        <img
                          src={getPosterUrl(sim.poster_path, 'w342')}
                          alt={simTitle}
                          className="similar-series-poster-img"
                          onError={(e) => {
                            e.currentTarget.src = FALLBACK_POSTER
                          }}
                        />
                        {hasRating && (
                          <div className="similar-series-rating-badge">
                            <svg width="8" height="8" viewBox="0 0 24 24" fill="currentColor">
                              <polygon points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2" />
                            </svg>
                            <span>{simRating}</span>
                          </div>
                        )}
                      </div>
                      <div className="similar-series-info">
                        <span className="similar-series-title">{simTitle}</span>
                        {simAirYear && <span className="similar-series-year">{simAirYear}</span>}
                      </div>
                    </button>
                  )
                })}
              </div>
            ) : (
              <div className="recommendations-fallback-card">
                <div className="fallback-card-content">
                  <span className="fallback-card-eyebrow">TELEVISION DISCOVERY</span>
                  <h3 className="fallback-card-title">Explore Television Series</h3>
                  <p className="fallback-card-desc">
                    Discover captivating serialized storytelling, popular dramas, and new releases.
                  </p>
                  <button
                    type="button"
                    className="btn btn-primary btn-sm fallback-explore-btn"
                    onClick={() => {
                      onClose?.()
                      window.location.hash = '#/genres'
                    }}
                  >
                    <span>Explore Series</span>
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
