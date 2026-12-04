import { useState, useEffect, useMemo, useRef } from 'react'
import { tmdbService } from '../services/tmdb'
import { getTodayIST, formatDateDDMMYYYY } from '../utils/date'
import { getPosterUrl, formatRating, FALLBACK_POSTER } from '../utils/tmdbImages'
import { getGenreNames } from '../utils/genres'
import DropdownSelect from './DropdownSelect'
import ReturnToSpotlightButton from './ReturnToSpotlightButton'
import './ReleaseRadarView.css'

const TRACKED_STORAGE_KEY = 'afterframe_tracked_releases'

function calculateDaysUntil(releaseDateStr, todayStr) {
  if (!releaseDateStr || !/^\d{4}-\d{2}-\d{2}$/.test(releaseDateStr)) return null
  const [y1, m1, d1] = releaseDateStr.split('-').map(Number)
  const [y0, m0, d0] = todayStr.split('-').map(Number)

  const dateRelease = new Date(Date.UTC(y1, m1 - 1, d1))
  const dateToday = new Date(Date.UTC(y0, m0 - 1, d0))

  const diffMs = dateRelease.getTime() - dateToday.getTime()
  return Math.round(diffMs / (1000 * 60 * 60 * 24))
}

export default function ReleaseRadarView({
  onOpenDetails,
  watchlist = [],
  onToggleWatchlist,
  onBackToHome,
  catalogue = 'movies',
}) {
  const [scope, setScope] = useState(catalogue === 'series' ? 'series' : 'movies')
  const [activeTab, setActiveTab] = useState('all') // 'all' | 'tracked'
  const [upcomingMovies, setUpcomingMovies] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState(null)

  // Tracked releases state (persisted locally)
  const [trackedReleases, setTrackedReleases] = useState(() => {
    try {
      const saved = localStorage.getItem(TRACKED_STORAGE_KEY)
      return saved ? JSON.parse(saved) : []
    } catch {
      return []
    }
  })

  // Filters
  const [periodFilter, setPeriodFilter] = useState('all') // 'all' | '14' | '30' | '90'
  const [genreFilter, setGenreFilter] = useState('')
  const [searchFilter, setSearchFilter] = useState('')
  const [genresList, setGenresList] = useState([])

  const today = getTodayIST()
  const topRef = useRef(null)

  // Keep scope in sync with parent catalogue
  useEffect(() => {
    setScope(catalogue === 'series' ? 'series' : 'movies')
  }, [catalogue])

  // Fetch genre list once on mount or scope change
  useEffect(() => {
    const controller = new AbortController()
    const fetcher =
      scope === 'series'
        ? tmdbService.getTVGenres(controller.signal)
        : tmdbService.getGenres(controller.signal)
    fetcher
      .then((data) => {
        if (!controller.signal.aborted && Array.isArray(data?.genres)) {
          setGenresList(data.genres)
        }
      })
      .catch((err) => {
        if (err?.name === 'AbortError' || controller.signal.aborted) return
        console.error('[ReleaseRadar] Genre load error:', err)
      })

    return () => {
      controller.abort()
    }
  }, [scope])

  // Fetch upcoming releases pool based on scope, period, and genre filters
  useEffect(() => {
    const controller = new AbortController()
    const { signal } = controller

    async function fetchRadarCatalog() {
      setLoading(true)
      setError(null)
      try {
        if (scope === 'series') {
          let maxAirDate = undefined
          if (periodFilter === '14') {
            const d = new Date()
            d.setDate(d.getDate() + 14)
            maxAirDate = d.toISOString().split('T')[0]
          } else if (periodFilter === '30') {
            const d = new Date()
            d.setDate(d.getDate() + 30)
            maxAirDate = d.toISOString().split('T')[0]
          } else if (periodFilter === '90') {
            const d = new Date()
            d.setDate(d.getDate() + 90)
            maxAirDate = d.toISOString().split('T')[0]
          }

          const gNum = genreFilter ? Number(genreFilter) : undefined

          const [airingRes, onAirRes, upcomingDiscoverRes] = await Promise.all([
            tmdbService.getAiringTodayTV(1, signal),
            tmdbService.getOnTheAirTV(1, signal),
            tmdbService.discoverTV(
              {
                firstAirDateGte: today,
                firstAirDateLte: maxAirDate,
                genreId: gNum,
                sortBy: 'first_air_date.asc',
              },
              signal
            ),
          ])

          if (signal.aborted) return

          const airingTodayItems = (airingRes?.results || []).map((s) => ({
            ...s,
            title: s.name || s.title,
            release_date: today,
            media_type: 'tv',
            isAiringToday: true,
          }))

          const onTheAirItems = (onAirRes?.results || []).map((s) => ({
            ...s,
            title: s.name || s.title,
            release_date: s.first_air_date && s.first_air_date >= today ? s.first_air_date : today,
            media_type: 'tv',
          }))

          const upcomingItems = (upcomingDiscoverRes?.results || []).map((s) => ({
            ...s,
            title: s.name || s.title,
            release_date: s.first_air_date || today,
            media_type: 'tv',
          }))

          const combined = [...airingTodayItems, ...onTheAirItems, ...upcomingItems]
          const seen = new Set()
          const unique = combined.filter((m) => {
            if (!m || !m.id || seen.has(m.id)) return false
            seen.add(m.id)
            return true
          })

          let filtered = unique
          if (genreFilter) {
            filtered = filtered.filter((s) => s.genre_ids?.includes(gNum))
          }

          if (periodFilter !== 'all') {
            const maxDays = Number(periodFilter)
            filtered = filtered.filter((s) => {
              const days = calculateDaysUntil(s.release_date, today)
              return days !== null && days >= 0 && days <= maxDays
            })
          }

          filtered.sort((a, b) => {
            const da = a.release_date || ''
            const db = b.release_date || ''
            if (da !== db) return da.localeCompare(db)
            return (b.popularity || 0) - (a.popularity || 0)
          })

          setUpcomingMovies(filtered)
          setLoading(false)
        } else {
          const [page1, page2] = await Promise.all([
            tmdbService.getUpcomingRadar({ period: periodFilter, genreId: genreFilter, page: 1, signal }),
            tmdbService.getUpcomingRadar({ period: periodFilter, genreId: genreFilter, page: 2, signal }),
          ])

          if (signal.aborted) return

          const combined = [...(page1?.results || []), ...(page2?.results || [])]
          const seen = new Set()
          const unique = combined.filter((m) => {
            if (!m || !m.id || seen.has(m.id)) return false
            seen.add(m.id)
            return true
          })

          const sorted = unique
            .filter((m) => m.release_date && m.release_date >= today)
            .sort((a, b) => a.release_date.localeCompare(b.release_date))

          setUpcomingMovies(sorted)
          setLoading(false)
        }
      } catch (err) {
        if (err?.name === 'AbortError' || signal.aborted) return
        console.error('[ReleaseRadar] Error fetching catalog:', err)
        setError('Unable to load releases. Please check connection and try again.')
        setLoading(false)
      }
    }

    fetchRadarCatalog()

    return () => {
      controller.abort()
    }
  }, [periodFilter, genreFilter, today, scope])

  // Save tracked releases to localStorage
  const handleToggleTrack = (movie) => {
    if (!movie || !movie.id) return
    setTrackedReleases((prev) => {
      const exists = prev.some((m) => m.id === movie.id)
      let next
      if (exists) {
        next = prev.filter((m) => m.id !== movie.id)
      } else {
        const entry = {
          id: movie.id,
          title: movie.title || movie.Title || 'Untitled Film',
          poster_path: movie.poster_path || null,
          release_date: movie.release_date || null,
          vote_average: movie.vote_average || 0,
          overview: movie.overview || '',
          genre_ids: movie.genre_ids || [],
          genres: movie.genres || [],
        }
        next = [entry, ...prev]
      }
      try {
        localStorage.setItem(TRACKED_STORAGE_KEY, JSON.stringify(next))
      } catch (err) {
        console.error('[ReleaseRadar] Error saving to localStorage:', err)
      }
      return next
    })
  }

  const isTracked = (movieId) => {
    return trackedReleases.some((m) => m.id === movieId)
  }

  // Filter pool based on active filters
  const filteredCatalog = useMemo(() => {
    const source = activeTab === 'tracked' ? trackedReleases : upcomingMovies

    return source.filter((movie) => {
      if (!movie.release_date) return false

      // Period filter (today through window limit)
      const days = calculateDaysUntil(movie.release_date, today)
      if (days === null || days < 0) return false
      if (periodFilter === '14' && days > 14) return false
      if (periodFilter === '30' && days > 30) return false
      if (periodFilter === '90' && days > 90) return false

      // Genre filter
      if (genreFilter) {
        const targetId = Number(genreFilter)
        const hasGenre =
          (Array.isArray(movie.genre_ids) && movie.genre_ids.includes(targetId)) ||
          (Array.isArray(movie.genres) && movie.genres.some((g) => g.id === targetId || g === targetId))
        if (!hasGenre) return false
      }

      // Title search filter
      if (searchFilter.trim()) {
        const q = searchFilter.toLowerCase().trim()
        const titleMatch = (movie.title || '').toLowerCase().includes(q)
        const overviewMatch = (movie.overview || '').toLowerCase().includes(q)
        if (!titleMatch && !overviewMatch) return false
      }

      return true
    })
  }, [activeTab, trackedReleases, upcomingMovies, periodFilter, genreFilter, searchFilter, today])

  // Groupings for 'all' tab when periodFilter is 'all': Coming Soon (<30 days), This Month, Later Releases
  const { comingSoon, thisMonth, laterReleases } = useMemo(() => {
    if (activeTab === 'tracked' || periodFilter !== 'all') {
      return { comingSoon: [], thisMonth: [], laterReleases: [] }
    }

    const comingSoonList = []
    const thisMonthList = []
    const laterList = []

    const currentYearMonth = today.slice(0, 7) // e.g. "2026-10"

    filteredCatalog.forEach((m) => {
      const days = calculateDaysUntil(m.release_date, today)
      if (days !== null && days <= 30) {
        comingSoonList.push(m)
      } else if (m.release_date.startsWith(currentYearMonth)) {
        thisMonthList.push(m)
      } else {
        laterList.push(m)
      }
    })

    return {
      comingSoon: comingSoonList,
      thisMonth: thisMonthList,
      laterReleases: laterList,
    }
  }, [activeTab, periodFilter, filteredCatalog, today])

  return (
    <main className="release-radar-page container-max" ref={topRef} role="main">
      {/* Navigation Breadcrumb & Right-aligned Eyebrow */}
      <div className="radar-nav-row" style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: '1rem', marginBottom: '2rem' }}>
        <ReturnToSpotlightButton onClick={onBackToHome} />
        <div className="radar-status-pill section-eyebrow">
          <span className="section-eyebrow-dot" />
          <span className="section-eyebrow-text">
            {scope === 'series' ? 'TELEVISION PREMIERES RADAR' : 'THEATRICAL RELEASE RADAR'}
          </span>
        </div>
      </div>

      {/* Hero Header */}
      <header className="radar-hero">
        <h1 className="radar-title">
          {scope === 'series' ? 'SERIES ' : 'RELEASE '}
          <span className="text-gradient-silver">RADAR</span>
        </h1>
        <p className="radar-subtitle">
          {scope === 'series'
            ? 'Track active television series, brand new premieres, and today’s broadcasting episodes with chronological precision.'
            : 'Track forthcoming theatrical and streaming premieres with chronological precision. Bookmark your most anticipated films and track local countdowns to opening day.'}
        </p>

        {/* View Tabs: All Upcoming vs Tracked Releases */}
        <div className="radar-tabs-nav" role="tablist">
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === 'all'}
            className={`radar-tab-btn ${activeTab === 'all' ? 'is-active' : ''}`}
            onClick={() => setActiveTab('all')}
          >
            <span>{scope === 'series' ? 'All Upcoming Series' : 'All Upcoming Releases'}</span>
            <span className="radar-tab-count">{upcomingMovies.length}</span>
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === 'tracked'}
            className={`radar-tab-btn ${activeTab === 'tracked' ? 'is-active' : ''}`}
            onClick={() => setActiveTab('tracked')}
          >
            <span>My Tracked Releases</span>
            <span className="radar-tab-count radar-count-tracked">{trackedReleases.length}</span>
          </button>
        </div>
      </header>

      {/* Filter Control Bar */}
      <section className="radar-filter-bar" aria-label="Release Radar Filter Controls">
        <div className="radar-search-input-box">
          <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
            <circle cx="11" cy="11" r="8" />
            <line x1="21" y1="21" x2="16.65" y2="16.65" />
          </svg>
          <input
            type="search"
            className="radar-search-input"
            placeholder={scope === 'series' ? 'Search upcoming series...' : 'Search upcoming titles...'}
            value={searchFilter}
            onChange={(e) => setSearchFilter(e.target.value)}
            aria-label={scope === 'series' ? 'Search upcoming series' : 'Search upcoming titles'}
          />
          {searchFilter && (
            <button
              type="button"
              className="radar-search-clear"
              onClick={() => setSearchFilter('')}
              aria-label="Clear title search"
              title="Clear search"
            >
              <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                <line x1="18" y1="6" x2="6" y2="18" />
                <line x1="6" y1="6" x2="18" y2="18" />
              </svg>
            </button>
          )}
        </div>

        <div className="radar-dropdowns-group">
          <div className="radar-dropdown-item">
            <DropdownSelect
              id="radar-period-select"
              label="Filter by release window"
              value={periodFilter}
              options={[
                { value: 'all', label: 'All Release Windows' },
                { value: '14', label: 'Next 14 Days' },
                { value: '30', label: 'Next 30 Days' },
                { value: '90', label: 'Next 90 Days' },
              ]}
              onChange={(val) => setPeriodFilter(val)}
              placeholder="All Release Windows"
            />
          </div>

          <div className="radar-dropdown-item">
            <DropdownSelect
              id="radar-genre-select"
              label="Filter by genre"
              value={genreFilter}
              options={[
                { value: '', label: scope === 'series' ? 'All Series Genres' : 'All Film Genres' },
                ...genresList.map((g) => ({ value: String(g.id), label: g.name })),
              ]}
              onChange={(val) => setGenreFilter(val)}
              placeholder={scope === 'series' ? 'All Series Genres' : 'All Film Genres'}
            />
          </div>
        </div>
      </section>

      {/* Main Content Area */}
      {loading ? (
        <div className="radar-loading-box">
          <div className="radar-spinner" />
          <p>{scope === 'series' ? 'Scanning upcoming television broadcast schedules...' : 'Scanning upcoming cinema release schedules...'}</p>
        </div>
      ) : error ? (
        <div className="radar-error-box">
          <p>{error}</p>
          <button
            type="button"
            className="btn btn-outline btn-sm"
            onClick={() => {
              setPeriodFilter('all')
              setGenreFilter('')
            }}
          >
            Reset Radar Filters
          </button>
        </div>
      ) : activeTab === 'tracked' ? (
        /* Tracked Releases Tab */
        <section className="radar-results-section" aria-label="Tracked Releases">
          <div className="radar-section-header">
            <h2 className="radar-section-title">Tracked Releases ({filteredCatalog.length})</h2>
            <p className="radar-section-desc">
              Your personal radar of anticipated {scope === 'series' ? 'series premieres' : 'film releases'}. Tracked locally in your browser.
            </p>
          </div>

          {filteredCatalog.length === 0 ? (
            <div className="radar-empty-state">
              <span className="radar-empty-icon">📍</span>
              <h3>No Tracked Releases Found</h3>
              <p>
                {trackedReleases.length === 0
                  ? `You have not tracked any upcoming ${scope === 'series' ? 'series' : 'titles'} yet. Switch to "${scope === 'series' ? 'All Upcoming Series' : 'All Upcoming Releases'}" and click "Track Release" on ${scope === 'series' ? 'series' : 'films'} you anticipate.`
                  : 'No tracked titles match your active period or search filter.'}
              </p>
              {trackedReleases.length === 0 && (
                <button
                  type="button"
                  className="btn btn-primary btn-sm"
                  onClick={() => setActiveTab('all')}
                >
                  Explore Upcoming Catalog
                </button>
              )}
            </div>
          ) : (
            <div className="radar-grid">
              {filteredCatalog.map((movie) => (
                <RadarMovieCard
                  key={movie.id}
                  movie={movie}
                  today={today}
                  isTracked={true}
                  onToggleTrack={() => handleToggleTrack(movie)}
                  onOpenDetails={onOpenDetails}
                  isWatchlisted={watchlist.some((m) => (m.id || m.imdbID) === movie.id)}
                  onToggleWatchlist={onToggleWatchlist}
                />
              ))}
            </div>
          )}
        </section>
      ) : (
        /* All Upcoming Releases View: Chronologically Grouped or Windowed */
        <div className="radar-grouped-view">
          {filteredCatalog.length === 0 ? (
            <div className="radar-empty-state">
              <span className="radar-empty-icon">🎬</span>
              <h3>{scope === 'series' ? 'No Upcoming Series Match Filters' : 'No Upcoming Releases Match Filters'}</h3>
              <p>Try resetting the period or title search filters to view more {scope === 'series' ? 'television releases' : 'upcoming films'}.</p>
              <button
                type="button"
                className="btn btn-outline btn-sm"
                onClick={() => {
                  setPeriodFilter('all')
                  setGenreFilter('')
                  setSearchFilter('')
                }}
              >
                Reset Radar Filters
              </button>
            </div>
          ) : periodFilter !== 'all' ? (
            /* Dedicated Window Horizon (14, 30, or 90 days) */
            <section className="radar-group-block" aria-label={`Releases in Next ${periodFilter} Days`}>
              <div className="radar-group-header">
                <h2 className="radar-group-title">
                  {periodFilter === '14'
                    ? 'Releases in the Next 14 Days'
                    : periodFilter === '30'
                    ? 'Releases in the Next 30 Days'
                    : `Releases in the Next ${periodFilter} Days`}
                </h2>
                <span className="radar-group-count">{filteredCatalog.length} titles</span>
              </div>
              <div className="radar-grid">
                {filteredCatalog.map((movie) => (
                  <RadarMovieCard
                    key={movie.id}
                    movie={movie}
                    today={today}
                    isTracked={isTracked(movie.id)}
                    onToggleTrack={() => handleToggleTrack(movie)}
                    onOpenDetails={onOpenDetails}
                    isWatchlisted={watchlist.some((m) => (m.id || m.imdbID) === movie.id)}
                    onToggleWatchlist={onToggleWatchlist}
                  />
                ))}
              </div>
            </section>
          ) : (
            /* Full Catalog Groupings (All Windows) */
            <>
              {/* Group 1: Coming Soon (Next 30 Days) */}
              {comingSoon.length > 0 && (
                <section className="radar-group-block" aria-label="Coming Soon in 30 Days">
                  <div className="radar-group-header">
                    <span className="radar-badge-accent">IMMINENT PREMIERES</span>
                    <h2 className="radar-group-title">Coming Soon (Next 30 Days)</h2>
                    <span className="radar-group-count">{comingSoon.length} titles</span>
                  </div>
                  <div className="radar-grid">
                    {comingSoon.map((movie) => (
                      <RadarMovieCard
                        key={movie.id}
                        movie={movie}
                        today={today}
                        isTracked={isTracked(movie.id)}
                        onToggleTrack={() => handleToggleTrack(movie)}
                        onOpenDetails={onOpenDetails}
                        isWatchlisted={watchlist.some((m) => (m.id || m.imdbID) === movie.id)}
                        onToggleWatchlist={onToggleWatchlist}
                      />
                    ))}
                  </div>
                </section>
              )}

              {/* Group 2: This Month */}
              {thisMonth.length > 0 && (
                <section className="radar-group-block" aria-label="Releasing This Month">
                  <div className="radar-group-header">
                    <span className="radar-badge-subtle">CALENDAR HORIZON</span>
                    <h2 className="radar-group-title">Releasing This Month</h2>
                    <span className="radar-group-count">{thisMonth.length} titles</span>
                  </div>
                  <div className="radar-grid">
                    {thisMonth.map((movie) => (
                      <RadarMovieCard
                        key={movie.id}
                        movie={movie}
                        today={today}
                        isTracked={isTracked(movie.id)}
                        onToggleTrack={() => handleToggleTrack(movie)}
                        onOpenDetails={onOpenDetails}
                        isWatchlisted={watchlist.some((m) => (m.id || m.imdbID) === movie.id)}
                        onToggleWatchlist={onToggleWatchlist}
                      />
                    ))}
                  </div>
                </section>
              )}

              {/* Group 3: Later Releases */}
              {laterReleases.length > 0 && (
                <section className="radar-group-block" aria-label="Later Releases">
                  <div className="radar-group-header">
                    <span className="radar-badge-subtle">FUTURE HORIZON</span>
                    <h2 className="radar-group-title">Later Premieres</h2>
                    <span className="radar-group-count">{laterReleases.length} titles</span>
                  </div>
                  <div className="radar-grid">
                    {laterReleases.map((movie) => (
                      <RadarMovieCard
                        key={movie.id}
                        movie={movie}
                        today={today}
                        isTracked={isTracked(movie.id)}
                        onToggleTrack={() => handleToggleTrack(movie)}
                        onOpenDetails={onOpenDetails}
                        isWatchlisted={watchlist.some((m) => (m.id || m.imdbID) === movie.id)}
                        onToggleWatchlist={onToggleWatchlist}
                      />
                    ))}
                  </div>
                </section>
              )}
            </>
          )}
        </div>
      )}
    </main>
  )
}

function RadarMovieCard({
  movie,
  today,
  isTracked,
  onToggleTrack,
  onOpenDetails,
  isWatchlisted,
  onToggleWatchlist,
}) {
  const [imageError, setImageError] = useState(false)

  const posterSource = movie?.poster_path
  const posterUrl = imageError || !posterSource ? FALLBACK_POSTER : getPosterUrl(posterSource, 'w500')
  const formattedDate = formatDateDDMMYYYY(movie?.release_date)
  const daysUntil = calculateDaysUntil(movie?.release_date, today)
  const genres = movie?.genres
    ? movie.genres.map((g) => g.name || g).slice(0, 2)
    : getGenreNames(movie?.genre_ids, 2)

  let countdownLabel = 'Upcoming'
  let countdownClass = 'countdown-normal'
  const isTV = movie?.media_type === 'tv' || Boolean(movie?.first_air_date)
  if (daysUntil !== null) {
    if (daysUntil === 0) {
      countdownLabel = isTV ? 'Airs Today' : 'Releases Today'
      countdownClass = 'countdown-imminent'
    } else if (daysUntil === 1) {
      countdownLabel = isTV ? 'Airs Tomorrow' : 'Releases Tomorrow'
      countdownClass = 'countdown-imminent'
    } else if (daysUntil <= 7) {
      countdownLabel = `In ${daysUntil} days`
      countdownClass = 'countdown-imminent'
    } else if (daysUntil <= 30) {
      countdownLabel = `In ${daysUntil} days`
      countdownClass = 'countdown-soon'
    } else {
      countdownLabel = `In ${daysUntil} days`
      countdownClass = 'countdown-future'
    }
  }

  const handleOpen = () => {
    onOpenDetails?.({
      ...movie,
      media_type: isTV ? 'tv' : 'movie',
    })
  }

  return (
    <article className="radar-card" tabIndex={0}>
      {/* Poster Media */}
      <div
        className="radar-poster-wrap"
        onClick={handleOpen}
        role="button"
        tabIndex={0}
        onKeyDown={(e) => e.key === 'Enter' && handleOpen()}
        aria-label={`Inspect ${movie.title}`}
      >
        <img
          src={posterUrl}
          alt={`Poster for ${movie.title}`}
          className="radar-poster-img"
          loading="lazy"
          onError={() => setImageError(true)}
        />
        <div className="radar-poster-overlay">
          <span className="radar-inspect-label">View Synopsis &amp; Cast</span>
        </div>

        {/* Live Countdown Tag */}
        <span className={`radar-countdown-badge ${countdownClass}`}>
          <span className="countdown-dot" />
          <span>{countdownLabel}</span>
        </span>
      </div>

      {/* Info Body */}
      <div className="radar-card-body">
        <div className="radar-card-meta-line">
          <span className="radar-date-text">📅 {formattedDate}</span>
          {movie.vote_average > 0 && (
            <span className="radar-rating-text">⭐ {formatRating(movie.vote_average)}</span>
          )}
        </div>

        <h3
          className="radar-card-title"
          onClick={handleOpen}
          title={movie.title}
        >
          {movie.title}
        </h3>

        {genres.length > 0 && (
          <div className="radar-genres-row">
            {genres.map((g) => (
              <span key={g} className="radar-genre-chip">
                {g}
              </span>
            ))}
          </div>
        )}

        <p className="radar-overview">{movie.overview || (isTV ? 'Television broadcast scheduled. Full episode and broadcast details will synchronize automatically.' : 'Theatrical release scheduled. Full cast, credits, and synopsis will synchronize automatically.')}</p>

        {/* Action Controls */}
        <div className="radar-card-actions">
          <button
            type="button"
            className={`radar-track-btn ${isTracked ? 'is-tracked' : ''}`}
            onClick={onToggleTrack}
            aria-label={isTracked ? `Untrack ${movie.title}` : `Track ${movie.title}`}
          >
            <span className="track-icon">{isTracked ? '✓' : '+'}</span>
            <span>{isTracked ? 'Tracked' : 'Track Release'}</span>
          </button>

          <button
            type="button"
            className={`btn-icon radar-bookmark-btn ${isWatchlisted ? 'active' : ''}`}
            onClick={() => onToggleWatchlist?.(movie)}
            aria-label={isWatchlisted ? 'Remove from Watchlist' : 'Add to Watchlist'}
            title={isWatchlisted ? 'Remove from Watchlist' : 'Add to Watchlist'}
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
    </article>
  )
}
