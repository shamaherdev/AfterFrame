import { useState, useEffect, useRef, useCallback } from 'react'
import { tmdbService } from '../services/tmdb'
import { getPosterUrl, getBackdropUrl, formatRating, preloadBackdrop } from '../utils/tmdbImages'
import { formatReleaseDate } from '../utils/date'
import { getGenreNames } from '../utils/genres'
import { MOODS, pickRandomDiscoveryMovie, parseMoodDescription } from '../utils/surprise'
import DropdownSelect from './DropdownSelect'
import ErrorState from './ErrorState'
import ReturnToSpotlightButton from './ReturnToSpotlightButton'
import './SurpriseMeView.css'

export { MOODS }

const ERA_OPTIONS = [
  { value: 'all', label: 'All Release Eras' },
  { value: '2020s', label: '2020s (Contemporary)' },
  { value: '2010s', label: '2010s' },
  { value: '2000s', label: '2000s' },
  { value: '1990s', label: '1990s' },
  { value: 'vintage', label: 'Pre-1990 Vintage' },
]

const RATING_OPTIONS = [
  { value: 'all', label: 'Any Community Rating' },
  { value: '7.0', label: '7.0+ Critical Acclaim' },
  { value: '7.5', label: '7.5+ Highly Acclaimed' },
  { value: '8.0', label: '8.0+ Masterpiece Consensus' },
]

const ANIMATION_OPTIONS = [
  { value: 'any', label: 'Any (Live-Action & Animation)' },
  { value: 'include', label: 'Include Animation' },
  { value: 'exclude', label: 'Exclude Animation' },
  { value: 'anime', label: 'Anime-focused (~JA Animation)' },
]

export default function SurpriseMeView({
  onOpenDetails,
  watchlist = [],
  onToggleWatchlist,
  onBackToHome,
  initialGenreId = null,
  catalogue = 'movies',
}) {
  const [activeScope, setActiveScope] = useState(catalogue === 'series' ? 'series' : 'movies')
  const [selectedMood, setSelectedMood] = useState('all')
  const [selectedGenreId, setSelectedGenreId] = useState(initialGenreId ? String(initialGenreId) : '')
  const [selectedAnimation, setSelectedAnimation] = useState('any')
  const [selectedEra, setSelectedEra] = useState('all')
  const [selectedMinRating, setSelectedMinRating] = useState('all')
  const [showSecondaryFilters, setShowSecondaryFilters] = useState(false)

  // Optional Mood Description
  const [showMoodDescription, setShowMoodDescription] = useState(false)
  const [moodDescriptionText, setMoodDescriptionText] = useState('')
  const [debouncedMoodText, setDebouncedMoodText] = useState('')

  const [genres, setGenres] = useState([])
  const [currentMovie, setCurrentMovie] = useState(null)
  const [isRolling, setIsRolling] = useState(false)
  const [isLoadingPool, setIsLoadingPool] = useState(false)
  const [error, setError] = useState(null)
  const [relaxationNotice, setRelaxationNotice] = useState(null)

  const moviePoolRef = useRef([])
  const seenMovieIdsRef = useRef(new Set())
  const containerRef = useRef(null)
  const activeRollAbortRef = useRef(null)

  // Debounce natural-language mood input to avoid triggering a discovery request on every keystroke
  useEffect(() => {
    if (!moodDescriptionText.trim()) return undefined
    const timer = setTimeout(() => {
      setDebouncedMoodText(moodDescriptionText)
    }, 500)
    return () => clearTimeout(timer)
  }, [moodDescriptionText])

  // Keep scope in sync with parent catalogue
  useEffect(() => {
    const scope = catalogue === 'series' ? 'series' : 'movies'
    setActiveScope(scope)
    moviePoolRef.current = []
    setCurrentMovie(null)
    setRelaxationNotice(null)
  }, [catalogue])

  // 1. Load official TMDB genre list whenever activeScope changes
  useEffect(() => {
    const controller = new AbortController()
    async function loadGenres() {
      try {
        const res = activeScope === 'series'
          ? await tmdbService.getTVGenres(controller.signal)
          : await tmdbService.getGenres(controller.signal)
        if (controller.signal.aborted) return
        setGenres(Array.isArray(res?.genres) ? res.genres : [])
      } catch (err) {
        if (err?.name === 'AbortError') return
        console.warn('[SurpriseMe] Could not load genres list', err)
      }
    }
    loadGenres()
    return () => {
      controller.abort()
    }
  }, [activeScope])

  // 2. Fetch discovery pool based on current mood, genre, and optional natural language description
  const fetchMoviePool = useCallback(
    async (moodId, genreId, era, minRatingValue, description, animationPref = 'any', signal = null) => {
      setIsLoadingPool(true)
      setError(null)
      setRelaxationNotice(null)
      try {
        const activeMood = MOODS.find((m) => m.id === moodId)

        // Transparent Natural Language interpretation
        const parsedMood = description ? parseMoodDescription(description, activeScope === 'series' ? 'tv' : 'movie') : null

        let effectiveGenreId = genreId
          ? Number(genreId)
          : (activeScope === 'series'
              ? (parsedMood?.suggestedGenreId || activeMood?.tvGenreId || activeMood?.genreId)
              : (parsedMood?.suggestedGenreId || activeMood?.genreId)) || undefined

        let effectiveMinRating =
          minRatingValue && minRatingValue !== 'all'
            ? Number(minRatingValue)
            : parsedMood?.minRating || activeMood?.minRating || undefined

        let withoutGenres = undefined
        let originalLanguage = undefined

        if (animationPref === 'exclude') {
          withoutGenres = 16
        } else if (animationPref === 'include') {
          effectiveGenreId = effectiveGenreId ? `${effectiveGenreId},16` : 16
        } else if (animationPref === 'anime') {
          effectiveGenreId = effectiveGenreId ? `${effectiveGenreId},16` : 16
          originalLanguage = 'ja'
        }

        // Release Period bounds
        let yearGte
        let yearLte
        if (era === '2020s') {
          yearGte = '2020-01-01'
        } else if (era === '2010s') {
          yearGte = '2010-01-01'
          yearLte = '2019-12-31'
        } else if (era === '2000s') {
          yearGte = '2000-01-01'
          yearLte = '2009-12-31'
        } else if (era === '1990s') {
          yearGte = '1990-01-01'
          yearLte = '1999-12-31'
        } else if (era === 'vintage') {
          yearLte = '1989-12-31'
        }

        async function queryEndpoint(pNum, ratingVal, gVal, yGteVal, yLteVal) {
          let res
          if (activeScope === 'series') {
            if (gVal || withoutGenres || originalLanguage || ratingVal || yGteVal || yLteVal) {
              res = await tmdbService.discoverTV(
                {
                  genreId: gVal,
                  withoutGenres,
                  originalLanguage,
                  minRating: ratingVal,
                  firstAirDateGte: yGteVal,
                  firstAirDateLte: yLteVal,
                  sortBy: 'popularity.desc',
                  page: pNum,
                },
                signal
              )
            } else {
              res = Math.random() > 0.5
                ? await tmdbService.getPopularTV(pNum, signal)
                : await tmdbService.getTrendingTV('week', pNum, signal)
            }
          } else {
            if (gVal || withoutGenres || originalLanguage || ratingVal || yGteVal || yLteVal) {
              res = await tmdbService.discoverMovies(
                {
                  genreId: gVal,
                  withoutGenres,
                  originalLanguage,
                  minRating: ratingVal,
                  yearGte: yGteVal,
                  yearLte: yLteVal,
                  sortBy: 'popularity.desc',
                  page: pNum,
                },
                signal
              )
            } else {
              res = Math.random() > 0.5
                ? await tmdbService.getPopular(pNum, signal)
                : await tmdbService.getTrending('week', pNum, signal)
            }
          }
          const raw = Array.isArray(res?.results) ? res.results : []
          const stamped = raw.map((item) => ({
            ...item,
            media_type: activeScope === 'series' ? 'tv' : 'movie',
          }))
          return stamped.filter((m) => {
            if (!m || !(m.title || m.name) || (!m.poster_path && !m.backdrop_path) || !m.overview) return false
            if (animationPref === 'exclude' && m.genre_ids?.includes(16)) return false
            if (animationPref === 'include' && !m.genre_ids?.includes(16)) return false
            if (animationPref === 'anime' && (!m.genre_ids?.includes(16) || m.original_language !== 'ja')) return false
            return true
          })
        }

        const randomPage = Math.floor(Math.random() * 2) + 1
        let eligible = await queryEndpoint(randomPage, effectiveMinRating, effectiveGenreId, yearGte, yearLte)
        if (signal?.aborted) return []

        // Relaxation Step 1: Try page 1 if randomPage was > 1
        if (eligible.length === 0 && randomPage > 1) {
          eligible = await queryEndpoint(1, effectiveMinRating, effectiveGenreId, yearGte, yearLte)
          if (signal?.aborted) return []
        }

        // Relaxation Step 2: Relax minimum rating constraint
        if (eligible.length === 0 && effectiveMinRating) {
          const relaxedRating = effectiveMinRating > 7.0 ? 6.5 : undefined
          eligible = await queryEndpoint(1, relaxedRating, effectiveGenreId, yearGte, yearLte)
          if (signal?.aborted) return []
          if (eligible.length > 0) {
            setRelaxationNotice('Adjusted minimum rating threshold to uncover eligible series matching your selected mood.')
          }
        }

        // Relaxation Step 3: Relax era boundary if still empty
        if (eligible.length === 0 && (yearGte || yearLte)) {
          eligible = await queryEndpoint(1, undefined, effectiveGenreId, undefined, undefined)
          if (signal?.aborted) return []
          if (eligible.length > 0) {
            setRelaxationNotice('Expanded release era window to find eligible series matching your selected mood and genre.')
          }
        }

        if (eligible.length === 0) {
          throw new Error(
            activeScope === 'series'
              ? 'No eligible TV series found for the selected discovery criteria. Try relaxing the filters.'
              : 'No eligible films found for the selected discovery criteria. Try relaxing the filters.'
          )
        }

        moviePoolRef.current = eligible
        // Immediately warm browser cache for top candidate backdrops
        if (eligible.length > 0) {
          const firstSrc = eligible[0]?.backdrop_path || eligible[0]?.poster_path
          if (firstSrc) preloadBackdrop(firstSrc, 'w780')
          if (eligible[1]) {
            const secondSrc = eligible[1]?.backdrop_path || eligible[1]?.poster_path
            if (secondSrc) preloadBackdrop(secondSrc, 'w780')
          }
        }
        return eligible
      } catch (err) {
        if (err?.name === 'AbortError' || signal?.aborted) return []
        console.error('[SurpriseMe] Failed to load discovery pool:', err)
        setError(
          err.userMessage ||
            err.message ||
            'Unable to discover titles matching these preferences. Try relaxing the filters.'
        )
        return []
      } finally {
        if (!signal?.aborted) {
          setIsLoadingPool(false)
        }
      }
    },
    [activeScope]
  )

  // 3. Pick a random movie from pool, avoiding duplicates
  const pickRandomMovie = useCallback((pool, excludeId = null) => {
    const picked = pickRandomDiscoveryMovie(pool, excludeId, seenMovieIdsRef.current)
    const backdropSrc = picked?.backdrop_path || picked?.poster_path
    if (backdropSrc) {
      preloadBackdrop(backdropSrc, 'w780')
    }
    return picked
  }, [])

  // 4. Handle "Surprise Me" / "Surprise Me Again" click
  const handleRoll = useCallback(async (overrideDescription = undefined) => {
    setIsRolling(true)
    setError(null)

    const effectiveDescription =
      typeof overrideDescription === 'string' ? overrideDescription : moodDescriptionText

    let pool = moviePoolRef.current
    if (pool.length === 0) {
      if (activeRollAbortRef.current) {
        activeRollAbortRef.current.abort()
      }
      const controller = new AbortController()
      activeRollAbortRef.current = controller
      pool = await fetchMoviePool(
        selectedMood,
        selectedGenreId,
        selectedEra,
        selectedMinRating,
        effectiveDescription,
        selectedAnimation,
        controller.signal
      )
      if (controller.signal.aborted) {
        setIsRolling(false)
        return
      }
    }

    if (pool.length > 0) {
      const excludeId = currentMovie?.id || currentMovie?.imdbID
      const nextMovie = pickRandomMovie(pool, excludeId)
      if (nextMovie) {
        setCurrentMovie(nextMovie)
      }
    }

    setTimeout(() => {
      setIsRolling(false)
    }, 280)
  }, [
    fetchMoviePool,
    pickRandomMovie,
    selectedMood,
    selectedGenreId,
    selectedEra,
    selectedMinRating,
    moodDescriptionText,
    selectedAnimation,
    currentMovie,
  ])

  // 5. Initial roll on mount & filter updates (using debounced mood text)
  const effectiveMoodText = moodDescriptionText.trim() ? debouncedMoodText : ''
  useEffect(() => {
    const controller = new AbortController()
    async function initialRoll() {
      const pool = await fetchMoviePool(
        selectedMood,
        selectedGenreId,
        selectedEra,
        selectedMinRating,
        effectiveMoodText,
        selectedAnimation,
        controller.signal
      )
      if (!controller.signal.aborted && pool.length > 0) {
        const picked = pickRandomMovie(pool, null)
        if (picked) setCurrentMovie(picked)
      }
    }
    initialRoll()
    return () => {
      controller.abort()
    }
  }, [fetchMoviePool, pickRandomMovie, selectedMood, selectedGenreId, selectedEra, selectedMinRating, effectiveMoodText, selectedAnimation])

  // Handlers for filter change
  const handleMoodSelect = (moodId) => {
    setSelectedMood(moodId)
    moviePoolRef.current = []
    seenMovieIdsRef.current.clear()
  }

  const handleGenreSelect = (val) => {
    setSelectedGenreId(val || '')
    moviePoolRef.current = []
    seenMovieIdsRef.current.clear()
  }

  const handleAnimationSelect = (val) => {
    setSelectedAnimation(val || 'any')
    moviePoolRef.current = []
    seenMovieIdsRef.current.clear()
  }

  const handleEraSelect = (val) => {
    setSelectedEra(val || 'all')
    moviePoolRef.current = []
    seenMovieIdsRef.current.clear()
  }

  const handleRatingSelect = (val) => {
    setSelectedMinRating(val || 'all')
    moviePoolRef.current = []
    seenMovieIdsRef.current.clear()
  }

  const handleResetSecondaryFilters = () => {
    setSelectedEra('all')
    setSelectedMinRating('all')
    setSelectedAnimation('any')
    moviePoolRef.current = []
    seenMovieIdsRef.current.clear()
  }

  const handleResetFilters = () => {
    setSelectedMood('all')
    setSelectedGenreId('')
    setSelectedAnimation('any')
    setSelectedEra('all')
    setSelectedMinRating('all')
    setMoodDescriptionText('')
    setDebouncedMoodText('')
    moviePoolRef.current = []
    seenMovieIdsRef.current.clear()
  }

  const handleFindMovie = () => {
    moviePoolRef.current = []
    seenMovieIdsRef.current.clear()
    handleRoll()
  }

  const handleCloseResult = () => {
    setCurrentMovie(null)
    // Smoothly scroll to the top of the Surprise Me discovery controls
    requestAnimationFrame(() => {
      if (containerRef.current) {
        const navOffset = 90
        const elementPosition = containerRef.current.getBoundingClientRect().top
        const offsetPosition = elementPosition + window.pageYOffset - navOffset
        window.scrollTo({
          top: Math.max(0, offsetPosition),
          behavior: 'smooth',
        })
      }
    })
  }

  const hasActiveSecondaryFilters =
    selectedEra !== 'all' || selectedMinRating !== 'all' || selectedAnimation !== 'any'
  const activeSecondaryCount =
    (selectedEra !== 'all' ? 1 : 0) +
    (selectedMinRating !== 'all' ? 1 : 0) +
    (selectedAnimation !== 'any' ? 1 : 0)

  const parsedMood = moodDescriptionText ? parseMoodDescription(moodDescriptionText) : null

  // Active discovery criteria breakdown
  const activeMood = MOODS.find((m) => m.id === selectedMood)
  const activeGenreObj = genres.find((g) => String(g.id) === String(selectedGenreId))
  const explicitGenreName = activeGenreObj?.name || null



  const isCurrentWatchlisted = currentMovie
    ? watchlist.some((m) => (m.id || m.imdbID) === (currentMovie.id || currentMovie.imdbID))
    : false

  const isSeries = activeScope === 'series' || currentMovie?.media_type === 'tv' || Boolean(currentMovie?.first_air_date)
  const movieTitle = currentMovie?.name || currentMovie?.title || currentMovie?.Title || ''
  const movieYear = formatReleaseDate(currentMovie?.first_air_date || currentMovie?.release_date || currentMovie?.Year)
  const movieRating = formatRating(currentMovie?.vote_average)
  const moviePoster = currentMovie?.poster_path
    ? getPosterUrl(currentMovie.poster_path, 'w500')
    : null
  const backdropSource = currentMovie?.backdrop_path || currentMovie?.poster_path
  const movieBackdrop = backdropSource
    ? getBackdropUrl(backdropSource, 'w780')
    : null
  const movieGenres = currentMovie?.genre_ids ? getGenreNames(currentMovie.genre_ids, 3, isSeries ? 'tv' : 'movie') : []

  const genreOptions = [
    { value: '', label: 'All Genres' },
    ...genres.map((g) => ({ value: String(g.id), label: g.name })),
  ]

  const handleScopeSwitch = (newScope) => {
    if (newScope !== activeScope) {
      setActiveScope(newScope)
      setSelectedGenreId('')
      moviePoolRef.current = []
      seenMovieIdsRef.current.clear()
      setCurrentMovie(null)
    }
  }

  return (
    <section className="surprise-me-section container-max" ref={containerRef}>
      {/* View Header with Navigation */}
      <div className="surprise-header">
        <div className="surprise-header-nav">
          <ReturnToSpotlightButton onClick={onBackToHome} />
          <div className="surprise-pill-badge section-eyebrow">
            <span className="section-eyebrow-dot" />
            <span className="section-eyebrow-text">
              {activeScope === 'series' ? 'TV Discovery' : 'Cinema Discovery'}
            </span>
          </div>
        </div>

        <h1 className="surprise-title">Surprise Me</h1>
        <p className="surprise-desc">
          {activeScope === 'series'
            ? 'Break out of algorithmic echo chambers. Choose your mood, dial in subtle preferences, and discover acclaimed television series.'
            : 'Break out of algorithmic echo chambers. Choose your mood, dial in subtle preferences, or describe the film atmosphere you crave in plain words.'}
        </p>
      </div>

      {/* Discovery Controls Bar */}
      <div className="surprise-controls-panel">
        {/* Mood Selection */}
        <div className="control-group mood-group">
          <div className="control-header-flex">
            <label className="control-label">Discovery Mood</label>
            <button
              type="button"
              className={`toggle-mood-input-btn ${showMoodDescription ? 'active' : ''}`}
              onClick={() => setShowMoodDescription((prev) => !prev)}
            >
              <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                <path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7" />
                <path d="M18.5 2.5a2.121 2.121 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z" />
              </svg>
              <span>{showMoodDescription ? 'Hide mood description' : 'Describe your mood'}</span>
            </button>
          </div>

          <div className="mood-chips-row">
            {MOODS.map((mood) => {
              const isSelected = selectedMood === mood.id
              return (
                <button
                  key={mood.id}
                  type="button"
                  className={`mood-chip ${isSelected ? 'active' : ''}`}
                  onClick={() => handleMoodSelect(mood.id)}
                  title={mood.desc}
                  aria-pressed={isSelected}
                >
                  {mood.label}
                </button>
              )
            })}
          </div>

          {/* Optional Mood Description Input Box */}
          {showMoodDescription && (
            <div className="mood-description-box">
              <div className="description-textarea-wrap">
                <textarea
                  className="mood-textarea"
                  placeholder="Something comforting, emotional and a little romantic..."
                  value={moodDescriptionText}
                  maxLength={200}
                  rows={3}
                  onChange={(e) => {
                    const nextVal = e.target.value
                    setMoodDescriptionText(nextVal)
                    if (!nextVal.trim()) setDebouncedMoodText('')
                    moviePoolRef.current = []
                    seenMovieIdsRef.current.clear()
                  }}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' && !e.shiftKey) {
                      e.preventDefault()
                      handleFindMovie()
                    }
                  }}
                  aria-label="Describe the mood of the movie you want (Press Enter to submit)"
                />
                <div className="textarea-footer">
                  <div className="detected-themes">
                    {parsedMood?.matchedThemes?.length > 0 && (
                      <span className="theme-pill">
                        ✨ Detected: {parsedMood.matchedThemes.join(', ')}
                      </span>
                    )}
                  </div>
                  <div className="char-counter">
                    <span className="char-count-text">{moodDescriptionText.length}/200</span>
                    {moodDescriptionText && (
                      <button
                        type="button"
                        className="clear-desc-btn"
                        onClick={() => {
                          setMoodDescriptionText('')
                          setDebouncedMoodText('')
                          moviePoolRef.current = []
                          seenMovieIdsRef.current.clear()
                        }}
                      >
                        Clear
                      </button>
                    )}
                    <button
                      type="button"
                      className="hide-desc-btn"
                      onClick={() => setShowMoodDescription(false)}
                    >
                      Hide
                    </button>
                  </div>
                </div>
              </div>
            </div>
          )}
        </div>

        {/* Primary Genre Dropdown & Refine Your Results Row */}
        <div className="genre-refine-controls-row">
          <div className="control-group genre-group">
            <label htmlFor="surprise-genre-select" className="control-label">
              Genre Filter (Optional)
            </label>
            <div className="dropdown-container-narrow">
              <DropdownSelect
                id="surprise-genre-select"
                label="Select Genre"
                value={selectedGenreId}
                options={genreOptions}
                onChange={handleGenreSelect}
                placeholder="All Genres"
              />
            </div>
          </div>

          <div className="refine-results-toggle-col">
            <label className="control-label refine-hidden-mobile-label">&nbsp;</label>
            <button
              type="button"
              className={`refine-results-toggle-btn ${showSecondaryFilters ? 'active' : ''} ${hasActiveSecondaryFilters ? 'has-active-filters' : ''}`}
              onClick={() => setShowSecondaryFilters((prev) => !prev)}
              aria-expanded={showSecondaryFilters}
            >
              <div className="refine-btn-inner">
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
                <span>Refine Your Results</span>
                {hasActiveSecondaryFilters && (
                  <span className="refine-active-badge">{activeSecondaryCount}</span>
                )}
              </div>
              <svg
                className={`arrow-icon ${showSecondaryFilters ? 'rotated' : ''}`}
                width="12"
                height="12"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2.5"
              >
                <polyline points="6 9 12 15 18 9" />
              </svg>
            </button>
          </div>
        </div>

        {/* Secondary Collapsible Filters */}
        {showSecondaryFilters && (
          <div className="secondary-filters-tray">
            <div className="secondary-tray-header">
              <span className="secondary-tray-title">Additional Cinematic Filters</span>
              {hasActiveSecondaryFilters && (
                <button
                  type="button"
                  className="reset-tray-btn"
                  onClick={handleResetSecondaryFilters}
                >
                  Reset Refinements
                </button>
              )}
            </div>

            <div className="secondary-tray-grid">
              <div className="secondary-control-col">
                <label htmlFor="surprise-era-select" className="control-label">
                  Release Era
                </label>
                <DropdownSelect
                  id="surprise-era-select"
                  label="Select Era"
                  value={selectedEra}
                  options={ERA_OPTIONS}
                  onChange={handleEraSelect}
                  placeholder="All Release Eras"
                />
              </div>

              <div className="secondary-control-col">
                <label htmlFor="surprise-rating-select" className="control-label">
                  Minimum Rating
                </label>
                <DropdownSelect
                  id="surprise-rating-select"
                  label="Select Minimum Rating"
                  value={selectedMinRating}
                  options={RATING_OPTIONS}
                  onChange={handleRatingSelect}
                  placeholder="Any Rating"
                />
              </div>

              <div className="secondary-control-col">
                <label htmlFor="surprise-animation-select" className="control-label">
                  Animation & Anime
                </label>
                <DropdownSelect
                  id="surprise-animation-select"
                  label="Animation Style"
                  value={selectedAnimation}
                  options={ANIMATION_OPTIONS}
                  onChange={handleAnimationSelect}
                  placeholder="Any"
                />
              </div>

              {selectedAnimation === 'anime' && (
                <p className="anime-disclaimer-note">
                  ℹ️ Approximation: Filters for Animation genre with Japanese original audio metadata. Not all Japanese animations are anime, and some anime productions use other languages.
                </p>
              )}
            </div>
          </div>
        )}


        {/* Discovery Action Launch Bar */}
        <div className="discovery-launch-bar">
          {showMoodDescription && moodDescriptionText.trim() ? (
            <button
              type="button"
              className="btn btn-primary launch-find-btn"
              onClick={handleFindMovie}
              disabled={isRolling || isLoadingPool}
            >
              <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2">
                <circle cx="11" cy="11" r="8" />
                <line x1="21" y1="21" x2="16.65" y2="16.65" />
              </svg>
              <span>{isRolling || isLoadingPool ? 'Discovering...' : 'Find My Movie'}</span>
            </button>
          ) : (
            <button
              type="button"
              className="btn btn-primary launch-surprise-btn"
              onClick={handleFindMovie}
              disabled={isRolling || isLoadingPool}
            >
              <svg
                width="17"
                height="17"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2.2"
                className={isRolling ? 'spin-icon' : ''}
              >
                <path d="M21.5 2v6h-6M21.34 15.57a10 10 0 1 1-.57-8.38l5.67-5.19" />
              </svg>
              <span>{isRolling || isLoadingPool ? 'Discovering...' : 'Surprise Me'}</span>
            </button>
          )}

          {showMoodDescription && moodDescriptionText.trim() && (
            <button
              type="button"
              className="btn btn-secondary launch-surprise-alt-btn"
              onClick={() => {
                moviePoolRef.current = []
                seenMovieIdsRef.current.clear()
                handleRoll('')
              }}
              disabled={isRolling || isLoadingPool}
            >
              Surprise Me (Ignore Description)
            </button>
          )}
        </div>
      </div>

      {/* Main Feature Content */}
      {error ? (
        <div className="empty-surprise-state">
          <ErrorState title="No Matching Discovery Found" message={error} onRetry={handleRoll} />
          <div className="error-recovery-actions">
            <button type="button" className="btn btn-secondary" onClick={handleResetFilters}>
              Reset All Filters
            </button>
            <button type="button" className="btn btn-outline" onClick={onBackToHome}>
              Return to Home
            </button>
          </div>
        </div>
      ) : (
        <div className="surprise-showcase">
          {relaxationNotice && (
            <div
              className="surprise-relaxation-banner"
              role="status"
              style={{
                display: 'flex',
                alignItems: 'center',
                gap: '0.6rem',
                background: 'rgba(56, 189, 248, 0.08)',
                border: '1px solid rgba(56, 189, 248, 0.25)',
                color: '#7dd3fc',
                padding: '0.65rem 1rem',
                borderRadius: '8px',
                marginBottom: '1rem',
                fontSize: '0.85rem'
              }}
            >
              <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" style={{ flexShrink: 0 }}>
                <circle cx="12" cy="12" r="10" />
                <line x1="12" y1="8" x2="12" y2="12" />
                <line x1="12" y1="16" x2="12.01" y2="16" />
              </svg>
              <span>{relaxationNotice}</span>
            </div>
          )}

          {/* Active Result Card */}
          {currentMovie && (
            <article
              className={`surprise-card ${isRolling ? 'rolling' : ''}`}
              aria-label={`Selected discovery: ${movieTitle}`}
            >
              {/* Back / Exit control pinned clearly inside card header */}
              <div className="surprise-card-top-controls">
                <button
                  type="button"
                  className="card-exit-btn"
                  onClick={handleCloseResult}
                  title="Close result"
                  aria-label="Close result"
                >
                  <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5">
                    <line x1="18" y1="6" x2="6" y2="18" />
                    <line x1="6" y1="6" x2="18" y2="18" />
                  </svg>
                </button>
              </div>

              {/* Cinematic Backdrop Banner */}
              <div className="surprise-card-backdrop-frame" aria-hidden="true">
                {movieBackdrop && (
                  <img
                    src={movieBackdrop}
                    alt=""
                    className="surprise-card-backdrop-img"
                    fetchPriority="high"
                    decoding="async"
                    loading="eager"
                  />
                )}
                <div className="surprise-card-edge-blur" />
                <div className="surprise-card-backdrop-overlay" />
                <div className="surprise-card-backdrop-vignette" />
              </div>

              {/* Card Main Body */}
              <div className="surprise-card-body">
                {/* Poster Frame */}
                <div className="surprise-card-poster-wrap">
                  {moviePoster ? (
                    <img src={moviePoster} alt={movieTitle} className="surprise-card-poster-img" />
                  ) : (
                    <div className="surprise-card-poster-placeholder">
                      <span>No Poster</span>
                    </div>
                  )}
                </div>

                {/* Film Metadata & Synopsis */}
                <div className="surprise-card-content">
                  <div className="surprise-meta-row">
                    <span className="surprise-release-date">{movieYear}</span>
                    <div className="surprise-rating-pill">
                      <svg width="12" height="12" viewBox="0 0 24 24" fill="currentColor">
                        <polygon points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2" />
                      </svg>
                      <span>{movieRating}</span>
                    </div>
                    {movieGenres.length > 0 && (
                      <div className="surprise-genre-tags">
                        {movieGenres.map((gName) => (
                          <span key={gName} className="surprise-genre-tag">
                            {gName}
                          </span>
                        ))}
                      </div>
                    )}
                  </div>



                  <h2 className="surprise-movie-title">{movieTitle}</h2>

                  <p className="surprise-movie-overview">
                    {currentMovie.overview || 'No synopsis provided for this title.'}
                  </p>

                  {/* Action Buttons */}
                  <div className="surprise-action-bar">
                    <button
                      type="button"
                      className="btn btn-primary surprise-again-btn"
                      onClick={handleRoll}
                      disabled={isRolling || isLoadingPool}
                    >
                      <svg
                        width="18"
                        height="18"
                        viewBox="0 0 24 24"
                        fill="none"
                        stroke="currentColor"
                        strokeWidth="2.2"
                        strokeLinecap="round"
                        strokeLinejoin="round"
                        className={isRolling ? 'spin-icon' : ''}
                      >
                        <path d="M21.5 2v6h-6M21.34 15.57a10 10 0 1 1-.57-8.38l5.67-5.19" />
                      </svg>
                      <span>{isRolling ? 'Discovering...' : 'Surprise Me Again'}</span>
                    </button>

                    <button
                      type="button"
                      className="btn btn-secondary"
                      onClick={() => onOpenDetails?.(currentMovie)}
                    >
                      View Details
                    </button>

                    <button
                      type="button"
                      className={`btn btn-outline surprise-watchlist-btn ${isCurrentWatchlisted ? 'active' : ''}`}
                      onClick={() => onToggleWatchlist?.(currentMovie)}
                    >
                      <svg
                        width="16"
                        height="16"
                        viewBox="0 0 24 24"
                        fill={isCurrentWatchlisted ? 'currentColor' : 'none'}
                        stroke="currentColor"
                        strokeWidth="2.2"
                        strokeLinecap="round"
                        strokeLinejoin="round"
                      >
                        <path d="M19 21l-7-5-7 5V5a2 2 0 0 1 2-2h10a2 2 0 0 1 2 2z" />
                      </svg>
                      <span>{isCurrentWatchlisted ? 'In Watchlist' : 'Save to Watchlist'}</span>
                    </button>

                    <button
                      type="button"
                      className="btn btn-outline surprise-exit-secondary-btn"
                      onClick={handleCloseResult}
                      title="Return to Discovery Setup"
                    >
                      Back to Discovery
                    </button>
                  </div>
                </div>
              </div>
            </article>
          )}

          {isLoadingPool && !currentMovie && (
            <div className="surprise-loading-box">
              <div className="surprise-spinner"></div>
              <p>Searching film archives for a worthy surprise...</p>
            </div>
          )}
        </div>
      )}
    </section>
  )
}
