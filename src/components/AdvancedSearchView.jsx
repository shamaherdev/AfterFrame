import { useState, useEffect, useRef } from 'react'
import MovieCard from '../MovieCard'
import DropdownSelect from './DropdownSelect'
import ErrorState from './ErrorState'
import ReturnToSpotlightButton from './ReturnToSpotlightButton'
import Pagination from './Pagination'
import { tmdbService } from '../services/tmdb'
import { getTodayIST } from '../utils/date'
import './AdvancedSearchView.css'

const SORT_OPTIONS = [
  { value: 'popularity.desc', label: 'Most Popular' },
  { value: 'vote_average.desc', label: 'Highest Rated' },
  { value: 'primary_release_date.desc', label: 'Latest Releases' },
  { value: 'upcoming', label: 'Upcoming Movies' },
  { value: 'primary_release_date.asc', label: 'Oldest Release' },
]

const LANGUAGE_OPTIONS = [
  { value: '', label: 'All World Languages' },
  { value: 'en', label: 'English' },
  { value: 'fr', label: 'French (Français)' },
  { value: 'ja', label: 'Japanese (日本語)' },
  { value: 'ko', label: 'Korean (한국어)' },
  { value: 'hi', label: 'Hindi (हिन्दी)' },
  { value: 'es', label: 'Spanish (Español)' },
  { value: 'it', label: 'Italian (Italiano)' },
  { value: 'de', label: 'German (Deutsch)' },
  { value: 'zh', label: 'Chinese (中文)' },
]

const YEAR_OPTIONS = [
  { value: '', label: 'All Release Eras' },
  { value: '2026', label: '2026' },
  { value: '2025', label: '2025' },
  { value: '2024', label: '2024' },
  { value: '2020-2023', label: '2020 – 2023' },
  { value: '2010s', label: '2010s (2010–2019)' },
  { value: '2000s', label: '2000s (2000–2009)' },
  { value: '1990s', label: '1990s (1990–1999)' },
  { value: '1980s', label: '1980s (1980–1989)' },
  { value: 'pre-1980', label: 'Classic Cinema (Pre-1980)' },
]

const RATING_OPTIONS = [
  { value: '', label: 'Any Rating' },
  { value: '8.0', label: '8.0+ Masterpiece' },
  { value: '7.5', label: '7.5+ High Acclaim' },
  { value: '7.0', label: '7.0+ Critical Acclaim' },
  { value: '6.0', label: '6.0+ Recommended' },
]

export default function AdvancedSearchView({
  initialFilters = {},
  onFilterChange,
  onOpenDetails,
  watchlist = [],
  onToggleWatchlist,
  onBackToHome,
  passportContext = null,
  onBackToPassport,
  catalogue = 'movies',
}) {
  const [scope, setScope] = useState(
    initialFilters.scope || (catalogue === 'series' ? 'series' : 'movies')
  )
  const [query, setQuery] = useState(initialFilters.q || '')
  const [genreId, setGenreId] = useState(initialFilters.genre || '')
  const [yearOption, setYearOption] = useState(initialFilters.year || '')
  const [language, setLanguage] = useState(initialFilters.language || '')
  const [country, setCountry] = useState(initialFilters.country || '')
  const [minRating, setMinRating] = useState(initialFilters.minRating || '')
  const [sortBy, setSortBy] = useState(initialFilters.sort || 'popularity.desc')
  const [currentPage, setCurrentPage] = useState(Number(initialFilters.page) || 1)

  // Keep scope synced if catalogue changes and no explicit scope was locked via initialFilters
  useEffect(() => {
    if (!initialFilters.scope) {
      setScope(catalogue === 'series' ? 'series' : 'movies')
    }
  }, [catalogue, initialFilters.scope])

  // Synchronize internal filter state if incoming initialFilters change (e.g. from Cinema Passport navigation or direct route)
  useEffect(() => {
    if (initialFilters.scope !== undefined && initialFilters.scope !== scope) {
      setScope(initialFilters.scope)
    }
    if (initialFilters.q !== undefined && initialFilters.q !== query) {
      setQuery(initialFilters.q)
    }
    if (initialFilters.genre !== undefined && initialFilters.genre !== genreId) {
      setGenreId(initialFilters.genre)
    }
    if (initialFilters.year !== undefined && initialFilters.year !== yearOption) {
      setYearOption(initialFilters.year)
    }
    if (initialFilters.language !== undefined && initialFilters.language !== language) {
      setLanguage(initialFilters.language)
    }
    if (initialFilters.country !== undefined && initialFilters.country !== country) {
      setCountry(initialFilters.country)
    }
    if (initialFilters.minRating !== undefined && initialFilters.minRating !== minRating) {
      setMinRating(initialFilters.minRating)
    }
    if (initialFilters.sort !== undefined && initialFilters.sort !== sortBy) {
      setSortBy(initialFilters.sort)
    }
    if (initialFilters.page !== undefined && Number(initialFilters.page) !== currentPage) {
      setCurrentPage(Number(initialFilters.page) || 1)
    }
  }, [
    initialFilters.scope,
    initialFilters.q,
    initialFilters.genre,
    initialFilters.year,
    initialFilters.language,
    initialFilters.country,
    initialFilters.minRating,
    initialFilters.sort,
    initialFilters.page,
  ])

  const [genres, setGenres] = useState([])
  const [movies, setMovies] = useState([])
  const [totalResults, setTotalResults] = useState(0)
  const [totalPages, setTotalPages] = useState(1)
  const [isLoading, setIsLoading] = useState(true)
  const [error, setError] = useState(null)
  const [retryTrigger, setRetryTrigger] = useState(0)

  const topRef = useRef(null)
  const searchDebounceRef = useRef(null)

  useEffect(() => {
    return () => {
      if (searchDebounceRef.current) clearTimeout(searchDebounceRef.current)
    }
  }, [])

  // 1. Fetch official TMDB genre list based on active scope
  useEffect(() => {
    let isCancelled = false
    async function loadGenres() {
      try {
        if (scope === 'both') {
          const [movRes, tvRes] = await Promise.all([
            tmdbService.getGenres(),
            tmdbService.getTVGenres(),
          ])
          if (isCancelled) return
          const combined = new Map()
          ;(movRes?.genres || []).forEach((g) => combined.set(g.id, g))
          ;(tvRes?.genres || []).forEach((g) => combined.set(g.id, g))
          setGenres(Array.from(combined.values()).sort((a, b) => a.name.localeCompare(b.name)))
        } else {
          const res = scope === 'series'
            ? await tmdbService.getTVGenres()
            : await tmdbService.getGenres()
          if (isCancelled) return
          setGenres(Array.isArray(res?.genres) ? res.genres : [])
        }
      } catch (err) {
        console.warn('[AdvancedSearch] Could not load genres list', err)
      }
    }
    loadGenres()
    return () => {
      isCancelled = true
    }
  }, [scope])

  // 2. Execute TMDB Query
  useEffect(() => {
    let isCurrent = true
    const controller = new AbortController()

    async function executeSearch() {
      setIsLoading(true)
      setError(null)

      try {
        const trimmedQuery = query.trim()
        const today = getTodayIST()
        let results = []
        let total = 1
        let count = 0

        // Compute date boundaries based on yearOption
        let singleYear
        let yearGte
        let yearLte

        if (/^\d{4}$/.test(yearOption)) {
          singleYear = yearOption
        } else if (yearOption === '2020-2023') {
          yearGte = '2020-01-01'
          yearLte = '2023-12-31'
        } else if (yearOption === '2010s') {
          yearGte = '2010-01-01'
          yearLte = '2019-12-31'
        } else if (yearOption === '2000s') {
          yearGte = '2000-01-01'
          yearLte = '2009-12-31'
        } else if (yearOption === '1990s') {
          yearGte = '1990-01-01'
          yearLte = '1999-12-31'
        } else if (yearOption === '1980s') {
          yearGte = '1980-01-01'
          yearLte = '1989-12-31'
        } else if (yearOption === 'pre-1980') {
          yearLte = '1979-12-31'
        }

        if (trimmedQuery) {
          // Mode A: Keyword Search with Client-Side Filter Refining
          let res
          if (scope === 'series') {
            res = await tmdbService.searchTV(trimmedQuery, currentPage, controller.signal)
          } else if (scope === 'both') {
            res = await tmdbService.searchMulti(trimmedQuery, currentPage, controller.signal)
          } else {
            res = await tmdbService.searchMovies(trimmedQuery, currentPage, controller.signal)
          }
          if (!isCurrent) return

          let rawResults = Array.isArray(res?.results) ? res.results : []
          if (scope === 'both') {
            rawResults = rawResults.filter((item) => item.media_type === 'movie' || item.media_type === 'tv')
          } else {
            rawResults = rawResults.map((item) => ({ ...item, media_type: scope === 'series' ? 'tv' : 'movie' }))
          }

          total = typeof res?.total_pages === 'number' ? res.total_pages : 1
          count = typeof res?.total_results === 'number' ? res.total_results : rawResults.length

          results = rawResults.filter((m) => {
            if (!m) return false
            const relDate = m.release_date || m.first_air_date || ''
            if (genreId && (!m.genre_ids || !m.genre_ids.includes(Number(genreId)))) {
              return false
            }
            if (language && m.original_language !== language) {
              return false
            }
            if (minRating && Number(m.vote_average || 0) < Number(minRating)) {
              return false
            }
            if (singleYear && (!relDate || !relDate.startsWith(singleYear))) {
              return false
            }
            if (yearGte && (!relDate || relDate < yearGte)) {
              return false
            }
            if (yearLte && (!relDate || relDate > yearLte)) {
              return false
            }
            if (sortBy === 'primary_release_date.desc') {
              if (!relDate || relDate > today) return false
            } else if (sortBy === 'upcoming') {
              if (!relDate || relDate <= today) return false
            }
            return true
          })

          if (sortBy === 'vote_average.desc') {
            results.sort((a, b) => (b.vote_average || 0) - (a.vote_average || 0))
          } else if (sortBy === 'primary_release_date.desc') {
            results.sort((a, b) => {
              const da = a.release_date || a.first_air_date || ''
              const db = b.release_date || b.first_air_date || ''
              return db.localeCompare(da)
            })
          } else if (sortBy === 'upcoming') {
            results.sort((a, b) => {
              const da = a.release_date || a.first_air_date || ''
              const db = b.release_date || b.first_air_date || ''
              return da.localeCompare(db)
            })
          } else if (sortBy === 'primary_release_date.asc') {
            results.sort((a, b) => {
              const da = a.release_date || a.first_air_date || ''
              const db = b.release_date || b.first_air_date || ''
              return da.localeCompare(db)
            })
          } else {
            results.sort((a, b) => (b.popularity || 0) - (a.popularity || 0))
          }
        } else {
          // Mode B: Server-Side TMDB Discover Query
          if (scope === 'series') {
            const res = await tmdbService.discoverTV(
              {
                genreId: genreId ? Number(genreId) : undefined,
                originalLanguage: language || undefined,
                withOriginCountry: country || undefined,
                firstAirDateYear: singleYear,
                firstAirDateGte: yearGte,
                firstAirDateLte: yearLte,
                minRating: minRating ? Number(minRating) : undefined,
                sortBy: sortBy === 'upcoming' ? 'first_air_date.asc' : sortBy.replace('primary_release_date', 'first_air_date'),
                page: currentPage,
              },
              controller.signal
            )
            if (!isCurrent) return
            const raw = Array.isArray(res?.results) ? res.results : []
            results = raw.map((item) => ({ ...item, media_type: 'tv' }))
            total = typeof res?.total_pages === 'number' ? res.total_pages : 1
            count = typeof res?.total_results === 'number' ? res.total_results : results.length
          } else if (scope === 'both') {
            const [movRes, tvRes] = await Promise.all([
              tmdbService.discoverMovies(
                {
                  genreId: genreId ? Number(genreId) : undefined,
                  originalLanguage: language || undefined,
                  withOriginCountry: country || undefined,
                  year: singleYear,
                  yearGte,
                  yearLte,
                  minRating: minRating ? Number(minRating) : undefined,
                  sortBy,
                  page: currentPage,
                },
                controller.signal
              ),
              tmdbService.discoverTV(
                {
                  genreId: genreId ? Number(genreId) : undefined,
                  originalLanguage: language || undefined,
                  withOriginCountry: country || undefined,
                  firstAirDateYear: singleYear,
                  firstAirDateGte: yearGte,
                  firstAirDateLte: yearLte,
                  minRating: minRating ? Number(minRating) : undefined,
                  sortBy: sortBy === 'upcoming' ? 'first_air_date.asc' : sortBy.replace('primary_release_date', 'first_air_date'),
                  page: currentPage,
                },
                controller.signal
              ),
            ])
            if (!isCurrent) return
            const movList = (movRes?.results || []).map((m) => ({ ...m, media_type: 'movie' }))
            const tvList = (tvRes?.results || []).map((t) => ({ ...t, media_type: 'tv' }))
            results = [...movList, ...tvList].sort((a, b) => (b.popularity || 0) - (a.popularity || 0))
            total = Math.max(movRes?.total_pages || 1, tvRes?.total_pages || 1)
            count = (movRes?.total_results || movList.length) + (tvRes?.total_results || tvList.length)
          } else {
            const res = await tmdbService.discoverMovies(
              {
                genreId: genreId ? Number(genreId) : undefined,
                originalLanguage: language || undefined,
                withOriginCountry: country || undefined,
                year: singleYear,
                yearGte,
                yearLte,
                minRating: minRating ? Number(minRating) : undefined,
                sortBy,
                page: currentPage,
              },
              controller.signal
            )
            if (!isCurrent) return
            const raw = Array.isArray(res?.results) ? res.results : []
            results = raw.map((item) => ({ ...item, media_type: 'movie' }))
            total = typeof res?.total_pages === 'number' ? res.total_pages : 1
            count = typeof res?.total_results === 'number' ? res.total_results : results.length
          }
        }

        if (!isCurrent) return
        setMovies(results)
        setTotalPages(Math.min(Math.max(total, 1), 500))
        setTotalResults(count)
        setIsLoading(false)

        if (currentPage > 1) {
          topRef.current?.scrollIntoView({ behavior: 'smooth' })
        }
      } catch (err) {
        if (!isCurrent || err.name === 'AbortError' || err.code === 'ERR_CANCELED') return
        console.error('[AdvancedSearch] Error fetching results:', err)
        setError(err.userMessage || err.message || 'Failed to execute search. Please check your connection.')
        setIsLoading(false)
      }
    }

    executeSearch()

    return () => {
      isCurrent = false
      controller.abort()
    }
  }, [scope, query, genreId, yearOption, language, country, minRating, sortBy, currentPage, retryTrigger])

  // Propagate state to parent for URL synchronization
  const notifyFilterChange = (updates) => {
    const nextFilters = {
      scope: updates.scope !== undefined ? updates.scope : scope,
      q: updates.q !== undefined ? updates.q : query,
      genre: updates.genre !== undefined ? updates.genre : genreId,
      year: updates.year !== undefined ? updates.year : yearOption,
      language: updates.language !== undefined ? updates.language : language,
      country: updates.country !== undefined ? updates.country : country,
      minRating: updates.minRating !== undefined ? updates.minRating : minRating,
      sort: updates.sort !== undefined ? updates.sort : sortBy,
      page: updates.page !== undefined ? updates.page : 1,
    }
    onFilterChange?.(nextFilters)
  }

  const handleQueryChange = (val) => {
    setQuery(val)
    setCurrentPage(1)
    if (searchDebounceRef.current) clearTimeout(searchDebounceRef.current)
    searchDebounceRef.current = setTimeout(() => {
      notifyFilterChange({ q: val, page: 1 })
    }, 400)
  }

  const handleRemoveQuery = () => {
    setQuery('')
    setCurrentPage(1)
    notifyFilterChange({ q: '', page: 1 })
  }

  const handleGenreChange = (val) => {
    setGenreId(val)
    setCurrentPage(1)
    notifyFilterChange({ genre: val, page: 1 })
  }

  const handleYearChange = (val) => {
    setYearOption(val)
    setCurrentPage(1)
    notifyFilterChange({ year: val, page: 1 })
  }

  const handleLanguageChange = (val) => {
    setLanguage(val)
    setCurrentPage(1)
    notifyFilterChange({ language: val, page: 1 })
  }

  const handleRatingChange = (val) => {
    setMinRating(val)
    setCurrentPage(1)
    notifyFilterChange({ minRating: val, page: 1 })
  }

  const handleSortChange = (val) => {
    setSortBy(val)
    setCurrentPage(1)
    notifyFilterChange({ sort: val, page: 1 })
  }

  const handleClearAll = () => {
    setQuery('')
    setGenreId('')
    setYearOption('')
    setLanguage('')
    setCountry('')
    setMinRating('')
    setSortBy('popularity.desc')
    setCurrentPage(1)
    notifyFilterChange({
      q: '',
      genre: '',
      year: '',
      language: '',
      country: '',
      minRating: '',
      sort: 'popularity.desc',
      page: 1,
    })
  }

  const handleCountryChange = (val) => {
    setCountry(val)
    setCurrentPage(1)
    notifyFilterChange({ country: val, page: 1 })
  }

  const handlePageChange = (next) => {
    if (next >= 1 && next <= totalPages && next !== currentPage) {
      setCurrentPage(next)
      notifyFilterChange({ page: next })
    }
  }

  const handlePrevPage = () => {
    if (currentPage > 1) {
      const next = currentPage - 1
      setCurrentPage(next)
      notifyFilterChange({ page: next })
    }
  }

  const handleNextPage = () => {
    if (currentPage < totalPages) {
      const next = currentPage + 1
      setCurrentPage(next)
      notifyFilterChange({ page: next })
    }
  }

  const currentSortOptions = [
    { value: 'popularity.desc', label: 'Most Popular' },
    { value: 'vote_average.desc', label: 'Highest Rated' },
    { value: 'primary_release_date.desc', label: scope === 'series' ? 'Latest Premieres' : 'Latest Releases' },
    { value: 'upcoming', label: scope === 'series' ? 'Upcoming Premieres' : 'Upcoming Movies' },
    { value: 'primary_release_date.asc', label: 'Oldest Release' },
  ]

  const genreOptions = [
    { value: '', label: scope === 'series' ? 'All TV Genres' : 'All Film Genres' },
    ...genres.map((g) => ({ value: String(g.id), label: g.name })),
  ]

  // Identify active filters for badges
  const activeFilters = []
  if (query.trim()) {
    activeFilters.push({
      id: 'query',
      label: `Keyword: "${query.trim()}"`,
      onRemove: handleRemoveQuery,
    })
  }
  if (genreId) {
    const matchedGenre = genres.find((g) => String(g.id) === String(genreId))
    activeFilters.push({
      id: 'genre',
      label: `Genre: ${matchedGenre ? matchedGenre.name : genreId}`,
      onRemove: () => handleGenreChange(''),
    })
  }
  if (yearOption) {
    const matchedYear = YEAR_OPTIONS.find((y) => y.value === yearOption)
    activeFilters.push({
      id: 'year',
      label: `Era: ${matchedYear ? matchedYear.label : yearOption}`,
      onRemove: () => handleYearChange(''),
    })
  }
  if (language) {
    const matchedLang = LANGUAGE_OPTIONS.find((l) => l.value === language)
    activeFilters.push({
      id: 'language',
      label: `Language: ${matchedLang ? matchedLang.label : language}`,
      onRemove: () => handleLanguageChange(''),
    })
  }
  if (country) {
    activeFilters.push({
      id: 'country',
      label: `Origin: ${country}`,
      onRemove: () => handleCountryChange(''),
    })
  }
  if (minRating) {
    activeFilters.push({
      id: 'rating',
      label: `Rating: ${minRating}+`,
      onRemove: () => handleRatingChange(''),
    })
  }
  if (sortBy !== 'popularity.desc') {
    const matchedSort = currentSortOptions.find((s) => s.value === sortBy)
    activeFilters.push({
      id: 'sort',
      label: `Sort: ${matchedSort ? matchedSort.label : sortBy}`,
      onRemove: () => handleSortChange('popularity.desc'),
    })
  }

  return (
    <section className="advanced-search-section container-max" ref={topRef}>
      {/* Header */}
      <div className="advanced-search-header">
        {passportContext ? (
          <>
            <div className="advanced-search-nav">
              <button
                type="button"
                className="back-breadcrumb-btn passport-return-btn"
                onClick={() => (onBackToPassport ? onBackToPassport(passportContext) : onBackToHome?.())}
                aria-label={scope === 'series' ? 'Return to Television Passport' : 'Return to Cinema Passport'}
              >
                ← Return to {scope === 'series' ? 'Television Passport' : 'Cinema Passport'}
              </button>
              <div className="advanced-pill-badge passport-context-badge section-eyebrow">
                <span className="section-eyebrow-dot" />
                <span className="section-eyebrow-text">
                  {passportContext.flag ? `${passportContext.flag} ` : '🌐 '}
                  {scope === 'series' ? 'TELEVISION PASSPORT EXPLORATION' : 'CINEMA PASSPORT EXPLORATION'}
                </span>
              </div>
            </div>

            <h1 className="advanced-search-title">
              {passportContext.category}
            </h1>
            <p className="advanced-search-desc">
              {passportContext.subtitle ||
                (scope === 'series'
                  ? `Curated catalog of series for ${passportContext.category} within the Television Passport global archive.`
                  : `Curated catalog of films for ${passportContext.category} within the Cinema Passport global archive.`)}
            </p>
          </>
        ) : (
          <>
            <div className="advanced-search-nav">
              <ReturnToSpotlightButton onClick={onBackToHome} />
              <div className="advanced-pill-badge section-eyebrow">
                <span className="section-eyebrow-dot" />
                <span className="section-eyebrow-text">
                  {scope === 'series' ? 'TV DISCOVERY' : 'ADVANCED DISCOVERY'}
                </span>
              </div>
            </div>

            <h1 className="advanced-search-title">
              {scope === 'series' ? 'Series Advanced Search' : 'Advanced Search'}
            </h1>
            <p className="advanced-search-desc">
              {scope === 'series'
                ? 'Refine your television exploration using show titles, TV genres, premiere periods, community ratings, and custom sorting.'
                : 'Refine your cinema exploration using title keywords, genres, release periods, community ratings, and custom sorting.'}
            </p>
          </>
        )}
      </div>

      {/* Filter Control Console or Contextual Passport Discovery Bar */}
      {passportContext ? (
        <div className="passport-discovery-bar">
          <div className="passport-discovery-meta">
            <span className="passport-scope-pill">
              {passportContext.flag && <span className="passport-scope-flag">{passportContext.flag}</span>}
              <span className="passport-scope-name">{passportContext.category}</span>
            </span>
            {yearOption && (
              <span className="passport-detail-pill">
                Era: {YEAR_OPTIONS.find((y) => y.value === yearOption)?.label || yearOption}
              </span>
            )}
            {genreId && (
              <span className="passport-detail-pill">
                Genre: {genres.find((g) => String(g.id) === String(genreId))?.name || genreId}
              </span>
            )}
          </div>

          <div className="passport-sort-cell">
            <label htmlFor="passport-sort-select" className="filter-cell-label">
              Sort Archive
            </label>
            <DropdownSelect
              id="passport-sort-select"
              label="Sort Archive"
              value={sortBy}
              options={currentSortOptions}
              onChange={handleSortChange}
              placeholder="Most Popular"
            />
          </div>
        </div>
      ) : (
        <div className="advanced-filter-console">
          {/* Scope Selector: Movies, Series, Both */}
          <div className="filter-scope-row" style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '1.25rem', flexWrap: 'wrap', gap: '0.75rem' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '0.65rem', flexWrap: 'wrap', maxWidth: '100%' }}>
              <span style={{ fontSize: '0.75rem', color: 'var(--text-muted)', textTransform: 'uppercase', letterSpacing: '0.08em', fontWeight: 600 }}>
                Catalogue Scope:
              </span>
              <div style={{ display: 'inline-flex', flexWrap: 'wrap', maxWidth: '100%', gap: '0.25rem', background: 'rgba(255,255,255,0.04)', padding: '0.25rem', borderRadius: '9999px', border: '1px solid var(--border-subtle)' }}>
                {[
                  { id: 'movies', label: 'Movies' },
                  { id: 'series', label: 'TV Series' },
                  { id: 'both', label: 'Both' },
                ].map(({ id, label }) => (
                  <button
                    key={id}
                    type="button"
                    style={{
                      background: scope === id ? 'var(--accent-cyan)' : 'transparent',
                      color: scope === id ? '#070709' : 'var(--text-muted)',
                      fontWeight: 600,
                      fontSize: '0.75rem',
                      padding: '0.25rem 0.85rem',
                      borderRadius: '9999px',
                      border: 'none',
                      cursor: 'pointer',
                      transition: 'all 0.2s',
                    }}
                    onClick={() => {
                      setScope(id)
                      setCurrentPage(1)
                      setGenreId('')
                      notifyFilterChange({ scope: id, page: 1, genre: '' })
                    }}
                  >
                    {label}
                  </button>
                ))}
              </div>
            </div>
          </div>

          {/* Row 1: Title Query Input */}
          <div className="filter-input-row">
            <div className="search-input-wrapper">
              <svg
                className="search-input-icon"
                width="16"
                height="16"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
              >
                <circle cx="11" cy="11" r="8" />
                <line x1="21" y1="21" x2="16.65" y2="16.65" />
              </svg>
              <input
                type="text"
                className="advanced-query-input"
                placeholder={
                  scope === 'series'
                    ? 'Search by television series title, creator, or keywords...'
                    : scope === 'both'
                    ? 'Search movies and TV series by title or keywords...'
                    : 'Search by film title, keywords, or auteur...'
                }
                value={query}
                onChange={(e) => handleQueryChange(e.target.value)}
                aria-label="Search title"
              />
              {query && (
                <button
                  type="button"
                  className="clear-input-btn"
                  onClick={() => handleQueryChange('')}
                  aria-label="Clear query input"
                  title="Clear query"
                >
                  <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                    <line x1="18" y1="6" x2="6" y2="18" />
                    <line x1="6" y1="6" x2="18" y2="18" />
                  </svg>
                </button>
              )}
            </div>
          </div>

          {/* Row 2: Dropdown Controls Grid */}
          <div className="filter-dropdowns-grid">
            {/* Genre Dropdown */}
            <div className="dropdown-cell">
              <label htmlFor="adv-genre-select" className="filter-cell-label">
                {scope === 'series' ? 'TV Genre' : 'Genre'}
              </label>
              <DropdownSelect
                id="adv-genre-select"
                label={scope === 'series' ? 'Select TV Genre' : 'Select Genre'}
                value={genreId}
                options={genreOptions}
                onChange={handleGenreChange}
                placeholder={scope === 'series' ? 'All TV Genres' : 'All Film Genres'}
              />
            </div>

            {/* Release Era Dropdown */}
            <div className="dropdown-cell">
              <label htmlFor="adv-year-select" className="filter-cell-label">
                {scope === 'series' ? 'Premiere Period' : 'Release Period'}
              </label>
              <DropdownSelect
                id="adv-year-select"
                label={scope === 'series' ? 'Select Premiere Period' : 'Select Release Period'}
                value={yearOption}
                options={YEAR_OPTIONS}
                onChange={handleYearChange}
                placeholder={scope === 'series' ? 'All Premiere Eras' : 'All Release Eras'}
              />
            </div>

            {/* Language / Cinema Territory Dropdown */}
            <div className="dropdown-cell">
              <label htmlFor="adv-lang-select" className="filter-cell-label">
                {scope === 'series' ? 'Language / Origin' : 'Language / Territory'}
              </label>
              <DropdownSelect
                id="adv-lang-select"
                label="Select Language"
                value={language}
                options={LANGUAGE_OPTIONS}
                onChange={handleLanguageChange}
                placeholder="All World Languages"
              />
            </div>

            {/* Min Rating Dropdown */}
            <div className="dropdown-cell">
              <label htmlFor="adv-rating-select" className="filter-cell-label">
                Minimum Rating
              </label>
              <DropdownSelect
                id="adv-rating-select"
                label="Select Minimum Rating"
                value={minRating}
                options={RATING_OPTIONS}
                onChange={handleRatingChange}
                placeholder="Any Rating"
              />
            </div>

            {/* Sort By Dropdown */}
            <div className="dropdown-cell">
              <label htmlFor="adv-sort-select" className="filter-cell-label">
                Sort By
              </label>
              <DropdownSelect
                id="adv-sort-select"
                label="Sort Results By"
                value={sortBy}
                options={currentSortOptions}
                onChange={handleSortChange}
                placeholder="Most Popular"
              />
            </div>
          </div>

          {/* Row 3: Active Filters & Results Summary */}
          <div className="active-filters-bar">
            <div className="active-filters-chips">
              {activeFilters.length > 0 && (
                <>
                  <span className="active-label">Active Filters:</span>
                  {activeFilters.map((f) => (
                    <button
                      key={f.id}
                      type="button"
                      className="filter-pill"
                      onClick={f.onRemove}
                      title="Click to remove filter"
                      aria-label={`Remove filter: ${f.label}`}
                    >
                      <span>{f.label}</span>
                      <span className="pill-remove-x" aria-hidden="true">
                        <svg width="10" height="10" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.8" strokeLinecap="round" strokeLinejoin="round">
                          <line x1="18" y1="6" x2="6" y2="18" />
                          <line x1="6" y1="6" x2="18" y2="18" />
                        </svg>
                      </span>
                    </button>
                  ))}
                  <button
                    type="button"
                    className="clear-all-btn"
                    onClick={handleClearAll}
                  >
                    Clear All
                  </button>
                </>
              )}
            </div>

            <div className="results-counter">
              {!isLoading && totalResults > 0 && (
                <span className="results-summary-text">
                  {totalResults.toLocaleString()} results · Page {currentPage} of {totalPages}
                </span>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Main Results Display */}
      {isLoading ? (
        <div className="advanced-search-grid">
          {[1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12].map((idx) => (
            <div key={idx} className="skeleton-card skeleton" style={{ aspectRatio: '2 / 3' }}></div>
          ))}
        </div>
      ) : error ? (
        <ErrorState
          title="Search Disrupted"
          message={error}
          onRetry={() => setRetryTrigger((r) => r + 1)}
        />
      ) : movies.length === 0 ? (
        <div className="empty-search-state">
          <div className="empty-icon-circle">
            <svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
              <circle cx="11" cy="11" r="8" />
              <line x1="21" y1="21" x2="16.65" y2="16.65" />
              <line x1="8" y1="11" x2="14" y2="11" />
            </svg>
          </div>
          <h3>{scope === 'series' ? 'No Series Found' : scope === 'both' ? 'No Titles Found' : 'No Movies Found'}</h3>
          <p>
            No titles matched the selected criteria. Try removing one or more active filters or
            loosening the rating/release restrictions.
          </p>
          <button type="button" className="btn btn-secondary" onClick={handleClearAll}>
            Reset All Filters
          </button>
        </div>
      ) : (
        <>
          <div className="advanced-search-grid">
            {movies.map((movie) => {
              const movieId = movie.id || movie.imdbID
              const isSaved = watchlist.some((m) => (m.id || m.imdbID) === movieId)
              const resolvedType = movie.media_type || (scope === 'series' ? 'tv' : 'movie')
              const itemKey = `${resolvedType}:${movieId}`
              return (
                <MovieCard
                  key={itemKey}
                  movie={movie}
                  onOpenDetails={(m) => onOpenDetails?.({ ...m, media_type: resolvedType })}
                  isWatchlisted={isSaved}
                  onToggleWatchlist={(m) => onToggleWatchlist?.({ ...m, media_type: resolvedType })}
                  showMediaTypeBadge={scope === 'both'}
                  mediaType={resolvedType}
                />
              )
            })}
          </div>

          {/* Pagination Navigation */}
          {totalPages > 1 && (
            <Pagination
              currentPage={currentPage}
              totalPages={totalPages}
              onPageChange={handlePageChange}
              isLoading={isLoading}
              ariaLabel="Advanced search pagination"
            />
          )}
        </>
      )}
    </section>
  )
}
