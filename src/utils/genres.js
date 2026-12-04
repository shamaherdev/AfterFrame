// Standard TMDB Movie Genre Mappings (Official TMDB Genre IDs)
export const TMDB_GENRES = {
  28: 'Action',
  12: 'Adventure',
  16: 'Animation',
  35: 'Comedy',
  80: 'Crime',
  99: 'Documentary',
  18: 'Drama',
  10751: 'Family',
  10749: 'Romance',
  14: 'Fantasy',
  36: 'History',
  27: 'Horror',
  10402: 'Music',
  9648: 'Mystery',
  878: 'Science Fiction',
  10770: 'TV Movie',
  53: 'Thriller',
  10752: 'War',
  37: 'Western',
}

// Standard TMDB TV Genre Mappings (Official TMDB TV Genre IDs)
export const TMDB_TV_GENRES = {
  10759: 'Action & Adventure',
  16: 'Animation',
  35: 'Comedy',
  80: 'Crime',
  99: 'Documentary',
  18: 'Drama',
  10751: 'Family',
  10762: 'Kids',
  9648: 'Mystery',
  10763: 'News',
  10764: 'Reality',
  10765: 'Sci-Fi & Fantasy',
  10766: 'Soap',
  10767: 'Talk',
  10768: 'War & Politics',
  37: 'Western',
}

export function getGenreNames(genreIds = [], limit, mediaType = null) {
  if (!Array.isArray(genreIds)) return []
  const genreMap = mediaType === 'tv'
    ? { ...TMDB_GENRES, ...TMDB_TV_GENRES }
    : { ...TMDB_TV_GENRES, ...TMDB_GENRES }

  const names = genreIds
    .map((id) => genreMap[id] || (typeof id === 'object' && id.name ? id.name : null))
    .filter(Boolean)
  return typeof limit === 'number' && limit > 0 ? names.slice(0, limit) : names
}

