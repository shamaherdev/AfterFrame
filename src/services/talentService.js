// Centralized Talent Discovery & Aggregation Service
// Dispatches real TMDB requests and dynamically categorizes industry professionals across
// Acting, Directing, Writing, Production, Cinematography, and Craft Crew.
// Avoids unbounded requests by caching results in memory.

import { tmdbService } from './tmdb.js'

// Module-level in-memory cache for crew talent catalogue
let cachedCrewTalent = null
let crewFetchPromise = null

// Module-level cache for popular people pages
const popularPeoplePagesCache = new Map()
const popularFilteredPools = new Map()
const popularPoolFetchPage = new Map()

/**
 * Normalizes a credit item into a unified talent record
 */
function createTalentRecord(c, media) {
  const isMovie = media.media_type === 'movie'
  const isTV = media.media_type === 'tv'

  return {
    id: c.id,
    name: c.name || 'Unnamed Professional',
    profile_path: c.profile_path || null,
    popularity: c.popularity || 10,
    known_for_department: c.department || 'Directing',
    departments: new Set([c.department]),
    jobs: new Set(c.job ? [c.job] : []),
    known_for: [
      {
        id: media.id,
        title: media.title || media.name,
        name: media.title || media.name,
        media_type: isMovie ? 'movie' : 'tv',
        poster_path: media.poster_path || null,
        vote_average: media.vote_average || 0,
        vote_count: media.vote_count || 0,
        job: c.job,
      },
    ],
    hasMovie: isMovie,
    hasTV: isTV,
  }
}

/**
 * Runs async workers over an array with a bounded concurrency limit.
 */
async function runWithConcurrency(items, limit, worker, signal = null) {
  const results = new Array(items.length)
  let nextIndex = 0
  const workerCount = Math.min(limit, items.length)

  async function runWorker() {
    while (nextIndex < items.length) {
      if (signal?.aborted) break
      const current = nextIndex++
      results[current] = await worker(items[current], current)
    }
  }

  await Promise.all(Array.from({ length: workerCount }, () => runWorker()))
  return results
}

/**
 * Pre-fetches or retrieves top crew talent from popular & trending movies/series.
 */
async function loadCrewTalentCatalogue(signal = null) {
  if (cachedCrewTalent) {
    return cachedCrewTalent
  }

  if (crewFetchPromise) {
    return crewFetchPromise
  }

  const runPromise = (async () => {
    try {
      // 1. Fetch top popular movies, top-rated movies, trending movies, and popular, top-rated, and trending TV series
      const [popMoviesRes, topMoviesRes, trendMoviesRes, popTVRes, topTVRes, trendTVRes] = await Promise.allSettled([
        tmdbService.getPopular(1, signal),
        tmdbService.getTopRated(1, signal),
        tmdbService.getTrending('week', 1, signal),
        tmdbService.getPopularTV(1, signal),
        tmdbService.getTopRatedTV(1, signal),
        tmdbService.getTrendingTV('week', 1, signal),
      ])

      if (signal?.aborted) {
        const err = new Error('Aborted crew talent catalogue load')
        err.name = 'AbortError'
        throw err
      }

      const popMovies = popMoviesRes.status === 'fulfilled' ? popMoviesRes.value?.results || [] : []
      const topMovies = topMoviesRes.status === 'fulfilled' ? topMoviesRes.value?.results || [] : []
      const trendMovies = trendMoviesRes.status === 'fulfilled' ? trendMoviesRes.value?.results || [] : []
      const popTV = popTVRes.status === 'fulfilled' ? popTVRes.value?.results || [] : []
      const topTV = topTVRes.status === 'fulfilled' ? topTVRes.value?.results || [] : []
      const trendTV = trendTVRes.status === 'fulfilled' ? trendTVRes.value?.results || [] : []

      // Deduplicate media items
      const movieMap = new Map()
      ;[...popMovies, ...topMovies, ...trendMovies].forEach((m) => {
        if (m && m.id && !movieMap.has(m.id)) {
          movieMap.set(m.id, { ...m, media_type: 'movie' })
        }
      })

      const tvMap = new Map()
      ;[...popTV, ...topTV, ...trendTV].forEach((t) => {
        if (t && t.id && !tvMap.has(t.id)) {
          tvMap.set(t.id, { ...t, media_type: 'tv' })
        }
      })

      const moviesToFetch = Array.from(movieMap.values()).slice(0, 25)
      const tvToFetch = Array.from(tvMap.values()).slice(0, 25)

      // 2. Fetch credits with bounded concurrency (6 at a time)
      const creditTargets = [
        ...moviesToFetch.map((m) => ({ media: m, type: 'movie' })),
        ...tvToFetch.map((t) => ({ media: t, type: 'tv' })),
      ]

      const creditResults = await runWithConcurrency(
        creditTargets,
        6,
        (target) => {
          const req =
            target.type === 'movie'
              ? tmdbService.getMovieCredits(target.media.id, signal)
              : tmdbService.getTVCredits(target.media.id, signal)
          return req
            .then((res) => ({ media: target.media, credits: res }))
            .catch(() => null)
        },
        signal
      )

      if (signal?.aborted) {
        const err = new Error('Aborted crew talent catalogue load')
        err.name = 'AbortError'
        throw err
      }

      // 3. Aggregate crew members by TMDB person ID
      const talentMap = new Map()

      for (const item of creditResults) {
        if (!item || !item.credits) continue
        const { media, credits } = item
        const crewList = credits.crew || []

        for (const c of crewList) {
          if (!c || !c.id) continue

          if (!talentMap.has(c.id)) {
            talentMap.set(c.id, createTalentRecord(c, media))
          } else {
            const existing = talentMap.get(c.id)
            if (c.department) existing.departments.add(c.department)
            if (c.job) existing.jobs.add(c.job)
            if (media.media_type === 'movie') existing.hasMovie = true
            if (media.media_type === 'tv') existing.hasTV = true
            if (c.profile_path && !existing.profile_path) {
              existing.profile_path = c.profile_path
            }
            if ((c.popularity || 0) > (existing.popularity || 0)) {
              existing.popularity = c.popularity
            }
            if (!existing.known_for.some((k) => k.id === media.id)) {
              existing.known_for.push({
                id: media.id,
                title: media.title || media.name,
                name: media.title || media.name,
                media_type: media.media_type,
                poster_path: media.poster_path || null,
                vote_average: media.vote_average || 0,
                vote_count: media.vote_count || 0,
                job: c.job,
              })
            }
          }
        }
      }

      // Convert Sets to Arrays for fast querying
      const resolvedList = Array.from(talentMap.values()).map((t) => ({
        ...t,
        departments: Array.from(t.departments),
        jobs: Array.from(t.jobs),
      }))

      cachedCrewTalent = resolvedList
      return cachedCrewTalent
    } catch (err) {
      if (err?.name === 'AbortError' || signal?.aborted) {
        throw err
      }
      console.error('[talentService] Failed to aggregate crew talent:', err)
      return []
    } finally {
      if (crewFetchPromise === runPromise) {
        crewFetchPromise = null
      }
    }
  })()

  crewFetchPromise = runPromise
  return runPromise
}

/**
 * Checks whether a person belongs to a given professional category.
 * A person may belong to multiple categories.
 */
export function personMatchesCategory(person, categoryId) {
  if (!person) return false
  if (!categoryId || categoryId === 'all') return true

  const dept = (person.known_for_department || '').toLowerCase()
  const depts = (person.departments || []).map((d) => d.toLowerCase())
  const jobs = (person.jobs || []).map((j) => (j || '').toLowerCase())

  if (categoryId === 'acting') {
    return dept === 'acting' || depts.includes('acting')
  }

  if (categoryId === 'directing') {
    return (
      dept === 'directing' ||
      depts.includes('directing') ||
      jobs.some((j) => j.includes('director') || j.includes('directing'))
    )
  }

  if (categoryId === 'writing') {
    return (
      dept === 'writing' ||
      depts.includes('writing') ||
      jobs.some(
        (j) =>
          j.includes('writer') ||
          j.includes('screenplay') ||
          j.includes('story') ||
          j.includes('teleplay') ||
          j.includes('author') ||
          j.includes('comic')
      )
    )
  }

  if (categoryId === 'production') {
    return (
      dept === 'production' ||
      depts.includes('production') ||
      jobs.some((j) => j.includes('producer') || j.includes('production'))
    )
  }

  if (categoryId === 'camera') {
    return (
      dept === 'camera' ||
      dept.includes('photo') ||
      depts.includes('camera') ||
      jobs.some(
        (j) =>
          j.includes('director of photography') ||
          j.includes('cinematog') ||
          j.includes('camera') ||
          j.includes('photographer')
      )
    )
  }

  if (categoryId === 'crew') {
    const isExclusivelyActor = dept === 'acting' && depts.length === 0 && jobs.length === 0
    if (isExclusivelyActor) return false
    return (
      depts.some((d) => !['acting', 'directing', 'writing', 'production', 'camera'].includes(d)) ||
      ['visual effects', 'editing', 'sound', 'art', 'costume & make-up', 'crew', 'lighting'].includes(dept)
    )
  }

  return true
}

/**
 * Checks whether a person matches the media scope (all | movies | tv).
 */
export function personMatchesMediaScope(person, mediaScope) {
  if (!person || !mediaScope || mediaScope === 'all') return true

  const hasMovie =
    person.hasMovie ||
    (Array.isArray(person.known_for) && person.known_for.some((k) => k.media_type === 'movie'))
  const hasTV =
    person.hasTV ||
    (Array.isArray(person.known_for) && person.known_for.some((k) => k.media_type === 'tv'))

  if (mediaScope === 'movies') {
    // Has movie credits, or if has both, passes
    if (hasMovie) return true
    // If only known for TV, reject
    if (hasTV && !hasMovie) return false
    // Fallback if known_for empty: allow unless explicitly TV only
    return true
  }

  if (mediaScope === 'tv') {
    if (hasTV) return true
    if (hasMovie && !hasTV) return false
    return true
  }

  return true
}

/**
 * Sorts talent array based on standard AfterFrame criteria
 */
export function sortTalentList(list, sortBy = 'popularity.desc') {
  return [...list].sort((a, b) => {
    if (sortBy === 'popularity.desc') {
      return (b.popularity || 0) - (a.popularity || 0)
    }
    if (sortBy === 'popularity.asc') {
      return (a.popularity || 0) - (b.popularity || 0)
    }
    if (sortBy === 'name.asc') {
      return (a.name || '').localeCompare(b.name || '')
    }
    if (sortBy === 'name.desc') {
      return (b.name || '').localeCompare(a.name || '')
    }
    if (sortBy === 'known_for') {
      const getScore = (p) => {
        if (!p.known_for || !p.known_for.length) return p.popularity || 0
        return Math.max(...p.known_for.map((k) => (k.vote_count || 0) * (k.vote_average || 1)))
      }
      return getScore(b) - getScore(a)
    }
    if (sortBy === 'department') {
      return (a.known_for_department || '').localeCompare(b.known_for_department || '')
    }
    return 0
  })
}

/**
 * Primary Talent Discovery API
 * Handles All People, Actors, Directors, Writers, Producers, Cinematographers, and Other Crew
 * with proper pagination, media-type filtering, and zero-match elimination.
 */
export async function getTalentCataloguePage({
  page = 1,
  category = 'all',
  mediaScope = 'all',
  sortBy = 'popularity.desc',
  pageSize = 24,
  signal = null,
} = {}) {
  // Case A: Directors, Writers, Producers, Cinematographers, Other Crew
  // Use aggregated crew talent from top TMDB media credits + popular people
  if (category !== 'all' && category !== 'acting') {
    const [crewCatalogue, popularPage] = await Promise.all([
      loadCrewTalentCatalogue(signal),
      tmdbService.getPopularPeople(1, signal).catch((err) => {
        if (err?.name === 'AbortError') throw err
        return null
      }),
    ])

    const mergedMap = new Map()

    // Add crew members
    for (const person of crewCatalogue) {
      mergedMap.set(person.id, person)
    }

    // Add any people from popular page who match the category
    const popList = popularPage?.results || []
    for (const p of popList) {
      if (personMatchesCategory(p, category)) {
        if (!mergedMap.has(p.id)) {
          mergedMap.set(p.id, {
            ...p,
            departments: [p.known_for_department || 'Directing'],
            jobs: [],
            hasMovie: p.known_for?.some((k) => k.media_type === 'movie'),
            hasTV: p.known_for?.some((k) => k.media_type === 'tv'),
          })
        }
      }
    }

    // Filter by category and media scope
    let filtered = Array.from(mergedMap.values()).filter(
      (person) =>
        personMatchesCategory(person, category) && personMatchesMediaScope(person, mediaScope)
    )

    // Sort
    filtered = sortTalentList(filtered, sortBy)

    const totalResults = filtered.length
    const totalPages = Math.max(1, Math.ceil(totalResults / pageSize))
    const safePage = Math.min(Math.max(1, page), totalPages)
    const startIndex = (safePage - 1) * pageSize
    const pageResults = filtered.slice(startIndex, startIndex + pageSize)

    return {
      results: pageResults,
      page: safePage,
      total_pages: totalPages,
      total_results: totalResults,
    }
  }

  // Case B: All People or Actors
  // Query TMDB popular people endpoint with continuous pool accumulation
  try {
    const targetSize = pageSize || 24
    const poolKey = `${category}_${mediaScope}`

    if (!popularFilteredPools.has(poolKey)) {
      popularFilteredPools.set(poolKey, [])
      popularPoolFetchPage.set(poolKey, 1)
    }

    const pool = popularFilteredPools.get(poolKey)
    const startIndex = (page - 1) * targetSize
    const endIndex = startIndex + targetSize

    let fetchPage = popularPoolFetchPage.get(poolKey) || 1

    // Fetch TMDB popular people pages until the pool has enough matching items to fulfill the requested page
    while (pool.length < endIndex && fetchPage <= 500) {
      let res
      const cacheKey = `popular_p${fetchPage}`
      if (popularPeoplePagesCache.has(cacheKey)) {
        res = popularPeoplePagesCache.get(cacheKey)
      } else {
        res = await tmdbService.getPopularPeople(fetchPage, signal)
        if (res && res.results) {
          popularPeoplePagesCache.set(cacheKey, res)
        }
      }

      const rawList = res?.results || []
      if (!rawList.length) break

      const seenIds = new Set(pool.map((p) => p.id))
      for (const p of rawList) {
        if (!p || !p.id || seenIds.has(p.id)) continue
        if (category === 'acting' && !personMatchesCategory(p, 'acting')) continue
        if (mediaScope !== 'all' && !personMatchesMediaScope(p, mediaScope)) continue
        seenIds.add(p.id)
        pool.push(p)
      }

      fetchPage += 1
      popularPoolFetchPage.set(poolKey, fetchPage)

      if (res?.total_pages && fetchPage > res.total_pages) break
    }

    let list = pool.slice(startIndex, endIndex)
    list = sortTalentList(list, sortBy)

    const estimatedTotal = 10000
    const totalPages = Math.min(500, Math.max(1, Math.ceil(estimatedTotal / targetSize)))

    return {
      results: list,
      page,
      total_pages: totalPages,
      total_results: estimatedTotal,
    }
  } catch (err) {
    if (err?.name === 'AbortError') throw err
    console.error('[talentService] Error fetching popular talent:', err)
    throw err
  }
}
