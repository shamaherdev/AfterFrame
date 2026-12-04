import { useState, memo } from 'react'
import { getPosterUrl, formatRating, preloadBackdrop } from './utils/tmdbImages'
import { formatDateDDMMYYYY } from './utils/date'
import { getGenreNames } from './utils/genres'
import AfterFrameLogo from './components/AfterFrameLogo'
import './components/MovieCard.css'

function MovieCard({
  movie,
  onSelectMovie,
  onOpenDetails,
  isWatchlisted = false,
  onToggleWatchlist,
  showMediaTypeBadge = false,
  priority = false,
  index = 0,
}) {
  const [failedPosterKey, setFailedPosterKey] = useState(null)

  if (!movie) return null

  const isSeries =
    movie.media_type === 'tv' ||
    Boolean(movie.first_air_date && !movie.release_date) ||
    Boolean(movie.name && !movie.title)
  const title = movie.title || movie.name || movie.Title || (isSeries ? 'Untitled Series' : 'Untitled Film')
  const rawDate = movie.release_date || movie.first_air_date || movie.Year
  const formattedDate = formatDateDDMMYYYY(rawDate)
  const rating = formatRating(movie.vote_average)
  const posterSource = movie.poster_path || movie.Poster
  const currentKey = `${movie.id || movie.imdbID || title}_${posterSource}`
  const imageError = failedPosterKey === currentKey
  const hasValidPoster = Boolean(posterSource && !imageError)
  const posterUrl = hasValidPoster ? getPosterUrl(posterSource, 'w342') : null

  // Real genre tags when available
  const genres = movie.genres
    ? movie.genres.map((g) => g.name || g).slice(0, 2)
    : getGenreNames(movie.genre_ids, 2, isSeries ? 'tv' : 'movie')
  const genreLabel = genres.length > 0 ? genres[0] : null

  const normalizedMovie = {
    ...movie,
    media_type: movie.media_type || (isSeries ? 'tv' : 'movie'),
    title: title,
    name: movie.name || title,
    release_date: movie.release_date || movie.first_air_date || '',
    first_air_date: movie.first_air_date || movie.release_date || '',
  }

  const handleCardClick = () => {
    if (onOpenDetails) {
      onOpenDetails(normalizedMovie)
    } else if (onSelectMovie) {
      onSelectMovie(normalizedMovie)
    }
  }

  const handleWatchlistClick = (e) => {
    e.stopPropagation()
    onToggleWatchlist?.(normalizedMovie)
  }

  const handlePreload = () => {
    if (movie?.backdrop_path) {
      preloadBackdrop(movie.backdrop_path, 'w780')
    }
  }

  return (
    <article
      className="sonara-movie-card"
      onClick={handleCardClick}
      onMouseEnter={handlePreload}
      onFocus={handlePreload}
      tabIndex={0}
      role="button"
      onKeyDown={(e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault()
          handleCardClick()
        }
      }}
      aria-label={`${title} (${formattedDate}) — View Details`}
    >
      {/* 2:3 Aspect Ratio Poster Media Frame */}
      <div className="card-media-box">
        {hasValidPoster ? (
          <img
            src={posterUrl}
            alt={title}
            width="300"
            height="450"
            loading={priority ? 'eager' : 'lazy'}
            fetchPriority={priority ? 'high' : 'auto'}
            decoding="async"
            className="card-poster-art"
            onError={() => setFailedPosterKey(currentKey)}
          />
        ) : (
          <div className="card-poster-fallback" aria-label="No poster available">
            <div className="fallback-frame">
              <AfterFrameLogo variant="mark" height={26} />
              <span className="fallback-brand">AFTERFRAME</span>
              <span className="fallback-label">{isSeries ? 'SERIES ARCHIVE' : 'FILM ARCHIVE'}</span>
            </div>
          </div>
        )}

        {/* Top Badges Overlay: Genre, Type Badge & Watchlist Control */}
        <div className="card-top-overlay">
          <div className="card-badges-left" style={{ display: 'flex', gap: '0.35rem', alignItems: 'center', flexWrap: 'wrap' }}>
            {genreLabel && <span className="card-genre-tag">{genreLabel}</span>}
            {showMediaTypeBadge && (
              <span className={`card-type-tag ${isSeries ? 'is-series' : 'is-film'}`}>
                {isSeries ? 'SERIES' : 'FILM'}
              </span>
            )}
          </div>

          <button
            type="button"
            className={`card-bookmark-btn ${isWatchlisted ? 'is-bookmarked' : ''}`}
            onClick={handleWatchlistClick}
            title={isWatchlisted ? 'Remove from Watchlist' : 'Add to Watchlist'}
            aria-label={isWatchlisted ? `Remove ${title} from Watchlist` : `Add ${title} to Watchlist`}
          >
            <svg
              width="14"
              height="14"
              viewBox="0 0 24 24"
              fill={isWatchlisted ? 'currentColor' : 'none'}
              stroke="currentColor"
              strokeWidth="2.2"
              strokeLinecap="round"
              strokeLinejoin="round"
            >
              <path d="M19 21l-7-5-7 5V5a2 2 0 0 1 2-2h10a2 2 0 0 1 2 2z" />
            </svg>
          </button>
        </div>

        {/* Bottom Badge: Rating Indicator */}
        {rating && rating !== '0.0' && rating !== '—' && (
          <div className={`card-rating-tag ${rating === 'NR' ? 'is-not-rated not-rated-pill' : ''}`}>
            {rating === 'NR' ? (
              <span>NOT RATED</span>
            ) : (
              <>
                <svg width="10" height="10" viewBox="0 0 24 24" fill="currentColor">
                  <polygon points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2" />
                </svg>
                <span>{rating}</span>
              </>
            )}
          </div>
        )}
      </div>

      {/* Card Info Body (Compact, no excessive blank areas) */}
      <div className="card-info-body">
        <h3 className="card-title" title={title}>
          {title}
        </h3>
        <div className="card-meta-line">
          <span className="card-meta-year">{formattedDate}</span>
          {genres.length > 1 && (
            <>
              <span className="card-meta-sep">•</span>
              <span className="card-meta-genre">{genres[1]}</span>
            </>
          )}
        </div>
      </div>
    </article>
  )
}

export default memo(MovieCard)
