/**
 * AfterFrame Streaming & Watch Provider Utilities
 * 
 * Provides verified direct search/title destinations on major digital streaming,
 * rental, and purchase platforms, safely falling back to TMDB / JustWatch title links.
 */

const KNOWN_PROVIDER_URL_BUILDERS = [
  {
    matches: ['netflix'],
    buildUrl: (title) => `https://www.netflix.com/search?q=${encodeURIComponent(title)}`,
  },
  {
    matches: ['prime video', 'amazon video', 'amazon prime', 'prime'],
    buildUrl: (title) => `https://www.amazon.com/s?k=${encodeURIComponent(title)}&i=instant-video`,
  },
  {
    matches: ['hotstar', 'disney+ hotstar', 'disney plus hotstar'],
    buildUrl: (title) => `https://www.hotstar.com/in/explore?search_query=${encodeURIComponent(title)}`,
  },
  {
    matches: ['disney', 'disney+', 'disney plus'],
    buildUrl: (title) => `https://www.disneyplus.com/search?q=${encodeURIComponent(title)}`,
  },
  {
    matches: ['apple tv', 'apple tv+', 'apple itunes', 'itunes'],
    buildUrl: (title) => `https://tv.apple.com/search?term=${encodeURIComponent(title)}`,
  },
  {
    matches: ['hulu'],
    buildUrl: (title) => `https://www.hulu.com/search?q=${encodeURIComponent(title)}`,
  },
  {
    matches: ['max', 'hbo max', 'hbo'],
    buildUrl: (title) => `https://www.max.com/search?q=${encodeURIComponent(title)}`,
  },
  {
    matches: ['peacock', 'peacock premium'],
    buildUrl: (title) => `https://www.peacocktv.com/search?q=${encodeURIComponent(title)}`,
  },
  {
    matches: ['paramount', 'paramount+', 'paramount plus'],
    buildUrl: (title) => `https://www.paramountplus.com/search/?q=${encodeURIComponent(title)}`,
  },
  {
    matches: ['youtube', 'youtube premium'],
    buildUrl: (title, mediaType) =>
      `https://www.youtube.com/results?search_query=${encodeURIComponent(
        `${title} ${mediaType === 'tv' ? 'TV series' : 'movie'}`
      )}`,
  },
  {
    matches: ['google play', 'google play movies'],
    buildUrl: (title) => `https://play.google.com/store/search?q=${encodeURIComponent(title)}&c=movies`,
  },
  {
    matches: ['jiocinema', 'jio cinema'],
    buildUrl: (title) => `https://www.jiocinema.com/search/${encodeURIComponent(title)}`,
  },
  {
    matches: ['zee5', 'zee 5'],
    buildUrl: (title) => `https://www.zee5.com/search?q=${encodeURIComponent(title)}`,
  },
  {
    matches: ['sonyliv', 'sony liv'],
    buildUrl: (title) => `https://www.sonyliv.com/search/${encodeURIComponent(title)}`,
  },
  {
    matches: ['crunchyroll'],
    buildUrl: (title) => `https://www.crunchyroll.com/search?q=${encodeURIComponent(title)}`,
  },
  {
    matches: ['tubi', 'tubi tv'],
    buildUrl: (title) => `https://tubitv.com/search/${encodeURIComponent(title)}`,
  },
  {
    matches: ['pluto tv', 'pluto'],
    buildUrl: (title) => `https://pluto.tv/search/details?q=${encodeURIComponent(title)}`,
  },
  {
    matches: ['vudu', 'fandango at home', 'fandango'],
    buildUrl: (title) => `https://www.vudu.com/content/movies/search?searchString=${encodeURIComponent(title)}`,
  },
  {
    matches: ['criterion channel', 'criterion'],
    buildUrl: (title) => `https://www.criterionchannel.com/search?q=${encodeURIComponent(title)}`,
  },
  {
    matches: ['mubi'],
    buildUrl: (title) => `https://mubi.com/search/films?query=${encodeURIComponent(title)}`,
  },
]

/**
 * Resolves a safe, accessible, title-specific destination for a given streaming provider.
 * Uses provider search destinations when supported; otherwise falls back to TMDB / JustWatch availability.
 *
 * @param {Object} provider - Provider object from TMDB API (containing provider_name, provider_id, etc.)
 * @param {string} title - Title of the movie or TV series
 * @param {string} mediaType - 'movie' or 'tv'
 * @param {string} fallbackLink - The title-specific availability URL provided by TMDB/JustWatch
 * @returns {string} - Verified or safe fallback external URL
 */
export function getProviderWatchUrl(provider, title, mediaType = 'movie', fallbackLink = '') {
  const name = (provider?.provider_name || '').trim().toLowerCase()
  const cleanTitle = (title || '').trim()

  if (!cleanTitle) {
    return fallbackLink || 'https://www.justwatch.com'
  }

  for (const entry of KNOWN_PROVIDER_URL_BUILDERS) {
    if (entry.matches.some((m) => name.includes(m))) {
      return entry.buildUrl(cleanTitle, mediaType)
    }
  }

  // Safe fallback to the verified title availability link provided by TMDB/JustWatch
  if (fallbackLink) {
    return fallbackLink
  }

  return `https://www.justwatch.com/search?q=${encodeURIComponent(cleanTitle)}`
}

/**
 * Maps TMDB provider category keys to clean, user-friendly labels.
 */
export const PROVIDER_CATEGORIES = [
  { key: 'flatrate', label: 'Stream' },
  { key: 'free', label: 'Free' },
  { key: 'ads', label: 'Free with Ads' },
  { key: 'rent', label: 'Rent' },
  { key: 'buy', label: 'Buy' },
]
