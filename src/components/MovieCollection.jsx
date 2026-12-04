import { useRef } from 'react'
import MovieCard from '../MovieCard'
import './MovieCollection.css'

export default function MovieCollection({
  title = 'Trending Movies',
  description = 'Curated film titles generating strong critical reception and audience interest.',
  movies = [],
  isLoading = false,
  error = null,
  onRetry,
  onOpenDetails,
  watchlist = [],
  onToggleWatchlist,
  onViewAll,
  dateFormat = 'default',
  isPriorityRow = false,
}) {
  const scrollRef = useRef(null)

  const handleScroll = (direction) => {
    if (scrollRef.current) {
      const scrollAmount = 380 * (direction === 'left' ? -1 : 1)
      scrollRef.current.scrollBy({ left: scrollAmount, behavior: 'smooth' })
    }
  }

  const isMovieWatchlisted = (movieId) => {
    return watchlist.some((m) => (m.id || m.imdbID) === movieId)
  }

  return (
    <section className="sonara-collection-section">
      <div className="container-max">
        {/* Section Header */}
        <div className="collection-header-row">
          <div className="collection-meta-col">
            <h2 className="collection-title">{title}</h2>
            {description && <p className="collection-desc">{description}</p>}
          </div>

          <div className="collection-actions-group">
            {onViewAll && (
              <button
                type="button"
                className="btn btn-outline btn-sm view-all-btn"
                onClick={onViewAll}
                aria-label={`View all ${title}`}
              >
                <span>View All</span>
                <span aria-hidden="true">→</span>
              </button>
            )}

            <div className="collection-nav-arrows">
              <button
                type="button"
                className="carousel-arrow-btn"
                onClick={() => handleScroll('left')}
                aria-label={`Scroll ${title} left`}
                title="Previous"
              >
                <svg
                  width="14"
                  height="14"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2.5"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                >
                  <polyline points="15 18 9 12 15 6" />
                </svg>
              </button>
              <button
                type="button"
                className="carousel-arrow-btn"
                onClick={() => handleScroll('right')}
                aria-label={`Scroll ${title} right`}
                title="Next"
              >
                <svg
                  width="14"
                  height="14"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2.5"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                >
                  <polyline points="9 18 15 12 9 6" />
                </svg>
              </button>
            </div>
          </div>
        </div>

        {/* Partial error notice */}
        {error && movies.length > 0 && (
          <div className="collection-error-strip" role="alert">
            <span>Unable to refresh newest data. Displaying cached results.</span>
            {onRetry && (
              <button type="button" className="retry-link-btn" onClick={onRetry}>
                Retry Refresh
              </button>
            )}
          </div>
        )}

        {/* Horizontal Track or Loading Skeletons */}
        {isLoading && movies.length === 0 ? (
          <div className="collection-scroll-track" ref={scrollRef}>
            {[1, 2, 3, 4, 5, 6].map((i) => (
              <div key={i} className="collection-card-item">
                <div className="collection-card-skeleton">
                  <div className="skeleton-card-media skeleton" />
                  <div className="skeleton-card-info">
                    <div className="skeleton-card-title skeleton" />
                    <div className="skeleton-card-meta skeleton" />
                  </div>
                </div>
              </div>
            ))}
          </div>
        ) : error && movies.length === 0 ? (
          <div className="collection-empty-box">
            <p className="empty-title">Catalog Stream Interrupted</p>
            <p className="empty-message">{error}</p>
            {onRetry && (
              <button type="button" className="btn btn-secondary btn-sm" onClick={onRetry}>
                Retry Collection
              </button>
            )}
          </div>
        ) : (
          <div className="collection-scroll-track" ref={scrollRef}>
            {movies.map((movie, idx) => {
              const movieId = movie.id || movie.imdbID
              return (
                <div key={movieId} className="collection-card-item">
                  {isPriorityRow ? (
                    <MovieCard
                      movie={movie}
                      onOpenDetails={onOpenDetails}
                      isWatchlisted={isMovieWatchlisted(movieId)}
                      onToggleWatchlist={onToggleWatchlist}
                      dateFormat={dateFormat}
                      priority={idx < 4}
                      index={idx}
                    />
                  ) : (
                    <MovieCard
                      movie={movie}
                      onOpenDetails={onOpenDetails}
                      isWatchlisted={isMovieWatchlisted(movieId)}
                      onToggleWatchlist={onToggleWatchlist}
                      dateFormat={dateFormat}
                      priority={false}
                      index={idx}
                    />
                  )}
                </div>
              )
            })}
          </div>
        )}
      </div>
    </section>
  )
}
