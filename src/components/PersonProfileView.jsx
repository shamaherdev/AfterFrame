import { useState, useEffect, useMemo, useCallback } from 'react'
import MovieCard from '../MovieCard'
import ReturnToSpotlightButton from './ReturnToSpotlightButton'
import DropdownSelect from './DropdownSelect'
import Pagination from './Pagination'
import { tmdbService } from '../services/tmdb'
import { getProfileUrl, FALLBACK_PORTRAIT } from '../utils/tmdbImages'
import './PersonProfileView.css'

export default function PersonProfileView({
  personId,
  initialMediaFilter = 'all',
  onOpenDetails,
  watchlist = [],
  onToggleWatchlist,
  onBack,
  returnLabel = 'Return to People Discovery',
  onPersonLoaded,
}) {
  const [person, setPerson] = useState(null)
  const [credits, setCredits] = useState({ cast: [], crew: [] })
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState(null)
  const [imageError, setImageError] = useState(false)
  const [bioExpanded, setBioExpanded] = useState(false)

  // Filter & Sort States
  const [activeDepartment, setActiveDepartment] = useState('acting') // 'acting' | 'crew'
  const [mediaFilter, setMediaFilter] = useState(() => {
    if (initialMediaFilter === 'movies' || initialMediaFilter === 'movie') return 'movie'
    if (initialMediaFilter === 'tv' || initialMediaFilter === 'series') return 'tv'
    return 'all'
  })
  const [sortBy, setSortBy] = useState('popularity.desc') // 'popularity.desc' | 'release_date.desc' | 'vote_average.desc'
  const [filmographyPage, setFilmographyPage] = useState(1)
  const PAGE_SIZE = 24

  useEffect(() => {
    if (initialMediaFilter === 'movies' || initialMediaFilter === 'movie') {
      setMediaFilter('movie')
    } else if (initialMediaFilter === 'tv' || initialMediaFilter === 'series') {
      setMediaFilter('tv')
    } else {
      setMediaFilter('all')
    }
    setFilmographyPage(1)
  }, [initialMediaFilter])

  // Fetch Person Details & Combined Credits
  const loadPersonData = useCallback(async () => {
    if (!personId) return
    setLoading(true)
    setError(null)
    setImageError(false)

    try {
      const [detailsRes, creditsRes] = await Promise.all([
        tmdbService.getPersonDetails(personId),
        tmdbService.getPersonCombinedCredits(personId),
      ])

      setPerson(detailsRes)
      setCredits({
        cast: Array.isArray(creditsRes?.cast) ? creditsRes.cast : [],
        crew: Array.isArray(creditsRes?.crew) ? creditsRes.crew : [],
      })

      // If person is known primarily for Directing/Writing/Production and has crew credits, default to crew
      const dept = (detailsRes?.known_for_department || '').toLowerCase()
      if (
        (dept === 'directing' || dept === 'writing' || dept === 'production') &&
        Array.isArray(creditsRes?.crew) &&
        creditsRes.crew.length > 0 &&
        (!creditsRes.cast || creditsRes.cast.length < creditsRes.crew.length)
      ) {
        setActiveDepartment('crew')
      } else {
        setActiveDepartment('acting')
      }
    } catch (err) {
      console.error('[PersonProfile] Failed to load person data:', err)
      setError('Unable to retrieve talent profile. Please check your connection and retry.')
    } finally {
      setLoading(false)
    }
  }, [personId])

  useEffect(() => {
    loadPersonData()
    setFilmographyPage(1)
    window.scrollTo({ top: 0, behavior: 'smooth' })
  }, [loadPersonData])

  // Update document title
  useEffect(() => {
    if (person?.name) {
      document.title = `AfterFrame | ${person.name}`
      onPersonLoaded?.(person.name)
    }
  }, [person?.name, onPersonLoaded])

  // Consolidate & Deduplicate Cast Credits
  const consolidatedCast = useMemo(() => {
    if (!credits.cast || credits.cast.length === 0) return []
    const map = new Map()

    credits.cast.forEach((item) => {
      if (!item || !item.id) return
      const key = `${item.media_type || 'movie'}_${item.id}`
      if (map.has(key)) {
        const existing = map.get(key)
        // Combine character names if different
        if (item.character && !existing.character.includes(item.character)) {
          existing.character = `${existing.character} / ${item.character}`
        }
      } else {
        map.set(key, {
          ...item,
          character: item.character || '',
          media_type: item.media_type || (item.first_air_date ? 'tv' : 'movie'),
        })
      }
    })

    return Array.from(map.values())
  }, [credits.cast])

  // Consolidate & Deduplicate Crew Credits
  const consolidatedCrew = useMemo(() => {
    if (!credits.crew || credits.crew.length === 0) return []
    const map = new Map()

    credits.crew.forEach((item) => {
      if (!item || !item.id) return
      const key = `${item.media_type || 'movie'}_${item.id}`
      const job = item.job || item.department || 'Crew'
      if (map.has(key)) {
        const existing = map.get(key)
        if (job && !existing.job.includes(job)) {
          existing.job = `${existing.job}, ${job}`
        }
      } else {
        map.set(key, {
          ...item,
          job: job,
          media_type: item.media_type || (item.first_air_date ? 'tv' : 'movie'),
        })
      }
    })

    return Array.from(map.values())
  }, [credits.crew])

  // Filtered and Sorted list based on active controls
  const displayedCredits = useMemo(() => {
    const sourceList = activeDepartment === 'crew' ? consolidatedCrew : consolidatedCast

    // 1. Filter by media type
    let filtered = sourceList.filter((item) => {
      if (mediaFilter === 'movie') return item.media_type === 'movie'
      if (mediaFilter === 'tv') return item.media_type === 'tv'
      return true
    })

    // 2. Sort
    filtered.sort((a, b) => {
      if (sortBy === 'release_date.desc') {
        const dateA = a.release_date || a.first_air_date || ''
        const dateB = b.release_date || b.first_air_date || ''
        if (!dateA && !dateB) return 0
        if (!dateA) return 1
        if (!dateB) return -1
        return dateB.localeCompare(dateA)
      }
      if (sortBy === 'vote_average.desc') {
        return (b.vote_average || 0) - (a.vote_average || 0)
      }
      // Default: popularity.desc
      return (b.popularity || 0) - (a.popularity || 0)
    })

    return filtered
  }, [activeDepartment, consolidatedCast, consolidatedCrew, mediaFilter, sortBy])

  // Helper formatting for age / birth date
  const birthInfo = useMemo(() => {
    if (!person?.birthday) return null
    const birthYear = person.birthday.slice(0, 4)
    if (person.deathday) {
      const deathYear = person.deathday.slice(0, 4)
      return `${birthYear} – ${deathYear}`
    }
    const birthDate = new Date(person.birthday)
    const ageDiff = Date.now() - birthDate.getTime()
    const ageDate = new Date(ageDiff)
    const age = Math.abs(ageDate.getUTCFullYear() - 1970)
    return `${person.birthday} (Age ${age})`
  }, [person?.birthday, person?.deathday])

  const profileUrl = imageError ? FALLBACK_PORTRAIT : getProfileUrl(person?.profile_path, 'h632')

  if (loading) {
    return (
      <main className="person-profile-page container-max" role="main">
        <div className="person-profile-nav-row">
          <ReturnToSpotlightButton onClick={onBack} label="Back to Discovery" />
        </div>
        <div className="person-profile-skeleton" aria-label="Loading talent profile">
          <div className="person-header-skeleton">
            <div className="skeleton person-avatar-skeleton" />
            <div className="person-info-skeleton">
              <div className="skeleton line-lg" />
              <div className="skeleton line-sm" />
              <div className="skeleton line-md" />
              <div className="skeleton line-block" />
            </div>
          </div>
        </div>
      </main>
    )
  }

  if (error || !person) {
    return (
      <main className="person-profile-page container-max" role="main">
        <div className="person-profile-nav-row">
          <ReturnToSpotlightButton onClick={onBack} label="Back to Discovery" />
        </div>
        <div className="person-profile-error-box">
          <span className="error-icon" aria-hidden="true">⚠️</span>
          <h2>Profile Unavailable</h2>
          <p>{error || 'Unable to display details for this person.'}</p>
          <button type="button" className="btn btn-primary btn-sm" onClick={loadPersonData}>
            Retry Loading
          </button>
        </div>
      </main>
    )
  }

  const bio = person.biography || ''
  const isBioLong = bio.length > 360
  const displayedBio = !isBioLong || bioExpanded ? bio : `${bio.slice(0, 360)}...`
  const hasCrew = consolidatedCrew.length > 0
  const hasCast = consolidatedCast.length > 0

  return (
    <main className="person-profile-page container-max" role="main">
      {/* Navigation Row */}
      <div className="person-profile-nav-row">
        <button
          type="button"
          className="person-back-btn return-to-spotlight-btn"
          onClick={onBack || (() => window.history.back())}
          aria-label="Return to People Discovery"
        >
          <span className="person-back-arrow return-arrow" aria-hidden="true">
            ←
          </span>
          <span className="return-text">{returnLabel || 'Return to People Discovery'}</span>
        </button>

        <div className="section-eyebrow">
          <span className="section-eyebrow-dot" />
          <span className="section-eyebrow-text">
            {person.known_for_department?.toUpperCase() || 'TALENT'} DOSSIER
          </span>
        </div>
      </div>

      {/* Cinematic Profile Header Lockup */}
      <section className="person-hero-card" aria-label={`Biography and metadata for ${person.name}`}>
        <div className="person-portrait-column">
          <div className="person-hero-avatar-frame">
            <img
              src={profileUrl}
              alt={`Portrait of ${person.name}`}
              className="person-hero-avatar-img"
              onError={() => setImageError(true)}
            />
          </div>
        </div>

        <div className="person-details-column">
          <div className="person-title-row">
            <div className="person-title-wrap">
              <h1 className="person-full-name">{person.name}</h1>
              {person.known_for_department && (
                <span className="person-dept-pill">
                  {person.known_for_department}
                </span>
              )}
            </div>
          </div>

          {/* Quick Professional Metadata Grid */}
          <div className="person-meta-ribbon">
            {birthInfo && (
              <div className="person-meta-item">
                <span className="meta-label">Born:</span>
                <span className="meta-val">{birthInfo}</span>
              </div>
            )}
            {person.place_of_birth && (
              <div className="person-meta-item">
                <span className="meta-label">Origin:</span>
                <span className="meta-val">{person.place_of_birth}</span>
              </div>
            )}
            <div className="person-meta-item">
              <span className="meta-label">Total Credits:</span>
              <span className="meta-val">
                {consolidatedCast.length + consolidatedCrew.length} titles
              </span>
            </div>
            {person.popularity > 0 && (
              <div className="person-meta-item">
                <span className="meta-label">Popularity:</span>
                <span className="meta-val">⭐ {person.popularity.toFixed(1)}</span>
              </div>
            )}
          </div>

          {/* Biography */}
          {bio ? (
            <div className="person-biography-box">
              <span className="editorial-label">Biography</span>
              <p className="person-bio-text">{displayedBio}</p>
              {isBioLong && (
                <button
                  type="button"
                  className="person-bio-toggle-btn"
                  onClick={() => setBioExpanded(!bioExpanded)}
                  aria-expanded={bioExpanded}
                >
                  {bioExpanded ? 'Show Less ↑' : 'Read Full Biography ↓'}
                </button>
              )}
            </div>
          ) : (
            <p className="person-bio-empty">
              No detailed biography currently catalogued for this artist.
            </p>
          )}
        </div>
      </section>

      {/* Filmography Section */}
      <section className="person-filmography-section" aria-label={`Filmography for ${person.name}`}>
        <div className="filmography-header">
          <div className="filmography-title-group">
            <h2 className="filmography-title">Filmography</h2>
          </div>

          {/* Primary Role Toggle: Acting vs Crew (When both exist) */}
          {hasCast && hasCrew && (
            <div className="filmography-role-tabs" role="tablist" aria-label="Select career role">
              <button
                type="button"
                role="tab"
                aria-selected={activeDepartment === 'acting'}
                className={`role-tab-btn ${activeDepartment === 'acting' ? 'is-active' : ''}`}
                onClick={() => {
                  setActiveDepartment('acting')
                  setFilmographyPage(1)
                }}
              >
                Acting ({consolidatedCast.length})
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={activeDepartment === 'crew'}
                className={`role-tab-btn ${activeDepartment === 'crew' ? 'is-active' : ''}`}
                onClick={() => {
                  setActiveDepartment('crew')
                  setFilmographyPage(1)
                }}
              >
                Directing &amp; Crew ({consolidatedCrew.length})
              </button>
            </div>
          )}
        </div>

        {/* Filter & Sorting Ribbon */}
        <div className="filmography-filter-bar">
          {/* Media Type Tabs: All, Movies, TV */}
          <div className="media-filter-tabs" role="tablist" aria-label="Filter filmography by media type">
            <button
              type="button"
              role="tab"
              aria-selected={mediaFilter === 'all'}
              className={`media-tab-btn ${mediaFilter === 'all' ? 'is-active' : ''}`}
              onClick={() => {
                setMediaFilter('all')
                setFilmographyPage(1)
              }}
            >
              All Formats
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={mediaFilter === 'movie'}
              className={`media-tab-btn ${mediaFilter === 'movie' ? 'is-active' : ''}`}
              onClick={() => {
                setMediaFilter('movie')
                setFilmographyPage(1)
              }}
            >
              Movies
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={mediaFilter === 'tv'}
              className={`media-tab-btn ${mediaFilter === 'tv' ? 'is-active' : ''}`}
              onClick={() => {
                setMediaFilter('tv')
                setFilmographyPage(1)
              }}
            >
              TV Series
            </button>
          </div>

          {/* Sort Dropdown */}
          <div className="filmography-sort-box">
            <span className="sort-label">Sort by:</span>
            <div className="filmography-sort-select-wrap">
              <DropdownSelect
                id="filmography-sort"
                label="Sort by"
                value={sortBy}
                options={[
                  { value: 'popularity.desc', label: 'Most Popular' },
                  { value: 'release_date.desc', label: 'Release Date (Newest)' },
                  { value: 'vote_average.desc', label: 'Highest Rated' },
                ]}
                onChange={(val) => {
                  setSortBy(val)
                  setFilmographyPage(1)
                }}
                placeholder="Sort by..."
              />
            </div>
          </div>
        </div>

        {/* Filmography Card Grid */}
        {displayedCredits.length === 0 ? (
          <div className="filmography-empty-box">
            <p>No titles found matching this format filter.</p>
            <button
              type="button"
              className="btn btn-outline btn-sm"
              onClick={() => {
                setMediaFilter('all')
                setFilmographyPage(1)
              }}
            >
              View All Formats
            </button>
          </div>
        ) : (
          <>
            <div className="filmography-grid">
              {displayedCredits.slice((filmographyPage - 1) * PAGE_SIZE, filmographyPage * PAGE_SIZE).map((item) => {
                const isWatchlisted = watchlist.some(
                  (m) => (m.id || m.imdbID) === item.id && (m.media_type || 'movie') === item.media_type
                )

                return (
                  <div key={`${item.media_type}_${item.id}`} className="filmography-card-wrap">
                    <MovieCard
                      movie={item}
                      onOpenDetails={onOpenDetails}
                      isWatchlisted={isWatchlisted}
                      onToggleWatchlist={onToggleWatchlist}
                      showMediaTypeBadge={true}
                    />
                    {(item.character || item.job) && (
                      <span className="filmography-role-caption" title={item.character || item.job}>
                        {activeDepartment === 'acting' ? `as ${item.character || 'Self'}` : item.job}
                      </span>
                    )}
                  </div>
                )
              })}
            </div>

            {Math.ceil(displayedCredits.length / PAGE_SIZE) > 1 && (
              <Pagination
                currentPage={filmographyPage}
                totalPages={Math.ceil(displayedCredits.length / PAGE_SIZE)}
                onPageChange={(newPage) => {
                  setFilmographyPage(newPage)
                  const el = document.querySelector('.person-filmography-section')
                  if (el) {
                    el.scrollIntoView({ behavior: 'smooth' })
                  }
                }}
                ariaLabel="Filmography pagination"
              />
            )}
          </>
        )}
      </section>
    </main>
  )
}
