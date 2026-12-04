import { useState, useEffect, useRef } from 'react'
import { tmdbService } from '../services/tmdb'
import {
  getPosterUrl,
  formatRating,
  formatRuntime,
  FALLBACK_POSTER,
  DEFAULT_WATCH_REGION,
} from '../utils/tmdbImages'
import { formatReleaseDate } from '../utils/date'
import ReturnToSpotlightButton from './ReturnToSpotlightButton'
import './MovieFaceOffView.css'

// Default suggested comparison pairs to inspire instant exploration
const POPULAR_MATCHUPS = [
  {
    label: 'Barbenheimer 2023',
    filmA: { id: 872585, title: 'Oppenheimer' },
    filmB: { id: 346698, title: 'Barbie' },
  },
  {
    label: 'Nolan Mindbenders',
    filmA: { id: 27205, title: 'Inception' },
    filmB: { id: 157336, title: 'Interstellar' },
  },
  {
    label: 'Gotham Visions',
    filmA: { id: 155, title: 'The Dark Knight' },
    filmB: { id: 414906, title: 'The Batman' },
  },
  {
    label: 'Cyberpunk Classics',
    filmA: { id: 78, title: 'Blade Runner' },
    filmB: { id: 603, title: 'The Matrix' },
  },
]

const POPULAR_TV_MATCHUPS = [
  {
    label: 'Prestige Crime Sagas',
    filmA: { id: 1396, name: 'Breaking Bad', title: 'Breaking Bad' },
    filmB: { id: 60059, name: 'Better Call Saul', title: 'Better Call Saul' },
  },
  {
    label: 'Fantasy Epics',
    filmA: { id: 1399, name: 'Game of Thrones', title: 'Game of Thrones' },
    filmB: { id: 94997, name: 'House of the Dragon', title: 'House of the Dragon' },
  },
  {
    label: 'Sci-Fi Dystopias',
    filmA: { id: 42009, name: 'Black Mirror', title: 'Black Mirror' },
    filmB: { id: 67136, name: 'Severance', title: 'Severance' },
  },
  {
    label: 'Mystery & Thrills',
    filmA: { id: 66732, name: 'Stranger Things', title: 'Stranger Things' },
    filmB: { id: 70523, name: 'Dark', title: 'Dark' },
  },
]

export default function MovieFaceOffView({
  onOpenDetails,
  watchlist = [],
  onToggleWatchlist,
  onBackToHome,
  catalogue = 'movies',
}) {
  const [scope, setScope] = useState(catalogue === 'series' ? 'series' : 'movies')

  useEffect(() => {
    if (catalogue === 'series' && scope !== 'series') {
      setScope('series')
      setMovieA(null)
      setMovieB(null)
      setDetailsA(null)
      setDetailsB(null)
    } else if (catalogue === 'movies' && scope !== 'movies') {
      setScope('movies')
      setMovieA(null)
      setMovieB(null)
      setDetailsA(null)
      setDetailsB(null)
    }
  }, [catalogue])

  // Movie/Series selection states: { id, title/name, poster_path, release_date/first_air_date, vote_average }
  const [movieA, setMovieA] = useState(null)
  const [movieB, setMovieB] = useState(null)

  // Full detailed comparisons data
  const [detailsA, setDetailsA] = useState(null)
  const [detailsB, setDetailsB] = useState(null)
  const [creditsA, setCreditsA] = useState(null)
  const [creditsB, setCreditsB] = useState(null)
  const [providersA, setProvidersA] = useState(null)
  const [providersB, setProvidersB] = useState(null)

  const [loadingComparison, setLoadingComparison] = useState(false)
  const [errorComparison, setErrorComparison] = useState(null)
  const [validationError, setValidationError] = useState(null)

  // Search autocomplete states for Slot A
  const [queryA, setQueryA] = useState('')
  const [resultsA, setResultsA] = useState([])
  const [searchingA, setSearchingA] = useState(false)
  const [dropdownOpenA, setDropdownOpenA] = useState(false)

  // Search autocomplete states for Slot B
  const [queryB, setQueryB] = useState('')
  const [resultsB, setResultsB] = useState([])
  const [searchingB, setSearchingB] = useState(false)
  const [dropdownOpenB, setDropdownOpenB] = useState(false)

  const searchDebounceA = useRef(null)
  const searchDebounceB = useRef(null)
  const searchAbortA = useRef(null)
  const searchAbortB = useRef(null)

  // Handle Search Input A
  const handleQueryChangeA = (val) => {
    setQueryA(val)
    if (searchDebounceA.current) clearTimeout(searchDebounceA.current)
    if (searchAbortA.current) searchAbortA.current.abort()

    if (!val.trim()) {
      setResultsA([])
      setSearchingA(false)
      return
    }

    setSearchingA(true)
    searchDebounceA.current = setTimeout(async () => {
      const controller = new AbortController()
      searchAbortA.current = controller
      try {
        const res = scope === 'series'
          ? await tmdbService.searchTV(val.trim(), 1, controller.signal)
          : await tmdbService.searchMovies(val.trim(), 1, controller.signal)
        if (controller.signal.aborted) return
        const items = Array.isArray(res?.results) ? res.results.slice(0, 8) : []
        setResultsA(items)
        setDropdownOpenA(true)
      } catch (err) {
        if (err?.name === 'AbortError') return
        console.error('[FaceOff] Search A error:', err)
        setResultsA([])
      } finally {
        if (!controller.signal.aborted) setSearchingA(false)
      }
    }, 350)
  }

  // Handle Search Input B
  const handleQueryChangeB = (val) => {
    setQueryB(val)
    if (searchDebounceB.current) clearTimeout(searchDebounceB.current)
    if (searchAbortB.current) searchAbortB.current.abort()

    if (!val.trim()) {
      setResultsB([])
      setSearchingB(false)
      return
    }

    setSearchingB(true)
    searchDebounceB.current = setTimeout(async () => {
      const controller = new AbortController()
      searchAbortB.current = controller
      try {
        const res = scope === 'series'
          ? await tmdbService.searchTV(val.trim(), 1, controller.signal)
          : await tmdbService.searchMovies(val.trim(), 1, controller.signal)
        if (controller.signal.aborted) return
        const items = Array.isArray(res?.results) ? res.results.slice(0, 8) : []
        setResultsB(items)
        setDropdownOpenB(true)
      } catch (err) {
        if (err?.name === 'AbortError') return
        console.error('[FaceOff] Search B error:', err)
        setResultsB([])
      } finally {
        if (!controller.signal.aborted) setSearchingB(false)
      }
    }, 350)
  }

  // Select movie for Slot A
  const handleSelectA = (movie) => {
    if (movieB && movie.id === movieB.id) {
      setValidationError(
        scope === 'series'
          ? 'This series is already selected as Series B. Please choose a different title to compare.'
          : 'This film is already selected as Film B. Please choose a different title to compare.'
      )
      return
    }
    setValidationError(null)
    setMovieA(movie)
    setDetailsA(null)
    setQueryA('')
    setResultsA([])
    setDropdownOpenA(false)
  }

  // Select movie for Slot B
  const handleSelectB = (movie) => {
    if (movieA && movie.id === movieA.id) {
      setValidationError(
        scope === 'series'
          ? 'This series is already selected as Series A. Please choose a different title to compare.'
          : 'This film is already selected as Film A. Please choose a different title to compare.'
      )
      return
    }
    setValidationError(null)
    setMovieB(movie)
    setDetailsB(null)
    setQueryB('')
    setResultsB([])
    setDropdownOpenB(false)
  }

  // Clear slots
  const handleClearSlotA = () => {
    setMovieA(null)
    setDetailsA(null)
    setCreditsA(null)
    setProvidersA(null)
    setValidationError(null)
  }

  const handleClearSlotB = () => {
    setMovieB(null)
    setDetailsB(null)
    setCreditsB(null)
    setProvidersB(null)
    setValidationError(null)
  }

  // Clear both slots for fresh comparison
  const handleNewComparison = () => {
    handleClearSlotA()
    handleClearSlotB()
    setQueryA('')
    setQueryB('')
    setResultsA([])
    setResultsB([])
  }

  // Load matchup template
  const handleSelectMatchup = async (matchup) => {
    try {
      setLoadingComparison(true)
      const fetcher = scope === 'series' ? tmdbService.getTVDetails : tmdbService.getMovieDetails
      const [resA, resB] = await Promise.all([
        fetcher(matchup.filmA.id),
        fetcher(matchup.filmB.id),
      ])
      setMovieA(resA)
      setMovieB(resB)
    } catch (err) {
      console.error('[FaceOff] Matchup load error:', err)
    } finally {
      setLoadingComparison(false)
    }
  }

  // Swap sides
  const handleSwap = () => {
    const tempM = movieA
    setMovieA(movieB)
    setMovieB(tempM)

    const tempD = detailsA
    setDetailsA(detailsB)
    setDetailsB(tempD)

    const tempC = creditsA
    setCreditsA(creditsB)
    setCreditsB(tempC)

    const tempP = providersA
    setProvidersA(providersB)
    setProvidersB(tempP)
  }

  // Fetch full details, credits, and providers whenever movieA and movieB are selected
  useEffect(() => {
    if (!movieA || !movieB) {
      return
    }

    const controller = new AbortController()
    const { signal } = controller

    const hasFullDetails = (item) =>
      Boolean(
        item &&
          Array.isArray(item.genres) &&
          (item.runtime !== undefined || item.number_of_seasons !== undefined)
      )

    async function loadData() {
      setLoadingComparison(true)
      setErrorComparison(null)
      try {
        const fetchDetails = scope === 'series' ? tmdbService.getTVDetails : tmdbService.getMovieDetails
        const fetchCredits = scope === 'series' ? tmdbService.getTVCredits : tmdbService.getMovieCredits
        const fetchProviders = scope === 'series' ? tmdbService.getTVWatchProviders : tmdbService.getMovieWatchProviders

        const detailsPromiseA = hasFullDetails(movieA) ? Promise.resolve(movieA) : fetchDetails(movieA.id, signal)
        const detailsPromiseB = hasFullDetails(movieB) ? Promise.resolve(movieB) : fetchDetails(movieB.id, signal)

        const [
          dA,
          dB,
          cA,
          cB,
          pA,
          pB,
        ] = await Promise.allSettled([
          detailsPromiseA,
          detailsPromiseB,
          fetchCredits(movieA.id, signal),
          fetchCredits(movieB.id, signal),
          fetchProviders(movieA.id, signal),
          fetchProviders(movieB.id, signal),
        ])

        if (signal.aborted) return

        setDetailsA(dA.status === 'fulfilled' ? dA.value : movieA)
        setDetailsB(dB.status === 'fulfilled' ? dB.value : movieB)
        setCreditsA(cA.status === 'fulfilled' ? cA.value : null)
        setCreditsB(cB.status === 'fulfilled' ? cB.value : null)
        setProvidersA(pA.status === 'fulfilled' ? pA.value : null)
        setProvidersB(pB.status === 'fulfilled' ? pB.value : null)
        setLoadingComparison(false)
      } catch (err) {
        if (err?.name === 'AbortError' || signal.aborted) return
        console.error('[FaceOff] Error loading comparison details:', err)
        setErrorComparison('Could not load full metadata for both titles. Please retry.')
        setLoadingComparison(false)
      }
    }

    loadData()

    return () => {
      controller.abort()
    }
  }, [movieA, movieB, scope])

  // Helpers for Comparison Insights
  const titleA = detailsA?.name || detailsA?.title || movieA?.name || movieA?.title || (scope === 'series' ? 'Series A' : 'Film A')
  const titleB = detailsB?.name || detailsB?.title || movieB?.name || movieB?.title || (scope === 'series' ? 'Series B' : 'Film B')

  const creatorA = detailsA?.created_by?.map((c) => c.name).join(', ') || 'Not available'
  const creatorB = detailsB?.created_by?.map((c) => c.name).join(', ') || 'Not available'
  const netA = detailsA?.networks?.map((n) => n.name).join(', ') || 'Not available'
  const netB = detailsB?.networks?.map((n) => n.name).join(', ') || 'Not available'

  const seasonsA = detailsA?.number_of_seasons || null
  const seasonsB = detailsB?.number_of_seasons || null
  const episodesA = detailsA?.number_of_episodes || null
  const episodesB = detailsB?.number_of_episodes || null

  const directorA = creditsA?.crew?.find((c) => c.job === 'Director')?.name || 'Not available'
  const directorB = creditsB?.crew?.find((c) => c.job === 'Director')?.name || 'Not available'
  const hasSharedDirector = directorA !== 'Not available' && directorA === directorB

  const castListA = Array.isArray(creditsA?.cast) ? creditsA.cast.slice(0, 5) : []
  const castListB = Array.isArray(creditsB?.cast) ? creditsB.cast.slice(0, 5) : []
  const castNamesA = new Set(castListA.map((c) => c.name))
  const sharedCast = castListB.filter((c) => castNamesA.has(c.name)).map((c) => c.name)

  const genresA = Array.isArray(detailsA?.genres) ? detailsA.genres.map((g) => g.name) : []
  const genresB = Array.isArray(detailsB?.genres) ? detailsB.genres.map((g) => g.name) : []
  const genreSetA = new Set(genresA)
  const sharedGenres = genresB.filter((g) => genreSetA.has(g))

  // Watch providers for default region (IN)
  const regionProvidersA = providersA?.results?.[DEFAULT_WATCH_REGION]?.flatrate || []
  const regionProvidersB = providersB?.results?.[DEFAULT_WATCH_REGION]?.flatrate || []

  // Rating comparison
  const ratingA = detailsA?.vote_average || movieA?.vote_average || 0
  const ratingB = detailsB?.vote_average || movieB?.vote_average || 0
  const votesA = detailsA?.vote_count || movieA?.vote_count || 0
  const votesB = detailsB?.vote_count || movieB?.vote_count || 0

  // Runtime comparison
  const runtimeA = detailsA?.runtime || null
  const runtimeB = detailsB?.runtime || null

  // Year comparison
  const dateStrA = detailsA?.first_air_date || detailsA?.release_date
  const dateStrB = detailsB?.first_air_date || detailsB?.release_date
  const yearA = dateStrA ? parseInt(dateStrA.slice(0, 4), 10) : null
  const yearB = dateStrB ? parseInt(dateStrB.slice(0, 4), 10) : null

  const isWatchlistedA = watchlist.some((m) => (m.id || m.imdbID) === movieA?.id)
  const isWatchlistedB = watchlist.some((m) => (m.id || m.imdbID) === movieB?.id)

  return (
    <main className="movie-faceoff-page container-max" role="main">
      {/* Navigation Row & Right-aligned Eyebrow */}
      <div className="faceoff-nav-row" style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: '1rem', marginBottom: '2rem' }}>
        <ReturnToSpotlightButton onClick={onBackToHome} />
        <div className="faceoff-badge-pill section-eyebrow">
          <span className="section-eyebrow-dot" />
          <span className="section-eyebrow-text">
            {scope === 'series' ? 'TELEVISION FACE-OFF' : 'CINEMATIC FACE-OFF'}
          </span>
        </div>
      </div>

      {/* Hero Header */}
      <header className="faceoff-hero">
        <h1 className="faceoff-title">
          {scope === 'series' ? 'SERIES ' : 'MOVIE '}
          <span className="text-gradient-silver">FACE-OFF</span>
        </h1>
        <p className="faceoff-subtitle">
          {scope === 'series'
            ? 'Select two distinct television series to compare their seasons, episode counts, community ratings, broadcast status, and cast side-by-side using real metadata.'
            : 'Select two distinct films to compare their runtime, community ratings, genre composition, directorial vision, cast connections, and streaming availability side-by-side using real metadata.'}
        </p>

        {/* Quick Matchup Presets */}
        <div className="faceoff-matchups-row" aria-label="Popular Matchups">
          <span className="matchups-label">Popular Matchups:</span>
          <div className="matchups-pills">
            {(scope === 'series' ? POPULAR_TV_MATCHUPS : POPULAR_MATCHUPS).map((mu, i) => (
              <button
                key={i}
                type="button"
                className="matchup-preset-chip"
                onClick={() => handleSelectMatchup(mu)}
              >
                {mu.label}
              </button>
            ))}
          </div>
        </div>
      </header>

      {/* Movie Selection Arena (Slot A vs Slot B) */}
      <section className="faceoff-arena-section" aria-label="Movie Selection Arena">
        <div className="arena-grid">
          {/* Slot A */}
          <div className="arena-slot">
            <div className="arena-slot-header">
              <span className="slot-badge slot-badge-a">{scope === 'series' ? 'SERIES A' : 'FILM A'}</span>
              {movieA && (
                <button
                  type="button"
                  className="btn-replace-film"
                  onClick={handleClearSlotA}
                  aria-label={scope === 'series' ? 'Change Series A' : 'Change Film A'}
                >
                  {scope === 'series' ? 'Change Series' : 'Change Film'}
                </button>
              )}
            </div>

            {!movieA ? (
              <div className="slot-search-box">
                <input
                  type="search"
                  className="slot-search-input"
                  placeholder={scope === 'series' ? 'Search and select first series...' : 'Search and select first film...'}
                  value={queryA}
                  onChange={(e) => handleQueryChangeA(e.target.value)}
                  onFocus={() => resultsA.length > 0 && setDropdownOpenA(true)}
                  aria-label={scope === 'series' ? 'Search first series' : 'Search first film'}
                />
                {queryA && (
                  <button
                    type="button"
                    className="slot-search-clear"
                    onClick={() => handleQueryChangeA('')}
                    aria-label={scope === 'series' ? 'Clear Series A search' : 'Clear Film A search'}
                    title="Clear search"
                  >
                    <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                      <line x1="18" y1="6" x2="6" y2="18" />
                      <line x1="6" y1="6" x2="18" y2="18" />
                    </svg>
                  </button>
                )}
                {searchingA && <span className="slot-search-spinner" />}

                {dropdownOpenA && resultsA.length > 0 && (
                  <div className="slot-dropdown">
                    {resultsA.map((m) => {
                      const itemTitle = m.name || m.title || 'Untitled'
                      const itemYear = (m.first_air_date || m.release_date)?.slice(0, 4) || '—'
                      return (
                        <button
                          key={m.id}
                          type="button"
                          className="slot-dropdown-item"
                          onClick={() => handleSelectA(m)}
                        >
                          <img
                            src={m.poster_path ? getPosterUrl(m.poster_path, 'w92') : FALLBACK_POSTER}
                            alt=""
                            className="dropdown-thumb"
                          />
                          <div className="dropdown-meta">
                            <span className="dropdown-title">{itemTitle}</span>
                            <span className="dropdown-sub">
                              {itemYear} • ⭐ {formatRating(m.vote_average)}
                            </span>
                          </div>
                        </button>
                      )
                    })}
                  </div>
                )}
              </div>
            ) : (
              <div className="slot-selected-card">
                <img
                  src={movieA.poster_path ? getPosterUrl(movieA.poster_path, 'w500') : FALLBACK_POSTER}
                  alt={titleA}
                  className="slot-poster"
                />
                <div className="slot-card-info">
                  <h3 className="slot-card-title">{titleA}</h3>
                  <span className="slot-card-year">({(movieA.first_air_date || movieA.release_date)?.slice(0, 4) || '—'})</span>
                  <div className="slot-card-actions">
                    <button
                      type="button"
                      className="btn btn-outline btn-sm"
                      onClick={() => onOpenDetails?.({ ...movieA, media_type: scope === 'series' ? 'tv' : 'movie' })}
                    >
                      Inspect Details
                    </button>
                    <button
                      type="button"
                      className={`btn-icon ${isWatchlistedA ? 'active' : ''}`}
                      onClick={() => onToggleWatchlist?.(movieA)}
                      aria-label={isWatchlistedA ? 'Remove from Watchlist' : 'Add to Watchlist'}
                      title={isWatchlistedA ? 'Remove from Watchlist' : 'Add to Watchlist'}
                    >
                      <svg width="14" height="14" viewBox="0 0 24 24" fill={isWatchlistedA ? 'currentColor' : 'none'} stroke="currentColor" strokeWidth="2">
                        <path d="M19 21l-7-5-7 5V5a2 2 0 0 1 2-2h10a2 2 0 0 1 2 2z" />
                      </svg>
                    </button>
                  </div>
                </div>
              </div>
            )}
          </div>

          {/* Versus Center Divider */}
          <div className="arena-divider">
            <div className="versus-pill">
              <span>VS</span>
            </div>
            {movieA && movieB && (
              <button
                type="button"
                className="btn-swap-sides"
                onClick={handleSwap}
                title={scope === 'series' ? 'Swap Series A and Series B' : 'Swap Film A and Film B'}
                aria-label="Swap sides"
              >
                ⇄ Swap
              </button>
            )}
          </div>

          {/* Slot B */}
          <div className="arena-slot">
            <div className="arena-slot-header">
              <span className="slot-badge slot-badge-b">{scope === 'series' ? 'SERIES B' : 'FILM B'}</span>
              {movieB && (
                <button
                  type="button"
                  className="btn-replace-film"
                  onClick={handleClearSlotB}
                  aria-label={scope === 'series' ? 'Change Series B' : 'Change Film B'}
                >
                  {scope === 'series' ? 'Change Series' : 'Change Film'}
                </button>
              )}
            </div>

            {!movieB ? (
              <div className="slot-search-box">
                <input
                  type="search"
                  className="slot-search-input"
                  placeholder={scope === 'series' ? 'Search and select second series...' : 'Search and select second film...'}
                  value={queryB}
                  onChange={(e) => handleQueryChangeB(e.target.value)}
                  onFocus={() => resultsB.length > 0 && setDropdownOpenB(true)}
                  aria-label={scope === 'series' ? 'Search second series' : 'Search second film'}
                />
                {queryB && (
                  <button
                    type="button"
                    className="slot-search-clear"
                    onClick={() => handleQueryChangeB('')}
                    aria-label={scope === 'series' ? 'Clear Series B search' : 'Clear Film B search'}
                    title="Clear search"
                  >
                    <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                      <line x1="18" y1="6" x2="6" y2="18" />
                      <line x1="6" y1="6" x2="18" y2="18" />
                    </svg>
                  </button>
                )}
                {searchingB && <span className="slot-search-spinner" />}

                {dropdownOpenB && resultsB.length > 0 && (
                  <div className="slot-dropdown">
                    {resultsB.map((m) => {
                      const itemTitle = m.name || m.title || 'Untitled'
                      const itemYear = (m.first_air_date || m.release_date)?.slice(0, 4) || '—'
                      return (
                        <button
                          key={m.id}
                          type="button"
                          className="slot-dropdown-item"
                          onClick={() => handleSelectB(m)}
                        >
                          <img
                            src={m.poster_path ? getPosterUrl(m.poster_path, 'w92') : FALLBACK_POSTER}
                            alt=""
                            className="dropdown-thumb"
                          />
                          <div className="dropdown-meta">
                            <span className="dropdown-title">{itemTitle}</span>
                            <span className="dropdown-sub">
                              {itemYear} • ⭐ {formatRating(m.vote_average)}
                            </span>
                          </div>
                        </button>
                      )
                    })}
                  </div>
                )}
              </div>
            ) : (
              <div className="slot-selected-card">
                <img
                  src={movieB.poster_path ? getPosterUrl(movieB.poster_path, 'w500') : FALLBACK_POSTER}
                  alt={titleB}
                  className="slot-poster"
                />
                <div className="slot-card-info">
                  <h3 className="slot-card-title">{titleB}</h3>
                  <span className="slot-card-year">({(movieB.first_air_date || movieB.release_date)?.slice(0, 4) || '—'})</span>
                  <div className="slot-card-actions">
                    <button
                      type="button"
                      className="btn btn-outline btn-sm"
                      onClick={() => onOpenDetails?.({ ...movieB, media_type: scope === 'series' ? 'tv' : 'movie' })}
                    >
                      Inspect Details
                    </button>
                    <button
                      type="button"
                      className={`btn-icon ${isWatchlistedB ? 'active' : ''}`}
                      onClick={() => onToggleWatchlist?.(movieB)}
                      aria-label={isWatchlistedB ? 'Remove from Watchlist' : 'Add to Watchlist'}
                      title={isWatchlistedB ? 'Remove from Watchlist' : 'Add to Watchlist'}
                    >
                      <svg width="14" height="14" viewBox="0 0 24 24" fill={isWatchlistedB ? 'currentColor' : 'none'} stroke="currentColor" strokeWidth="2">
                        <path d="M19 21l-7-5-7 5V5a2 2 0 0 1 2-2h10a2 2 0 0 1 2 2z" />
                      </svg>
                    </button>
                  </div>
                </div>
              </div>
            )}
          </div>
        </div>

        {/* Validation and Action Bar */}
        <div className="faceoff-arena-actions" style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '0.85rem', marginTop: '1.75rem' }}>
          {validationError && (
            <div
              className="faceoff-validation-banner"
              role="alert"
              style={{
                display: 'flex',
                alignItems: 'center',
                gap: '0.6rem',
                background: 'rgba(239, 68, 68, 0.12)',
                border: '1px solid rgba(239, 68, 68, 0.3)',
                color: '#fca5a5',
                padding: '0.65rem 1.25rem',
                borderRadius: '8px',
                fontSize: '0.85rem',
                maxWidth: '600px',
                width: '100%'
              }}
            >
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" style={{ flexShrink: 0 }}>
                <circle cx="12" cy="12" r="10" />
                <line x1="12" y1="8" x2="12" y2="12" />
                <line x1="12" y1="16" x2="12.01" y2="16" />
              </svg>
              <span>{validationError}</span>
            </div>
          )}

          {movieA && movieB ? (
            Boolean(detailsA && detailsB && !loadingComparison) ? (
              <button
                type="button"
                className="btn btn-primary"
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: '0.6rem',
                  padding: '0.75rem 2rem',
                  fontSize: '0.9rem',
                  fontWeight: 600,
                  borderRadius: '9999px',
                  boxShadow: '0 4px 20px rgba(56, 189, 248, 0.25)',
                }}
                onClick={handleNewComparison}
                aria-label="Start new comparison"
              >
                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2">
                  <path d="M21.5 2v6h-6M2.5 22v-6h6M2 11.5a10 10 0 0 1 18.8-4.3M22 12.5a10 10 0 0 1-18.8 4.2" />
                </svg>
                <span>NEW COMPARISON</span>
              </button>
            ) : (
              <button
                type="button"
                className="btn btn-primary"
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: '0.6rem',
                  padding: '0.75rem 2rem',
                  fontSize: '0.9rem',
                  fontWeight: 600,
                  borderRadius: '9999px',
                  boxShadow: '0 4px 20px rgba(56, 189, 248, 0.25)',
                }}
                onClick={() => {
                  // Trigger comparison data refresh if not loaded
                  if (!loadingComparison && (!detailsA || !detailsB)) {
                    setDetailsA(null)
                    setDetailsB(null)
                  }
                }}
                disabled={loadingComparison}
              >
                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2">
                  <polygon points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2" />
                </svg>
                <span>{loadingComparison ? 'Comparing...' : `Compare ${scope === 'series' ? 'Series' : 'Films'}`}</span>
              </button>
            )
          ) : (
            <p style={{ color: 'var(--text-muted)', fontSize: '0.85rem', margin: 0 }}>
              {!movieA && !movieB
                ? `Search and select two ${scope === 'series' ? 'television series' : 'films'} to start comparison.`
                : !movieA
                ? `Select ${scope === 'series' ? 'Series A' : 'Film A'} to complete the pair.`
                : `Select ${scope === 'series' ? 'Series B' : 'Film B'} to complete the pair.`}
            </p>
          )}
        </div>
      </section>

      {/* Comparison Loading Skeleton */}
      {loadingComparison && (
        <div className="faceoff-loading-box">
          <div className="faceoff-skeleton-spinner" />
          <span>Synchronizing verified metadata...</span>
        </div>
      )}

      {/* Comparison Error Panel */}
      {errorComparison && (
        <div className="faceoff-error-box">
          <p>{errorComparison}</p>
        </div>
      )}

      {/* Comparative Insights & Data Matrix */}
      {!loadingComparison && movieA && movieB && detailsA && detailsB && (
        <section className="faceoff-results-section" aria-label="Comparison Analysis">
          {/* Comparative Insights Banner */}
          <div className="faceoff-insights-banner">
            <h2 className="insights-header-title">
              <span className="insights-icon">✦</span>
              COMPARATIVE INSIGHTS
            </h2>

            <div className="insights-grid">
              {/* Rating Insight */}
              <div className="insight-card">
                <span className="insight-label">COMMUNITY RECEPTION</span>
                <p className="insight-value">
                  {ratingA && ratingB ? (
                    formatRating(ratingA) === formatRating(ratingB) ? (
                      <>
                        Both {scope === 'series' ? 'series' : 'films'} share a comparable community score of {formatRating(ratingA)} ({titleA} with {votesA.toLocaleString()} votes; {titleB} with {votesB.toLocaleString()} votes).
                      </>
                    ) : Number(formatRating(ratingA)) > Number(formatRating(ratingB)) ? (
                      <>
                        <strong>{titleA}</strong> holds a higher community rating ({formatRating(ratingA)} across {votesA.toLocaleString()} votes) compared to <strong>{titleB}</strong> ({formatRating(ratingB)} across {votesB.toLocaleString()} votes).
                      </>
                    ) : (
                      <>
                        <strong>{titleB}</strong> holds a higher community rating ({formatRating(ratingB)} across {votesB.toLocaleString()} votes) compared to <strong>{titleA}</strong> ({formatRating(ratingA)} across {votesA.toLocaleString()} votes).
                      </>
                    )
                  ) : (
                    'Rating consensus is pending for one or both titles.'
                  )}
                </p>
              </div>

              {/* Runtime / Pacing or Seasons Breadth Insight */}
              <div className="insight-card">
                <span className="insight-label">{scope === 'series' ? 'SEASONS & EPISODE BREADTH' : 'DURATION & PACING'}</span>
                <p className="insight-value">
                  {scope === 'series' ? (
                    seasonsA && seasonsB ? (
                      seasonsA === seasonsB ? (
                        <>Both series span {seasonsA} season{seasonsA > 1 ? 's' : ''} ({episodesA || 0} vs {episodesB || 0} total episodes).</>
                      ) : seasonsA > seasonsB ? (
                        <>
                          <strong>{titleA}</strong> spans {seasonsA} seasons ({episodesA || 0} episodes) compared to <strong>{titleB}</strong> ({seasonsB} seasons, {episodesB || 0} episodes).
                        </>
                      ) : (
                        <>
                          <strong>{titleB}</strong> spans {seasonsB} seasons ({episodesB || 0} episodes) compared to <strong>{titleA}</strong> ({seasonsA} seasons, {episodesA || 0} episodes).
                        </>
                      )
                    ) : (
                      'Season and episode telemetry is not fully confirmed for both titles.'
                    )
                  ) : (
                    runtimeA && runtimeB ? (
                      runtimeA > runtimeB ? (
                        <>
                          <strong>{titleA}</strong> is {runtimeA - runtimeB} minutes longer ({formatRuntime(runtimeA)} vs {formatRuntime(runtimeB)}).
                        </>
                      ) : runtimeB > runtimeA ? (
                        <>
                          <strong>{titleB}</strong> is {runtimeB - runtimeA} minutes longer ({formatRuntime(runtimeB)} vs {formatRuntime(runtimeA)}).
                        </>
                      ) : (
                        <>Both titles share the identical runtime of {formatRuntime(runtimeA)}.</>
                      )
                    ) : (
                      'Runtime data is not fully confirmed for both titles.'
                    )
                  )}
                </p>
              </div>

              {/* Era Insight */}
              <div className="insight-card">
                <span className="insight-label">RELEASE ERA</span>
                <p className="insight-value">
                  {yearA && yearB ? (
                    yearA === yearB ? (
                      <>Both {scope === 'series' ? 'series' : 'films'} premiered in the same year ({yearA}).</>
                    ) : yearA < yearB ? (
                      <>
                        <strong>{titleA}</strong> ({yearA}) premiered {yearB - yearA} {yearB - yearA === 1 ? 'year' : 'years'} before <strong>{titleB}</strong> ({yearB}).
                      </>
                    ) : (
                      <>
                        <strong>{titleB}</strong> ({yearB}) premiered {yearA - yearB} {yearA - yearB === 1 ? 'year' : 'years'} before <strong>{titleA}</strong> ({yearA}).
                      </>
                    )
                  ) : (
                    'Release dates are not fully available.'
                  )}
                </p>
              </div>

              {/* Genre Composition */}
              <div className="insight-card">
                <span className="insight-label">GENRE COMPOSITION</span>
                <p className="insight-value">
                  {sharedGenres.length > 0 ? (
                    <>
                      Shared genres: <strong>{sharedGenres.join(', ')}</strong>.
                      {genresA.filter((g) => !sharedGenres.includes(g)).length > 0 || genresB.filter((g) => !sharedGenres.includes(g)).length > 0 ? (
                        <span style={{ color: '#a1a1aa' }}>
                          {' '}({titleA}: {genresA.filter((g) => !sharedGenres.includes(g)).slice(0, 2).join(', ') || 'no unique genres'}; {titleB}: {genresB.filter((g) => !sharedGenres.includes(g)).slice(0, 2).join(', ') || 'no unique genres'}).
                        </span>
                      ) : null}
                    </>
                  ) : genresA.length > 0 && genresB.length > 0 ? (
                    <>
                      Distinct genre profiles ({genresA.slice(0, 2).join(', ')} vs {genresB.slice(0, 2).join(', ')}).
                    </>
                  ) : (
                    'Genre data not fully specified.'
                  )}
                </p>
              </div>

              {/* Creative Connections */}
              <div className="insight-card">
                <span className="insight-label">{scope === 'series' ? 'CREATIVE & NETWORK LINEAGE' : 'CREATIVE CONNECTIONS'}</span>
                <p className="insight-value">
                  {scope === 'series' ? (
                    creatorA !== 'Not available' && creatorA === creatorB ? (
                      <>Both series share creator <strong>{creatorA}</strong>.</>
                    ) : netA !== 'Not available' && netA === netB ? (
                      <>Both series broadcasted on <strong>{netA}</strong>.</>
                    ) : sharedCast.length > 0 ? (
                      <>
                        Shared principal cast: <strong>{sharedCast.join(', ')}</strong>.
                      </>
                    ) : (
                      'Distinct creative teams and production networks with no shared showrunner or top cast.'
                    )
                  ) : (
                    hasSharedDirector ? (
                      <>Both films share director <strong>{directorA}</strong>.</>
                    ) : sharedCast.length > 0 ? (
                      <>
                        Shared principal cast: <strong>{sharedCast.join(', ')}</strong>.
                      </>
                    ) : (
                      'Distinct creative teams with no shared director or top cast in verified credits.'
                    )
                  )}
                </p>
              </div>
            </div>
          </div>

          {/* Full Side-by-Side Comparison Matrix */}
          <div className="faceoff-matrix-container">
            <h2 className="matrix-heading">METRIC BREAKDOWN</h2>

            <div className="matrix-table-wrap">
              <table className="faceoff-matrix-table">
                <thead>
                  <tr>
                    <th className="th-metric">Metric</th>
                    <th className="th-film">{titleA}</th>
                    <th className="th-film">{titleB}</th>
                  </tr>
                </thead>
                <tbody>
                  {/* Community Rating */}
                  <tr>
                    <td className="metric-title">Community Rating</td>
                    <td>
                      <div className="cell-rating">
                        <span className="rating-num">⭐ {formatRating(ratingA)}</span>
                        <span className="rating-sub">({votesA.toLocaleString()} votes)</span>
                      </div>
                    </td>
                    <td>
                      <div className="cell-rating">
                        <span className="rating-num">⭐ {formatRating(ratingB)}</span>
                        <span className="rating-sub">({votesB.toLocaleString()} votes)</span>
                      </div>
                    </td>
                  </tr>

                  {/* Runtime or Seasons */}
                  {scope === 'series' ? (
                    <>
                      <tr>
                        <td className="metric-title">Seasons &amp; Episodes</td>
                        <td>{seasonsA ? `${seasonsA} Seasons (${episodesA || '—'} eps)` : 'Not available'}</td>
                        <td>{seasonsB ? `${seasonsB} Seasons (${episodesB || '—'} eps)` : 'Not available'}</td>
                      </tr>
                      <tr>
                        <td className="metric-title">Broadcast Status</td>
                        <td>{detailsA.status || 'Not available'}</td>
                        <td>{detailsB.status || 'Not available'}</td>
                      </tr>
                      <tr>
                        <td className="metric-title">Original Network</td>
                        <td>{netA}</td>
                        <td>{netB}</td>
                      </tr>
                      <tr>
                        <td className="metric-title">Creator / Showrunner</td>
                        <td>{creatorA}</td>
                        <td>{creatorB}</td>
                      </tr>
                    </>
                  ) : (
                    <>
                      <tr>
                        <td className="metric-title">Runtime</td>
                        <td>{formatRuntime(runtimeA) || 'Not available'}</td>
                        <td>{formatRuntime(runtimeB) || 'Not available'}</td>
                      </tr>
                      <tr>
                        <td className="metric-title">Director</td>
                        <td>{directorA}</td>
                        <td>{directorB}</td>
                      </tr>
                    </>
                  )}

                  {/* Release Date / First Air Date */}
                  <tr>
                    <td className="metric-title">{scope === 'series' ? 'First Air Date' : 'Release Date'}</td>
                    <td>{formatReleaseDate(detailsA.release_date || detailsA.first_air_date)}</td>
                    <td>{formatReleaseDate(detailsB.release_date || detailsB.first_air_date)}</td>
                  </tr>

                  {/* Principal Cast */}
                  <tr>
                    <td className="metric-title">Principal Cast</td>
                    <td>
                      {castListA.length > 0
                        ? castListA.map((c) => c.name).join(', ')
                        : 'Not available'}
                    </td>
                    <td>
                      {castListB.length > 0
                        ? castListB.map((c) => c.name).join(', ')
                        : 'Not available'}
                    </td>
                  </tr>

                  {/* Genres */}
                  <tr>
                    <td className="metric-title">Genres</td>
                    <td>
                      <div className="matrix-chip-list">
                        {genresA.map((g) => (
                          <span
                            key={g}
                            className={`genre-chip ${sharedGenres.includes(g) ? 'chip-shared' : ''}`}
                          >
                            {g}
                          </span>
                        ))}
                      </div>
                    </td>
                    <td>
                      <div className="matrix-chip-list">
                        {genresB.map((g) => (
                          <span
                            key={g}
                            className={`genre-chip ${sharedGenres.includes(g) ? 'chip-shared' : ''}`}
                          >
                            {g}
                          </span>
                        ))}
                      </div>
                    </td>
                  </tr>

                  {/* Original Language */}
                  <tr>
                    <td className="metric-title">Original Language</td>
                    <td>
                      <span className="code-pill">
                        {detailsA.original_language?.toUpperCase() || 'Not available'}
                      </span>
                    </td>
                    <td>
                      <span className="code-pill">
                        {detailsB.original_language?.toUpperCase() || 'Not available'}
                      </span>
                    </td>
                  </tr>

                  {/* Popularity */}
                  <tr>
                    <td className="metric-title">Popularity Index</td>
                    <td>{Math.round(detailsA.popularity || 0)}</td>
                    <td>{Math.round(detailsB.popularity || 0)}</td>
                  </tr>

                  {/* Streaming Providers in configured region */}
                  <tr>
                    <td className="metric-title">Streaming in India (IN)</td>
                    <td>
                      {regionProvidersA.length > 0 ? (
                        <div className="provider-badge-row">
                          {regionProvidersA.map((p) => (
                            <span key={p.provider_id} className="provider-name-tag">
                              {p.provider_name}
                            </span>
                          ))}
                        </div>
                      ) : (
                        <span className="text-dim">No verified subscription stream</span>
                      )}
                    </td>
                    <td>
                      {regionProvidersB.length > 0 ? (
                        <div className="provider-badge-row">
                          {regionProvidersB.map((p) => (
                            <span key={p.provider_id} className="provider-name-tag">
                              {p.provider_name}
                            </span>
                          ))}
                        </div>
                      ) : (
                        <span className="text-dim">No verified subscription stream</span>
                      )}
                    </td>
                  </tr>
                </tbody>
              </table>
            </div>
          </div>
        </section>
      )}
    </main>
  )
}
