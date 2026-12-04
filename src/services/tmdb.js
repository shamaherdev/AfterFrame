// Centralized TMDB Client Service
// Dispatches requests through the proxy (/api/tmdb).
// Does NOT use fabricated movie records or hardcoded fallback trailers.

// In-memory cache for resolved data (TTL: 10 minutes)
const responseCache = new Map()
// Active in-flight requests to deduplicate concurrent identical calls
const inFlightRequests = new Map()
const SESSION_CACHE_PREFIX = 'afterframe_tmdb_cache_'
const CACHE_TTL_MS = 600000 // 10 minutes

import { getTodayIST } from '../utils/date.js'
import { DEFAULT_WATCH_REGION } from '../utils/tmdbImages.js'

function buildCacheKey(endpoint, params = {}) {
  const cleanParams = {}
  for (const [k, v] of Object.entries(params)) {
    if (v !== undefined && v !== null && v !== '') {
      cleanParams[k] = String(v)
    }
  }

  const queryParams = new URLSearchParams()
  queryParams.set('path', endpoint)
  for (const k of Object.keys(cleanParams).sort()) {
    queryParams.set(k, cleanParams[k])
  }

  return `${endpoint}?${queryParams.toString()}`
}

function getCachedData(endpoint, params = {}) {
  const cacheKey = buildCacheKey(endpoint, params)
  if (responseCache.has(cacheKey)) {
    const entry = responseCache.get(cacheKey)
    if (Date.now() - entry.timestamp < CACHE_TTL_MS) {
      return entry.data
    } else {
      responseCache.delete(cacheKey)
    }
  }

  // Fallback to sessionStorage for instant frame-0 hydration on repeat visits
  if (typeof window !== 'undefined' && window.sessionStorage) {
    try {
      const stored = sessionStorage.getItem(SESSION_CACHE_PREFIX + cacheKey)
      if (stored) {
        const parsed = JSON.parse(stored)
        if (Date.now() - parsed.timestamp < CACHE_TTL_MS) {
          responseCache.set(cacheKey, parsed)
          return parsed.data
        } else {
          sessionStorage.removeItem(SESSION_CACHE_PREFIX + cacheKey)
        }
      }
    } catch {
      // Storage unavailable or quota reached
    }
  }

  return null
}

function attachSignal(promise, signal) {
  if (!signal) return promise
  if (signal.aborted) {
    const err = new Error('The user aborted a request.')
    err.name = 'AbortError'
    return Promise.reject(err)
  }

  return new Promise((resolve, reject) => {
    const onAbort = () => {
      signal.removeEventListener('abort', onAbort)
      const err = new Error('The user aborted a request.')
      err.name = 'AbortError'
      reject(err)
    }

    signal.addEventListener('abort', onAbort)

    promise.then(
      (value) => {
        signal.removeEventListener('abort', onAbort)
        resolve(value)
      },
      (error) => {
        signal.removeEventListener('abort', onAbort)
        reject(error)
      }
    )
  })
}

/**
 * Dispatches request through the proxy to /api/tmdb.
 */
async function fetchViaProxy(endpoint, params = {}, signal = null) {
  const cleanParams = {}
  for (const [k, v] of Object.entries(params)) {
    if (v !== undefined && v !== null && v !== '') {
      cleanParams[k] = String(v)
    }
  }

  const queryParams = new URLSearchParams()
  queryParams.set('path', endpoint)
  for (const k of Object.keys(cleanParams).sort()) {
    queryParams.set(k, cleanParams[k])
  }

  const cacheKey = `${endpoint}?${queryParams.toString()}`
  const isSearch = endpoint.startsWith('/search/')

  // 1. Return from in-memory or sessionStorage data cache if fresh and not search
  if (!isSearch) {
    const cachedData = getCachedData(endpoint, cleanParams)
    if (cachedData) {
      return attachSignal(Promise.resolve(cachedData), signal)
    }
  }

  // 2. Return active in-flight request if already in progress
  if (!isSearch && inFlightRequests.has(cacheKey)) {
    return attachSignal(inFlightRequests.get(cacheKey), signal)
  }

  // 3. Initiate new fetch
  const fetchPromise = (async () => {
    try {
      const fetchSignal = isSearch ? signal : null
      const baseUrl = typeof window !== 'undefined' ? '' : 'http://localhost:5173'
      const response = await fetch(`${baseUrl}/api/tmdb?${queryParams.toString()}`, { signal: fetchSignal })
      const data = await response.json().catch(() => ({}))

      if (!response.ok) {
        const errorMessage = data.error || `TMDB API request failed with status ${response.status}`
        const error = new Error(errorMessage)
        error.status = response.status
        error.userMessage = errorMessage
        error.details = data
        throw error
      }

      // Store in data cache on success
      if (!isSearch) {
        const cacheEntry = {
          data,
          timestamp: Date.now(),
        }
        responseCache.set(cacheKey, cacheEntry)
        if (typeof window !== 'undefined' && window.sessionStorage) {
          try {
            sessionStorage.setItem(SESSION_CACHE_PREFIX + cacheKey, JSON.stringify(cacheEntry))
          } catch {
            // Storage quota full or unavailable; memory cache remains active
          }
        }
      }

      return data
    } finally {
      inFlightRequests.delete(cacheKey)
    }
  })()

  if (!isSearch) {
    inFlightRequests.set(cacheKey, fetchPromise)
  }

  return attachSignal(fetchPromise, signal)
}

export const tmdbService = {
  async getTrending(timeWindow = 'week', page = 1, signal = null) {
    return fetchViaProxy(`/trending/movie/${timeWindow}`, { page }, signal)
  },

  async getPopular(page = 1, signal = null) {
    return fetchViaProxy('/movie/popular', { page }, signal)
  },

  async getNowPlaying(page = 1, signal = null) {
    return fetchViaProxy('/movie/now_playing', { page }, signal)
  },

  async getUpcoming(page = 1, signal = null) {
    const today = getTodayIST()
    const res = await fetchViaProxy(
      '/discover/movie',
      {
        page,
        sort_by: 'popularity.desc',
        'primary_release_date.gte': today,
      },
      signal
    )

    if (res && Array.isArray(res.results)) {
      const cleanResults = res.results.filter((m) => {
        if (!m || !m.release_date) return false
        if (!/^\d{4}-\d{2}-\d{2}$/.test(m.release_date)) return false
        return m.release_date >= today
      })

      return {
        ...res,
        results: cleanResults,
      }
    }

    return res
  },

  getCachedUpcoming(page = 1) {
    const today = getTodayIST()
    const cached =
      getCachedData('/discover/movie', {
        page,
        sort_by: 'popularity.desc',
        'primary_release_date.gte': today,
      }) || getCachedData('/movie/upcoming', { page })

    if (cached && Array.isArray(cached.results)) {
      return {
        ...cached,
        results: cached.results.filter(
          (m) => m && m.release_date && /^\d{4}-\d{2}-\d{2}$/.test(m.release_date) && m.release_date >= today
        ),
      }
    }
    return null
  },

  async getUpcomingRadar({ period = 'all', genreId = null, page = 1, signal = null } = {}) {
    const today = getTodayIST()
    const params = {
      page,
      sort_by: 'primary_release_date.asc',
      'primary_release_date.gte': today,
      'release_date.gte': today,
      region: 'IN',
    }

    if (genreId) {
      params.with_genres = String(genreId)
    }

    let maxDateStr = null
    if (period === '14' || period === '30' || period === '90') {
      const days = parseInt(period, 10)
      const [y, m, d] = today.split('-').map(Number)
      const targetDate = new Date(Date.UTC(y, m - 1, d + days))
      maxDateStr = targetDate.toISOString().slice(0, 10)
      params['primary_release_date.lte'] = maxDateStr
      params['release_date.lte'] = maxDateStr
    }

    const res = await fetchViaProxy('/discover/movie', params, signal)

    if (res && Array.isArray(res.results)) {
      const cleanResults = res.results
        .filter((m) => {
          if (!m || !m.release_date) return false
          if (!/^\d{4}-\d{2}-\d{2}$/.test(m.release_date)) return false
          if (m.release_date < today) return false
          if (maxDateStr && m.release_date > maxDateStr) return false
          return true
        })
        .sort((a, b) => a.release_date.localeCompare(b.release_date))

      return {
        ...res,
        results: cleanResults,
      }
    }

    return res
  },

  async getTopRated(page = 1, signal = null) {
    return fetchViaProxy('/movie/top_rated', { page }, signal)
  },

  async getLatestReleases(page = 1, signal = null) {
    const today = getTodayIST()
    // One year ago, also anchored to IST
    const pastObj = new Date(Date.now() + 5.5 * 60 * 60 * 1000)
    pastObj.setUTCFullYear(pastObj.getUTCFullYear() - 1)
    const oneYearAgo = pastObj.toISOString().slice(0, 10)

    const res = await fetchViaProxy(
      '/discover/movie',
      {
        page,
        sort_by: 'primary_release_date.desc',
        'primary_release_date.gte': oneYearAgo,
        'primary_release_date.lte': today,
        'release_date.lte': today,
        region: 'IN',
        'vote_count.gte': 15,
      },
      signal
    )

    // Client-side guard: strictly exclude future-dated records and those without dates, sort descending
    if (res && Array.isArray(res.results)) {
      const cleanResults = res.results
        .filter((m) => {
          if (!m || !m.release_date) return false
          if (!/^\d{4}-\d{2}-\d{2}$/.test(m.release_date)) return false
          return m.release_date <= today && m.release_date >= oneYearAgo
        })
        .sort((a, b) => b.release_date.localeCompare(a.release_date))

      return {
        ...res,
        results: cleanResults,
      }
    }

    return res
  },

  getCachedLatestReleases(page = 1) {
    const today = getTodayIST()
    const pastObj = new Date(Date.now() + 5.5 * 60 * 60 * 1000)
    pastObj.setUTCFullYear(pastObj.getUTCFullYear() - 1)
    const oneYearAgo = pastObj.toISOString().slice(0, 10)

    const cached = getCachedData('/discover/movie', {
      page,
      sort_by: 'primary_release_date.desc',
      'primary_release_date.gte': oneYearAgo,
      'primary_release_date.lte': today,
      'release_date.lte': today,
      region: 'IN',
      'vote_count.gte': 15,
    })

    if (cached && Array.isArray(cached.results)) {
      return {
        ...cached,
        results: cached.results
          .filter(
            (m) =>
              m &&
              m.release_date &&
              /^\d{4}-\d{2}-\d{2}$/.test(m.release_date) &&
              m.release_date <= today &&
              m.release_date >= oneYearAgo
          )
          .sort((a, b) => b.release_date.localeCompare(a.release_date)),
      }
    }
    return null
  },

  async getCollection(collectionId, signal = null) {
    if (!collectionId) throw new Error('Collection ID is required')
    return fetchViaProxy(`/collection/${collectionId}`, {}, signal)
  },

  async getMovieDetails(movieId, signal = null) {
    if (!movieId) throw new Error('Movie ID is required')
    return fetchViaProxy(`/movie/${movieId}`, {}, signal)
  },

  getCachedMovieDetails(movieId) {
    if (!movieId) return null
    return getCachedData(`/movie/${movieId}`)
  },

  async getMovieVideos(movieId, signal = null) {
    if (!movieId) throw new Error('Movie ID is required')
    return fetchViaProxy(`/movie/${movieId}/videos`, {}, signal)
  },

  async getMovieCredits(movieId, signal = null) {
    if (!movieId) throw new Error('Movie ID is required')
    return fetchViaProxy(`/movie/${movieId}/credits`, {}, signal)
  },

  getCachedMovieCredits(movieId) {
    if (!movieId) return null
    return getCachedData(`/movie/${movieId}/credits`)
  },

  async getMovieImages(movieId, signal = null) {
    if (!movieId) throw new Error('Movie ID is required')
    return fetchViaProxy(`/movie/${movieId}/images`, { include_image_language: 'en,null' }, signal)
  },

  getCachedMovieImages(movieId) {
    if (!movieId) return null
    return getCachedData(`/movie/${movieId}/images`, { include_image_language: 'en,null' }) || getCachedData(`/movie/${movieId}/images`)
  },

  async getMovieWatchProviders(movieId, signal = null) {
    if (!movieId) throw new Error('Movie ID is required')
    return fetchViaProxy(`/movie/${movieId}/watch/providers`, {}, signal)
  },

  getCachedMovieWatchProviders(movieId, region = null) {
    if (!movieId) return null
    const data = getCachedData(`/movie/${movieId}/watch/providers`)
    if (!data) return null
    if (region && data.results) {
      return data.results[region] || data.results[DEFAULT_WATCH_REGION] || null
    }
    return data
  },

  async getSimilarMovies(movieId, page = 1, signal = null) {
    if (!movieId) throw new Error('Movie ID is required')
    return fetchViaProxy(`/movie/${movieId}/similar`, { page }, signal)
  },

  getCachedSimilarMovies(movieId, page = 1) {
    if (!movieId) return null
    return getCachedData(`/movie/${movieId}/similar`, { page })
  },

  async getMovieRecommendations(movieId, page = 1, signal = null) {
    if (!movieId) throw new Error('Movie ID is required')
    return fetchViaProxy(`/movie/${movieId}/recommendations`, { page }, signal)
  },

  async searchMovies(query, page = 1, signal = null) {
    const cleanQuery = (query || '').trim()
    if (!cleanQuery) {
      return { results: [], page: 1, total_pages: 0, total_results: 0 }
    }
    return fetchViaProxy('/search/movie', { query: cleanQuery, page }, signal)
  },

  async getGenres(signal = null) {
    return fetchViaProxy('/genre/movie/list', {}, signal)
  },

  async discoverMovies(
    {
      genreId,
      withoutGenres,
      originalLanguage,
      withOriginCountry,
      withPeople,
      withCrew,
      sortBy = 'popularity.desc',
      releaseCategory,
      year,
      yearGte,
      yearLte,
      minRating,
      page = 1,
    } = {},
    signal = null
  ) {
    const today = getTodayIST()
    const IST_OFFSET_MS = 5.5 * 60 * 60 * 1000
    const tomorrowObj = new Date(Date.now() + IST_OFFSET_MS + 24 * 60 * 60 * 1000)
    const tomorrow = tomorrowObj.toISOString().slice(0, 10)

    const isLatest = sortBy === 'primary_release_date.desc' || releaseCategory === 'latest'
    const isUpcoming = sortBy === 'upcoming' || releaseCategory === 'upcoming'

    const params = {
      page,
      sort_by: isUpcoming ? 'primary_release_date.asc' : sortBy,
    }

    if (isLatest) {
      params['primary_release_date.lte'] = yearLte ? (yearLte < today ? yearLte : today) : today
      params['release_date.lte'] = yearLte ? (yearLte < today ? yearLte : today) : today
    } else if (isUpcoming) {
      params['primary_release_date.gte'] = yearGte ? (yearGte > tomorrow ? yearGte : tomorrow) : tomorrow
      params['release_date.gte'] = yearGte ? (yearGte > tomorrow ? yearGte : tomorrow) : tomorrow
    }

    if (genreId) {
      params.with_genres = genreId
    }

    if (withoutGenres) {
      params.without_genres = withoutGenres
    }

    if (originalLanguage) {
      params.with_original_language = originalLanguage
    }

    if (withOriginCountry) {
      params.with_origin_country = withOriginCountry
    }

    if (withPeople) {
      params.with_people = String(withPeople)
    }

    if (withCrew) {
      params.with_crew = withCrew
    }

    if (year) {
      params.primary_release_year = year
    }

    if (yearGte && !isUpcoming) {
      params['primary_release_date.gte'] = yearGte
    }

    if (yearLte && !isLatest) {
      params['primary_release_date.lte'] = yearLte
    }

    if (minRating && Number(minRating) > 0) {
      params['vote_average.gte'] = Number(minRating)
      // When filtering by rating, require minimum 50 votes to filter out 1-vote 10/10 noise
      params['vote_count.gte'] = 50
    } else if (sortBy === 'vote_average.desc') {
      params['vote_count.gte'] = 200
    }

    const res = await fetchViaProxy('/discover/movie', params, signal)

    // Strict client-side date boundary enforcement
    if (res && Array.isArray(res.results)) {
      let cleanResults = res.results

      if (isLatest) {
        cleanResults = cleanResults
          .filter((m) => {
            if (!m || !m.release_date) return false
            if (!/^\d{4}-\d{2}-\d{2}$/.test(m.release_date)) return false
            return m.release_date <= today
          })
          .sort((a, b) => (b.release_date || '').localeCompare(a.release_date || ''))
      } else if (isUpcoming) {
        cleanResults = cleanResults
          .filter((m) => {
            if (!m || !m.release_date) return false
            if (!/^\d{4}-\d{2}-\d{2}$/.test(m.release_date)) return false
            return m.release_date > today
          })
          .sort((a, b) => (a.release_date || '').localeCompare(b.release_date || ''))
      }

      return {
        ...res,
        results: cleanResults,
      }
    }

    return res
  },

  async getCategoryMovies(categoryId, page = 1, signal = null) {
    switch (categoryId) {
      case 'trending':
        return fetchViaProxy('/trending/movie/week', { page }, signal)
      case 'latest':
      case 'latest-releases':
        return this.getLatestReleases(page, signal)
      case 'popular':
        return fetchViaProxy('/movie/popular', { page }, signal)
      case 'now-playing':
      case 'now_playing':
        return fetchViaProxy('/movie/now_playing', { page }, signal)
      case 'upcoming':
        return this.getUpcoming(page, signal)
      case 'top-rated':
      case 'top_rated':
        return fetchViaProxy('/movie/top_rated', { page }, signal)
      default:
        throw new Error(`Invalid category identifier: "${categoryId}".`)
    }
  },

  // ==========================================
  // TV Series API Endpoints
  // ==========================================
  async getTrendingTV(timeWindow = 'week', page = 1, signal = null) {
    return fetchViaProxy(`/trending/tv/${timeWindow}`, { page }, signal)
  },

  async getPopularTV(page = 1, signal = null) {
    return fetchViaProxy('/tv/popular', { page }, signal)
  },

  async getAiringTodayTV(page = 1, signal = null) {
    const today = getTodayIST()
    const pastObj = new Date(Date.now() + 5.5 * 60 * 60 * 1000)
    pastObj.setUTCFullYear(pastObj.getUTCFullYear() - 2)
    const minDate = pastObj.toISOString().slice(0, 10)

    const res = await fetchViaProxy(
      '/discover/tv',
      {
        page,
        'air_date.gte': today,
        'air_date.lte': today,
        'first_air_date.gte': minDate,
        without_genres: '10763,10767',
        sort_by: 'popularity.desc',
      },
      signal
    )

    if (res && Array.isArray(res.results)) {
      return {
        ...res,
        results: res.results.filter(
          (s) => s && s.first_air_date && s.first_air_date >= minDate
        ),
      }
    }
    return res
  },

  getCachedAiringTodayTV(page = 1) {
    const today = getTodayIST()
    const pastObj = new Date(Date.now() + 5.5 * 60 * 60 * 1000)
    pastObj.setUTCFullYear(pastObj.getUTCFullYear() - 2)
    const minDate = pastObj.toISOString().slice(0, 10)

    const cached = getCachedData('/discover/tv', {
      page,
      'air_date.gte': today,
      'air_date.lte': today,
      'first_air_date.gte': minDate,
      without_genres: '10763,10767',
      sort_by: 'popularity.desc',
    })

    if (cached && Array.isArray(cached.results)) {
      const filtered = cached.results.filter(
        (s) => s && s.first_air_date && s.first_air_date >= minDate
      )
      if (filtered.length > 0) {
        return {
          ...cached,
          results: filtered,
        }
      }
    }
    return null
  },

  async getOnTheAirTV(page = 1, signal = null) {
    const today = getTodayIST()
    const futureObj = new Date(Date.now() + 5.5 * 60 * 60 * 1000)
    futureObj.setUTCDate(futureObj.getUTCDate() + 7)
    const nextWeek = futureObj.toISOString().slice(0, 10)

    const pastObj = new Date(Date.now() + 5.5 * 60 * 60 * 1000)
    pastObj.setUTCFullYear(pastObj.getUTCFullYear() - 2)
    const minDate = pastObj.toISOString().slice(0, 10)

    const res = await fetchViaProxy(
      '/discover/tv',
      {
        page,
        'air_date.gte': today,
        'air_date.lte': nextWeek,
        'first_air_date.gte': minDate,
        without_genres: '10763,10767',
        sort_by: 'popularity.desc',
      },
      signal
    )

    if (res && Array.isArray(res.results)) {
      return {
        ...res,
        results: res.results.filter(
          (s) => s && s.first_air_date && s.first_air_date >= minDate
        ),
      }
    }
    return res
  },

  getCachedOnTheAirTV(page = 1) {
    const today = getTodayIST()
    const futureObj = new Date(Date.now() + 5.5 * 60 * 60 * 1000)
    futureObj.setUTCDate(futureObj.getUTCDate() + 7)
    const nextWeek = futureObj.toISOString().slice(0, 10)

    const pastObj = new Date(Date.now() + 5.5 * 60 * 60 * 1000)
    pastObj.setUTCFullYear(pastObj.getUTCFullYear() - 2)
    const minDate = pastObj.toISOString().slice(0, 10)

    const cached = getCachedData('/discover/tv', {
      page,
      'air_date.gte': today,
      'air_date.lte': nextWeek,
      'first_air_date.gte': minDate,
      without_genres: '10763,10767',
      sort_by: 'popularity.desc',
    })

    if (cached && Array.isArray(cached.results)) {
      const filtered = cached.results.filter(
        (s) => s && s.first_air_date && s.first_air_date >= minDate
      )
      if (filtered.length > 0) {
        return {
          ...cached,
          results: filtered,
        }
      }
    }
    return null
  },

  async getTopRatedTV(page = 1, signal = null) {
    return fetchViaProxy('/tv/top_rated', { page }, signal)
  },

  async getTVDetails(tvId, signal = null) {
    if (!tvId) throw new Error('TV ID is required')
    return fetchViaProxy(`/tv/${tvId}`, {}, signal)
  },

  getCachedTVDetails(tvId) {
    if (!tvId) return null
    return getCachedData(`/tv/${tvId}`)
  },

  async getTVSeason(tvId, seasonNumber = 1, signal = null) {
    if (!tvId) throw new Error('TV ID is required')
    return fetchViaProxy(`/tv/${tvId}/season/${seasonNumber}`, {}, signal)
  },

  getCachedTVSeason(tvId, seasonNumber = 1) {
    if (!tvId) return null
    return getCachedData(`/tv/${tvId}/season/${seasonNumber}`)
  },

  async getTVVideos(tvId, signal = null) {
    if (!tvId) throw new Error('TV ID is required')
    return fetchViaProxy(`/tv/${tvId}/videos`, {}, signal)
  },

  async getTVCredits(tvId, signal = null) {
    if (!tvId) throw new Error('TV ID is required')
    return fetchViaProxy(`/tv/${tvId}/credits`, {}, signal)
  },

  getCachedTVCredits(tvId) {
    if (!tvId) return null
    return getCachedData(`/tv/${tvId}/credits`)
  },

  async getTVImages(tvId, signal = null) {
    if (!tvId) throw new Error('TV ID is required')
    return fetchViaProxy(`/tv/${tvId}/images`, { include_image_language: 'en,null' }, signal)
  },

  getCachedTVImages(tvId) {
    if (!tvId) return null
    return getCachedData(`/tv/${tvId}/images`, { include_image_language: 'en,null' }) || getCachedData(`/tv/${tvId}/images`)
  },

  async getTVSimilar(tvId, page = 1, signal = null) {
    if (!tvId) throw new Error('TV ID is required')
    return fetchViaProxy(`/tv/${tvId}/similar`, { page }, signal)
  },

  getCachedTVSimilar(tvId, page = 1) {
    if (!tvId) return null
    return getCachedData(`/tv/${tvId}/similar`, { page })
  },

  async getTVRecommendations(tvId, page = 1, signal = null) {
    if (!tvId) throw new Error('TV ID is required')
    return fetchViaProxy(`/tv/${tvId}/recommendations`, { page }, signal)
  },

  async getTVWatchProviders(tvId, signal = null) {
    if (!tvId) throw new Error('TV ID is required')
    return fetchViaProxy(`/tv/${tvId}/watch/providers`, {}, signal)
  },

  getCachedTVWatchProviders(tvId, region = null) {
    if (!tvId) return null
    const data = getCachedData(`/tv/${tvId}/watch/providers`)
    if (!data) return null
    if (region && data.results) {
      return data.results[region] || data.results[DEFAULT_WATCH_REGION] || null
    }
    return data
  },

  getCachedData(endpoint, params = {}) {
    return getCachedData(endpoint, params)
  },

  async searchTV(query, page = 1, signal = null) {
    const cleanQuery = (query || '').trim()
    if (!cleanQuery) {
      return { results: [], page: 1, total_pages: 0, total_results: 0 }
    }
    return fetchViaProxy('/search/tv', { query: cleanQuery, page }, signal)
  },

  async searchMulti(query, page = 1, signal = null) {
    const cleanQuery = (query || '').trim()
    if (!cleanQuery) {
      return { results: [], page: 1, total_pages: 0, total_results: 0 }
    }
    const res = await fetchViaProxy('/search/multi', { query: cleanQuery, page }, signal)
    if (res && Array.isArray(res.results)) {
      return {
        ...res,
        results: res.results.filter((item) => item.media_type === 'movie' || item.media_type === 'tv'),
      }
    }
    return res
  },

  async getTVGenres(signal = null) {
    return fetchViaProxy('/genre/tv/list', {}, signal)
  },

  async discoverTV(
    {
      genreId,
      withoutGenres,
      originalLanguage,
      withOriginCountry,
      withPeople,
      withNetworks,
      withCompanies,
      sortBy = 'popularity.desc',
      year,
      yearGte,
      yearLte,
      firstAirDateYear,
      firstAirDateGte,
      firstAirDateLte,
      minRating,
      page = 1,
    } = {},
    signal = null
  ) {
    const params = {
      page,
      sort_by: sortBy,
    }

    if (genreId) params.with_genres = String(genreId)
    if (withoutGenres) params.without_genres = String(withoutGenres)
    if (originalLanguage) params.with_original_language = originalLanguage
    if (withOriginCountry) params.with_origin_country = withOriginCountry
    if (withPeople) params.with_people = String(withPeople)
    if (withNetworks) params.with_networks = String(withNetworks)
    if (withCompanies) params.with_companies = String(withCompanies)
    const effectiveYear = year || firstAirDateYear
    const effectiveYearGte = yearGte || firstAirDateGte
    const effectiveYearLte = yearLte || firstAirDateLte
    if (effectiveYear) params.first_air_date_year = String(effectiveYear)
    if (effectiveYearGte) params['first_air_date.gte'] = effectiveYearGte
    if (effectiveYearLte) params['first_air_date.lte'] = effectiveYearLte

    if (minRating && Number(minRating) > 0) {
      params['vote_average.gte'] = Number(minRating)
      params['vote_count.gte'] = 20
    } else if (sortBy === 'vote_average.desc') {
      params['vote_count.gte'] = 50
    }

    return fetchViaProxy('/discover/tv', params, signal)
  },

  async getCategoryTV(categoryId, page = 1, signal = null) {
    switch (categoryId) {
      case 'trending':
        return fetchViaProxy('/trending/tv/week', { page }, signal)
      case 'popular':
        return fetchViaProxy('/tv/popular', { page }, signal)
      case 'airing-today':
      case 'airing_today':
        return this.getAiringTodayTV(page, signal)
      case 'on-the-air':
      case 'on_the_air':
      case 'currently-airing':
        return this.getOnTheAirTV(page, signal)
      case 'top-rated':
      case 'top_rated':
        return fetchViaProxy('/tv/top_rated', { page }, signal)
      default:
        throw new Error(`Invalid TV category identifier: "${categoryId}".`)
    }
  },

  // ==========================================
  // People & Cast / Crew API Endpoints
  // ==========================================
  async searchPerson(query, page = 1, signal = null) {
    const cleanQuery = (query || '').trim()
    if (!cleanQuery) {
      return { results: [], page: 1, total_pages: 0, total_results: 0 }
    }
    return fetchViaProxy('/search/person', { query: cleanQuery, page, include_adult: false }, signal)
  },

  async getPersonDetails(personId, signal = null) {
    if (!personId) throw new Error('Person ID is required')
    return fetchViaProxy(`/person/${personId}`, { language: 'en-US' }, signal)
  },

  async getPersonCombinedCredits(personId, signal = null) {
    if (!personId) throw new Error('Person ID is required')
    return fetchViaProxy(`/person/${personId}/combined_credits`, { language: 'en-US' }, signal)
  },

  async getPersonImages(personId, signal = null) {
    if (!personId) throw new Error('Person ID is required')
    return fetchViaProxy(`/person/${personId}/images`, {}, signal)
  },

  async getPopularPeople(page = 1, signal = null) {
    return fetchViaProxy('/person/popular', { page }, signal)
  },

  async getTrendingPeople(timeWindow = 'week', page = 1, signal = null) {
    return fetchViaProxy(`/trending/person/${timeWindow}`, { page }, signal)
  },
}
