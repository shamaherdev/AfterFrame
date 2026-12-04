import { useEffect, useState, useRef } from 'react'
import MovieCard from '../MovieCard'
import ErrorState from './ErrorState'
import ReturnToSpotlightButton from './ReturnToSpotlightButton'
import Pagination from './Pagination'
import { tmdbService } from '../services/tmdb'
import { getTodayIST } from '../utils/date'
import './CategoryView.css'

const CATEGORY_METADATA = {
  trending: {
    title: 'Trending Movies',
    description: 'The most watched, discussed, and acclaimed films across world cinema right now.',
  },
  latest: {
    title: 'Latest Releases',
    description: 'Recently released theatrical and digital films available to watch now.',
  },
  'latest-releases': {
    title: 'Latest Releases',
    description: 'Recently released theatrical and digital films available to watch now.',
  },
  'now-playing': {
    title: 'Now Playing',
    description: 'Currently screening across independent cinemas and commercial IMAX roadshows globally.',
  },
  now_playing: {
    title: 'Now Playing',
    description: 'Currently screening across independent cinemas and commercial IMAX roadshows globally.',
  },
  upcoming: {
    title: 'Upcoming Movies',
    description: 'Anticipated world premieres and festival favorites preparing for distribution.',
  },
  popular: {
    title: 'Popular Movies',
    description: 'Consistently popular audience favorites and mainstream cinematic discoveries.',
  },
  'top-rated': {
    title: 'Top Rated Movies',
    description: 'Highest consensus scores and critically revered cinematic masterworks.',
  },
  top_rated: {
    title: 'Top Rated Movies',
    description: 'Highest consensus scores and critically revered cinematic masterworks.',
  },
}

const TV_CATEGORY_METADATA = {
  trending: {
    title: 'Trending Series',
    description: 'The most watched, discussed, and acclaimed television series across the globe right now.',
  },
  popular: {
    title: 'Popular Series',
    description: 'Consistently popular audience favorites and mainstream serial television discoveries.',
  },
  'airing-today': {
    title: 'Airing Today',
    description: 'Television series with fresh episodes scheduled to air today.',
  },
  airing_today: {
    title: 'Airing Today',
    description: 'Television series with fresh episodes scheduled to air today.',
  },
  'on-the-air': {
    title: 'Currently Airing',
    description: 'Active series currently on air with new episodes in regular weekly broadcast.',
  },
  on_the_air: {
    title: 'Currently Airing',
    description: 'Active series currently on air with new episodes in regular weekly broadcast.',
  },
  'top-rated': {
    title: 'Top Rated Series',
    description: 'Highest consensus scores and critically revered masterworks in television history.',
  },
  top_rated: {
    title: 'Top Rated Series',
    description: 'Highest consensus scores and critically revered masterworks in television history.',
  },
}

export default function CategoryView({
  categoryId = 'trending',
  currentPage = 1,
  onPageChange,
  onBackToHome,
  onOpenDetails,
  watchlist = [],
  onToggleWatchlist,
  catalogue = 'movies',
}) {
  const isSeries = catalogue === 'series'
  const [movies, setMovies] = useState([])
  const [totalPages, setTotalPages] = useState(1)
  const [isLoading, setIsLoading] = useState(true)
  const [error, setError] = useState(null)
  const [retryTrigger, setRetryTrigger] = useState(0)

  const topRef = useRef(null)
  const metaSource = isSeries ? TV_CATEGORY_METADATA : CATEGORY_METADATA
  const meta = metaSource[categoryId] || {
    title: 'Category Not Found',
    sectionNum: '?? / INVALID',
    description: `The category "${categoryId}" is not a recognized AfterFrame collection.`,
    isInvalid: true,
  }

  const isInvalid = Boolean(meta.isInvalid)
  const activeError = isInvalid
    ? `Invalid category "${categoryId}". Please choose a valid category or return to Home.`
    : error
  const effectiveLoading = isInvalid ? false : isLoading

  useEffect(() => {
    let isCurrent = true

    if (meta.isInvalid) {
      return
    }

    async function loadCategoryMovies() {
      setIsLoading(true)
      setError(null)
      try {
        const res = isSeries
          ? await tmdbService.getCategoryTV(categoryId, currentPage)
          : await tmdbService.getCategoryMovies(categoryId, currentPage)
        
        // Discard stale responses from previous category/page requests
        if (!isCurrent) return

        let results = Array.isArray(res?.results) ? res.results : []
        if (isSeries) {
          results = results.map((item) => ({ ...item, media_type: 'tv' }))
        }
        const total = typeof res?.total_pages === 'number' ? res.total_pages : 1

        // Strict consistency guards for Latest Releases and Upcoming categories in movie mode
        if (!isSeries && (categoryId === 'latest' || categoryId === 'latest-releases')) {
          const today = getTodayIST()
          const pastObj = new Date(Date.now() + 5.5 * 60 * 60 * 1000)
          pastObj.setUTCFullYear(pastObj.getUTCFullYear() - 1)
          const oneYearAgo = pastObj.toISOString().slice(0, 10)
          results = results
            .filter((m) => m && m.release_date && /^\d{4}-\d{2}-\d{2}$/.test(m.release_date) && m.release_date <= today && m.release_date >= oneYearAgo)
            .sort((a, b) => b.release_date.localeCompare(a.release_date))
        } else if (!isSeries && categoryId === 'upcoming') {
          const today = getTodayIST()
          results = results
            .filter((m) => m && m.release_date && /^\d{4}-\d{2}-\d{2}$/.test(m.release_date) && m.release_date >= today)
            .sort((a, b) => a.release_date.localeCompare(b.release_date))
        } else if (isSeries && (categoryId === 'airing-today' || categoryId === 'airing_today' || categoryId === 'on-the-air' || categoryId === 'on_the_air' || categoryId === 'currently-airing')) {
          const pastObj = new Date(Date.now() + 5.5 * 60 * 60 * 1000)
          pastObj.setUTCFullYear(pastObj.getUTCFullYear() - 2)
          const minDate = pastObj.toISOString().slice(0, 10)
          results = results.filter((s) => s && s.first_air_date && s.first_air_date >= minDate)
        }

        setMovies(results)
        setTotalPages(Math.min(Math.max(total, 1), 500))
        setIsLoading(false)

        // Smooth scroll to top of view on page change
        if (currentPage > 1) {
          topRef.current?.scrollIntoView({ behavior: 'smooth' })
        }
      } catch (err) {
        if (!isCurrent) return
        console.error(`[CategoryView] Error loading ${categoryId}:`, err)
        setError(err.userMessage || err.message || `Unable to load ${meta.title}. Please check network connection.`)
        setIsLoading(false)
      }
    }

    loadCategoryMovies()

    return () => {
      isCurrent = false
    }
  }, [categoryId, currentPage, retryTrigger, meta.title, meta.isInvalid, isSeries])

  // Reset results immediately when category or catalogue changes to prevent showing stale results
  useEffect(() => {
    setMovies([])
    setError(null)
  }, [categoryId, isSeries])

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

  return (
    <section className="category-view-section container-max" ref={topRef}>
      {/* View Header with Breadcrumb Back Link */}
      <div className="category-view-header">
        <div className="category-header-top">
          <ReturnToSpotlightButton onClick={onBackToHome} />
        </div>

        <h1 className="category-view-title">{meta.title}</h1>
        <p className="category-view-desc">{meta.description}</p>
      </div>

      {/* Main Grid Content */}
      {effectiveLoading ? (
        <div className="category-grid">
          {[1, 2, 3, 4, 5, 6, 7, 8, 9, 10].map((idx) => (
            <div key={idx} className="category-skeleton skeleton"></div>
          ))}
        </div>
      ) : activeError ? (
        <ErrorState
          title={`Unable to Load ${meta.title}`}
          message={activeError}
          onRetry={isInvalid ? onBackToHome : () => setRetryTrigger((r) => r + 1)}
        />
      ) : movies.length === 0 ? (
        <div className="empty-category-box">
          <h3>{isSeries ? 'No Series Found' : 'No Movies Found'}</h3>
          <p>No titles are currently listed in this category.</p>
          <button type="button" className="btn btn-secondary" onClick={onBackToHome}>
            Return to Homepage
          </button>
        </div>
      ) : (
        <>
          <div className="category-grid">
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
              ariaLabel={`${meta.title} pagination`}
            />
          )}
          {/* Accessible pagination tokens: <span>Page</span>{' '} and <span>of</span>{' '} */}
        </>
      )}

    </section>
  )
}
