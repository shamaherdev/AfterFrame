import { useState, useEffect, useRef, useCallback } from 'react'
import { tmdbService } from '../services/tmdb'
import { getPosterUrl, getBackdropUrl, FALLBACK_POSTER, formatRating, formatRuntime } from '../utils/tmdbImages'
import ReturnToSpotlightButton from './ReturnToSpotlightButton'
import './MovieConnectionsView.css'

// Curated starting suggestions with verified TMDB IDs
const CURATED_STARTING_SEEDS = [
  { id: 872585, title: 'Oppenheimer', year: '2023', poster_path: '/8Gxv8gSFCU0XGDykEGv7zR1n2ua.jpg' },
  { id: 438631, title: 'Dune', year: '2021', poster_path: '/d5NXSklXo0qyIYkgV94XAgMIckC.jpg' },
  { id: 27205, title: 'Inception', year: '2010', poster_path: '/oYuLEt3zVCKq57qu2F8dT7NIa6f.jpg' },
  { id: 496243, title: 'Parasite', year: '2019', poster_path: '/7IiTTgloJzvGI1TAYymCfbfl3vT.jpg' },
  { id: 155, title: 'The Dark Knight', year: '2008', poster_path: '/qJ2tW6WMUDux911r6m7haRef0WH.jpg' },
  { id: 129, title: 'Spirited Away', year: '2001', poster_path: '/39wmItIWsg5sZMyRUHLkWBcuVCM.jpg' },
]

const CURATED_TV_STARTING_SEEDS = [
  { id: 1396, title: 'Breaking Bad', year: '2008', poster_path: '/ztkUQFLlC19CCMYHW9o1zWhJRNq.jpg' },
  { id: 76331, title: 'Succession', year: '2018', poster_path: '/7BPb110aO8e8R4pB1x516X7p3q0.jpg' },
  { id: 1399, title: 'Game of Thrones', year: '2011', poster_path: '/1XS1oqL89opfnbLl8WnZY1O1uJx.jpg' },
  { id: 136283, title: 'The Bear', year: '2022', poster_path: '/53E2zD37Zc28rV1aU9R5fK1ZkXz.jpg' },
  { id: 67136, title: 'Severance', year: '2022', poster_path: '/9xxLWtn8GOG27nz54D7wD5F8b9T.jpg' },
  { id: 70523, title: 'Dark', year: '2017', poster_path: '/apbrBG8knvnsqte79dnLYawnCG0.jpg' },
]

export default function MovieConnectionsView({
  initialMovieId = null,
  onOpenDetails,
  watchlist = [],
  onToggleWatchlist,
  onBackToHome,
  catalogue = 'movies',
  onChangeCatalogue,
}) {
  const isSeries = catalogue === 'series'
  const activeSeeds = isSeries ? CURATED_TV_STARTING_SEEDS : CURATED_STARTING_SEEDS

  const [selectedMovie, setSelectedMovie] = useState(() => {
    if (initialMovieId) {
      return { id: initialMovieId, title: isSeries ? 'Loading series...' : 'Loading film...' }
    }
    return activeSeeds[0]
  })
  const [historyTrail, setHistoryTrail] = useState([])
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState(null)

  // Connection data groups
  const [movieDetails, setMovieDetails] = useState(null)
  const [directorData, setDirectorData] = useState(null) // { name, id, movies: [] }
  const [castData, setCastData] = useState(null) // { name, id, movies: [] }
  const [collectionData, setCollectionData] = useState(null) // { name, movies: [] }
  const [networkData, setNetworkData] = useState(null) // { name, id, movies: [] }
  const [recommendations, setRecommendations] = useState([])
  const [genreCompanions, setGenreCompanions] = useState(null) // { name, movies: [] }

  // Sync initial seed when catalogue switches
  useEffect(() => {
    if (initialMovieId) return
    setSelectedMovie(catalogue === 'series' ? CURATED_TV_STARTING_SEEDS[0] : CURATED_STARTING_SEEDS[0])
    setHistoryTrail([])
  }, [catalogue, initialMovieId])

  // Search input state for choosing a custom starting title
  const [searchQuery, setSearchQuery] = useState('')
  const [searchResults, setSearchResults] = useState([])
  const [searching, setSearching] = useState(false)
  const [searchDropdownOpen, setSearchDropdownOpen] = useState(false)

  const searchDebounceRef = useRef(null)
  const searchAbortRef = useRef(null)
  const searchContainerRef = useRef(null)
  const topRef = useRef(null)

  // Close search dropdown on click outside
  useEffect(() => {
    function handleClickOutside(e) {
      if (searchContainerRef.current && !searchContainerRef.current.contains(e.target)) {
        setSearchDropdownOpen(false)
      }
    }
    document.addEventListener('mousedown', handleClickOutside)
    return () => document.removeEventListener('mousedown', handleClickOutside)
  }, [])

  // Search autocomplete
  const handleSearchChange = (val) => {
    setSearchQuery(val)
    if (searchDebounceRef.current) clearTimeout(searchDebounceRef.current)
    if (searchAbortRef.current) searchAbortRef.current.abort()

    if (!val.trim()) {
      setSearchResults([])
      setSearchDropdownOpen(false)
      setSearching(false)
      return
    }

    setSearching(true)
    searchDebounceRef.current = setTimeout(async () => {
      const controller = new AbortController()
      searchAbortRef.current = controller
      try {
        const res = isSeries
          ? await tmdbService.searchTV(val.trim(), 1, controller.signal)
          : await tmdbService.searchMovies(val.trim(), 1, controller.signal)
        if (controller.signal.aborted) return
        const hits = (res?.results || []).slice(0, 6).map((item) => ({
          id: item.id,
          title: item.name || item.title,
          poster_path: item.poster_path,
          release_date: item.first_air_date || item.release_date,
          vote_average: item.vote_average,
          media_type: isSeries ? 'tv' : 'movie',
        }))
        setSearchResults(hits)
        setSearchDropdownOpen(hits.length > 0)
      } catch (err) {
        if (err?.name === 'AbortError') return
        console.warn('[Connections] Search failed:', err)
        setSearchResults([])
      } finally {
        if (!controller.signal.aborted) setSearching(false)
      }
    }, 300)
  }

  const handleSelectMovie = (movie) => {
    if (!movie || !movie.id) return
    setHistoryTrail((prev) => {
      if (selectedMovie && selectedMovie.id !== movie.id) {
        const alreadyInTrail = prev.some((m) => m.id === selectedMovie.id)
        if (!alreadyInTrail) return [...prev, selectedMovie]
      }
      return prev
    })
    setSelectedMovie(movie)
    setSearchQuery('')
    setSearchResults([])
    setSearchDropdownOpen(false)
    topRef.current?.scrollIntoView({ behavior: 'smooth' })
  }

  const handleBackToHistory = (index) => {
    const target = historyTrail[index]
    if (!target) return
    setHistoryTrail((prev) => prev.slice(0, index))
    setSelectedMovie(target)
    topRef.current?.scrollIntoView({ behavior: 'smooth' })
  }

  const handleClearHistory = () => {
    setHistoryTrail([])
  }

  // Load verified connections for selectedMovie
  useEffect(() => {
    if (!selectedMovie?.id) return

    const controller = new AbortController()
    const { signal } = controller
    const movieId = selectedMovie.id

    async function fetchConnections() {
      setLoading(true)
      setError(null)

      try {
        if (isSeries) {
          // 1. Kick off TV Details, Credits & Recommendations in parallel in Stage 1
          const recsPromise = tmdbService
            .getTVRecommendations(movieId, 1, signal)
            .then((res) => {
              const raw = (res?.results || []).length > 0 ? res.results : []
              const list = raw
                .filter((m) => m && m.id !== movieId)
                .slice(0, 8)
                .map((s) => ({
                  ...s,
                  title: s.name || s.title,
                  release_date: s.first_air_date || s.release_date,
                  media_type: 'tv',
                }))
              return { type: 'recommendations', movies: list }
            })
            .catch(async (err) => {
              if (err?.name === 'AbortError' || signal.aborted) return null
              try {
                const sim = await tmdbService.getTVSimilar(movieId, 1, signal)
                const list = (sim?.results || [])
                  .filter((m) => m && m.id !== movieId)
                  .slice(0, 8)
                  .map((s) => ({
                    ...s,
                    title: s.name || s.title,
                    release_date: s.first_air_date || s.release_date,
                    media_type: 'tv',
                  }))
                return { type: 'recommendations', movies: list }
              } catch {
                return { type: 'recommendations', movies: [] }
              }
            })

          const [detailsRes, creditsRes] = await Promise.allSettled([
            tmdbService.getTVDetails(movieId, signal),
            tmdbService.getTVCredits(movieId, signal),
          ])

          if (signal.aborted) return

          const details = detailsRes.status === 'fulfilled' ? detailsRes.value : selectedMovie
          setMovieDetails(details)

          const credits = creditsRes.status === 'fulfilled' ? creditsRes.value : {}
          const castList = Array.isArray(credits?.cast) ? credits.cast : []
          const creator = details?.created_by?.length > 0 ? details.created_by[0] : null
          const leadActor = castList.length > 0 ? castList[0] : null
          const network = details?.networks?.length > 0 ? details.networks[0] : null
          const firstGenre = details?.genres?.[0]

          const branchPromises = []

          // Branch A: Same Creator / Showrunner
          if (creator?.id) {
            branchPromises.push(
              tmdbService
                .discoverTV({ withPeople: creator.id, sortBy: 'vote_count.desc' }, signal)
                .then((res) => {
                  const list = (res?.results || [])
                    .filter((m) => m && m.id !== movieId)
                    .slice(0, 8)
                    .map((s) => ({
                      ...s,
                      title: s.name || s.title,
                      release_date: s.first_air_date || s.release_date,
                      media_type: 'tv',
                    }))
                  return { type: 'creator', name: creator.name, id: creator.id, movies: list }
                })
                .catch(() => null)
            )
          } else {
            branchPromises.push(Promise.resolve(null))
          }

          // Branch B: Shared Principal Cast
          if (leadActor?.id) {
            branchPromises.push(
              tmdbService
                .discoverTV({ withPeople: leadActor.id, sortBy: 'vote_count.desc' }, signal)
                .then((res) => {
                  const list = (res?.results || [])
                    .filter((m) => m && m.id !== movieId)
                    .slice(0, 8)
                    .map((s) => ({
                      ...s,
                      title: s.name || s.title,
                      release_date: s.first_air_date || s.release_date,
                      media_type: 'tv',
                    }))
                  return { type: 'cast', name: leadActor.name, id: leadActor.id, movies: list }
                })
                .catch(() => null)
            )
          } else {
            branchPromises.push(Promise.resolve(null))
          }

          // Branch C: Network Lineage & Studio Heritage
          if (network?.id) {
            branchPromises.push(
              tmdbService
                .discoverTV({ withNetworks: network.id, sortBy: 'vote_average.desc', minRating: '7.0' }, signal)
                .then((res) => {
                  const list = (res?.results || [])
                    .filter((m) => m && m.id !== movieId)
                    .slice(0, 8)
                    .map((s) => ({
                      ...s,
                      title: s.name || s.title,
                      release_date: s.first_air_date || s.release_date,
                      media_type: 'tv',
                    }))
                  return { type: 'network', name: network.name, id: network.id, movies: list }
                })
                .catch(() => null)
            )
          } else {
            branchPromises.push(Promise.resolve(null))
          }

          // Branch D: Curated Recommendations (already started in Stage 1)
          branchPromises.push(recsPromise)

          // Branch E: Shared Genre Masterworks
          if (firstGenre?.id) {
            branchPromises.push(
              tmdbService
                .discoverTV({ genreId: firstGenre.id, minRating: '7.5', sortBy: 'popularity.desc' }, signal)
                .then((res) => {
                  const list = (res?.results || [])
                    .filter((m) => m && m.id !== movieId)
                    .slice(0, 8)
                    .map((s) => ({
                      ...s,
                      title: s.name || s.title,
                      release_date: s.first_air_date || s.release_date,
                      media_type: 'tv',
                    }))
                  return { type: 'genre', name: firstGenre.name, movies: list }
                })
                .catch(() => null)
            )
          } else {
            branchPromises.push(Promise.resolve(null))
          }

          const results = await Promise.all(branchPromises)
          if (signal.aborted) return

          const [creatRes, castRes, netRes, recRes, genRes] = results

          setDirectorData(creatRes?.movies?.length ? creatRes : null)
          setCastData(castRes?.movies?.length ? castRes : null)
          setNetworkData(netRes?.movies?.length ? netRes : null)
          setCollectionData(null)
          setRecommendations(recRes?.movies || [])
          setGenreCompanions(genRes?.movies?.length ? genRes : null)

          setLoading(false)
        } else {
          // Movie Connections Logic: start Details, Credits & Recommendations in parallel in Stage 1
          const recsPromise = tmdbService
            .getMovieRecommendations(movieId, 1, signal)
            .then((res) => {
              const list = (res?.results || []).filter((m) => m && m.id !== movieId).slice(0, 8)
              return { type: 'recommendations', movies: list }
            })
            .catch(() => null)

          const [detailsRes, creditsRes] = await Promise.allSettled([
            tmdbService.getMovieDetails(movieId, signal),
            tmdbService.getMovieCredits(movieId, signal),
          ])

          if (signal.aborted) return

          const details = detailsRes.status === 'fulfilled' ? detailsRes.value : selectedMovie
          setMovieDetails(details)

          const credits = creditsRes.status === 'fulfilled' ? creditsRes.value : {}
          const crewList = Array.isArray(credits?.crew) ? credits.crew : []
          const castList = Array.isArray(credits?.cast) ? credits.cast : []

          const director = crewList.find((c) => c.job === 'Director')
          const leadActor = castList.length > 0 ? castList[0] : null

          const branchPromises = []

          // Branch A: Same Director
          if (director?.id) {
            branchPromises.push(
              tmdbService
                .discoverMovies({ withCrew: director.id, sortBy: 'vote_count.desc' }, signal)
                .then((res) => {
                  const list = (res?.results || []).filter((m) => m && m.id !== movieId).slice(0, 8)
                  return { type: 'director', name: director.name, id: director.id, movies: list }
                })
                .catch(() => null)
            )
          } else {
            branchPromises.push(Promise.resolve(null))
          }

          // Branch B: Shared Lead Cast
          if (leadActor?.id) {
            branchPromises.push(
              tmdbService
                .discoverMovies({ withPeople: leadActor.id, sortBy: 'vote_count.desc' }, signal)
                .then((res) => {
                  const list = (res?.results || []).filter((m) => m && m.id !== movieId).slice(0, 8)
                  return { type: 'cast', name: leadActor.name, id: leadActor.id, movies: list }
                })
                .catch(() => null)
            )
          } else {
            branchPromises.push(Promise.resolve(null))
          }

          // Branch C: Same TMDB Collection / Franchise
          if (details?.belongs_to_collection?.id) {
            branchPromises.push(
              tmdbService
                .getCollection(details.belongs_to_collection.id, signal)
                .then((res) => {
                  const list = (res?.parts || []).filter((m) => m && m.id !== movieId)
                  return {
                    type: 'collection',
                    name: res?.name || details.belongs_to_collection.name,
                    movies: list,
                  }
                })
                .catch(() => null)
            )
          } else {
            branchPromises.push(Promise.resolve(null))
          }

          // Branch D: TMDB Curated Recommendations (already started in Stage 1)
          branchPromises.push(recsPromise)

          // Branch E: Shared Genre Masterworks
          const firstGenre = details?.genres?.[0]
          if (firstGenre?.id) {
            branchPromises.push(
              tmdbService
                .discoverMovies({ genreId: firstGenre.id, minRating: '7.4', sortBy: 'popularity.desc' }, signal)
                .then((res) => {
                  const list = (res?.results || []).filter((m) => m && m.id !== movieId).slice(0, 8)
                  return { type: 'genre', name: firstGenre.name, movies: list }
                })
                .catch(() => null)
            )
          } else {
            branchPromises.push(Promise.resolve(null))
          }

          const results = await Promise.all(branchPromises)
          if (signal.aborted) return

          const [dirRes, castRes, collRes, recRes, genRes] = results

          setDirectorData(dirRes?.movies?.length ? dirRes : null)
          setCastData(castRes?.movies?.length ? castRes : null)
          setCollectionData(collRes?.movies?.length ? collRes : null)
          setNetworkData(null)
          setRecommendations(recRes?.movies || [])
          setGenreCompanions(genRes?.movies?.length ? genRes : null)

          setLoading(false)
        }
      } catch (err) {
        if (err?.name === 'AbortError' || signal.aborted) return
        console.error('[Connections] Error loading connections:', err)
        setError(isSeries ? 'Unable to load connections for this television series. Please try another title.' : 'Unable to load connections for this film. Please try another title.')
        setLoading(false)
      }
    }

    fetchConnections()

    return () => {
      controller.abort()
    }
  }, [selectedMovie, isSeries])

  const isWatchlisted = useCallback(
    (movieId) => watchlist.some((m) => (m.id || m.imdbID) === movieId),
    [watchlist]
  )

  const activeMovieTitle = movieDetails?.name || movieDetails?.title || selectedMovie?.title || (isSeries ? 'Selected Series' : 'Selected Film')
  const activeReleaseYear = (movieDetails?.first_air_date || movieDetails?.release_date)?.slice(0, 4) || '—'
  const activeRating = formatRating(movieDetails?.vote_average)
  const activeRuntime = isSeries
    ? (movieDetails?.episode_run_time?.[0]
        ? `${movieDetails.episode_run_time[0]}m / ep`
        : movieDetails?.number_of_seasons
        ? `${movieDetails.number_of_seasons} Seasons`
        : '—')
    : formatRuntime(movieDetails?.runtime)
  const activeBackdrop = movieDetails?.backdrop_path ? getBackdropUrl(movieDetails.backdrop_path, 'w1280') : null
  const activePoster = movieDetails?.poster_path
    ? getPosterUrl(movieDetails.poster_path, 'w500')
    : FALLBACK_POSTER

  const handleOpenActiveDetails = () => {
    onOpenDetails?.({
      ...(movieDetails || selectedMovie),
      media_type: isSeries ? 'tv' : 'movie',
    })
  }

  return (
    <main className="connections-page container-max" ref={topRef} role="main">
      {/* Navigation Row */}
      <div className="connections-nav-row">
        <ReturnToSpotlightButton onClick={onBackToHome} />
        <div className="connections-status-pill section-eyebrow">
          <span className="section-eyebrow-dot" />
          <span className="section-eyebrow-text">
            {isSeries ? 'TELEVISION RELATIONSHIPS & DISCOVERY' : 'CINEMATIC RELATIONSHIPS & DISCOVERY'}
          </span>
        </div>
      </div>

      {/* Header */}
      <header className="connections-hero">
        <div className="connections-hero-copy">
          <h1 className="connections-title">
            {isSeries ? 'SERIES ' : 'MOVIE '}
            <span className="text-gradient-silver">CONNECTIONS</span>
          </h1>
          <p className="connections-subtitle">
            {isSeries
              ? 'Trace verified television relationships across showrunners, ensemble cast, broadcasting networks, and shared genre DNA. Explore seamlessly from series to series.'
              : 'Trace verified cinematic relationships across directors, ensemble cast, official collections, and shared aesthetic DNA. Explore seamlessly from film to film.'}
          </p>
        </div>

        {/* Starting Title Search Bar */}
        <div className="connections-search-bar" ref={searchContainerRef}>
          <div className="connections-search-input-box">
            <svg
              className="connections-search-icon"
              width="15"
              height="15"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2.2"
            >
              <circle cx="11" cy="11" r="8" />
              <line x1="21" y1="21" x2="16.65" y2="16.65" />
            </svg>
            <input
              type="search"
              className="connections-search-input"
              placeholder={isSeries ? 'Search any series to explore its connections...' : 'Search any movie to start exploring its connections...'}
              value={searchQuery}
              onChange={(e) => handleSearchChange(e.target.value)}
              onFocus={() => searchResults.length > 0 && setSearchDropdownOpen(true)}
              aria-label={isSeries ? 'Search TV series to explore connections' : 'Search movie to explore connections'}
            />
            {searchQuery && (
              <button
                type="button"
                className="connections-search-clear"
                onClick={() => handleSearchChange('')}
                aria-label="Clear title search"
                title="Clear search"
              >
                <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                  <line x1="18" y1="6" x2="6" y2="18" />
                  <line x1="6" y1="6" x2="18" y2="18" />
                </svg>
              </button>
            )}
            {searching && <span className="connections-search-spinner" />}
          </div>

          {/* Autocomplete Dropdown */}
          {searchDropdownOpen && searchResults.length > 0 && (
            <div className="connections-search-dropdown" role="listbox">
              {searchResults.map((film) => (
                <button
                  key={film.id}
                  type="button"
                  className="connections-dropdown-item"
                  onClick={() => handleSelectMovie(film)}
                  role="option"
                >
                  <img
                    src={film.poster_path ? getPosterUrl(film.poster_path, 'w92') : FALLBACK_POSTER}
                    alt=""
                    className="connections-dropdown-thumb"
                  />
                  <div className="connections-dropdown-info">
                    <span className="connections-dropdown-title">{film.title}</span>
                    <span className="connections-dropdown-year">
                      {film.release_date?.slice(0, 4) || '—'} • ⭐ {formatRating(film.vote_average)}
                    </span>
                  </div>
                </button>
              ))}
            </div>
          )}
        </div>

        {/* Quick Suggestion Chips */}
        <div className="connections-seeds-bar">
          <span className="connections-seeds-label">Popular Starting Points:</span>
          <div className="connections-seeds-list">
            {activeSeeds.map((seed) => {
              const isSelected = selectedMovie?.id === seed.id
              return (
                <button
                  key={seed.id}
                  type="button"
                  className={`connections-seed-chip ${isSelected ? 'active' : ''}`}
                  onClick={() => handleSelectMovie(seed)}
                  disabled={isSelected}
                >
                  <span>{seed.title}</span>
                  <span className="connections-seed-year">{seed.year}</span>
                </button>
              )
            })}
          </div>
        </div>
      </header>

      {/* Exploration Breadcrumbs Trail */}
      {historyTrail.length > 0 && (
        <nav className="connections-trail-bar" aria-label="Exploration Path History">
          <span className="trail-label">Exploration Path:</span>
          <div className="trail-crumbs">
            {historyTrail.map((crumb, idx) => (
              <span key={crumb.id} className="trail-item">
                <button
                  type="button"
                  className="trail-crumb-btn"
                  onClick={() => handleBackToHistory(idx)}
                  title={`Return to ${crumb.title}`}
                >
                  {crumb.title}
                </button>
                <span className="trail-sep">→</span>
              </span>
            ))}
            <span className="trail-current">{activeMovieTitle}</span>
          </div>
          <button
            type="button"
            className="trail-reset-btn"
            onClick={handleClearHistory}
            title="Clear exploration history"
          >
            Clear Trail
          </button>
        </nav>
      )}

      {/* Active Starting Film Hero Card */}
      <section className="connections-hero-card" aria-label="Currently Selected Title">
        {activeBackdrop && (
          <div
            className="connections-hero-backdrop"
            style={{ backgroundImage: `url(${activeBackdrop})` }}
            aria-hidden="true"
          />
        )}
        <div className="connections-hero-inner">
          <div
            className="connections-hero-poster-frame"
            onClick={handleOpenActiveDetails}
            role="button"
            tabIndex={0}
            onKeyDown={(e) => e.key === 'Enter' && handleOpenActiveDetails()}
            aria-label={`View details for ${activeMovieTitle}`}
          >
            <img src={activePoster} alt={`Poster for ${activeMovieTitle}`} className="connections-hero-poster" />
            <div className="connections-poster-overlay">
              <span>View Details</span>
            </div>
          </div>

          <div className="connections-hero-details">
            <div className="connections-hero-badge">
              <span className="hero-badge-dot" />
              <span>{isSeries ? 'STARTING SERIES' : 'STARTING FILM'}</span>
            </div>

            <h2 className="connections-hero-title" onClick={handleOpenActiveDetails}>
              {activeMovieTitle}
            </h2>

            <div className="connections-hero-specs">
              <span className="hero-spec-rating">⭐ {activeRating}</span>
              <span className="hero-spec-sep">•</span>
              <span className="hero-spec-year">{activeReleaseYear}</span>
              {activeRuntime !== '—' && (
                <>
                  <span className="hero-spec-sep">•</span>
                  <span className="hero-spec-runtime">{activeRuntime}</span>
                </>
              )}
            </div>

            {Array.isArray(movieDetails?.genres) && movieDetails.genres.length > 0 && (
              <div className="connections-hero-genres">
                {movieDetails.genres.slice(0, 4).map((g) => (
                  <span key={g.id || g.name} className="hero-genre-chip">
                    {g.name}
                  </span>
                ))}
              </div>
            )}

            <p className="connections-hero-synopsis">
              {movieDetails?.overview || selectedMovie?.overview || (isSeries ? 'Explore verified television relationships for this series below.' : 'Explore verified cinematic relationships for this work below.')}
            </p>

            <div className="connections-hero-actions">
              <button
                type="button"
                className="btn btn-primary connections-btn-details"
                onClick={handleOpenActiveDetails}
              >
                <span>View Full Details</span>
                <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5">
                  <line x1="5" y1="12" x2="19" y2="12" />
                  <polyline points="12 5 19 12 12 19" />
                </svg>
              </button>

              <button
                type="button"
                className={`btn-icon connections-btn-bookmark ${isWatchlisted(selectedMovie?.id) ? 'active' : ''}`}
                onClick={() => onToggleWatchlist?.({ ...(movieDetails || selectedMovie), media_type: isSeries ? 'tv' : 'movie' })}
                aria-label={
                  isWatchlisted(selectedMovie?.id)
                    ? `Remove ${activeMovieTitle} from Watchlist`
                    : `Add ${activeMovieTitle} to Watchlist`
                }
              >
                <svg
                  width="14"
                  height="14"
                  viewBox="0 0 24 24"
                  fill={isWatchlisted(selectedMovie?.id) ? 'currentColor' : 'none'}
                  stroke="currentColor"
                  strokeWidth="2.2"
                >
                  <path d="M19 21l-7-5-7 5V5a2 2 0 0 1 2-2h10a2 2 0 0 1 2 2z" />
                </svg>
              </button>
            </div>
          </div>
        </div>
      </section>

      {/* Connection Groups Section */}
      <section className="connections-results-section" aria-live="polite">
        {loading ? (
          <div className="connections-loading-box">
            <div className="connections-spinner" />
            <p>{isSeries ? 'Scanning verified creators, networks & recommendations...' : 'Scanning verified credits, collections & recommendations...'}</p>
          </div>
        ) : error ? (
          <div className="connections-error-box">
            <p>{error}</p>
            <button
              type="button"
              className="btn btn-outline btn-sm"
              onClick={() => handleSelectMovie(activeSeeds[0])}
            >
              Reset to {activeSeeds[0].title}
            </button>
          </div>
        ) : (
          <div className="connections-groups-container">
            {/* Group 1: Canonical Franchise (Movies) OR Network Lineage (Series) */}
            {collectionData && collectionData.movies.length > 0 && (
              <ConnectionGroupBlock
                badge="CANONICAL FRANCHISE"
                title={`Part of the ${collectionData.name}`}
                description="Verified official collection sharing continuity, characters, and narrative universe."
                movies={collectionData.movies}
                reasonLabel="Franchise Canon"
                onOpenDetails={(m) => onOpenDetails?.({ ...m, media_type: isSeries ? 'tv' : 'movie' })}
                onExplore={handleSelectMovie}
                isWatchlisted={isWatchlisted}
                onToggleWatchlist={onToggleWatchlist}
              />
            )}

            {networkData && networkData.movies.length > 0 && (
              <ConnectionGroupBlock
                badge="NETWORK LINEAGE"
                title={`Broadcast Network: ${networkData.name}`}
                description={`Celebrated television programming produced or broadcast by ${networkData.name}.`}
                movies={networkData.movies}
                reasonLabel={`Network: ${networkData.name}`}
                onOpenDetails={(m) => onOpenDetails?.({ ...m, media_type: isSeries ? 'tv' : 'movie' })}
                onExplore={handleSelectMovie}
                isWatchlisted={isWatchlisted}
                onToggleWatchlist={onToggleWatchlist}
              />
            )}

            {/* Group 2: Same Director / Showrunner */}
            {directorData && directorData.movies.length > 0 && (
              <ConnectionGroupBlock
                badge={isSeries ? 'SHOWRUNNER VISION' : 'AUTEUR VISION'}
                title={isSeries ? `Created by ${directorData.name}` : `Directed by ${directorData.name}`}
                description={isSeries ? `Explore additional celebrated series created by ${directorData.name}.` : `Explore additional visionary works crafted by director ${directorData.name}.`}
                movies={directorData.movies}
                reasonLabel={isSeries ? `Creator: ${directorData.name}` : `Director: ${directorData.name}`}
                onOpenDetails={(m) => onOpenDetails?.({ ...m, media_type: isSeries ? 'tv' : 'movie' })}
                onExplore={handleSelectMovie}
                isWatchlisted={isWatchlisted}
                onToggleWatchlist={onToggleWatchlist}
              />
            )}

            {/* Group 3: Shared Lead Cast */}
            {castData && castData.movies.length > 0 && (
              <ConnectionGroupBlock
                badge="SHARED CAST"
                title={`Starring ${castData.name}`}
                description={`Notable performances and leading roles featuring actor ${castData.name}.`}
                movies={castData.movies}
                reasonLabel={`Cast: ${castData.name}`}
                onOpenDetails={(m) => onOpenDetails?.({ ...m, media_type: isSeries ? 'tv' : 'movie' })}
                onExplore={handleSelectMovie}
                isWatchlisted={isWatchlisted}
                onToggleWatchlist={onToggleWatchlist}
              />
            )}

            {/* Group 4: Shared Genre Masterworks */}
            {genreCompanions && genreCompanions.movies.length > 0 && (
              <ConnectionGroupBlock
                badge="GENRE COMPANIONS"
                title={`${genreCompanions.name} Masterworks`}
                description={`Acclaimed ${isSeries ? 'series' : 'films'} sharing thematic kinship and genre foundations with ${activeMovieTitle}.`}
                movies={genreCompanions.movies}
                reasonLabel={`Genre: ${genreCompanions.name}`}
                onOpenDetails={(m) => onOpenDetails?.({ ...m, media_type: isSeries ? 'tv' : 'movie' })}
                onExplore={handleSelectMovie}
                isWatchlisted={isWatchlisted}
                onToggleWatchlist={onToggleWatchlist}
              />
            )}

            {/* Group 5: Curated Recommendations */}
            {recommendations.length > 0 && (
              <ConnectionGroupBlock
                badge="RECOMMENDATION ENGINE"
                title="Curated Recommendations"
                description="Algorithmic recommendations derived from viewer affinities, stylistic similarity, and catalog data."
                movies={recommendations}
                reasonLabel="Curated Recommendation"
                onOpenDetails={(m) => onOpenDetails?.({ ...m, media_type: isSeries ? 'tv' : 'movie' })}
                onExplore={handleSelectMovie}
                isWatchlisted={isWatchlisted}
                onToggleWatchlist={onToggleWatchlist}
              />
            )}

            {/* Empty Fallback */}
            {!collectionData && !networkData && !directorData && !castData && recommendations.length === 0 && !genreCompanions && (
              <div className="connections-empty-panel">
                <h3>No Verified Connections Found</h3>
                <p>
                  Limited verified relationship data for this specific title. Try exploring connections
                  for another celebrated work.
                </p>
                <div className="connections-empty-seeds">
                  {activeSeeds.slice(0, 3).map((seed) => (
                    <button
                      key={seed.id}
                      type="button"
                      className="btn btn-outline btn-sm"
                      onClick={() => handleSelectMovie(seed)}
                    >
                      Explore {seed.title} →
                    </button>
                  ))}
                </div>
              </div>
            )}
          </div>
        )}
      </section>
    </main>
  )
}

function ConnectionGroupBlock({
  badge,
  title,
  description,
  movies,
  reasonLabel,
  onOpenDetails,
  onExplore,
  isWatchlisted,
  onToggleWatchlist,
}) {
  return (
    <section className="connection-group-block">
      <header className="connection-group-header">
        <div className="connection-group-badge">
          <span className="group-badge-dot" />
          <span>{badge}</span>
        </div>
        <h2 className="connection-group-title">{title}</h2>
        <p className="connection-group-desc">{description}</p>
      </header>

      <div className="connection-cards-grid">
        {movies.map((movie) => {
          const poster = movie.poster_path ? getPosterUrl(movie.poster_path, 'w500') : FALLBACK_POSTER
          const year = (movie.first_air_date || movie.release_date)?.slice(0, 4) || '—'
          const rating = formatRating(movie.vote_average)
          const bookmarked = isWatchlisted(movie.id)
          const movieTitle = movie.name || movie.title || 'Untitled'

          return (
            <article key={movie.id} className="connection-card">
              <div
                className="connection-poster-box"
                onClick={() => onOpenDetails?.(movie)}
                role="button"
                tabIndex={0}
                onKeyDown={(e) => e.key === 'Enter' && onOpenDetails?.(movie)}
                aria-label={`View details for ${movieTitle}`}
              >
                <img src={poster} alt={`Poster for ${movieTitle}`} className="connection-poster-img" loading="lazy" />
                <div className="connection-card-reason">
                  <span>{reasonLabel}</span>
                </div>
              </div>

              <div className="connection-card-content">
                <h3 className="connection-card-title" onClick={() => onOpenDetails?.(movie)} title={movieTitle}>
                  {movieTitle}
                </h3>

                <div className="connection-card-specs">
                  <span className="card-spec-year">{year}</span>
                  <span className="card-spec-sep">•</span>
                  <span className="card-spec-rating">⭐ {rating}</span>
                </div>

                <div className="connection-card-actions">
                  <button
                    type="button"
                    className="connection-explore-btn"
                    onClick={() => onExplore?.(movie)}
                    title={`Explore connections starting from ${movieTitle}`}
                  >
                    <span>Pivot &amp; Explore →</span>
                  </button>

                  <button
                    type="button"
                    className={`btn-icon connection-card-bookmark ${bookmarked ? 'active' : ''}`}
                    onClick={() => onToggleWatchlist?.(movie)}
                    aria-label={bookmarked ? `Remove ${movieTitle} from Watchlist` : `Add ${movieTitle} to Watchlist`}
                  >
                    <svg
                      width="13"
                      height="13"
                      viewBox="0 0 24 24"
                      fill={bookmarked ? 'currentColor' : 'none'}
                      stroke="currentColor"
                      strokeWidth="2.2"
                    >
                      <path d="M19 21l-7-5-7 5V5a2 2 0 0 1 2-2h10a2 2 0 0 1 2 2z" />
                    </svg>
                  </button>
                </div>
              </div>
            </article>
          )
        })}
      </div>
    </section>
  )
}
