// TMDB Image & Metadata Utility Helpers

export const TMDB_IMAGE_BASE = 'https://image.tmdb.org/t/p'
export const DEFAULT_WATCH_REGION = 'IN'

/**
 * In-line SVG fallback for missing posters (2:3 aspect ratio)
 */
export const FALLBACK_POSTER = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(
  `<svg xmlns="http://www.w3.org/2000/svg" width="300" height="450" viewBox="0 0 300 450">
    <rect width="300" height="450" fill="#0D0F15"/>
    <rect x="16" y="16" width="268" height="418" fill="none" stroke="#1F242E" stroke-width="1" rx="8"/>
    <circle cx="150" cy="180" r="38" fill="#141822" stroke="#252D3D" stroke-width="1.5"/>
    <g transform="translate(126, 156) scale(1.5)">
      <path d="M 5 26 L 13.2 6 L 18.8 6 L 27 26 L 22.8 26 L 20.4 20 L 11.6 20 L 9.2 26 Z" fill="#FFFFFF"/>
      <polygon points="13.5,16.5 18.5,16.5 16,10" fill="#0D0F15"/>
      <rect x="15" y="14" width="2" height="6" rx="1" fill="#38BDF8"/>
    </g>
    <text x="150" y="254" font-family="'Inter', -apple-system, sans-serif" font-size="13" font-weight="800" fill="#FFFFFF" text-anchor="middle" letter-spacing="3">AFTERFRAME</text>
    <text x="150" y="278" font-family="'Inter', -apple-system, sans-serif" font-size="9" font-weight="600" fill="#38BDF8" text-anchor="middle" letter-spacing="1.5">NO POSTER AVAILABLE</text>
  </svg>`
)}`

/**
 * In-line SVG fallback for missing backdrops (16:9 aspect ratio)
 */
export const FALLBACK_BACKDROP = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(
  `<svg xmlns="http://www.w3.org/2000/svg" width="1280" height="720" viewBox="0 0 1280 720">
    <rect width="1280" height="720" fill="#090B0E"/>
    <radialGradient id="g" cx="50%" cy="50%" r="65%">
      <stop offset="0%" stop-color="#181D26" stop-opacity="0.8"/>
      <stop offset="100%" stop-color="#090B0E" stop-opacity="1"/>
    </radialGradient>
    <rect width="1280" height="720" fill="url(#g)"/>
    <circle cx="640" cy="320" r="48" fill="#141822" stroke="#252D3D" stroke-width="1.5"/>
    <g transform="translate(611, 291) scale(1.8)">
      <path d="M 5 26 L 13.2 6 L 18.8 6 L 27 26 L 22.8 26 L 20.4 20 L 11.6 20 L 9.2 26 Z" fill="#FFFFFF"/>
      <polygon points="13.5,16.5 18.5,16.5 16,10" fill="#141822"/>
      <rect x="15" y="14" width="2" height="6" rx="1" fill="#38BDF8"/>
    </g>
    <text x="640" y="415" font-family="'Inter', -apple-system, sans-serif" font-size="20" font-weight="800" fill="#FFFFFF" text-anchor="middle" letter-spacing="4">AFTERFRAME</text>
    <text x="640" y="445" font-family="'Inter', -apple-system, sans-serif" font-size="11" font-weight="600" fill="#38BDF8" text-anchor="middle" letter-spacing="2">CINEMA ARCHIVE</text>
  </svg>`
)}`

/**
 * In-line SVG fallback for missing person portraits (2:3 aspect ratio)
 */
export const FALLBACK_PORTRAIT = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(
  `<svg xmlns="http://www.w3.org/2000/svg" width="300" height="450" viewBox="0 0 300 450">
    <rect width="300" height="450" fill="#0D0F15"/>
    <rect x="12" y="12" width="276" height="426" fill="none" stroke="#1F242E" stroke-width="1" rx="8"/>
    <circle cx="150" cy="180" r="48" fill="#151A24" stroke="#252D3D" stroke-width="1.5"/>
    <path d="M96 320 C96 265, 120 252, 150 252 C180 252, 204 265, 204 320" fill="#151A24" stroke="#252D3D" stroke-width="1.5"/>
    <circle cx="150" cy="170" r="28" fill="#1F2636"/>
    <circle cx="150" cy="170" r="8" fill="#38BDF8"/>
    <text x="150" y="360" font-family="'Inter', -apple-system, sans-serif" font-size="12" font-weight="800" fill="#FFFFFF" text-anchor="middle" letter-spacing="2.5">AFTERFRAME</text>
    <text x="150" y="380" font-family="'Inter', -apple-system, sans-serif" font-size="9" font-weight="600" fill="#38BDF8" text-anchor="middle" letter-spacing="1.2">NO PORTRAIT AVAILABLE</text>
  </svg>`
)}`

/**
 * Returns a fully qualified TMDB person profile URL.
 * Falls back to an inline SVG placeholder if path is missing.
 */
export function getProfileUrl(path, size = 'w300') {
  if (
    !path ||
    typeof path !== 'string' ||
    path.trim() === '' ||
    path === 'null' ||
    path === 'undefined' ||
    path === 'N/A'
  ) {
    return FALLBACK_PORTRAIT
  }
  if (path.startsWith('http://') || path.startsWith('https://') || path.startsWith('data:')) {
    return path
  }
  const cleanPath = path.startsWith('/') ? path : `/${path}`
  return `${TMDB_IMAGE_BASE}/${size}${cleanPath}`
}

/**
 * Returns a fully qualified TMDB poster URL.
 * Falls back to an inline SVG placeholder if path is missing.
 */
export function getPosterUrl(path, size = 'w500') {
  if (
    !path ||
    typeof path !== 'string' ||
    path.trim() === '' ||
    path === 'null' ||
    path === 'undefined' ||
    path === 'N/A'
  ) {
    return FALLBACK_POSTER
  }
  if (path.startsWith('http://') || path.startsWith('https://') || path.startsWith('data:')) {
    return path
  }
  const cleanPath = path.startsWith('/') ? path : `/${path}`
  return `${TMDB_IMAGE_BASE}/${size}${cleanPath}`
}

/**
 * Returns a fully qualified TMDB backdrop URL.
 * Falls back to an inline SVG placeholder if path is missing.
 */
export function getBackdropUrl(path, size = 'w1280') {
  if (
    !path ||
    typeof path !== 'string' ||
    path.trim() === '' ||
    path === 'null' ||
    path === 'undefined' ||
    path === 'N/A'
  ) {
    return FALLBACK_BACKDROP
  }
  if (path.startsWith('http://') || path.startsWith('https://') || path.startsWith('data:')) {
    return path
  }
  const cleanPath = path.startsWith('/') ? path : `/${path}`
  return `${TMDB_IMAGE_BASE}/${size}${cleanPath}`
}

const preloadedBackdrops = new Set()

/**
 * Preloads a movie backdrop image into browser cache on demand (e.g. on card hover or focus).
 * Deduplicates requests and ignores missing/fallback paths.
 */
export function preloadBackdrop(path, size = 'w780') {
  if (
    !path ||
    typeof path !== 'string' ||
    path.trim() === '' ||
    path === 'null' ||
    path === 'undefined' ||
    path === 'N/A' ||
    typeof Image === 'undefined'
  ) {
    return
  }
  const url = getBackdropUrl(path, size)
  if (!url || url === FALLBACK_BACKDROP || preloadedBackdrops.has(url)) {
    return
  }
  preloadedBackdrops.add(url)
  const img = new Image()
  img.src = url
}

/**
 * Extracts 4-digit release year from YYYY-MM-DD or returns '—'
 */
export function getReleaseYear(dateString) {
  if (!dateString) return '—'
  const match = String(dateString).match(/^(\d{4})/)
  return match ? match[1] : '—'
}

/**
 * Formats vote average to 1 decimal place (e.g. 8.4)
 */
export function formatRating(rating) {
  if (rating === undefined || rating === null || isNaN(rating) || Number(rating) === 0) {
    return 'NR'
  }
  return Number(rating).toFixed(1)
}

/**
 * Formats runtime in minutes to '2h 15m'
 */
export function formatRuntime(minutes) {
  if (!minutes || isNaN(minutes) || minutes <= 0) return ''
  const hrs = Math.floor(minutes / 60)
  const mins = minutes % 60
  if (hrs > 0 && mins > 0) return `${hrs}h ${mins}m`
  if (hrs > 0) return `${hrs}h`
  return `${mins}m`
}
