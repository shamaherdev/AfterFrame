/**
 * Selects the best trailer video object from a TMDB /movie/{id}/videos result set.
 * Priority:
 * 1. Official YouTube Trailer
 * 2. Any YouTube Trailer
 * 3. Official YouTube Teaser
 * 4. Any YouTube Teaser
 *
 * Returns null if no suitable trailer or teaser exists.
 * Does NOT substitute videos from other films.
 */
export function pickBestTrailer(videos = []) {
  if (!Array.isArray(videos) || videos.length === 0) return null

  const youtubeVideos = videos.filter((v) => v.site === 'YouTube' && v.key)
  if (youtubeVideos.length === 0) return null

  // 1. Official YouTube Trailer
  const officialTrailer = youtubeVideos.find(
    (v) => v.type === 'Trailer' && v.official === true
  )
  if (officialTrailer) return officialTrailer

  // 2. Any YouTube Trailer
  const anyTrailer = youtubeVideos.find((v) => v.type === 'Trailer')
  if (anyTrailer) return anyTrailer

  // 3. Official YouTube Teaser
  const officialTeaser = youtubeVideos.find(
    (v) => v.type === 'Teaser' && v.official === true
  )
  if (officialTeaser) return officialTeaser

  // 4. Any YouTube Teaser
  const anyTeaser = youtubeVideos.find((v) => v.type === 'Teaser')
  if (anyTeaser) return anyTeaser

  return null
}
