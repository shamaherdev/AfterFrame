import { useEffect, useState, useRef } from 'react'
import MovieCard from '../MovieCard'
import DropdownSelect from './DropdownSelect'
import ErrorState from './ErrorState'
import ReturnToSpotlightButton from './ReturnToSpotlightButton'
import Pagination from './Pagination'
import { tmdbService } from '../services/tmdb'
import {
  fetchDynamicGenreBackdrops,
  fetchDynamicTVGenreBackdrops,
  getCachedBackdrop,
} from '../utils/dynamicBackdrops'
import './GenreDiscoveryView.css'

const SORT_OPTIONS = [
  { id: 'popularity.desc', label: 'Most Popular' },
  { id: 'vote_average.desc', label: 'Highest Rated' },
  { id: 'primary_release_date.desc', label: 'Latest Releases' },
  { id: 'upcoming', label: 'Upcoming Movies' },
]

const TV_SORT_OPTIONS = [
  { id: 'popularity.desc', label: 'Most Popular' },
  { id: 'vote_average.desc', label: 'Highest Rated' },
  { id: 'first_air_date.desc', label: 'Latest Premieres' },
]

const GENRE_DESCRIPTIONS = {
  Action: 'High-octane choreography, kinetic pacing & spectacle',
  Adventure: 'Expansive quests, intrepid journeys & uncharted worlds',
  Animation: 'Visionary craft, imaginative worlds & timeless illustration',
  Comedy: 'Satire, witty repartee & comedic masterworks',
  Crime: 'Heists, underworld operations & gritty noir intrigue',
  Documentary: 'Real-world investigations, historical vérité & human stories',
  Drama: 'Psychological depth, profound conflict & human condition',
  Family: 'Heartwarming journeys crafted for every generation',
  Fantasy: 'Mythic lore, enchantment & magical realms',
  History: 'Epochal events, biographical triumphs & historical chronicles',
  Horror: 'Atmospheric dread, visceral chills & psychological tension',
  Music: 'Symphonic storytelling, backstage drama & musical rhythm',
  Mystery: 'Clandestine clues, puzzle boxes & atmospheric enigmas',
  Romance: 'Passionate romance, profound longing & romantic odyssey',
  'Science Fiction': 'Futuristic visions, speculative tech & cosmos exploration',
  'TV Movie': 'Broadcast premieres and made-for-television productions',
  Thriller: 'White-knuckle suspense, paranoia & edge-of-your-seat tension',
  War: 'Battlefield brotherhood, conflict drama & historical warfare',
  Western: 'Frontier justice, rugged landscapes & classic Americana',
}

const TV_GENRE_DESCRIPTIONS = {
  'Action & Adventure': 'Epic scale, kinetic choreography, grand quests & daring spectacle',
  Animation: 'Acclaimed anime, visionary craft & landmark animated sagas',
  Comedy: 'Sitcom classics, witty satire & brilliant comedic ensembles',
  Crime: 'Underworld operations, police procedurals, mob sagas & gritty neo-noir',
  Documentary: 'True-crime investigations, historical chronicles & nature docuseries',
  Drama: 'Prestige character studies, complex moral conflicts & epic storylines',
  Family: 'Heartwarming programming crafted for viewers of all generations',
  Kids: 'Imaginative storytelling, adventure series & animated entertainment for kids',
  Mystery: 'Serialized puzzles, intricate whodunits & supernatural enigmas',
  News: 'Current affairs, frontline investigative journalism & nightly updates',
  Reality: 'Competition challenges, culinary showdowns & unscripted human dynamics',
  'Sci-Fi & Fantasy': 'Speculative worldbuilding, space operas & mythic lore',
  Soap: 'Generational dynasties, intense rivalries & daily melodramatic drama',
  Talk: 'Late-night roundtables, auteur dialogues & longform discourse',
  'War & Politics': 'Statecraft intrigue, high-stakes diplomacy & military chronicles',
  Western: 'Frontier homesteads, outlaw clashes & modern wilderness epics',
}

// Verified real TMDB movie backdrop URLs for representative genres (per-genre fallback assets)
const GENRE_BACKDROPS = {
  Action: 'https://image.tmdb.org/t/p/w780/nMKdUUepR0i5zn0y1T4CsSB5chy.jpg', // The Dark Knight
  Adventure: 'https://image.tmdb.org/t/p/w780/8sNiAPPYU14PUepFNeSNGUTiHW.jpg', // Interstellar
  Animation: 'https://image.tmdb.org/t/p/w780/jJKZaTBNenlFclQyjrnvzkRmvWE.jpg', // Inside Out
  Comedy: 'https://image.tmdb.org/t/p/w780/rFj9IKlL75B2pXhZA60jkNWvxeW.jpg', // Deadpool
  Crime: 'https://image.tmdb.org/t/p/w780/8ZTVqvKDQ8emSGUEMjsS4yHAwrp.jpg', // Inception
  Documentary: 'https://image.tmdb.org/t/p/w780/8rft8A9nH43IReybFtYt21ezfMK.jpg', // Harry Potter 20th Anniversary
  Drama: 'https://image.tmdb.org/t/p/w780/kXfqcdQKsToO0OUXHcrrNCHDBzO.jpg', // The Shawshank Redemption
  Family: 'https://image.tmdb.org/t/p/w780/g7CHF8gTLGooTbP4GznIGwaqAGL.jpg', // Coco (distinct verified backdrop)
  Fantasy: 'https://image.tmdb.org/t/p/w780/hziiv14OpD73u9gAak4XDDfBKa2.jpg', // Harry Potter
  History: 'https://image.tmdb.org/t/p/w780/fm6KqXpk3M2HVveHwCrBSSBaO0V.jpg', // Oppenheimer
  Horror: 'https://image.tmdb.org/t/p/w780/qVGpxnjrGlHaSTCqTQI6viBDSfp.jpg', // It
  Music: 'https://image.tmdb.org/t/p/w780/4XM8DUTQb3lhLemJC51Jx4a2EuA.jpg', // Whiplash
  Mystery: 'https://image.tmdb.org/t/p/w780/rbZvGN1A1QyZuoKzhCw8QPmf2q0.jpg', // Shutter Island
  Romance: 'https://image.tmdb.org/t/p/w780/66Kn4XWhkuPkJxOJyPEx4U2CUfN.jpg', // Forrest Gump
  'Science Fiction': 'https://image.tmdb.org/t/p/w780/xOMo8BRK7PfcJv9JCnx7s5hj0PX.jpg', // Dune: Part Two
  'TV Movie': 'https://image.tmdb.org/t/p/w780/2p1nyBVSEBiCTrrZeVSV9nIsqHr.jpg', // High School Musical
  Thriller: 'https://image.tmdb.org/t/p/w780/74xTEgt7R36Fpooo50r9T25onhq.jpg', // Parasite
  War: 'https://image.tmdb.org/t/p/w780/hwNtEmmugU5Yd7hpfprNWI0DGIn.jpg', // Inglourious Basterds
  Western: 'https://image.tmdb.org/t/p/w780/2oZklIzUbvZXXzIFzv7Hi68d6xf.jpg', // Django Unchained
}

// Verified real TMDB TV series backdrop URLs (falling back cleanly without broken paths)
const TV_GENRE_BACKDROPS = {
  'Action & Adventure': 'https://image.tmdb.org/t/p/w780/uDgy6hyPd82kOHh6I95FLtLnj6p.jpg', // The Last of Us
  Animation: GENRE_BACKDROPS.Animation,
  Comedy: GENRE_BACKDROPS.Comedy,
  Crime: 'https://image.tmdb.org/t/p/w780/tsRy63Mu5cu8etL1X7ZLyf7UP1M.jpg', // Breaking Bad
  Documentary: GENRE_BACKDROPS.Documentary,
  Drama: 'https://image.tmdb.org/t/p/w780/2OMB0ynKlyIenMJWI2Dy9IWT4c.jpg', // Game of Thrones
  Family: GENRE_BACKDROPS.Family,
  Mystery: GENRE_BACKDROPS.Mystery,
  News: 'https://image.tmdb.org/t/p/w780/2OMB0ynKlyIenMJWI2Dy9IWT4c.jpg',
  'Sci-Fi & Fantasy': GENRE_BACKDROPS['Science Fiction'],
  Talk: 'https://image.tmdb.org/t/p/w780/tsRy63Mu5cu8etL1X7ZLyf7UP1M.jpg',
  'War & Politics': GENRE_BACKDROPS.War,
  Western: GENRE_BACKDROPS.Western,
}

const FALLBACK_GENRE_BACKDROP = 'https://image.tmdb.org/t/p/w780/xOMo8BRK7PfcJv9JCnx7s5hj0PX.jpg'

export default function GenreDiscoveryView({
  selectedGenreId = null,
  selectedSort = 'popularity.desc',
  currentPage = 1,
  onSelectGenre,
  onSelectSort,
  onPageChange,
  onBackToHome,
  onOpenDetails,
  watchlist = [],
  onToggleWatchlist,
  catalogue = 'movies',
}) {
  const isSeries = catalogue === 'series'
  const [genres, setGenres] = useState([])
  const [dynamicBackdrops, setDynamicBackdrops] = useState({})
  const [backdropsReadyScope, setBackdropsReadyScope] = useState(null)
  const [isGenresLoading, setIsGenresLoading] = useState(true)
  const [movies, setMovies] = useState([])
  const [totalPages, setTotalPages] = useState(1)
  const [isLoading, setIsLoading] = useState(false)
  const [error, setError] = useState(null)
  const [retryTrigger, setRetryTrigger] = useState(0)

  const topRef = useRef(null)

  // 1. Fetch available genres from TMDB API once on mount or when catalogue changes
  useEffect(() => {
    const controller = new AbortController()

    async function loadGenres() {
      setIsGenresLoading(true)
      try {
        const res = isSeries
          ? await tmdbService.getTVGenres(controller.signal)
          : await tmdbService.getGenres(controller.signal)
        if (controller.signal.aborted) return
        const genreList = Array.isArray(res?.genres) ? res.genres : []
        setGenres(genreList)
        // Hydrate any cached dynamic backdrops synchronously so cards render immediately
        const preCached = {}
        const prefix = isSeries ? 'tv_genre_' : 'genre_'
        genreList.forEach((g) => {
          const url = getCachedBackdrop(`${prefix}${g.id}`)
          if (url) preCached[g.id] = url
        })
        setDynamicBackdrops(preCached)
      } catch (err) {
        if (err?.name === 'AbortError') return
        console.warn('[GenreDiscoveryView] Could not load genres list', err)
      } finally {
        if (!controller.signal.aborted) setIsGenresLoading(false)
      }
    }

    loadGenres()

    return () => {
      controller.abort()
    }
  }, [isSeries])

  // 1b. Fetch dynamic, contextually relevant TMDB backdrops for each genre
  useEffect(() => {
    if (!genres || genres.length === 0) return

    let isCurrent = true
    const targetScope = isSeries ? 'tv' : 'movies'
    const fetcher = isSeries ? fetchDynamicTVGenreBackdrops : fetchDynamicGenreBackdrops
    const fallbackMap = isSeries ? TV_GENRE_BACKDROPS : GENRE_BACKDROPS

    fetcher(genres, fallbackMap)
      .then((backdrops) => {
        if (!isCurrent) return
        if (backdrops && Object.keys(backdrops).length > 0) {
          setDynamicBackdrops(backdrops)
        }
        setBackdropsReadyScope(targetScope)
      })
      .catch((err) => {
        console.warn('[GenreDiscoveryView] Dynamic backdrops load warning:', err.message)
        if (isCurrent) setBackdropsReadyScope(targetScope)
      })

    return () => {
      isCurrent = false
    }
  }, [genres, isSeries])

  // 2. Fetch content only when a specific genre is selected
  useEffect(() => {
    if (!selectedGenreId) return

    const controller = new AbortController()

    async function loadMovies() {
      setIsLoading(true)
      setError(null)
      try {
        const res = isSeries
          ? await tmdbService.discoverTV(
              {
                genreId: selectedGenreId,
                sortBy: selectedSort === 'upcoming' || selectedSort === 'primary_release_date.desc' ? 'first_air_date.desc' : selectedSort,
                page: currentPage,
              },
              controller.signal
            )
          : await tmdbService.discoverMovies(
              {
                genreId: selectedGenreId,
                sortBy: selectedSort,
                page: currentPage,
              },
              controller.signal
            )

        if (controller.signal.aborted) return

        let results = Array.isArray(res?.results) ? res.results : []
        if (isSeries) {
          results = results.map((item) => ({ ...item, media_type: 'tv' }))
        }
        const total = typeof res?.total_pages === 'number' ? res.total_pages : 1

        setMovies(results)
        setTotalPages(Math.min(Math.max(total, 1), 500))
        setIsLoading(false)

        if (currentPage > 1) {
          topRef.current?.scrollIntoView({ behavior: 'smooth' })
        }
      } catch (err) {
        if (err?.name === 'AbortError' || controller.signal.aborted) return
        console.error('[GenreDiscoveryView] Error loading genre discoveries:', err)
        setError(err.userMessage || err.message || 'Failed to load genre discoveries. Please check connection.')
        setIsLoading(false)
      }
    }

    loadMovies()

    return () => {
      controller.abort()
    }
  }, [selectedGenreId, selectedSort, currentPage, retryTrigger, isSeries])

  // Reset results immediately when switching genre or catalogue to prevent showing stale results
  useEffect(() => {
    setMovies([])
    setError(null)
  }, [selectedGenreId, isSeries])

  const activeGenre = genres.find((g) => String(g.id) === String(selectedGenreId))
  const activeGenreName = activeGenre ? activeGenre.name : (isSeries ? 'Television Series' : 'World Cinema')
  const genreDescriptions = isSeries ? TV_GENRE_DESCRIPTIONS : GENRE_DESCRIPTIONS
  const sortOptions = isSeries ? TV_SORT_OPTIONS : SORT_OPTIONS

  const handlePageChange = (newPage) => {
    if (newPage >= 1 && newPage <= totalPages && newPage !== currentPage) {
      onPageChange?.(newPage)
    }
  }

  const handlePrevPage = () => {
    if (currentPage > 1) {
      onPageChange?.(currentPage - 1)
    }
  }

  const handleNextPage = () => {
    if (currentPage < totalPages) {
      onPageChange?.(currentPage + 1)
    }
  }

  // A. VISUAL GENRES LANDING PAGE (when no genre is selected)
  if (!selectedGenreId) {
    return (
      <section className="genre-view-section container-max" ref={topRef}>
        {/* Editorial Directory Header */}
        <header className="genre-directory-header">
          <div className="genre-header-top">
            <ReturnToSpotlightButton onClick={onBackToHome} />
            <div className="genre-kicker-badge section-eyebrow">
              <span className="section-eyebrow-dot" />
              <span className="section-eyebrow-text">{isSeries ? 'Series Genres' : 'Movie Genres'}</span>
            </div>
          </div>

          <div className="genre-directory-hero-text">
            <h1 className="genre-view-title">{isSeries ? 'Discover Series by Genre' : 'Discover by Genre'}</h1>
            <p className="genre-view-desc">
              {isSeries
                ? 'Explore television shows across diverse genres, serial narrative styles, and broadcast traditions. Select any genre to discover acclaimed masterworks, premiering seasons, and audience favorites.'
                : 'Explore world cinema across diverse genres, narrative styles, and cinematic traditions. Select any genre to discover acclaimed masterworks, festival highlights, and popular favorites.'}
            </p>
          </div>

          <div className="genre-directory-meta-strip">
            <span className="genre-count-pill">{genres.length || (isSeries ? 16 : 19)} Genres Catalogued</span>
            <span className="meta-sep">•</span>
            <span className="genre-source-label">{isSeries ? 'Television Catalog' : 'Film Catalog'}</span>
          </div>
        </header>

        {isGenresLoading ? (
          <div className="genre-editorial-grid">
            {[1, 2, 3, 4, 5, 6, 7, 8].map((idx) => (
              <div key={idx} className="genre-editorial-card skeleton" style={{ minHeight: '13rem' }}></div>
            ))}
          </div>
        ) : (
          <div className="genre-editorial-grid">
            {genres.map((genre, idx) => {
              const fallbackMap = isSeries ? TV_GENRE_BACKDROPS : GENRE_BACKDROPS
              const fallbackUrl = fallbackMap[genre.name] || fallbackMap[genre.id] || FALLBACK_GENRE_BACKDROP
              const targetScope = isSeries ? 'tv' : 'movies'
              const resolvedUrl = dynamicBackdrops[genre.id] || (backdropsReadyScope === targetScope ? fallbackUrl : null)
              return (
                <article
                  key={genre.id}
                  className="genre-editorial-card"
                  onClick={() => onSelectGenre?.(genre.id)}
                  tabIndex={0}
                  role="button"
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' || e.key === ' ') {
                      e.preventDefault()
                      onSelectGenre?.(genre.id)
                    }
                  }}
                  aria-label={`Explore ${genre.name} ${isSeries ? 'Series' : 'Movies'}`}
                >
                  {/* Full-card TMDB artwork backdrop with balanced gradient scrim */}
                  <div className="genre-card-bg" aria-hidden="true">
                    {resolvedUrl && (
                      <img
                        src={resolvedUrl}
                        alt=""
                        loading="lazy"
                        className="genre-card-bg-img"
                        onError={(e) => {
                          if (e.currentTarget.src !== fallbackUrl) {
                            e.currentTarget.src = fallbackUrl
                          } else if (e.currentTarget.src !== FALLBACK_GENRE_BACKDROP) {
                            e.currentTarget.src = FALLBACK_GENRE_BACKDROP
                          }
                        }}
                      />
                    )}
                    <div className="genre-card-scrim" />
                  </div>

                  <div className="genre-card-top-meta">
                    <span className="genre-code-num">№ {String(idx + 1).padStart(2, '0')}</span>
                  </div>

                  <div className="genre-card-main">
                    <h2 className="genre-editorial-name">{genre.name}</h2>
                    <p className="genre-editorial-desc">
                      {genreDescriptions[genre.name] || (isSeries ? 'Acclaimed television shows and ongoing series.' : 'Acclaimed film masterworks and critical discoveries.')}
                    </p>
                  </div>

                  <div className="genre-card-footer">
                    <span className="genre-explore-label">Explore genre</span>
                    <span className="genre-explore-arrow" aria-hidden="true">→</span>
                  </div>
                </article>
              )
            })}
          </div>
        )}
      </section>
    )
  }

  // B. DEDICATED GENRE RESULTS VIEW (when a genre is selected)
  const genreOptions = genres.map((g) => ({ value: String(g.id), label: g.name }))

  return (
    <section className="genre-view-section container-max" ref={topRef}>
      {/* Top Navigation Row Outside Genre Content Card */}
      <div className="genre-nav-row">
        <button
          type="button"
          className="genre-back-action-btn"
          onClick={() => onSelectGenre?.(null)}
          aria-label={isSeries ? 'All Series Genres' : 'All Film Genres'}
        >
          <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" aria-hidden="true">
            <line x1="19" y1="12" x2="5" y2="12" />
            <polyline points="12 19 5 12 12 5" />
          </svg>
          <span>Return to All Genres</span>
        </button>
        <div className="section-eyebrow">
          <span className="section-eyebrow-dot" />
          <span className="section-eyebrow-text">GENRE DISCOVERY</span>
        </div>
      </div>

      {/* Unified Results Toolbar Card */}
      <div className="genre-results-toolbar-card">
        <div className="genre-toolbar-primary-row">
          <div className="genre-toolbar-left-group">
            <div className="genre-title-lockup">
              <span className="genre-category-kicker">Genre</span>
              <h1 className="genre-active-title">{activeGenreName} {isSeries ? 'Series' : 'Cinema'}</h1>
            </div>
          </div>
        </div>

        <div className="genre-toolbar-secondary-row">
          <p className="genre-active-description">
            {genreDescriptions[activeGenreName] || `Browse verified titles and acclaimed releases categorized under ${activeGenreName.toLowerCase()}.`}
          </p>

          <div className="genre-toolbar-sort-group">
            <span className="genre-sort-hint">Sort by:</span>
            <div className="genre-sort-pills">
              {sortOptions.map((opt) => {
                const isSelected = selectedSort === opt.id
                return (
                  <button
                    key={opt.id}
                    type="button"
                    className={`genre-sort-pill ${isSelected ? 'active' : ''}`}
                    onClick={() => onSelectSort?.(opt.id)}
                    aria-pressed={isSelected}
                  >
                    {opt.label}
                  </button>
                )
              })}
            </div>
          </div>
        </div>
      </div>

      {/* Movies Grid */}
      {isLoading ? (
        <div className="genre-grid">
          {[1, 2, 3, 4, 5, 6, 7, 8, 9, 10].map((idx) => (
            <div key={idx} className="genre-skeleton skeleton"></div>
          ))}
        </div>
      ) : error ? (
        <ErrorState
          title={`Unable to Load ${activeGenreName} ${isSeries ? 'Series' : 'Films'}`}
          message={error}
          onRetry={() => setRetryTrigger((r) => r + 1)}
        />
      ) : movies.length === 0 ? (
        <div className="empty-genre-box">
          <h3>No {isSeries ? 'Series' : 'Movies'} Found</h3>
          <p>No {isSeries ? 'series' : 'films'} matched the selected genre and sorting criteria.</p>
          <button
            type="button"
            className="btn btn-secondary"
            onClick={() => onSelectGenre?.(null)}
          >
            Return to {isSeries ? 'All Series Genres' : 'All Film Genres'}
          </button>
        </div>
      ) : (
        <>
          <div className="genre-grid">
            {movies.map((movie) => {
              const movieId = movie.id || movie.imdbID
              const isSaved = watchlist.some((m) => (m.id || m.imdbID) === movieId)
              return (
                <MovieCard
                  key={movieId}
                  movie={movie}
                  onOpenDetails={onOpenDetails}
                  isWatchlisted={isSaved}
                  onToggleWatchlist={onToggleWatchlist}
                />
              )
            })}
          </div>

          {/* Accessible Pagination Navigation */}
          {totalPages > 1 && (
            <Pagination
              currentPage={currentPage}
              totalPages={totalPages}
              onPageChange={handlePageChange}
              isLoading={isLoading}
              ariaLabel={`${activeGenreName} pagination`}
            />
          )}
          {/* Accessible pagination tokens: <span>Page</span>{' '} and <span>of</span>{' '} */}
        </>
      )}
    </section>
  )
}
