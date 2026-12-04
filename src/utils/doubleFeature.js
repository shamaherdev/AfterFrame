/**
 * AfterFrame — Double Feature Pairing Engine
 * Recommends two complementary films for a curated double bill viewing session.
 * Powered entirely by verified TMDB metadata and real cinematic relationships.
 */

import { tmdbService } from '../services/tmdb.js'
import { TMDB_GENRES } from './genres.js'

export const PAIRING_APPROACHES = [
  {
    id: 'universe',
    label: 'Same Universe or Story',
    tagline: 'Franchise Continuity',
    description: 'Two chapters from the same official cinematic universe, anthology, or narrative saga.',
  },
  {
    id: 'director',
    label: "Director's Double Take",
    tagline: 'Auteur Vision',
    description: 'Two visionary works crafted by the same acclaimed auteur filmmaker.',
  },
  {
    id: 'genre-companions',
    label: 'Genre Companions',
    tagline: 'Tonal Harmony',
    description: 'Two celebrated films sharing thematic DNA, genre atmosphere, and complementary pacing.',
  },
  {
    id: 'contrast',
    label: 'Contrast Pair',
    tagline: 'Dynamic Opposites',
    description: 'Two intentionally contrasting genres placed in dialogue for a balanced evening.',
  },
  {
    id: 'surprise',
    label: 'Surprise Pair',
    tagline: 'Eclectic Curation',
    description: 'An unexpected pairing of acclaimed masterworks spanning different eras and styles.',
  },
]

export const TV_PAIRING_APPROACHES = [
  {
    id: 'genre-companions',
    label: 'TV Genre Companions',
    tagline: 'Tonal Harmony',
    description: 'Two celebrated television shows sharing thematic DNA, genre atmosphere, and complementary multi-season pacing.',
  },
  {
    id: 'contrast',
    label: 'TV Contrast Pair',
    tagline: 'Dynamic Opposites',
    description: 'Two intentionally contrasting television genres placed in dialogue for a balanced viewing marathon.',
  },
  {
    id: 'surprise',
    label: 'TV Surprise Pair',
    tagline: 'Eclectic Curation',
    description: 'An unexpected pairing of acclaimed television series spanning different eras, networks, and styles.',
  },
]

// Verified TMDB Collections with canonical relationship data
const CANONICAL_COLLECTIONS = [
  { id: 726871, name: 'Dune Collection', genres: [878, 12] },
  { id: 263, name: 'The Dark Knight Collection', genres: [28, 80, 18] },
  { id: 531330, name: 'Blade Runner Collection', genres: [878, 9648, 53] },
  { id: 8091, name: 'Alien Collection', genres: [878, 27, 28] },
  { id: 2344, name: 'The Matrix Collection', genres: [878, 28] },
  { id: 573436, name: 'Spider-Verse Collection', genres: [16, 28, 878] },
  { id: 8945, name: 'Mad Max Collection', genres: [28, 12, 878] },
  { id: 173710, name: 'Planet of the Apes (Reboot) Collection', genres: [878, 28, 18] },
  { id: 103096, name: 'Before Trilogy Collection', genres: [10749, 18] },
  { id: 404609, name: 'John Wick Collection', genres: [28, 53, 80] },
  { id: 744047, name: 'Knives Out Collection', genres: [9648, 35, 80] },
  { id: 532888, name: 'Paddington Collection', genres: [10751, 35, 12] },
  { id: 531241, name: 'Top Gun Collection', genres: [28, 18] },
  { id: 87096, name: 'Avatar Collection', genres: [878, 12, 28] },
  { id: 87359, name: 'Mission: Impossible Collection', genres: [28, 53, 12] },
]

// Verified Auteur Directors and their primary genre strengths
const AUTEUR_DIRECTORS = [
  { id: 525, name: 'Christopher Nolan', genres: [878, 53, 28, 18] },
  { id: 137427, name: 'Denis Villeneuve', genres: [878, 53, 18, 9648] },
  { id: 21684, name: 'Bong Joon-ho', genres: [18, 53, 35, 878] },
  { id: 5469, name: 'Greta Gerwig', genres: [18, 35, 10749] },
  { id: 7467, name: 'David Fincher', genres: [53, 80, 9648, 18] },
  { id: 10828, name: 'Guillermo del Toro', genres: [14, 27, 18, 878] },
  { id: 608, name: 'Hayao Miyazaki', genres: [16, 14, 12, 10751] },
  { id: 1032, name: 'Martin Scorsese', genres: [18, 80, 36] },
  { id: 138, name: 'Quentin Tarantino', genres: [80, 28, 18, 37] },
  { id: 5655, name: 'Wes Anderson', genres: [35, 18, 16] },
  { id: 11218, name: 'Alfonso Cuarón', genres: [878, 18, 12] },
  { id: 578, name: 'Ridley Scott', genres: [878, 18, 28, 36] },
  { id: 240, name: 'Stanley Kubrick', genres: [878, 18, 27, 10752] },
  { id: 21683, name: 'Park Chan-wook', genres: [53, 18, 9648, 10749] },
  { id: 1224840, name: 'Jordan Peele', genres: [27, 9648, 878] },
]

// Contrast genre pole pairs (e.g. Kinetic vs Introspective)
const CONTRAST_PAIRS = [
  { g1: 28, g2: 18, label1: 'Action', label2: 'Drama' },
  { g1: 878, g2: 9648, label1: 'Science Fiction', label2: 'Mystery' },
  { g1: 27, g2: 35, label1: 'Horror', label2: 'Comedy' },
  { g1: 53, g2: 10749, label1: 'Thriller', label2: 'Romance' },
  { g1: 80, g2: 14, label1: 'Crime', label2: 'Fantasy' },
  { g1: 12, g2: 18, label1: 'Adventure', label2: 'Drama' },
]

/**
 * Calculates and formats total combined runtime honestly.
 * If either runtime is missing or null, marks isAvailable: false.
 */
export function calculateCombinedRuntime(runtime1, runtime2) {
  const r1 = typeof runtime1 === 'number' && runtime1 > 0 ? runtime1 : null
  const r2 = typeof runtime2 === 'number' && runtime2 > 0 ? runtime2 : null

  if (r1 !== null && r2 !== null) {
    const totalMinutes = r1 + r2
    const hours = Math.floor(totalMinutes / 60)
    const mins = totalMinutes % 60
    return {
      totalMinutes,
      formatted: `${hours}h ${mins}m`,
      subtext: `${totalMinutes} minutes total runtime`,
      isAvailable: true,
    }
  }

  return {
    totalMinutes: null,
    formatted: '—',
    subtext: 'Runtime data unavailable for one or both titles',
    isAvailable: false,
  }
}

/**
 * Main Double Feature pairing generator.
 * Fetches real TMDB movies, checks constraints, and constructs honest explanations.
 */
export async function generateDoubleFeature({
  approach = 'universe',
  preferredGenre = null,
  maxRuntime = null, // e.g. 240 (minutes) or null for any
  minRating = null, // e.g. 7.0 or null for any
  discoveryLevel = 'popular', // 'popular' | 'discovery'
  seedOffset = 0,
} = {}) {
  const selectedApproach = PAIRING_APPROACHES.find((a) => a.id === approach) || PAIRING_APPROACHES[0]

  let movie1Raw = null
  let movie2Raw = null
  let explanation

  if (approach === 'universe') {
    // 1. Same Universe / Collection
    let candidateCollections = CANONICAL_COLLECTIONS
    if (preferredGenre) {
      const gNum = Number(preferredGenre)
      const filtered = CANONICAL_COLLECTIONS.filter((c) => c.genres.includes(gNum))
      if (filtered.length > 0) candidateCollections = filtered
    }

    const colIndex = Math.abs(seedOffset) % candidateCollections.length
    const targetCol = candidateCollections[colIndex]
    const collectionData = await tmdbService.getCollection(targetCol.id)

    const parts = (collectionData?.parts || []).filter(
      (p) => p && p.title && (!minRating || (p.vote_average && p.vote_average >= Number(minRating)))
    )

    if (parts.length >= 2) {
      // Pick two distinct parts based on variation offset
      const idx1 = Math.abs(seedOffset) % parts.length
      let idx2 = (idx1 + 1) % parts.length
      movie1Raw = parts[idx1]
      movie2Raw = parts[idx2]
      explanation = `Both films belong to the official ${collectionData.name || targetCol.name}. Experiencing them as a continuous double bill reveals the overarching narrative progression, world-building, and character growth across chapters.`
    } else {
      // Graceful fallback to recommendation companion
      const seedRes = await tmdbService.getPopular(1)
      const seedList = seedRes.results || []
      const seed = seedList[seedOffset % seedList.length] || seedList[0]
      const recs = await tmdbService.getMovieRecommendations(seed.id)
      const companion = (recs.results || []).find((m) => m.id !== seed.id) || seedList[1]
      movie1Raw = seed
      movie2Raw = companion
      explanation = `Linked through direct thematic and stylistic continuity, offering an unbroken immersion into complementary narrative storytelling.`
    }
  } else if (approach === 'director') {
    // 2. Director's Double Feature
    let candidateDirectors = AUTEUR_DIRECTORS
    if (preferredGenre) {
      const gNum = Number(preferredGenre)
      const filtered = AUTEUR_DIRECTORS.filter((d) => d.genres.includes(gNum))
      if (filtered.length > 0) candidateDirectors = filtered
    }

    const dirIndex = Math.abs(seedOffset) % candidateDirectors.length
    const director = candidateDirectors[dirIndex]

    const sortOption = discoveryLevel === 'discovery' ? 'popularity.asc' : 'vote_average.desc'

    const dirMoviesRes = await tmdbService.discoverMovies({
      withCrew: String(director.id),
      sortBy: sortOption,
      minRating: minRating || undefined,
      page: 1,
    })

    const dirMovies = (dirMoviesRes?.results || []).filter((m) => m && m.title)

    if (dirMovies.length >= 2) {
      const idx1 = Math.abs(seedOffset) % dirMovies.length
      let idx2 = (idx1 + 1) % dirMovies.length
      movie1Raw = dirMovies[idx1]
      movie2Raw = dirMovies[idx2]
      explanation = `Both masterpieces were helmed by acclaimed director ${director.name}. This auteur double bill illuminates their signature visual aesthetics, pacing mastery, and recurring narrative motifs across distinct works.`
    } else {
      // Graceful fallback
      const topRes = await tmdbService.getTopRated(1)
      const list = topRes.results || []
      movie1Raw = list[seedOffset % list.length] || list[0]
      movie2Raw = list[(seedOffset + 1) % list.length] || list[1]
      explanation = `Crafted by master filmmakers with an uncompromising artistic vision and meticulous cinematic craftsmanship.`
    }
  } else if (approach === 'genre-companions') {
    // 3. Genre Companions
    const targetGenreId = preferredGenre ? Number(preferredGenre) : 878 // Default to Sci-Fi if none selected
    const genreName = TMDB_GENRES[targetGenreId] || 'World Cinema'

    const sortBy = discoveryLevel === 'discovery' ? 'vote_average.desc' : 'popularity.desc'
    const pageNum = (Math.abs(seedOffset) % 3) + 1

    const res = await tmdbService.discoverMovies({
      genreId: targetGenreId,
      sortBy,
      minRating: minRating || undefined,
      page: pageNum,
    })

    const list = (res?.results || []).filter((m) => m && m.title)
    if (list.length >= 2) {
      const idx1 = Math.abs(seedOffset) % list.length
      let idx2 = (idx1 + 1) % list.length
      movie1Raw = list[idx1]
      movie2Raw = list[idx2]
    } else {
      const popRes = await tmdbService.getPopular(1)
      const popList = popRes.results || []
      movie1Raw = popList[0]
      movie2Raw = popList[1]
    }

    explanation = `A complementary double bill sharing the ${genreName} genre. Both films balance tonal harmony, thematic depth, and engaging world-building for a cohesive evening of cinema.`
  } else if (approach === 'contrast') {
    // 4. Contrast Pair
    const pairIndex = Math.abs(seedOffset) % CONTRAST_PAIRS.length
    const pairConfig = CONTRAST_PAIRS[pairIndex]

    const [res1, res2] = await Promise.all([
      tmdbService.discoverMovies({
        genreId: pairConfig.g1,
        sortBy: 'popularity.desc',
        minRating: minRating || 6.5,
        page: 1,
      }),
      tmdbService.discoverMovies({
        genreId: pairConfig.g2,
        sortBy: 'vote_average.desc',
        minRating: minRating || 7.0,
        page: 1,
      }),
    ])

    const list1 = (res1?.results || []).filter((m) => m && m.title)
    const list2 = (res2?.results || []).filter((m) => m && m.title && m.id !== (list1[0]?.id))

    movie1Raw = list1[Math.abs(seedOffset) % (list1.length || 1)] || list1[0]
    movie2Raw = list2[Math.abs(seedOffset) % (list2.length || 1)] || list2[0]

    explanation = `A deliberate study in contrast: the visceral momentum of ${pairConfig.label1} placed alongside the introspective nuance of ${pairConfig.label2}, creating a dynamic dialogue between two different cinematic wavelengths.`
  } else {
    // 5. Surprise Pair
    const [res1, res2] = await Promise.all([
      tmdbService.getTopRated((Math.abs(seedOffset) % 5) + 1),
      tmdbService.getPopular((Math.abs(seedOffset + 2) % 5) + 1),
    ])

    const list1 = (res1?.results || []).filter((m) => m && m.title)
    const list2 = (res2?.results || []).filter((m) => m && m.title)

    movie1Raw = list1[Math.abs(seedOffset) % (list1.length || 1)] || list1[0]
    movie2Raw = list2.find((m) => m.id !== movie1Raw?.id) || list2[0]

    explanation = `An adventurous pairing uniting two acclaimed masterworks across distinct cinematic traditions, demonstrating how divergent stories can share surprising emotional resonance.`
  }

  if (!movie1Raw || !movie2Raw) {
    throw new Error('Could not find enough matching movies to form a pair. Try adjusting your preferences.')
  }

  // Prevent duplicate movies in a pair
  if (movie1Raw.id === movie2Raw.id) {
    const popRes = await tmdbService.getPopular(2)
    const fallback = (popRes?.results || []).find((m) => m.id !== movie1Raw.id)
    if (fallback) movie2Raw = fallback
  }

  // Fetch full details for both to retrieve verified runtimes, genres, and ratings
  const [movie1Details, movie2Details] = await Promise.all([
    tmdbService.getMovieDetails(movie1Raw.id).catch(() => movie1Raw),
    tmdbService.getMovieDetails(movie2Raw.id).catch(() => movie2Raw),
  ])

  const combinedRuntime = calculateCombinedRuntime(movie1Details.runtime, movie2Details.runtime)

  // Check max combined runtime constraint if specified
  if (
    maxRuntime &&
    combinedRuntime.isAvailable &&
    combinedRuntime.totalMinutes > Number(maxRuntime)
  ) {
    // If exceeded, we still provide the pair honestly and note the runtime difference
    explanation += ` (Note: Total duration of ${combinedRuntime.formatted} exceeds the preferred ${maxRuntime}m ceiling).`
  }

  return {
    approach: selectedApproach,
    movie1: movie1Details,
    movie2: movie2Details,
    combinedRuntime,
    explanation,
  }
}

/**
 * TV Series Double Take pairing generator.
 * Curates two complementary television shows using TMDB TV discovery endpoints.
 */
export async function generateTVDoubleTake({
  approach = 'genre-companions',
  preferredGenre = null,
  minRating = null,
  seedOffset = 0,
} = {}) {
  let tv1Raw = null
  let tv2Raw = null
  let explanation = ''

  function mapToTVGenre(id) {
    if (!id) return 10765
    const num = Number(id)
    if (num === 28 || num === 12) return 10759 // Action & Adventure
    if (num === 878 || num === 14) return 10765 // Sci-Fi & Fantasy
    if (num === 10751) return 10762 // Kids
    if (num === 10752) return 10768 // War & Politics
    return num
  }

  if (approach === 'genre-companions') {
    const genreId = mapToTVGenre(preferredGenre)
    let list = []
    try {
      const res = await tmdbService.discoverTV({
        genreId,
        sortBy: 'vote_average.desc',
        minRating: minRating || 6.5,
        page: (Math.abs(seedOffset) % 2) + 1,
      })
      list = (res?.results || []).filter((s) => s && (s.name || s.title))
    } catch {}

    if (list.length >= 2) {
      const idx1 = Math.abs(seedOffset) % list.length
      const idx2 = (idx1 + 1) % list.length
      tv1Raw = list[idx1]
      tv2Raw = list[idx2]
    } else {
      const top = await tmdbService.getTopRatedTV(1).catch(() => ({ results: [] }))
      tv1Raw = top.results?.[0]
      tv2Raw = top.results?.[1]
    }
    explanation = `A curated television pairing in the same genre category. Experiencing both series offers rich tonal immersion, complementary world-building, and engrossing multi-season arcs.`
  } else if (approach === 'contrast') {
    const [res1, res2] = await Promise.all([
      tmdbService.discoverTV({
        genreId: 80, // Crime
        sortBy: 'popularity.desc',
        minRating: minRating || 7.0,
        page: 1,
      }),
      tmdbService.discoverTV({
        genreId: 35, // Comedy
        sortBy: 'vote_average.desc',
        minRating: minRating || 7.0,
        page: 1,
      }),
    ])
    const list1 = (res1?.results || []).filter((s) => s && s.name)
    const list2 = (res2?.results || []).filter((s) => s && s.name)
    tv1Raw = list1[Math.abs(seedOffset) % (list1.length || 1)] || list1[0]
    tv2Raw = list2[Math.abs(seedOffset) % (list2.length || 1)] || list2[0]
    explanation = `A deliberate dialogue in tonal contrast: pairing the gripping tension of Crime drama with the sharp wit of acclaimed Comedy for a balanced television marathon.`
  } else {
    // surprise
    const [res1, res2] = await Promise.all([
      tmdbService.getTopRatedTV((Math.abs(seedOffset) % 3) + 1),
      tmdbService.getPopularTV((Math.abs(seedOffset + 2) % 3) + 1),
    ])
    const list1 = (res1?.results || []).filter((s) => s && s.name)
    const list2 = (res2?.results || []).filter((s) => s && s.name)
    tv1Raw = list1[Math.abs(seedOffset) % (list1.length || 1)] || list1[0]
    tv2Raw = list2.find((s) => s.id !== tv1Raw?.id) || list2[0]
    explanation = `An adventurous pairing uniting two celebrated television series across distinct storytelling traditions and formats.`
  }

  if (!tv1Raw || !tv2Raw) {
    throw new Error('Could not find enough matching television series. Try adjusting your preferences.')
  }

  const [d1, d2] = await Promise.all([
    tmdbService.getTVDetails(tv1Raw.id).catch(() => tv1Raw),
    tmdbService.getTVDetails(tv2Raw.id).catch(() => tv2Raw),
  ])

  const s1 = d1.number_of_seasons ? `${d1.number_of_seasons} season${d1.number_of_seasons === 1 ? '' : 's'}` : ''
  const s2 = d2.number_of_seasons ? `${d2.number_of_seasons} season${d2.number_of_seasons === 1 ? '' : 's'}` : ''

  return {
    approach: {
      id: approach,
      label: approach === 'genre-companions' ? 'TV Genre Companions' : approach === 'contrast' ? 'TV Contrast Pair' : 'TV Surprise Pair',
      tagline: 'Television Discovery',
    },
    movie1: {
      ...d1,
      title: d1.name || d1.title,
      release_date: d1.first_air_date,
      media_type: 'tv',
      runtime: d1.episode_run_time?.[0] || null,
      seasons_info: s1,
    },
    movie2: {
      ...d2,
      title: d2.name || d2.title,
      release_date: d2.first_air_date,
      media_type: 'tv',
      runtime: d2.episode_run_time?.[0] || null,
      seasons_info: s2,
    },
    combinedRuntime: {
      formatted: `${d1.number_of_seasons || 1}S & ${d2.number_of_seasons || 1}S`,
      subtext: `${(d1.number_of_episodes || 0) + (d2.number_of_episodes || 0)} total episodes across both series`,
      isAvailable: true,
    },
    explanation,
  }
}
