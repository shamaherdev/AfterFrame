// Dynamic Category & Discovery Backdrop Image Service
// Provides contextually relevant TMDB movie backdrops for Genre Discovery and Cinema Passport.
// Features in-memory and sessionStorage caching (TTL: 1 hour), in-flight request deduplication,
// shared-query optimization, and graceful multi-tier fallbacks.

import { tmdbService } from '../services/tmdb.js'
import { getBackdropUrl } from './tmdbImages.js'

export const BACKDROP_CACHE_PREFIX = 'afterframe_bg_'
export const CACHE_TTL_MS = 60 * 60 * 1000 // 1 hour TTL: keeps images stable across renders and navigation

// In-memory cache for ultra-fast component re-render lookups
const memoryCache = new Map()

// Active in-flight requests to prevent duplicate concurrent network queries
const inFlightRequests = new Map()

/**
 * Executes async worker tasks with a bounded concurrency limit.
 */
async function runWithConcurrency(items, limit, worker) {
  const results = new Array(items.length)
  let index = 0
  const workers = Math.min(limit, items.length)

  async function run() {
    while (index < items.length) {
      const i = index++
      results[i] = await worker(items[i], i)
    }
  }

  await Promise.all(Array.from({ length: workers }, () => run()))
  return results
}

/**
 * Retrieve cached backdrop record from memory or sessionStorage if not expired.
 * @param {string} key Cache key (e.g. 'genre_28', 'territory_japan')
 * @returns {string|null} Resolved backdrop URL or null if missing/expired
 */
export function getCachedBackdrop(key) {
  // 1. Check in-memory cache
  if (memoryCache.has(key)) {
    const entry = memoryCache.get(key)
    if (Date.now() - entry.timestamp < CACHE_TTL_MS) {
      return entry.url
    }
    memoryCache.delete(key)
  }

  // 2. Check browser sessionStorage
  if (typeof window !== 'undefined' && window.sessionStorage) {
    try {
      const raw = window.sessionStorage.getItem(BACKDROP_CACHE_PREFIX + key)
      if (raw) {
        const entry = JSON.parse(raw)
        if (Date.now() - entry.timestamp < CACHE_TTL_MS) {
          memoryCache.set(key, entry)
          return entry.url
        }
        window.sessionStorage.removeItem(BACKDROP_CACHE_PREFIX + key)
      }
    } catch {
      // Gracefully ignore storage quota / accessibility issues
    }
  }

  return null
}

/**
 * Store backdrop in memory and sessionStorage.
 * @param {string} key
 * @param {string} url
 * @param {object} meta
 */
export function setCachedBackdrop(key, url, meta = {}) {
  if (!url) return
  const record = {
    url,
    timestamp: Date.now(),
    ...meta,
  }
  memoryCache.set(key, record)
  if (typeof window !== 'undefined' && window.sessionStorage) {
    try {
      window.sessionStorage.setItem(BACKDROP_CACHE_PREFIX + key, JSON.stringify(record))
    } catch {
      // Gracefully ignore storage quota / accessibility issues
    }
  }
}

/**
 * Clears the backdrop cache (useful for explicit refresh or test resets).
 */
export function clearBackdropCache() {
  memoryCache.clear()
  if (typeof window !== 'undefined' && window.sessionStorage) {
    try {
      const keysToRemove = []
      for (let i = 0; i < window.sessionStorage.length; i++) {
        const k = window.sessionStorage.key(i)
        if (k && k.startsWith(BACKDROP_CACHE_PREFIX)) {
          keysToRemove.push(k)
        }
      }
      keysToRemove.forEach((k) => window.sessionStorage.removeItem(k))
    } catch {
      // Ignore
    }
  }
}

/**
 * Fetches dynamic, contextually relevant backdrops for all TMDB genres.
 * Optimizes network traffic by first inspecting a single shared popular pool (20 movies).
 * Guarantees that Animation (16) and Family (10751) receive distinct, non-overlapping movies.
 *
 * @param {Array<{id: number, name: string}>} genres List of TMDB genre objects
 * @param {object} fallbackMap Hardcoded fallback map (keyed by genre name or ID)
 * @returns {Promise<Record<number, string>>} Map of genreId -> backdropUrl
 */
export async function fetchDynamicGenreBackdrops(genres = [], fallbackMap = {}) {
  if (!Array.isArray(genres) || genres.length === 0) return {}

  const dedupeKey = 'all_genre_backdrops'
  if (inFlightRequests.has(dedupeKey)) {
    return inFlightRequests.get(dedupeKey)
  }

  const promise = (async () => {
    const results = {}
    const missingGenres = []
    const usedBackdrops = new Set()

    // 1. Gather all already-cached genre backdrops
    for (const g of genres) {
      const cacheKey = `genre_${g.id}`
      const cachedUrl = getCachedBackdrop(cacheKey)
      if (cachedUrl) {
        results[g.id] = cachedUrl
        usedBackdrops.add(cachedUrl)
      } else {
        missingGenres.push(g)
      }
    }

    if (missingGenres.length === 0) {
      return results
    }

    // 2. Fetch shared popular movies pool (single request serves multiple missing genres)
    let sharedPool = []
    try {
      const popularRes = await tmdbService.getPopular(1)
      if (Array.isArray(popularRes?.results)) {
        sharedPool = popularRes.results.filter((m) => m?.backdrop_path)
      }
    } catch (err) {
      console.warn('[dynamicBackdrops] Could not retrieve shared popular pool for genres:', err.message)
    }

    // 3. Match missing genres against shared popular pool
    const stillMissing = []
    for (const g of missingGenres) {
      const match = sharedPool.find(
        (m) =>
          Array.isArray(m.genre_ids) &&
          m.genre_ids.includes(g.id) &&
          !usedBackdrops.has(m.backdrop_path)
      )

      if (match) {
        usedBackdrops.add(match.backdrop_path)
        const url = getBackdropUrl(match.backdrop_path, 'w780')
        results[g.id] = url
        setCachedBackdrop(`genre_${g.id}`, url, { title: match.title, genreId: g.id })
      } else {
        stillMissing.push(g)
      }
    }

    // 4. Targeted queries for remaining genres (e.g. Western, War, Documentary, TV Movie)
    if (stillMissing.length > 0) {
      await runWithConcurrency(stillMissing, 3, async (g) => {
        try {
          const discRes = await tmdbService.discoverMovies({
            genreId: g.id,
            sortBy: 'popularity.desc',
          })

          const match = discRes?.results?.find(
            (m) => m?.backdrop_path && !usedBackdrops.has(m.backdrop_path)
          )

          if (match) {
            usedBackdrops.add(match.backdrop_path)
            const url = getBackdropUrl(match.backdrop_path, 'w780')
            results[g.id] = url
            setCachedBackdrop(`genre_${g.id}`, url, { title: match.title, genreId: g.id })
          } else {
            const fb = fallbackMap[g.name] || fallbackMap[g.id]
            if (fb) results[g.id] = fb
          }
        } catch (err) {
          console.warn(`[dynamicBackdrops] Genre discovery failed for ${g.name}:`, err.message)
          const fb = fallbackMap[g.name] || fallbackMap[g.id]
          if (fb) results[g.id] = fb
        }
      })
    }

    return results
  })()

  inFlightRequests.set(dedupeKey, promise)
  try {
    return await promise
  } finally {
    inFlightRequests.delete(dedupeKey)
  }
}

/**
 * Curated acclaimed titles for cinema traditions where original language alone is not
 * fully specific (e.g. UK cinema and US independent cinema, which both share English 'en').
 */
const CURATED_TERRITORY_FILMS = {
  uk: 530915, // 1917 (Sam Mendes)
  'us-indie': 680, // Pulp Fiction (Quentin Tarantino)
}

/**
 * Fetches dynamic, contextually relevant backdrops for Cinema Passport territories.
 * Uses TMDB original language discover queries for distinct-language traditions,
 * and verified curated classics for traditions sharing English.
 *
 * @param {Array<object>} territories List of territory descriptors from CinemaPassportView
 * @param {object} fallbackMap Hardcoded fallback backdrops
 * @returns {Promise<Record<string, string>>} Map of territoryId -> backdropUrl
 */
export async function fetchDynamicTerritoryBackdrops(territories = [], fallbackMap = {}) {
  if (!Array.isArray(territories) || territories.length === 0) return {}

  const dedupeKey = 'passport_territories_backdrops'
  if (inFlightRequests.has(dedupeKey)) {
    return inFlightRequests.get(dedupeKey)
  }

  const promise = (async () => {
    const results = {}
    const missing = []
    const usedBackdrops = new Set()

    for (const t of territories) {
      const cacheKey = `territory_${t.id}`
      const cachedUrl = getCachedBackdrop(cacheKey)
      if (cachedUrl) {
        results[t.id] = cachedUrl
        usedBackdrops.add(cachedUrl)
      } else {
        missing.push(t)
      }
    }

    if (missing.length === 0) return results

    await runWithConcurrency(missing, 3, async (t) => {
      const cacheKey = `territory_${t.id}`
      try {
        // If curated representative film exists (for UK and US Indie where language is English)
        if (CURATED_TERRITORY_FILMS[t.id]) {
          const movie = await tmdbService.getMovieDetails(CURATED_TERRITORY_FILMS[t.id])
          if (movie?.backdrop_path) {
            const url = getBackdropUrl(movie.backdrop_path, 'w780')
            results[t.id] = url
            setCachedBackdrop(cacheKey, url, { title: movie.title, territoryId: t.id })
            return
          }
        }

        // Otherwise discover by original language with popularity / rating criteria
        const disc = await tmdbService.discoverMovies({
          originalLanguage: t.languageCode,
          sortBy: 'popularity.desc',
        })

        const match = disc?.results?.find(
          (m) => m?.backdrop_path && !usedBackdrops.has(m.backdrop_path)
        )

        if (match) {
          usedBackdrops.add(match.backdrop_path)
          const url = getBackdropUrl(match.backdrop_path, 'w780')
          results[t.id] = url
          setCachedBackdrop(cacheKey, url, { title: match.title, territoryId: t.id })
        } else {
          const fb = fallbackMap[t.id]
          if (fb) results[t.id] = fb
        }
      } catch (err) {
        console.warn(`[dynamicBackdrops] Territory backdrop fetch failed for ${t.id}:`, err.message)
        const fb = fallbackMap[t.id]
        if (fb) results[t.id] = fb
      }
    })

    return results
  })()

  inFlightRequests.set(dedupeKey, promise)
  try {
    return await promise
  } finally {
    inFlightRequests.delete(dedupeKey)
  }
}

/**
 * Fetches dynamic backdrops for Cinema Passport decades.
 * Strictly verifies that the selected film's release date falls within the card's date range.
 *
 * @param {Array<object>} decades List of decade descriptors from CinemaPassportView
 * @param {object} fallbackMap
 * @returns {Promise<Record<string, string>>} Map of decadeId -> backdropUrl
 */
export async function fetchDynamicDecadeBackdrops(decades = [], fallbackMap = {}) {
  if (!Array.isArray(decades) || decades.length === 0) return {}

  const dedupeKey = 'passport_decades_backdrops'
  if (inFlightRequests.has(dedupeKey)) {
    return inFlightRequests.get(dedupeKey)
  }

  const promise = (async () => {
    const results = {}
    const missing = []
    const usedBackdrops = new Set()

    for (const d of decades) {
      const cacheKey = `decade_${d.id}`
      const cachedUrl = getCachedBackdrop(cacheKey)
      if (cachedUrl) {
        results[d.id] = cachedUrl
        usedBackdrops.add(cachedUrl)
      } else {
        missing.push(d)
      }
    }

    if (missing.length === 0) return results

    // Date boundaries definition
    const DECADE_BOUNDS = {
      '2020-2023': { gte: '2020-01-01', lte: '2024-12-31', isLatest: true },
      '2010s': { gte: '2010-01-01', lte: '2019-12-31' },
      '2000s': { gte: '2000-01-01', lte: '2009-12-31' },
      '1990s': { gte: '1990-01-01', lte: '1999-12-31' },
      '1980s': { gte: '1980-01-01', lte: '1989-12-31' },
      'pre-1980': { lte: '1979-12-31' },
    }

    await runWithConcurrency(missing, 3, async (d) => {
      const bounds = DECADE_BOUNDS[d.id] || {}
      const cacheKey = `decade_${d.id}`
      try {
        const disc = await tmdbService.discoverMovies({
          yearGte: bounds.gte,
          yearLte: bounds.lte,
          releaseCategory: bounds.isLatest ? 'latest' : undefined,
          sortBy: 'vote_average.desc',
        })

        const match = disc?.results?.find((m) => {
          if (!m?.backdrop_path || usedBackdrops.has(m.backdrop_path)) return false
          const rd = m.release_date || ''
          if (bounds.gte && rd < bounds.gte) return false
          if (bounds.lte && rd > bounds.lte) return false
          return true
        })

        if (match) {
          usedBackdrops.add(match.backdrop_path)
          const url = getBackdropUrl(match.backdrop_path, 'w780')
          results[d.id] = url
          setCachedBackdrop(cacheKey, url, {
            title: match.title,
            release_date: match.release_date,
            decadeId: d.id,
          })
        } else {
          const fb = fallbackMap[d.id]
          if (fb) results[d.id] = fb
        }
      } catch (err) {
        console.warn(`[dynamicBackdrops] Decade fetch failed for ${d.id}:`, err.message)
        const fb = fallbackMap[d.id]
        if (fb) results[d.id] = fb
      }
    })

    return results
  })()

  inFlightRequests.set(dedupeKey, promise)
  try {
    return await promise
  } finally {
    inFlightRequests.delete(dedupeKey)
  }
}

/**
 * Fetches dynamic backdrops for Cinema Passport movements & core genres.
 * Reuses existing genre cache entries when available.
 *
 * @param {Array<object>} genres
 * @param {object} fallbackMap
 * @returns {Promise<Record<number, string>>} Map of genreId -> backdropUrl
 */
export async function fetchDynamicMovementBackdrops(genres = [], fallbackMap = {}) {
  if (!Array.isArray(genres) || genres.length === 0) return {}

  const dedupeKey = 'passport_movements_backdrops'
  if (inFlightRequests.has(dedupeKey)) {
    return inFlightRequests.get(dedupeKey)
  }

  const promise = (async () => {
    const results = {}
    const missing = []

    for (const g of genres) {
      // Check movement cache or standard genre cache
      const cachedUrl = getCachedBackdrop(`movement_${g.id}`) || getCachedBackdrop(`genre_${g.id}`)
      if (cachedUrl) {
        results[g.id] = cachedUrl
      } else {
        missing.push(g)
      }
    }

    if (missing.length === 0) return results

    await runWithConcurrency(missing, 3, async (g) => {
      try {
        const disc = await tmdbService.discoverMovies({
          genreId: g.id,
          sortBy: 'popularity.desc',
        })

        const match = disc?.results?.find((m) => m?.backdrop_path)
        if (match) {
          const url = getBackdropUrl(match.backdrop_path, 'w780')
          results[g.id] = url
          setCachedBackdrop(`movement_${g.id}`, url, { title: match.title, genreId: g.id })
        } else {
          const fb = fallbackMap[g.id]
          if (fb) results[g.id] = fb
        }
      } catch (err) {
        console.warn(`[dynamicBackdrops] Movement fetch failed for ${g.id}:`, err.message)
        const fb = fallbackMap[g.id]
        if (fb) results[g.id] = fb
      }
    })

    return results
  })()

  inFlightRequests.set(dedupeKey, promise)
  try {
    return await promise
  } finally {
    inFlightRequests.delete(dedupeKey)
  }
}

/**
 * Fetches dynamic, contextually relevant backdrops for TMDB TV genres.
 * Caches in memory and sessionStorage using prefix 'tv_genre_'.
 *
 * @param {Array<{id: number, name: string}>} genres List of TMDB TV genre objects
 * @param {object} fallbackMap Fallback map keyed by name or ID
 * @returns {Promise<Record<number, string>>}
 */
export async function fetchDynamicTVGenreBackdrops(genres = [], fallbackMap = {}) {
  if (!Array.isArray(genres) || genres.length === 0) return {}

  const dedupeKey = 'all_tv_genre_backdrops'
  if (inFlightRequests.has(dedupeKey)) {
    return inFlightRequests.get(dedupeKey)
  }

  const promise = (async () => {
    const results = {}
    const missingGenres = []
    const usedBackdrops = new Set()

    for (const g of genres) {
      const cacheKey = `tv_genre_${g.id}`
      const cachedUrl = getCachedBackdrop(cacheKey)
      if (cachedUrl) {
        results[g.id] = cachedUrl
        usedBackdrops.add(cachedUrl)
      } else {
        missingGenres.push(g)
      }
    }

    if (missingGenres.length === 0) return results

    let sharedPool = []
    try {
      const popularRes = await tmdbService.getPopularTV(1)
      if (Array.isArray(popularRes?.results)) {
        sharedPool = popularRes.results.filter((s) => s?.backdrop_path)
      }
    } catch (err) {
      console.warn('[dynamicBackdrops] Could not retrieve shared popular pool for TV genres:', err.message)
    }

    const stillMissing = []
    for (const g of missingGenres) {
      const match = sharedPool.find(
        (s) =>
          Array.isArray(s.genre_ids) &&
          s.genre_ids.includes(g.id) &&
          !usedBackdrops.has(s.backdrop_path)
      )

      if (match) {
        usedBackdrops.add(match.backdrop_path)
        const url = getBackdropUrl(match.backdrop_path, 'w780')
        results[g.id] = url
        setCachedBackdrop(`tv_genre_${g.id}`, url, { title: match.name, genreId: g.id })
      } else {
        stillMissing.push(g)
      }
    }

    if (stillMissing.length > 0) {
      await runWithConcurrency(stillMissing, 3, async (g) => {
        try {
          const discRes = await tmdbService.discoverTV({
            genreId: g.id,
            sortBy: 'popularity.desc',
          })

          const match = discRes?.results?.find(
            (s) => s?.backdrop_path && !usedBackdrops.has(s.backdrop_path)
          )

          if (match) {
            usedBackdrops.add(match.backdrop_path)
            const url = getBackdropUrl(match.backdrop_path, 'w780')
            results[g.id] = url
            setCachedBackdrop(`tv_genre_${g.id}`, url, { title: match.name, genreId: g.id })
          } else {
            const fb = fallbackMap[g.name] || fallbackMap[g.id]
            if (fb) results[g.id] = fb
          }
        } catch (err) {
          console.warn(`[dynamicBackdrops] TV Genre discovery failed for ${g.name}:`, err.message)
          const fb = fallbackMap[g.name] || fallbackMap[g.id]
          if (fb) results[g.id] = fb
        }
      })
    }

    return results
  })()

  inFlightRequests.set(dedupeKey, promise)
  try {
    return await promise
  } finally {
    inFlightRequests.delete(dedupeKey)
  }
}

/**
 * Fetches dynamic backdrops for Cinema Passport territories in TV Series mode.
 */
export async function fetchDynamicTVTerritoryBackdrops(territories = [], fallbackMap = {}) {
  if (!Array.isArray(territories) || territories.length === 0) return {}

  const dedupeKey = 'passport_tv_territories_backdrops'
  if (inFlightRequests.has(dedupeKey)) {
    return inFlightRequests.get(dedupeKey)
  }

  const CURATED_TV_TERRITORIES = {
    uk: 60574, // Peaky Blinders
    'us-indie': 1396, // Breaking Bad
    france: 85720, // Lupin
    japan: 85937, // Demon Slayer
    'south-korea': 93405, // Squid Game
    india: 80752, // Sacred Games
    italy: 84958, // Gomorrah / My Brilliant Friend
    'spain-latam': 71446, // Money Heist
    germany: 70523, // Dark
    'hong-kong-china': 92685, // The Untamed
  }

  const promise = (async () => {
    const results = {}
    const missing = []
    const usedBackdrops = new Set()

    for (const t of territories) {
      const cacheKey = `tv_territory_${t.id}`
      const cachedUrl = getCachedBackdrop(cacheKey)
      if (cachedUrl) {
        results[t.id] = cachedUrl
        usedBackdrops.add(cachedUrl)
      } else {
        missing.push(t)
      }
    }

    if (missing.length === 0) return results

    await runWithConcurrency(missing, 3, async (t) => {
      const cacheKey = `tv_territory_${t.id}`
      try {
        if (CURATED_TV_TERRITORIES[t.id]) {
          const series = await tmdbService.getTVDetails(CURATED_TV_TERRITORIES[t.id])
          if (series?.backdrop_path) {
            const url = getBackdropUrl(series.backdrop_path, 'w780')
            results[t.id] = url
            setCachedBackdrop(cacheKey, url, { title: series.name, territoryId: t.id })
            return
          }
        }

        const disc = await tmdbService.discoverTV({
          originalLanguage: t.languageCode,
          sortBy: 'popularity.desc',
        })

        const match = disc?.results?.find(
          (s) => s?.backdrop_path && !usedBackdrops.has(s.backdrop_path)
        )

        if (match) {
          usedBackdrops.add(match.backdrop_path)
          const url = getBackdropUrl(match.backdrop_path, 'w780')
          results[t.id] = url
          setCachedBackdrop(cacheKey, url, { title: match.name, territoryId: t.id })
        } else {
          const fb = fallbackMap[t.id]
          if (fb) results[t.id] = fb
        }
      } catch (err) {
        console.warn(`[dynamicBackdrops] TV Territory backdrop failed for ${t.id}:`, err.message)
        const fb = fallbackMap[t.id]
        if (fb) results[t.id] = fb
      }
    })

    return results
  })()

  inFlightRequests.set(dedupeKey, promise)
  try {
    return await promise
  } finally {
    inFlightRequests.delete(dedupeKey)
  }
}

