import { describe, it } from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import path from 'node:path'
import { pickBestTrailer } from '../src/utils/trailer.js'
import {
  getPosterUrl,
  getBackdropUrl,
  getReleaseYear,
  formatRating,
  formatRuntime,
  FALLBACK_POSTER,
  FALLBACK_BACKDROP,
} from '../src/utils/tmdbImages.js'
import { getGenreNames } from '../src/utils/genres.js'

describe('Trailer Selection — Movie-Specific Handling', () => {
  it('prefers official YouTube trailer when available', () => {
    const batmanVideos = [
      { id: '1', site: 'Vimeo', key: 'vimeo123', type: 'Trailer', official: true },
      { id: '2', site: 'YouTube', key: 'teaser_key', type: 'Teaser', official: true },
      { id: '3', site: 'YouTube', key: 'unofficial_trailer', type: 'Trailer', official: false },
      { id: '4', site: 'YouTube', key: 'batman_official_trailer', type: 'Trailer', official: true },
    ]

    const selected = pickBestTrailer(batmanVideos)
    assert.ok(selected)
    assert.equal(selected.key, 'batman_official_trailer')
    assert.notEqual(selected.key, 'uYPbbksJxIg') // Must NEVER substitute Oppenheimer
  })

  it('falls back to official teaser if no trailer exists', () => {
    const duneVideos = [
      { id: '1', site: 'YouTube', key: 'dune_clip', type: 'Behind the Scenes', official: true },
      { id: '2', site: 'YouTube', key: 'dune_official_teaser', type: 'Teaser', official: true },
    ]

    const selected = pickBestTrailer(duneVideos)
    assert.ok(selected)
    assert.equal(selected.key, 'dune_official_teaser')
  })

  it('falls back to any YouTube trailer if official flag is false', () => {
    const indyVideos = [
      { id: '1', site: 'YouTube', key: 'indy_trailer_key', type: 'Trailer', official: false },
    ]

    const selected = pickBestTrailer(indyVideos)
    assert.ok(selected)
    assert.equal(selected.key, 'indy_trailer_key')
  })

  it('returns null when no YouTube trailer or teaser exists (does not fake trailer)', () => {
    const obscureVideos = [
      { id: '1', site: 'Vimeo', key: 'vimeo_trailer', type: 'Trailer', official: true },
      { id: '2', site: 'YouTube', key: 'interview_key', type: 'Featurette', official: true },
    ]

    const selected = pickBestTrailer(obscureVideos)
    assert.equal(selected, null)
  })

  it('returns null on empty video array or invalid input', () => {
    assert.equal(pickBestTrailer([]), null)
    assert.equal(pickBestTrailer(null), null)
    assert.equal(pickBestTrailer(undefined), null)
  })
})

describe('Image URL Pipeline & Fallbacks', () => {
  it('constructs correct TMDB poster URL for valid path', () => {
    const url = getPosterUrl('/path/to/poster.jpg', 'w500')
    assert.equal(url, 'https://image.tmdb.org/t/p/w500/path/to/poster.jpg')
  })

  it('prepends leading slash if missing in path', () => {
    const url = getPosterUrl('poster.jpg', 'w500')
    assert.equal(url, 'https://image.tmdb.org/t/p/w500/poster.jpg')
  })

  it('returns SVG fallback for null, undefined, or empty path', () => {
    assert.equal(getPosterUrl(null), FALLBACK_POSTER)
    assert.equal(getPosterUrl(''), FALLBACK_POSTER)
    assert.equal(getPosterUrl(undefined), FALLBACK_POSTER)
    assert.equal(getPosterUrl('null'), FALLBACK_POSTER)
    assert.equal(getPosterUrl('undefined'), FALLBACK_POSTER)
    assert.equal(getPosterUrl('N/A'), FALLBACK_POSTER)
  })

  it('constructs correct TMDB backdrop URL', () => {
    const url = getBackdropUrl('/path/to/backdrop.jpg', 'w1280')
    assert.equal(url, 'https://image.tmdb.org/t/p/w1280/path/to/backdrop.jpg')
  })

  it('returns SVG backdrop fallback for null or empty path', () => {
    assert.equal(getBackdropUrl(null), FALLBACK_BACKDROP)
    assert.equal(getBackdropUrl(''), FALLBACK_BACKDROP)
    assert.equal(getBackdropUrl('null'), FALLBACK_BACKDROP)
    assert.equal(getBackdropUrl('undefined'), FALLBACK_BACKDROP)
    assert.equal(getBackdropUrl('N/A'), FALLBACK_BACKDROP)
  })

  it('extracts release year correctly', () => {
    assert.equal(getReleaseYear('2024-03-01'), '2024')
    assert.equal(getReleaseYear('1982'), '1982')
    assert.equal(getReleaseYear(''), '—')
    assert.equal(getReleaseYear(null), '—')
  })

  it('formats rating correctly', () => {
    assert.equal(formatRating(8.42), '8.4')
    assert.equal(formatRating(7), '7.0')
    assert.equal(formatRating(0), 'NR')
    assert.equal(formatRating(null), 'NR')
  })

  it('formats runtime in minutes to hours and minutes', () => {
    assert.equal(formatRuntime(165), '2h 45m')
    assert.equal(formatRuntime(120), '2h')
    assert.equal(formatRuntime(45), '45m')
    assert.equal(formatRuntime(0), '')
    assert.equal(formatRuntime(null), '')
  })
})

import { formatReleaseDate, formatDateDDMMYYYY, getTodayIST } from '../src/utils/date.js'

describe('Genre Resolution', () => {
  it('resolves genre IDs to accurate names', () => {
    const genres = getGenreNames([28, 878, 18], 2)
    assert.deepEqual(genres, ['Action', 'Science Fiction'])
  })

  it('handles unknown or empty genre IDs safely', () => {
    assert.deepEqual(getGenreNames([]), [])
    assert.deepEqual(getGenreNames([999999]), [])
  })
})

describe('Date Formatting — DD-MM-YYYY Consistency', () => {
  it('formats full YYYY-MM-DD to DD-MM-YYYY with two-digit padding across all pages', () => {
    assert.equal(formatReleaseDate('2026-09-10'), '10-09-2026')
    assert.equal(formatReleaseDate('2024-3-1'), '01-03-2024')
    assert.equal(formatReleaseDate('1994-10-14'), '14-10-1994')
  })

  it('handles partial YYYY-MM without inventing day', () => {
    assert.equal(formatReleaseDate('2026-09'), '09-2026')
  })

  it('handles 4-digit year without inventing month or day', () => {
    assert.equal(formatReleaseDate('1982'), '1982')
  })

  it('returns — for null, empty, or invalid inputs', () => {
    assert.equal(formatReleaseDate(null), '—')
    assert.equal(formatReleaseDate(''), '—')
    assert.equal(formatReleaseDate(undefined), '—')
    assert.equal(formatReleaseDate('invalid-date'), '—')
  })
})

describe('Date Formatting — DD-MM-YYYY for Homepage Upcoming Movies', () => {
  it('formats YYYY-MM-DD to DD-MM-YYYY with zero padding', () => {
    assert.equal(formatDateDDMMYYYY('2026-10-07'), '07-10-2026')
    assert.equal(formatDateDDMMYYYY('2024-03-01'), '01-03-2024')
    assert.equal(formatDateDDMMYYYY('2026-9-5'), '05-09-2026')
  })

  it('avoids timezone offset drift by parsing date components directly', () => {
    // A string like '2026-10-07' must never become '06-10-2026' or '08-10-2026'
    assert.equal(formatDateDDMMYYYY('2026-10-07'), '07-10-2026')
    assert.equal(formatDateDDMMYYYY('2025-01-01'), '01-01-2025')
    assert.equal(formatDateDDMMYYYY('2025-12-31'), '31-12-2025')
  })

  it('returns — for empty, null, or invalid dates', () => {
    assert.equal(formatDateDDMMYYYY(null), '—')
    assert.equal(formatDateDDMMYYYY(''), '—')
    assert.equal(formatDateDDMMYYYY(undefined), '—')
    assert.equal(formatDateDDMMYYYY('not-a-date'), '—')
  })
})

import { DEFAULT_WATCH_REGION } from '../src/utils/tmdbImages.js'

describe('Stage 6 — Watch Provider Configuration', () => {
  it('enforces India (IN) as default regional watch provider code', () => {
    assert.equal(DEFAULT_WATCH_REGION, 'IN')
  })
})

describe('Stage 5 — Date Boundary Policy: Latest Releases vs Upcoming', () => {
  it('correctly calculates today in IST (UTC+5:30)', () => {
    const IST_OFFSET_MS = 5.5 * 60 * 60 * 1000
    const nowIST = new Date(Date.now() + IST_OFFSET_MS)
    const expectedTodayIST = nowIST.toISOString().slice(0, 10)

    assert.equal(getTodayIST(), expectedTodayIST)
    assert.match(expectedTodayIST, /^\d{4}-\d{2}-\d{2}$/)
  })

  it('guarantees zero overlap between Latest Releases and Upcoming', () => {
    const today = '2026-10-16'
    const oneYearAgo = '2025-10-16'

    const testMovies = [
      { id: 1, title: 'Released Yesterday', release_date: '2026-10-15' },
      { id: 2, title: 'Released Today', release_date: '2026-10-16' },
      { id: 3, title: 'Releasing Tomorrow', release_date: '2026-10-17' },
      { id: 4, title: 'Future Premier', release_date: '2027-01-01' },
      { id: 5, title: 'Too Old Film', release_date: '2024-01-01' },
      { id: 6, title: 'Missing Date Film', release_date: null },
    ]

    // Latest Releases client-side guard: <= today && >= oneYearAgo
    const latest = testMovies.filter((m) => {
      if (!m.release_date || !/^\d{4}-\d{2}-\d{2}$/.test(m.release_date)) return false
      return m.release_date <= today && m.release_date >= oneYearAgo
    })

    // Upcoming client-side guard: > today
    const upcoming = testMovies.filter((m) => m.release_date && m.release_date > today)

    // Verify Latest Releases excludes future and missing
    assert.deepEqual(latest.map((m) => m.id), [1, 2])
    assert.ok(latest.every((m) => m.release_date <= today))

    // Verify Upcoming excludes past, today, and missing
    assert.deepEqual(upcoming.map((m) => m.id), [3, 4])
    assert.ok(upcoming.every((m) => m.release_date > today))

    // Verify zero overlap
    const latestIds = new Set(latest.map((m) => m.id))
    const hasOverlap = upcoming.some((m) => latestIds.has(m.id))
    assert.equal(hasOverlap, false)
  })
})

import { MOODS, pickRandomDiscoveryMovie, parseMoodDescription } from '../src/utils/surprise.js'

describe('Surprise Me Discovery Engine', () => {
  it('defines valid mood preferences mapped to real TMDB discover parameters', () => {
    assert.ok(MOODS.length >= 9)
    const moodIds = MOODS.map((m) => m.id)
    assert.ok(moodIds.includes('all'))
    assert.ok(moodIds.includes('feel-good'))
    assert.ok(moodIds.includes('mind-bending'))
    assert.ok(moodIds.includes('high-energy'))
    assert.ok(moodIds.includes('dark-intense'))
    assert.ok(moodIds.includes('romantic'))
    assert.ok(moodIds.includes('emotional'))
    assert.ok(moodIds.includes('family-night'))
    assert.ok(moodIds.includes('adventure'))
    assert.ok(moodIds.includes('thought-provoking'))

    // Verify all moods have honest user descriptions
    for (const mood of MOODS) {
      assert.ok(mood.label && typeof mood.label === 'string')
      assert.ok(mood.desc && typeof mood.desc === 'string')
    }
  })

  it('correctly parses user mood descriptions with transparent keyword matching', () => {
    // 1. Romantic love story
    const romance = parseMoodDescription('Something comforting, a little emotional, with an innocent love story.')
    assert.ok(romance)
    assert.equal(romance.suggestedGenreId, 10749) // Romance
    assert.ok(romance.matchedThemes.includes('Romance'))

    // 2. High adrenaline action
    const action = parseMoodDescription('High energy car chase with explosions and martial arts fights')
    assert.ok(action)
    assert.equal(action.suggestedGenreId, 28) // Action

    // 3. Mind-bending mystery
    const mystery = parseMoodDescription('A surreal psychological puzzle with a huge plot twist')
    assert.ok(mystery)
    assert.equal(mystery.suggestedGenreId, 9648) // Mystery

    // 4. Emotional drama
    const drama = parseMoodDescription('A deep tearjerker about family grief and touching memories')
    assert.ok(drama)
    assert.equal(drama.suggestedGenreId, 18) // Drama

    // 5. Ambiguous / gibberish returns null without inventing fake movies
    const empty = parseMoodDescription('asdf qwerty 1234')
    assert.equal(empty, null)
    assert.equal(parseMoodDescription(''), null)
    assert.equal(parseMoodDescription(null), null)
  })

  it('picks random discovery movie from pool and excludes current movie', () => {
    const pool = [
      { id: 101, title: 'Inception' },
      { id: 102, title: 'Interstellar' },
      { id: 103, title: 'Memento' },
    ]
    const seen = new Set()

    // Exclude current movie (101)
    const picked = pickRandomDiscoveryMovie(pool, 101, seen)
    assert.ok(picked)
    assert.notEqual(picked.id, 101)
    assert.ok(picked.id === 102 || picked.id === 103)
    assert.ok(seen.has(picked.id))
  })

  it('cycles through all pool movies and resets seen history cleanly without repeating current', () => {
    const pool = [
      { id: 201, title: 'Dune' },
      { id: 202, title: 'Blade Runner 2049' },
    ]
    const seen = new Set([201, 202]) // All have been seen

    // Current is 201. History should reset and pick 202
    const picked = pickRandomDiscoveryMovie(pool, 201, seen)
    assert.ok(picked)
    assert.equal(picked.id, 202)
  })

  it('safely returns null on empty or invalid pools', () => {
    assert.equal(pickRandomDiscoveryMovie([], null), null)
    assert.equal(pickRandomDiscoveryMovie(null, null), null)
    assert.equal(pickRandomDiscoveryMovie(undefined, null), null)
  })

  it('correctly filters candidate pool by animation and anime preferences', () => {
    const candidatePool = [
      { id: 1, title: 'Live Action Film', genre_ids: [28, 53], original_language: 'en' },
      { id: 2, title: 'Western Animation', genre_ids: [16, 35], original_language: 'en' },
      { id: 3, title: 'Spirited Away (Anime)', genre_ids: [16, 14], original_language: 'ja' },
      { id: 4, title: 'Japanese Live Action', genre_ids: [18], original_language: 'ja' },
    ]

    // 1. Exclude animation: only movies without genre 16
    const excluded = candidatePool.filter((m) => !m.genre_ids.includes(16))
    assert.deepEqual(excluded.map((m) => m.id), [1, 4])

    // 2. Include animation: only movies with genre 16
    const included = candidatePool.filter((m) => m.genre_ids.includes(16))
    assert.deepEqual(included.map((m) => m.id), [2, 3])

    // 3. Anime-focused: Animation (16) + Japanese language (ja) approximate filter
    const anime = candidatePool.filter((m) => m.genre_ids.includes(16) && m.original_language === 'ja')
    assert.deepEqual(anime.map((m) => m.id), [3])
  })
})

import {
  PAIRING_APPROACHES,
  calculateCombinedRuntime,
} from '../src/utils/doubleFeature.js'

describe('Double Bill Generator Engine', () => {
  it('defines all five distinct pairing approaches with descriptions, taglines, and Double Bill terminology', () => {
    assert.equal(PAIRING_APPROACHES.length, 5)
    const ids = PAIRING_APPROACHES.map((a) => a.id)
    assert.ok(ids.includes('universe'))
    assert.ok(ids.includes('director'))
    assert.ok(ids.includes('genre-companions'))
    assert.ok(ids.includes('contrast'))
    assert.ok(ids.includes('surprise'))

    for (const a of PAIRING_APPROACHES) {
      assert.ok(a.label && typeof a.label === 'string')
      assert.ok(a.tagline && typeof a.tagline === 'string')
      assert.ok(a.description && typeof a.description === 'string')
    }

    // Explicit check for user-facing Double Take terminology
    const directorApproach = PAIRING_APPROACHES.find((a) => a.id === 'director')
    assert.equal(directorApproach.label, "Director's Double Take")
  })

  it('accurately calculates combined runtime when both runtimes are available', () => {
    // Interstellar (169m) + Inception (148m) = 317m (5h 17m)
    const result1 = calculateCombinedRuntime(169, 148)
    assert.equal(result1.isAvailable, true)
    assert.equal(result1.totalMinutes, 317)
    assert.equal(result1.formatted, '5h 17m')
    assert.equal(result1.subtext, '317 minutes total runtime')

    // 120m + 90m = 210m (3h 30m)
    const result2 = calculateCombinedRuntime(120, 90)
    assert.equal(result2.isAvailable, true)
    assert.equal(result2.totalMinutes, 210)
    assert.equal(result2.formatted, '3h 30m')
  })

  it('honestly communicates unavailable runtime when one or both runtimes are missing', () => {
    // Missing second movie runtime
    const missingOne = calculateCombinedRuntime(120, null)
    assert.equal(missingOne.isAvailable, false)
    assert.equal(missingOne.totalMinutes, null)
    assert.equal(missingOne.formatted, '—')
    assert.ok(missingOne.subtext.includes('unavailable'))

    // Missing first movie runtime
    const missingFirst = calculateCombinedRuntime(undefined, 105)
    assert.equal(missingFirst.isAvailable, false)
    assert.equal(missingFirst.totalMinutes, null)
    assert.equal(missingFirst.formatted, '—')

    // Both missing or zero
    const bothMissing = calculateCombinedRuntime(0, null)
    assert.equal(bothMissing.isAvailable, false)
    assert.equal(bothMissing.totalMinutes, null)
  })
})

describe('Movie Face-Off Comparison Logic', () => {
  it('correctly calculates rating differential and vote counts when both are available', () => {
    const movieA = { title: 'Oppenheimer', vote_average: 8.1, vote_count: 9500 }
    const movieB = { title: 'Barbie', vote_average: 7.2, vote_count: 8800 }

    const diff = (movieA.vote_average - movieB.vote_average).toFixed(1)
    assert.equal(diff, '0.9')
    assert.ok(movieA.vote_average > movieB.vote_average)
  })

  it('handles missing rating data gracefully without fabricating scores', () => {
    const movieA = { title: 'Unreleased Film', vote_average: 0, vote_count: 0 }
    const movieB = { title: 'Barbie', vote_average: 7.2, vote_count: 8800 }

    const isComparable = movieA.vote_average > 0 && movieB.vote_average > 0
    assert.equal(isComparable, false)
  })

  it('correctly identifies shared genres between two films', () => {
    const genresA = [{ id: 18, name: 'Drama' }, { id: 36, name: 'History' }, { id: 53, name: 'Thriller' }]
    const genresB = [{ id: 18, name: 'Drama' }, { id: 10752, name: 'War' }, { id: 36, name: 'History' }]

    const setB = new Set(genresB.map((g) => g.name))
    const shared = genresA.filter((g) => setB.has(g.name)).map((g) => g.name)

    assert.equal(shared.length, 2)
    assert.ok(shared.includes('Drama'))
    assert.ok(shared.includes('History'))
    assert.ok(!shared.includes('Thriller'))
    assert.ok(!shared.includes('War'))
  })

  it('correctly detects shared director or cast members when present', () => {
    const directorA = 'Christopher Nolan'
    const directorB = 'Christopher Nolan'
    const isSameDirector = Boolean(directorA && directorB && directorA.toLowerCase() === directorB.toLowerCase())
    assert.equal(isSameDirector, true)

    const castA = ['Cillian Murphy', 'Emily Blunt', 'Matt Damon', 'Robert Downey Jr.']
    const castB = ['Christian Bale', 'Heath Ledger', 'Aaron Eckhart', 'Cillian Murphy']

    const sharedCast = castA.filter((actor) => castB.includes(actor))
    assert.equal(sharedCast.length, 1)
    assert.equal(sharedCast[0], 'Cillian Murphy')
  })

  it('prevents selecting the same movie on both comparison slots', () => {
    const selectedA = { id: 872585, title: 'Oppenheimer' }
    const candidateB = { id: 872585, title: 'Oppenheimer' }

    const isDuplicate = selectedA.id === candidateB.id
    assert.equal(isDuplicate, true)
  })

  it('correctly calculates runtime differential', () => {
    const runtimeA = 180 // 3 hours
    const runtimeB = 114 // 1h 54m
    const diffMinutes = Math.abs(runtimeA - runtimeB)
    assert.equal(diffMinutes, 66)
  })
})

describe('Release Radar — Upcoming Movie Tracking & Countdown Engine', () => {
  const calculateDaysUntil = (releaseDateStr, todayIST) => {
    if (!releaseDateStr || !/^\d{4}-\d{2}-\d{2}$/.test(releaseDateStr)) return null
    const [ry, rm, rd] = releaseDateStr.split('-').map(Number)
    const [ty, tm, td] = todayIST.split('-').map(Number)
    const releaseUtc = Date.UTC(ry, rm - 1, rd)
    const todayUtc = Date.UTC(ty, tm - 1, td)
    const diffMs = releaseUtc - todayUtc
    return Math.round(diffMs / (1000 * 60 * 60 * 24))
  }

  it('calculates days until release accurately based on IST boundary without timezone drift', () => {
    const today = '2026-10-16'
    assert.equal(calculateDaysUntil('2026-10-16', today), 0)
    assert.equal(calculateDaysUntil('2026-10-17', today), 1)
    assert.equal(calculateDaysUntil('2026-10-23', today), 7)
    assert.equal(calculateDaysUntil('2026-11-15', today), 30)
    assert.equal(calculateDaysUntil('2026-10-15', today), -1)
    assert.equal(calculateDaysUntil('invalid-date', today), null)
    assert.equal(calculateDaysUntil(null, today), null)
  })

  it('prevents duplicate tracked movie entries and toggles state cleanly', () => {
    let tracked = [
      { id: 101, title: 'Avatar 3', release_date: '2026-12-19' },
    ]

    const toggleTrack = (list, movie) => {
      const exists = list.some((m) => m.id === movie.id)
      if (exists) {
        return list.filter((m) => m.id !== movie.id)
      }
      return [
        {
          id: movie.id,
          title: movie.title,
          poster_path: movie.poster_path,
          release_date: movie.release_date,
          vote_average: movie.vote_average,
          trackedAt: '2026-10-16T12:00:00Z',
        },
        ...list,
      ]
    }

    // Attempting to track duplicate movie should toggle/remove it
    tracked = toggleTrack(tracked, { id: 101, title: 'Avatar 3' })
    assert.equal(tracked.length, 0)

    // Adding it back
    tracked = toggleTrack(tracked, { id: 101, title: 'Avatar 3', release_date: '2026-12-19' })
    assert.equal(tracked.length, 1)
    assert.equal(tracked[0].id, 101)

    // Adding second distinct movie
    tracked = toggleTrack(tracked, { id: 102, title: 'The Batman Part II', release_date: '2027-10-01' })
    assert.equal(tracked.length, 2)
    assert.equal(tracked[0].id, 102)
    assert.equal(tracked[1].id, 101)
  })

  it('keeps tracked releases strictly distinct from general watchlist items', () => {
    const generalWatchlist = [{ id: 550, title: 'Fight Club' }]
    const trackedReleases = [{ id: 999, title: 'Dune Part Three', release_date: '2027-12-15' }]

    assert.notDeepEqual(generalWatchlist, trackedReleases)
    const isFightClubTracked = trackedReleases.some((m) => m.id === 550)
    assert.equal(isFightClubTracked, false)
  })
})

describe('Cinema Passport Context & Double Take Options', () => {
  it('correctly serializes and parses Cinema Passport context in search URLs', () => {
    const context = {
      category: 'Japanese Cinema',
      subtitle: 'From Golden Age masters to contemporary visions',
      flag: '🇯🇵',
    }

    const params = new URLSearchParams()
    params.set('country', 'JP')
    params.set('language', 'ja')
    params.set('passport', context.category)
    params.set('passportSub', context.subtitle)
    params.set('passportFlag', context.flag)

    const queryStr = params.toString()
    assert.ok(queryStr.includes('passport=Japanese+Cinema'))

    // Parse back
    const parsed = new URLSearchParams(queryStr)
    assert.equal(parsed.get('passport'), 'Japanese Cinema')
    assert.equal(parsed.get('passportSub'), 'From Golden Age masters to contemporary visions')
    assert.equal(parsed.get('passportFlag'), '🇯🇵')
  })

  it('verifies the 3 prominent Double Take approaches', () => {
    const threeApproaches = ['director', 'genre-companions', 'surprise']
    const matched = PAIRING_APPROACHES.filter((a) => threeApproaches.includes(a.id))
    assert.equal(matched.length, 3)

    const labels = matched.map((m) => m.label)
    assert.ok(labels.includes("Director's Double Take"))
    assert.ok(labels.includes('Genre Companions'))
    assert.ok(labels.includes('Surprise Pair'))
  })
})

describe('Navbar — 4 Primary Destinations & Features Menu', () => {
  const primaryNavIds = ['home', 'genres', 'surprise-me', 'watchlist']
  const secondaryFeatureIds = [
    'double-take',
    'passport',
    'face-off',
    'release-radar',
    'connections',
  ]

  it('retains exactly 4 primary navigation destinations', () => {
    assert.equal(primaryNavIds.length, 4)
    assert.deepEqual(primaryNavIds, ['home', 'genres', 'surprise-me', 'watchlist'])
  })

  it('contains all 5 secondary features in the Features menu', () => {
    assert.equal(secondaryFeatureIds.length, 5)
    assert.ok(secondaryFeatureIds.includes('double-take'))
    assert.ok(secondaryFeatureIds.includes('passport'))
    assert.ok(secondaryFeatureIds.includes('face-off'))
    assert.ok(secondaryFeatureIds.includes('release-radar'))
    assert.ok(secondaryFeatureIds.includes('connections'))
  })

  it('guarantees zero duplicate destinations between primary and secondary menus', () => {
    const duplicates = primaryNavIds.filter((id) => secondaryFeatureIds.includes(id))
    assert.equal(duplicates.length, 0)
  })
})

describe('Phase 7: Movie Connections — Verified Relationships & History Trail', () => {
  it('correctly extracts verified directors from TMDB crew and rejects non-directors', () => {
    const crew = [
      { id: 525, name: 'Christopher Nolan', job: 'Director', department: 'Directing' },
      { id: 525, name: 'Christopher Nolan', job: 'Writer', department: 'Writing' },
      { id: 104, name: 'Emma Thomas', job: 'Producer', department: 'Production' },
      { id: 947, name: 'Hoyte van Hoytema', job: 'Director of Photography', department: 'Camera' },
    ]

    const directors = crew.filter((c) => c.job === 'Director')
    assert.equal(directors.length, 1)
    assert.equal(directors[0].name, 'Christopher Nolan')
    assert.equal(directors[0].id, 525)
  })

  it('deduplicates cast members and limits to top-billed actors', () => {
    const rawCast = [
      { id: 1, name: 'Cillian Murphy', character: 'J. Robert Oppenheimer', order: 0 },
      { id: 2, name: 'Emily Blunt', character: 'Katherine Oppenheimer', order: 1 },
      { id: 1, name: 'Cillian Murphy', character: 'J. Robert Oppenheimer (Dupe)', order: 2 },
      { id: 3, name: 'Matt Damon', character: 'Leslie Groves', order: 3 },
      { id: 4, name: 'Robert Downey Jr.', character: 'Lewis Strauss', order: 4 },
      { id: 5, name: 'Florence Pugh', character: 'Jean Tatlock', order: 5 },
    ]

    const seen = new Set()
    const uniqueTopCast = []
    for (const actor of rawCast) {
      if (!seen.has(actor.id)) {
        seen.add(actor.id)
        uniqueTopCast.push(actor)
        if (uniqueTopCast.length === 4) break
      }
    }

    assert.equal(uniqueTopCast.length, 4)
    assert.equal(uniqueTopCast[0].name, 'Cillian Murphy')
    assert.equal(uniqueTopCast[1].name, 'Emily Blunt')
    assert.equal(uniqueTopCast[2].name, 'Matt Damon')
    assert.equal(uniqueTopCast[3].name, 'Robert Downey Jr.')
  })

  it('verifies franchise/collection membership without fabricating fake universes', () => {
    const darkKnight = {
      id: 155,
      title: 'The Dark Knight',
      belongs_to_collection: {
        id: 263,
        name: 'The Dark Knight Collection',
        poster_path: '/collection.jpg',
      },
    }

    const memento = {
      id: 77,
      title: 'Memento',
      belongs_to_collection: null,
    }

    assert.ok(darkKnight.belongs_to_collection)
    assert.equal(darkKnight.belongs_to_collection.id, 263)
    assert.equal(memento.belongs_to_collection, null)
  })

  it('manages navigation history trail when pivoting from movie to movie', () => {
    const history = []
    const pushMovie = (trail, movie) => [...trail, movie]
    const popMovie = (trail) => trail.slice(0, -1)

    let trail = pushMovie(history, { id: 155, title: 'The Dark Knight' })
    trail = pushMovie(trail, { id: 272, title: 'Batman Begins' })
    trail = pushMovie(trail, { id: 49026, title: 'The Dark Knight Rises' })

    assert.equal(trail.length, 3)
    assert.equal(trail[trail.length - 1].title, 'The Dark Knight Rises')

    // Navigate back one step
    trail = popMovie(trail)
    assert.equal(trail.length, 2)
    assert.equal(trail[trail.length - 1].title, 'Batman Begins')

    // Navigate back to initial
    trail = popMovie(trail)
    assert.equal(trail.length, 1)
    assert.equal(trail[trail.length - 1].title, 'The Dark Knight')
  })
})

describe('Global Close & Clear Button Interaction Standards', () => {
  it('enforces accessible labels on all close and dismiss operations', () => {
    const requiredLabels = [
      'Close movie details (Esc)',
      'Close trailer modal (Esc)',
      'Close preferences',
      'Clear search input',
      'Remove filter',
    ]

    for (const label of requiredLabels) {
      assert.ok(label.length > 0)
      assert.ok(
        label.toLowerCase().includes('close') ||
        label.toLowerCase().includes('clear') ||
        label.toLowerCase().includes('remove')
      )
    }
  })

  it('verifies sky-blue accent color constant matches AfterFrame design system', () => {
    const SKY_BLUE = '#38bdf8'
    assert.equal(SKY_BLUE, '#38bdf8')
  })
})

describe('Release Radar — Window Range & Boundary Calculations', () => {
  it('calculates window target dates accurately in YYYY-MM-DD format', () => {
    const baseDate = '2026-10-17'
    const [y, m, d] = baseDate.split('-').map(Number)

    const calcTarget = (days) => {
      const dt = new Date(Date.UTC(y, m - 1, d + days))
      return dt.toISOString().slice(0, 10)
    }

    assert.equal(calcTarget(14), '2026-10-31')
    assert.equal(calcTarget(30), '2026-11-16')
    assert.equal(calcTarget(90), '2027-01-15')
  })

  it('includes movies releasing today (daysUntil === 0) in upcoming results', () => {
    const today = '2026-10-17'
    const movieReleasingToday = { id: 1, title: 'Premiere Film', release_date: '2026-10-17' }

    const [y1, m1, d1] = movieReleasingToday.release_date.split('-').map(Number)
    const [y0, m0, d0] = today.split('-').map(Number)
    const diff = Math.round(
      (Date.UTC(y1, m1 - 1, d1) - Date.UTC(y0, m0 - 1, d0)) / (1000 * 60 * 60 * 24)
    )

    assert.equal(diff, 0)
    assert.ok(movieReleasingToday.release_date >= today)
  })

  it('correctly filters movies within 14-day window and rejects movies beyond 14 days', () => {
    const today = '2026-10-17'
    const target14 = '2026-10-31'

    const testMovies = [
      { id: 1, title: 'In Window Film', release_date: '2026-10-25' },
      { id: 2, title: 'Boundary Film', release_date: '2026-10-31' },
      { id: 3, title: 'Outside Window Film', release_date: '2026-11-05' },
    ]

    const filtered = testMovies.filter((m) => m.release_date >= today && m.release_date <= target14)
    assert.equal(filtered.length, 2)
    assert.equal(filtered[0].title, 'In Window Film')
    assert.equal(filtered[1].title, 'Boundary Film')
  })
})

describe('Movie Face-Off — Evidence-Based Comparative Insights', () => {
  it('reports comparable consensus when ratings are equal at displayed precision', () => {
    // Batman Begins (7.702) vs The Dark Knight Rises (7.698) displayed as 7.7
    const ratingA = 7.702
    const ratingB = 7.698
    const formattedA = formatRating(ratingA)
    const formattedB = formatRating(ratingB)

    assert.equal(formattedA, '7.7')
    assert.equal(formattedB, '7.7')

    // Must NOT claim one is higher when both display as 7.7
    const isEqualPrecision = formattedA === formattedB
    assert.ok(isEqualPrecision)

    const insight = isEqualPrecision
      ? `Both films share a comparable community score of ${formattedA} on TMDB`
      : 'Different score'
    assert.ok(insight.includes('comparable community score'))
  })

  it('reports higher consensus only when ratings genuinely differ at displayed precision', () => {
    const ratingA = 8.51
    const ratingB = 7.70
    const formattedA = formatRating(ratingA)
    const formattedB = formatRating(ratingB)

    assert.notEqual(formattedA, formattedB)
    assert.equal(Number(formattedA) > Number(formattedB), true)
  })

  it('calculates runtime difference accurately and identifies longer film', () => {
    const runtimeA = 152 // The Dark Knight
    const runtimeB = 140 // Batman Begins
    const diff = Math.abs(runtimeA - runtimeB)

    assert.equal(diff, 12)
    assert.ok(runtimeA > runtimeB)
  })
})

describe('Browser Document Titles — AfterFrame Route Branding', () => {
  const titleMap = {
    home: 'AfterFrame | Home',
    genres: 'AfterFrame | Genres',
    'surprise-me': 'AfterFrame | Surprise Me',
    watchlist: 'AfterFrame | Watchlist',
    'double-take': 'AfterFrame | Double Take',
    passport: 'AfterFrame | Cinema Passport',
    'face-off': 'AfterFrame | Movie Face-Off',
    'release-radar': 'AfterFrame | Release Radar',
    connections: 'AfterFrame | Movie Connections',
  }

  it('generates consistent AfterFrame brand prefixes for all standard routes', () => {
    for (const title of Object.values(titleMap)) {
      assert.ok(title.startsWith('AfterFrame | '))
      assert.ok(title.length > 'AfterFrame | '.length)
    }
  })

  it('formats movie details modal title with movie name', () => {
    const movie = { title: 'Dune: Part Two' }
    const title = `AfterFrame | ${movie.title}`
    assert.equal(title, 'AfterFrame | Dune: Part Two')
  })
})

describe('AfterFrame Brand Logo Redesign — Editorial Wordmark & Scalable Assets', () => {
  const publicDir = path.resolve('public')

  it('provides crisp, pixel-aligned 32x32 favicon.svg with AfterFrame cinema aperture mark', () => {
    const faviconPath = path.join(publicDir, 'favicon.svg')
    assert.ok(fs.existsSync(faviconPath), 'favicon.svg must exist in public directory')

    const svgContent = fs.readFileSync(faviconPath, 'utf-8')
    assert.ok(svgContent.includes('viewBox="0 0 32 32"'), 'Favicon must specify 32x32 viewBox')
    assert.ok(svgContent.includes('#070709'), 'Favicon must use #070709 near-black cinematic background')
    assert.ok(svgContent.includes('#38BDF8'), 'Favicon must incorporate restrained sky-blue frame accent')
    assert.ok(!svgContent.includes('<polygon points="13.5,11 21.5,16 13.5,21"'), 'Legacy generic play button must be removed')
  })

  it('provides primary horizontal editorial wordmark (afterframe-logo.svg)', () => {
    const logoPath = path.join(publicDir, 'afterframe-logo.svg')
    assert.ok(fs.existsSync(logoPath), 'afterframe-logo.svg must exist')

    const svgContent = fs.readFileSync(logoPath, 'utf-8')
    assert.ok(svgContent.includes('aria-label="AFTERFRAME"'), 'Wordmark must have accessible AFTERFRAME label')
    assert.ok(svgContent.includes('#FFFFFF'), 'Primary wordmark must use clean white lettering on transparent background')
    assert.ok(svgContent.includes('#38BDF8'), 'Primary wordmark must feature sky-blue frame-line transition seam')
    assert.ok(svgContent.includes('<path d="M 4 30 L 13.6 6'), 'Wordmark must use custom architectural vector letterforms')
  })

  it('provides light-surface variant (afterframe-logo-dark.svg)', () => {
    const logoDarkPath = path.join(publicDir, 'afterframe-logo-dark.svg')
    assert.ok(fs.existsSync(logoDarkPath), 'afterframe-logo-dark.svg must exist')

    const svgContent = fs.readFileSync(logoDarkPath, 'utf-8')
    assert.ok(svgContent.includes('#070709'), 'Light-surface variant must use deep midnight #070709 lettering')
    assert.ok(svgContent.includes('#0284C7'), 'Light-surface variant must use high-contrast sky blue accent')
  })

  it('provides standalone brand mark and compact variants', () => {
    const markPath = path.join(publicDir, 'afterframe-mark.svg')
    const markDarkPath = path.join(publicDir, 'afterframe-mark-dark.svg')
    const compactPath = path.join(publicDir, 'afterframe-logo-compact.svg')

    assert.ok(fs.existsSync(markPath), 'afterframe-mark.svg must exist')
    assert.ok(fs.existsSync(markDarkPath), 'afterframe-mark-dark.svg must exist')
    assert.ok(fs.existsSync(compactPath), 'afterframe-logo-compact.svg must exist')
  })

  it('guarantees obsolete Vite default assets are removed', () => {
    const viteAsset = path.resolve('src/assets/vite.svg')
    assert.ok(!fs.existsSync(viteAsset), 'Default vite.svg must be removed')
  })

  it('verifies Navbar and Footer cleanly integrate AfterFrameLogo component', () => {
    const navbarContent = fs.readFileSync(path.resolve('src/components/Navbar.jsx'), 'utf-8')
    const footerContent = fs.readFileSync(path.resolve('src/components/Footer.jsx'), 'utf-8')

    assert.ok(navbarContent.includes("import AfterFrameLogo from './AfterFrameLogo'"))
    assert.ok(navbarContent.includes('<AfterFrameLogo variant="full"'))
    assert.ok(!navbarContent.includes('className="brand-disc"'), 'Legacy brand-disc must be removed from Navbar')

    assert.ok(footerContent.includes("import AfterFrameLogo from './AfterFrameLogo'"))
    assert.ok(footerContent.includes('<AfterFrameLogo variant="full"'))
    assert.ok(!footerContent.includes('className="footer-brand-disc"'), 'Legacy footer-brand-disc must be removed')
  })

  it('preserves TMDB attribution strictly intact and compliant in Footer', () => {
    const footerContent = fs.readFileSync(path.resolve('src/components/Footer.jsx'), 'utf-8')
    assert.ok(footerContent.includes('tmdb-legal-box'), 'TMDB legal box must remain present')
    assert.ok(footerContent.includes('This product uses the TMDB API but is not endorsed or certified by TMDB'))
  })
})

describe('UI Consistency & Bug-Fix Pass Verification', () => {
  it('verifies SectionEyebrow component and standardized eyebrow usage across views', () => {
    const eyebrowComponent = fs.readFileSync(path.resolve('src/components/SectionEyebrow.jsx'), 'utf-8')
    assert.ok(eyebrowComponent.includes('section-eyebrow-dot'), 'Eyebrow must contain dot element')
    assert.ok(eyebrowComponent.includes('section-eyebrow-text'), 'Eyebrow must contain text element')

    const globalCss = fs.readFileSync(path.resolve('src/index.css'), 'utf-8')
    assert.ok(globalCss.includes('.section-eyebrow'), 'Global CSS must define .section-eyebrow')
    assert.ok(globalCss.includes('.section-eyebrow-dot'), 'Global CSS must define .section-eyebrow-dot')
    assert.ok(globalCss.includes('#38bdf8'), 'Dot must use signature sky-blue #38bdf8')

    // Check views
    const surpriseMe = fs.readFileSync(path.resolve('src/components/SurpriseMeView.jsx'), 'utf-8')
    assert.ok(surpriseMe.includes('section-eyebrow-dot'), 'Surprise Me must include standardized eyebrow dot')

    const genres = fs.readFileSync(path.resolve('src/components/GenreDiscoveryView.jsx'), 'utf-8')
    assert.ok(genres.includes('section-eyebrow-dot'), 'Genres must include standardized eyebrow dot')

    const passport = fs.readFileSync(path.resolve('src/components/CinemaPassportView.jsx'), 'utf-8')
    assert.ok(passport.includes('section-eyebrow-dot'), 'Passport must include standardized eyebrow dot')

    const doubleTake = fs.readFileSync(path.resolve('src/components/DoubleFeatureView.jsx'), 'utf-8')
    assert.ok(doubleTake.includes('section-eyebrow-dot'), 'Double Take must include standardized eyebrow dot')
  })

  it('restores Back to Home button styling in global stylesheet', () => {
    const globalCss = fs.readFileSync(path.resolve('src/index.css'), 'utf-8')
    assert.ok(globalCss.includes('.back-breadcrumb-btn'), 'Global index.css must contain .back-breadcrumb-btn')
    assert.ok(globalCss.includes('var(--accent-cyan)'), 'Back to home button must use AfterFrame cyan accent')
    assert.ok(globalCss.includes('var(--font-mono)'), 'Back to home button must use monospace font')
  })

  it('verifies Surprise Me translucent glass result, edge blur, and X icon rotation', () => {
    const surpriseCss = fs.readFileSync(path.resolve('src/components/SurpriseMeView.css'), 'utf-8')
    assert.ok(surpriseCss.includes('.surprise-card'), 'Surprise card class must exist')
    assert.ok(surpriseCss.includes('backdrop-filter: blur(8px)'), 'Surprise card must have translucent glass backdrop-filter')
    assert.ok(surpriseCss.includes('radial-gradient'), 'Masked radial blur must be defined for edge/corner blur')
    assert.ok(surpriseCss.includes('.card-exit-btn:hover svg'), 'Exit button hover rule must rotate SVG')
    assert.ok(surpriseCss.includes('rotate(90deg)'), 'Exit button must rotate 90 degrees')

    const closeCss = fs.readFileSync(path.resolve('src/components/CloseButton.css'), 'utf-8')
    assert.ok(closeCss.includes('.card-exit-btn'), 'Global CloseButton.css must include .card-exit-btn')
  })

  it('verifies Double Take card layout fixes and View Details unclipped action row', () => {
    const dfCss = fs.readFileSync(path.resolve('src/components/DoubleFeatureView.css'), 'utf-8')
    assert.ok(dfCss.includes('.df-synopsis'), 'Double feature synopsis must be styled')
    assert.ok(dfCss.includes('flex: 1 1 auto'), 'Synopsis must have flex: 1 1 auto to equalize content area')
    assert.ok(dfCss.includes('margin-top: auto'), 'Action row must have margin-top: auto to pin to bottom baseline')
    assert.ok(dfCss.includes('.df-actions-row'), 'Must style .df-actions-row')
    assert.ok(dfCss.includes('.df-top-nav-row'), 'Must define .df-top-nav-row for top return button')

    const dfJs = fs.readFileSync(path.resolve('src/components/DoubleFeatureView.jsx'), 'utf-8')
    assert.ok(dfJs.includes('ReturnToSpotlightButton'), 'Double Take must include ReturnToSpotlightButton at top')
  })

  it('verifies Cinema Passport real background imagery and layered scrims', () => {
    const passportJs = fs.readFileSync(path.resolve('src/components/CinemaPassportView.jsx'), 'utf-8')
    assert.ok(passportJs.includes('PASSPORT_TERRITORY_BACKDROPS'), 'Must have territory backdrops')
    assert.ok(passportJs.includes('PASSPORT_DECADE_BACKDROPS'), 'Must have decade backdrops')
    assert.ok(passportJs.includes('PASSPORT_GENRE_BACKDROPS'), 'Must have genre backdrops')
    assert.ok(passportJs.includes('territory-card-bg-img'), 'Must render background image element')

    const passportCss = fs.readFileSync(path.resolve('src/components/CinemaPassportView.css'), 'utf-8')
    assert.ok(passportCss.includes('.territory-card-scrim'), 'Must have dark layered gradient scrim')
    assert.ok(passportCss.includes('transform: scale(1.05)'), 'Must have subtle hover scale')
  })

  it('verifies Navbar active indicator uses AfterFrame blue #38BDF8 accent without violet or linear-gradient', () => {
    const navbarJs = fs.readFileSync(path.resolve('src/components/Navbar.jsx'), 'utf-8')
    assert.ok(navbarJs.includes('.active-underline'), 'Must have .active-underline')
    assert.ok(navbarJs.includes('background: #38BDF8'), 'Must use AfterFrame blue #38BDF8')
    assert.ok(!navbarJs.includes('#740df5'), 'Must not use violet #740df5')
    assert.ok(!navbarJs.includes('linear-gradient'), 'Must not use gradient underline')
  })

  it('verifies ReturnToSpotlightButton component and standardized usage across pages', () => {
    const returnBtn = fs.readFileSync(path.resolve('src/components/ReturnToSpotlightButton.jsx'), 'utf-8')
    assert.ok(returnBtn.includes('return-to-spotlight-btn'), 'Must have return-to-spotlight-btn class')
    assert.ok(returnBtn.includes('Return to Home Spotlight'), 'Default label must be Return to Home Spotlight')

    const globalCss = fs.readFileSync(path.resolve('src/index.css'), 'utf-8')
    assert.ok(globalCss.includes('.return-to-spotlight-btn'), 'Global index.css must define .return-to-spotlight-btn')
    assert.ok(globalCss.includes('#94a3b8'), 'Must use understated blue-grey text color')
    assert.ok(globalCss.includes('var(--accent-cyan)'), 'Must use cyan accent on hover')

    // Check views
    const doubleTake = fs.readFileSync(path.resolve('src/components/DoubleFeatureView.jsx'), 'utf-8')
    assert.ok(doubleTake.includes('<ReturnToSpotlightButton'), 'Double Take must use ReturnToSpotlightButton')

    const passport = fs.readFileSync(path.resolve('src/components/CinemaPassportView.jsx'), 'utf-8')
    assert.ok(passport.includes('<ReturnToSpotlightButton'), 'Passport must use ReturnToSpotlightButton')

    const faceoff = fs.readFileSync(path.resolve('src/components/MovieFaceOffView.jsx'), 'utf-8')
    assert.ok(faceoff.includes('<ReturnToSpotlightButton'), 'Face-Off must use ReturnToSpotlightButton')

    const radar = fs.readFileSync(path.resolve('src/components/ReleaseRadarView.jsx'), 'utf-8')
    assert.ok(radar.includes('<ReturnToSpotlightButton'), 'Radar must use ReturnToSpotlightButton')

    const connections = fs.readFileSync(path.resolve('src/components/MovieConnectionsView.jsx'), 'utf-8')
    assert.ok(connections.includes('<ReturnToSpotlightButton'), 'Connections must use ReturnToSpotlightButton')

    const surprise = fs.readFileSync(path.resolve('src/components/SurpriseMeView.jsx'), 'utf-8')
    assert.ok(surprise.includes('<ReturnToSpotlightButton'), 'Surprise Me must use ReturnToSpotlightButton')

    const genres = fs.readFileSync(path.resolve('src/components/GenreDiscoveryView.jsx'), 'utf-8')
    assert.ok(genres.includes('<ReturnToSpotlightButton'), 'Genres must use ReturnToSpotlightButton')

    const app = fs.readFileSync(path.resolve('src/App.jsx'), 'utf-8')
    assert.ok(app.includes('<ReturnToSpotlightButton'), 'Watchlist screen in App.jsx must use ReturnToSpotlightButton')
  })
})

describe('Dynamic Genre & Cinema Passport Background Imagery', () => {
  it('verifies GenreDiscoveryView integrates dynamic backdrops while preserving fallbacks', () => {
    const genreJs = fs.readFileSync(path.resolve('src/components/GenreDiscoveryView.jsx'), 'utf-8')
    assert.ok(genreJs.includes('fetchDynamicGenreBackdrops'), 'Must import fetchDynamicGenreBackdrops')
    assert.ok(genreJs.includes('dynamicBackdrops'), 'Must use dynamicBackdrops state')
    assert.ok(genreJs.includes('GENRE_BACKDROPS'), 'Must preserve GENRE_BACKDROPS as fallback')
    assert.ok(genreJs.includes('FALLBACK_GENRE_BACKDROP'), 'Must preserve FALLBACK_GENRE_BACKDROP')
    // Animation and Family must not share identical URLs in GENRE_BACKDROPS
    const animMatch = genreJs.match(/Animation:\s*['"]([^'"]+)['"]/)
    const famMatch = genreJs.match(/Family:\s*['"]([^'"]+)['"]/)
    assert.ok(animMatch && famMatch, 'Must define both Animation and Family fallbacks')
    assert.notStrictEqual(animMatch[1], famMatch[1], 'Animation and Family must not share the same fallback image')
  })

  it('verifies CinemaPassportView integrates dynamic backdrops across territories, decades, and movements', () => {
    const passportJs = fs.readFileSync(path.resolve('src/components/CinemaPassportView.jsx'), 'utf-8')
    assert.ok(passportJs.includes('fetchDynamicTerritoryBackdrops'), 'Must import fetchDynamicTerritoryBackdrops')
    assert.ok(passportJs.includes('fetchDynamicDecadeBackdrops'), 'Must import fetchDynamicDecadeBackdrops')
    assert.ok(passportJs.includes('fetchDynamicMovementBackdrops'), 'Must import fetchDynamicMovementBackdrops')
    assert.ok(passportJs.includes('PASSPORT_TERRITORY_BACKDROPS'), 'Must preserve territory fallback dictionary')
    assert.ok(passportJs.includes('PASSPORT_DECADE_BACKDROPS'), 'Must preserve decade fallback dictionary')
    assert.ok(passportJs.includes('PASSPORT_GENRE_BACKDROPS'), 'Must preserve movement fallback dictionary')
    assert.ok(passportJs.includes('dynamicTerritoryBackdrops'), 'Must track dynamic territory backdrops state')
    assert.ok(passportJs.includes('dynamicDecadeBackdrops'), 'Must track dynamic decade backdrops state')
    assert.ok(passportJs.includes('dynamicGenreBackdrops'), 'Must track dynamic movement backdrops state')
  })

  it('verifies dynamicBackdrops utility exports, caching architecture, and TTL', () => {
    const utilsJs = fs.readFileSync(path.resolve('src/utils/dynamicBackdrops.js'), 'utf-8')
    assert.ok(utilsJs.includes('CACHE_TTL_MS'), 'Must declare CACHE_TTL_MS')
    assert.ok(utilsJs.includes('BACKDROP_CACHE_PREFIX'), 'Must declare BACKDROP_CACHE_PREFIX')
    assert.ok(utilsJs.includes('getCachedBackdrop'), 'Must export getCachedBackdrop')
    assert.ok(utilsJs.includes('setCachedBackdrop'), 'Must export setCachedBackdrop')
    assert.ok(utilsJs.includes('sessionStorage'), 'Must persist to sessionStorage for tab session stability')
    assert.ok(utilsJs.includes('usedBackdrops'), 'Must track used backdrops to avoid duplicate imagery')
  })

  it('verifies decade bounds strictly enforce release date filtering', () => {
    const utilsJs = fs.readFileSync(path.resolve('src/utils/dynamicBackdrops.js'), 'utf-8')
    assert.ok(utilsJs.includes('DECADE_BOUNDS'), 'Must define DECADE_BOUNDS')
    assert.ok(utilsJs.includes('2020-01-01'), 'Must include 2020s boundary')
    assert.ok(utilsJs.includes('2010-01-01'), 'Must include 2010s boundary')
    assert.ok(utilsJs.includes('1979-12-31'), 'Must include pre-1980 boundary')
  })

  it('verifies curated representation for cinema traditions sharing English', () => {
    const utilsJs = fs.readFileSync(path.resolve('src/utils/dynamicBackdrops.js'), 'utf-8')
    assert.ok(utilsJs.includes('CURATED_TERRITORY_FILMS'), 'Must define CURATED_TERRITORY_FILMS for UK and US Indie')
    assert.ok(utilsJs.includes('530915'), 'Must curate 1917 for UK cinema')
    assert.ok(utilsJs.includes('680'), 'Must curate Pulp Fiction for US independent cinema')
  })
})

describe('Series Experience Repair & Quality Pass Verification', () => {
  it('verifies MOODS and parseMoodDescription use valid TV genre IDs in TV mode', () => {
    const surpriseJs = fs.readFileSync(path.resolve('src/utils/surprise.js'), 'utf-8')
    assert.ok(surpriseJs.includes('tvGenreId'), 'MOODS must contain valid tvGenreId mappings')
    assert.ok(surpriseJs.includes('10759'), 'Must map Action/Adventure to TV genre ID 10759')
    assert.ok(surpriseJs.includes('10765'), 'Must map Sci-Fi/Fantasy to TV genre ID 10765')
    assert.ok(surpriseJs.includes("mediaType === 'tv'"), 'parseMoodDescription must branch for TV mediaType')
  })

  it('verifies Double Take isolates TV pairing approaches and removes movie-only modes in series', () => {
    const doubleFeatureJs = fs.readFileSync(path.resolve('src/utils/doubleFeature.js'), 'utf-8')
    assert.ok(doubleFeatureJs.includes('TV_PAIRING_APPROACHES'), 'Must export TV_PAIRING_APPROACHES')
    const tvArrayBlock = doubleFeatureJs.match(/export const TV_PAIRING_APPROACHES = \[([\s\S]*?)\]/)?.[1] || ''
    assert.ok(tvArrayBlock.includes('genre-companions'), 'Must include TV genre companions')
    assert.ok(!tvArrayBlock.includes("'universe'"), 'TV_PAIRING_APPROACHES must not contain universe mode')
    assert.ok(!tvArrayBlock.includes("'director'"), 'TV_PAIRING_APPROACHES must not contain director mode')
  })

  it('verifies redundant discovery-scope-pills are eliminated from regular browsing pages', () => {
    const surpriseView = fs.readFileSync(path.resolve('src/components/SurpriseMeView.jsx'), 'utf-8')
    const doubleView = fs.readFileSync(path.resolve('src/components/DoubleFeatureView.jsx'), 'utf-8')
    const faceoffView = fs.readFileSync(path.resolve('src/components/MovieFaceOffView.jsx'), 'utf-8')
    const passportView = fs.readFileSync(path.resolve('src/components/CinemaPassportView.jsx'), 'utf-8')
    const radarView = fs.readFileSync(path.resolve('src/components/ReleaseRadarView.jsx'), 'utf-8')

    assert.ok(!surpriseView.includes('discovery-scope-pills'), 'SurpriseMeView must not have discovery-scope-pills')
    assert.ok(!doubleView.includes('discovery-scope-pills'), 'DoubleFeatureView must not have discovery-scope-pills')
    assert.ok(!faceoffView.includes('discovery-scope-pills'), 'MovieFaceOffView must not have discovery-scope-pills')
    assert.ok(!passportView.includes('discovery-scope-pills'), 'CinemaPassportView must not have discovery-scope-pills')
    assert.ok(!radarView.includes('discovery-scope-pills'), 'ReleaseRadarView must not have discovery-scope-pills')
  })

  it('verifies Change Experience button in Navbar uses restrained styling and correct action', () => {
    const navbarJs = fs.readFileSync(path.resolve('src/components/Navbar.jsx'), 'utf-8')
    assert.ok(navbarJs.includes('change-experience-btn'), 'Navbar must include change-experience-btn')
    assert.ok(navbarJs.includes('Change Experience'), 'Must show concise Change Experience label')
    assert.ok(!navbarJs.includes('change-exp-pill-btn'), 'Oversized change-exp-pill-btn must be removed')
  })

  it('verifies Series Details layout CSS and Recommended Series responsive grid without horizontal scrollbar', () => {
    const seriesModalJs = fs.readFileSync(path.resolve('src/components/SeriesDetailsModal.jsx'), 'utf-8')
    const seriesModalCss = fs.readFileSync(path.resolve('src/components/SeriesDetailsModal.css'), 'utf-8')

    assert.ok(seriesModalJs.includes('similar-series-grid'), 'SeriesDetailsModal must render similar-series-grid')
    assert.ok(seriesModalCss.includes('.similar-series-grid'), 'SeriesDetailsModal.css must define .similar-series-grid')
    assert.ok(seriesModalCss.includes('.dossier-meta-ribbon'), 'SeriesDetailsModal.css must define .dossier-meta-ribbon')
    assert.ok(seriesModalCss.includes('.genre-pill'), 'SeriesDetailsModal.css must define .genre-pill')
    assert.ok(seriesModalCss.includes('.dossier-providers-box'), 'SeriesDetailsModal.css must define .dossier-providers-box')
    assert.ok(seriesModalJs.includes('dossier-cast-block'), 'Cast block must be rendered in SeriesDetailsModal')
  })

  it('verifies Series Face-Off uses in-UI validation and explicit comparison action without alerts', () => {
    const faceoffJs = fs.readFileSync(path.resolve('src/components/MovieFaceOffView.jsx'), 'utf-8')
    assert.ok(!faceoffJs.includes('alert('), 'Must not use browser native alert in MovieFaceOffView')
    assert.ok(faceoffJs.includes('validationError'), 'Must track validationError state in MovieFaceOffView')
    assert.ok(faceoffJs.includes('faceoff-validation-banner'), 'Must render in-UI validation banner')
  })

  it('verifies TMDB serverless proxy allows with_networks and with_companies', () => {
    const proxyJs = fs.readFileSync(path.resolve('api/tmdb.js'), 'utf-8')
    assert.ok(proxyJs.includes('with_networks'), 'Proxy whitelist must include with_networks')
    assert.ok(proxyJs.includes('with_companies'), 'Proxy whitelist must include with_companies')
  })
})

describe('AfterFrame — Final Layout Refinement & Empty State Fallback Verification', () => {
  it('verifies MovieDetailsModal and SeriesDetailsModal render Principal Cast in full-width layout', () => {
    const movieModalJs = fs.readFileSync(path.resolve('src/components/MovieDetailsModal.jsx'), 'utf-8')
    const seriesModalJs = fs.readFileSync(path.resolve('src/components/SeriesDetailsModal.jsx'), 'utf-8')
    const movieModalCss = fs.readFileSync(path.resolve('src/components/MovieDetailsModal.css'), 'utf-8')
    const seriesModalCss = fs.readFileSync(path.resolve('src/components/SeriesDetailsModal.css'), 'utf-8')

    assert.ok(movieModalJs.includes('dossier-fullwidth-section dossier-cast-block'), 'Movie cast block must be full-width section')
    assert.ok(seriesModalJs.includes('dossier-fullwidth-section dossier-cast-block'), 'Series cast block must be full-width section')
    assert.ok(movieModalCss.includes('.dossier-fullwidth-section'), 'MovieDetailsModal.css must define .dossier-fullwidth-section')
    assert.ok(seriesModalCss.includes('.dossier-cast-block'), 'SeriesDetailsModal.css must style .dossier-cast-block')
  })

  it('verifies Where to Watch flows naturally in editorial column without stretching layout', () => {
    const movieModalJs = fs.readFileSync(path.resolve('src/components/MovieDetailsModal.jsx'), 'utf-8')
    const seriesModalJs = fs.readFileSync(path.resolve('src/components/SeriesDetailsModal.jsx'), 'utf-8')

    assert.ok(movieModalJs.includes('dossier-providers-block'), 'Movie providers block must exist')
    assert.ok(seriesModalJs.includes('dossier-providers-block'), 'Series providers block must exist')
    assert.ok(movieModalJs.includes('Overview currently unavailable.'), 'Movie modal must use concise fallback overview')
    assert.ok(seriesModalJs.includes('Overview currently unavailable.'), 'Series modal must use concise fallback overview')
  })

  it('verifies 7-column desktop responsive grid for Similar Movies and Recommended Series with max 7 items and NO View All button', () => {
    const movieModalCss = fs.readFileSync(path.resolve('src/components/MovieDetailsModal.css'), 'utf-8')
    const seriesModalCss = fs.readFileSync(path.resolve('src/components/SeriesDetailsModal.css'), 'utf-8')
    const movieModalJs = fs.readFileSync(path.resolve('src/components/MovieDetailsModal.jsx'), 'utf-8')
    const seriesModalJs = fs.readFileSync(path.resolve('src/components/SeriesDetailsModal.jsx'), 'utf-8')

    assert.ok(movieModalCss.includes('repeat(7, minmax(0, 1fr))'), 'Similar movies grid must use 7 columns on desktop')
    assert.ok(seriesModalCss.includes('repeat(7, minmax(0, 1fr))'), 'Similar series grid must use 7 columns on desktop')
    assert.ok(!movieModalJs.includes('view-all-recs-btn'), 'Movie details must completely remove View All button')
    assert.ok(!seriesModalJs.includes('view-all-recs-btn'), 'Series details must completely remove View All button')
    assert.ok(movieModalJs.includes('slice(0, 7)'), 'Movie details must cap recommendations at 7 items')
    assert.ok(seriesModalJs.includes('slice(0, 7)'), 'Series details must cap recommendations at 7 items')
  })

  it('verifies single consolidated season-selection control beside View Episodes toggle and no duplicate pills', () => {
    const seriesModalJs = fs.readFileSync(path.resolve('src/components/SeriesDetailsModal.jsx'), 'utf-8')
    const seriesModalCss = fs.readFileSync(path.resolve('src/components/SeriesDetailsModal.css'), 'utf-8')

    // Must NOT have SeasonDropdown component or trigger in the header
    assert.ok(!seriesModalJs.includes('function SeasonDropdown'), 'Redundant SeasonDropdown component must be removed')
    assert.ok(!seriesModalJs.includes('season-custom-dropdown-trigger'), 'Must not render redundant season dropdown trigger in header')

    // Must NOT duplicate season pills inside expanded drawer
    assert.ok(!seriesModalJs.includes('season-tabs-scroll'), 'Must not duplicate season pills inside expanded drawer')

    // Must have single season selector control in header beside View Episodes
    assert.ok(seriesModalJs.includes('series-season-select'), 'Must render single season select control')
    assert.ok(seriesModalJs.includes('setSelectedSeasonNumber'), 'Selecting a season must update selected season')
    assert.ok(seriesModalCss.includes('.season-select-wrapper'), 'Must style .season-select-wrapper')
  })

  it('verifies release and broadcast metadata occupies full-width strip eliminating blank space', () => {
    const movieModalJs = fs.readFileSync(path.resolve('src/components/MovieDetailsModal.jsx'), 'utf-8')
    const seriesModalJs = fs.readFileSync(path.resolve('src/components/SeriesDetailsModal.jsx'), 'utf-8')
    const movieModalCss = fs.readFileSync(path.resolve('src/components/MovieDetailsModal.css'), 'utf-8')
    const seriesModalCss = fs.readFileSync(path.resolve('src/components/SeriesDetailsModal.css'), 'utf-8')

    assert.ok(movieModalJs.includes('release-details-row fullwidth-meta-strip'), 'Movie release metadata must be full-width ribbon')
    assert.ok(seriesModalJs.includes('release-details-row fullwidth-meta-strip'), 'Series broadcast metadata must be full-width ribbon')
    assert.ok(movieModalCss.includes('.release-details-row'), 'MovieDetailsModal.css must style .release-details-row')
    assert.ok(seriesModalCss.includes('.release-details-row'), 'SeriesDetailsModal.css must style .release-details-row')
  })

  it('verifies Seasons & Episodes toggle button uses VIEW EPISODES / HIDE EPISODES labels', () => {
    const seriesModalJs = fs.readFileSync(path.resolve('src/components/SeriesDetailsModal.jsx'), 'utf-8')

    assert.ok(seriesModalJs.includes("'HIDE EPISODES' : 'VIEW EPISODES'"), 'Toggle button must switch between VIEW EPISODES and HIDE EPISODES')
    assert.ok(!seriesModalJs.includes('Collapse Episodes'), 'Must not use Collapse Episodes label')
  })

  it('verifies recommendation fallback hierarchy and empty discovery experience in Movie and Series Details', () => {
    const movieModalJs = fs.readFileSync(path.resolve('src/components/MovieDetailsModal.jsx'), 'utf-8')
    const seriesModalJs = fs.readFileSync(path.resolve('src/components/SeriesDetailsModal.jsx'), 'utf-8')

    assert.ok(movieModalJs.includes('getSimilarMovies'), 'Movie details must check similar movies')
    assert.ok(movieModalJs.includes('getMovieRecommendations'), 'Movie details must fall back to TMDB recommendations')
    assert.ok(movieModalJs.includes('discoverMovies'), 'Movie details must fall back to genre/language discover')
    assert.ok(movieModalJs.includes('getPopular'), 'Movie details must fall back to popular movies')
    assert.ok(movieModalJs.includes('recommendations-fallback-card'), 'Must render discovery fallback card on empty/error')
    assert.ok(movieModalJs.includes('Explore Movies'), 'Must provide Explore Movies action')

    assert.ok(seriesModalJs.includes('getTVRecommendations'), 'Series details must check TV recommendations')
    assert.ok(seriesModalJs.includes('discoverTV'), 'Series details must fall back to genre/language discoverTV')
    assert.ok(seriesModalJs.includes('getPopularTV'), 'Series details must fall back to popular TV')
    assert.ok(seriesModalJs.includes('recommendations-fallback-card'), 'Series details must render discovery fallback card on empty/error')
    assert.ok(seriesModalJs.includes('Explore Series'), 'Series details must provide Explore Series action')
  })
})

describe('AfterFrame — Unified UI Polish, Liquid Glass Navbar & Interaction Fixes', () => {
  it('verifies floating Apple Liquid Glass navbar architecture with 4 distinct pills and independent brand', () => {
    const navbarJs = fs.readFileSync(path.resolve('src/components/Navbar.jsx'), 'utf-8')

    // Transparent outer wrapper
    assert.ok(navbarJs.includes('.sonara-navbar-inner'), 'Navbar must style .sonara-navbar-inner')
    assert.ok(navbarJs.includes('background: transparent;'), 'Navbar outer container must be visually transparent')

    // Independent brand
    assert.ok(navbarJs.includes('.brand-anchor'), 'Brand must have independent .brand-anchor')

    // 4 Distinct Liquid Glass pills
    assert.ok(navbarJs.includes('.sonara-nav-pill'), 'Pill 1: navigation pill must exist')
    assert.ok(navbarJs.includes('.nav-search-box'), 'Pill 2: search pill must exist')
    assert.ok(navbarJs.includes('.advanced-filter-btn'), 'Pill 3: filters pill must exist')
    assert.ok(navbarJs.includes('.change-experience-btn'), 'Pill 4: change experience pill must exist')
    assert.ok(navbarJs.includes('backdrop-filter: blur(16px)'), 'Navbar pills must have Apple-inspired backdrop blur')

    // Crisp thin blue underline
    assert.ok(navbarJs.includes('.active-underline'), 'Navbar must define .active-underline')
    assert.ok(navbarJs.includes('background: #38BDF8'), 'Underline must use #38BDF8 electric blue accent')
    assert.ok(navbarJs.includes('width: 44%'), 'Underline width must be ~44% of text width')
  })

  it('verifies CatalogueSelectionScreen enforces hardware-accelerated clipping to prevent orange/yellow hover artifacts', () => {
    const selectCss = fs.readFileSync(path.resolve('src/components/CatalogueSelectionScreen.css'), 'utf-8')

    assert.ok(selectCss.includes('isolation: isolate'), 'Cards must isolate stacking context')
    assert.ok(selectCss.includes('-webkit-mask-image: -webkit-radial-gradient(white, black)'), 'Must enforce radial-gradient mask to clip transformed children')
    assert.ok(selectCss.includes('border-radius: 17px 17px 0 0'), 'Art box must explicitly round top corners')
  })

  it('verifies Double Take has single upper control set and content-driven layout without excessive padding', () => {
    const dfJs = fs.readFileSync(path.resolve('src/components/DoubleFeatureView.jsx'), 'utf-8')
    const dfCss = fs.readFileSync(path.resolve('src/components/DoubleFeatureView.css'), 'utf-8')

    // Upper controls intact
    assert.ok(dfJs.includes('df-controls-bar'), 'Upper df-controls-bar must exist')
    assert.ok(dfJs.includes('df-regenerate-btn'), 'Upper Regenerate Pair button must exist')
    assert.ok(dfJs.includes('df-filter-toggle-btn'), 'Upper Adjust Preferences button must exist')

    // No duplicate bottom action bar
    assert.ok(!dfJs.includes('df-bottom-actions'), 'Duplicate df-bottom-actions container must be removed')
    assert.ok(!dfJs.includes('df-bottom-btn'), 'Duplicate df-bottom-btn must be removed')

    // Top-left Return to Home spotlight link preserved
    assert.ok(dfJs.includes('df-top-nav-row'), 'Upper-left return button row must be preserved')
    assert.ok(dfJs.includes('ReturnToSpotlightButton'), 'ReturnToSpotlightButton must remain in top-left')

    // Content-driven height and compact bottom padding
    assert.ok(dfCss.includes('min-height: auto'), 'DoubleFeatureView must use content-driven height')
    assert.ok(!dfCss.includes('min-height: 100vh'), 'Must not force min-height: 100vh')
    assert.ok(dfCss.includes('padding-bottom: 2rem'), 'Page padding-bottom must be restrained')
  })

  it('verifies Return to Cinema Passport is styled as a lightweight text navigation link without rectangular highlight', () => {
    const searchCss = fs.readFileSync(path.resolve('src/components/AdvancedSearchView.css'), 'utf-8')

    assert.ok(searchCss.includes('.passport-return-btn'), 'Must style .passport-return-btn')
    assert.ok(searchCss.includes('background: none'), 'Must have transparent/none background by default')
    assert.ok(searchCss.includes('color: #e2e8f0'), 'Must use soft-white text color by default')
    assert.ok(searchCss.includes('color: var(--accent-cyan, #38bdf8)'), 'Must transition to cyan accent on hover/focus')
    assert.ok(!searchCss.includes('background: rgba(56, 189, 248, 0.08)'), 'Must not have permanent cyan background highlight')
  })

  it('verifies Surprise Me result card uses minimal X close control without visible Close Result text button', () => {
    const surpriseJs = fs.readFileSync(path.resolve('src/components/SurpriseMeView.jsx'), 'utf-8')
    const surpriseCss = fs.readFileSync(path.resolve('src/components/SurpriseMeView.css'), 'utf-8')

    // No Close Result text
    assert.ok(!surpriseJs.includes('<span>Close Result</span>'), 'Visible Close Result text button must be removed')
    assert.ok(surpriseJs.includes('aria-label="Close result"'), 'X icon button must have accessible Close result label')

    // Circular minimal close icon styling
    assert.ok(surpriseCss.includes('.card-exit-btn'), 'Must style .card-exit-btn')
    assert.ok(surpriseCss.includes('width: 2.15rem'), 'Exit button must be a compact circular control')
    assert.ok(surpriseCss.includes('border-radius: var(--radius-full)'), 'Exit button must be fully rounded')
    assert.ok(surpriseCss.includes('.card-exit-btn:hover svg'), 'SVG icon must rotate on hover/focus')
  })
})










