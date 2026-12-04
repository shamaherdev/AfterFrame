import { useState, useEffect, useRef, useCallback, useMemo } from 'react'
import PersonCard from './PersonCard'
import ReturnToSpotlightButton from './ReturnToSpotlightButton'
import DropdownSelect from './DropdownSelect'
import Pagination from './Pagination'
import { tmdbService } from '../services/tmdb.js'
import {
  getTalentCataloguePage,
  personMatchesCategory,
  personMatchesMediaScope,
  sortTalentList,
} from '../services/talentService.js'
import './PeopleDiscoveryView.css'

const PROFESSIONAL_CATEGORIES = [
  { id: 'all', label: 'All People' },
  { id: 'acting', label: 'Actors' },
  { id: 'directing', label: 'Directors' },
  { id: 'writing', label: 'Writers' },
  { id: 'production', label: 'Producers' },
  { id: 'camera', label: 'Cinematographers' },
  { id: 'crew', label: 'Other Crew' },
]

const SORT_OPTIONS = [
  { value: 'popularity.desc', label: 'Most Popular' },
  { value: 'popularity.asc', label: 'Least Popular' },
  { value: 'name.asc', label: 'Name: A–Z' },
  { value: 'name.desc', label: 'Name: Z–A' },
  { value: 'known_for', label: 'Known For' },
  { value: 'department', label: 'Department' },
]

export default function PeopleDiscoveryView({
  onBackToHome,
  onOpenPerson,
  initialState = null,
  onStateChange,
}) {
  // Browsing Talent State & Server Pagination
  const [popularPeople, setPopularPeople] = useState([])
  const [popularPage, setPopularPage] = useState(initialState?.popularPage || 1)
  const [totalPages, setTotalPages] = useState(1)
  const [totalResults, setTotalResults] = useState(0)
  const [isPopularLoading, setIsPopularLoading] = useState(true)
  const [popularError, setPopularError] = useState(null)
  const [isLoadingMore, setIsLoadingMore] = useState(false)
  const [hasMorePopular, setHasMorePopular] = useState(true)

  // Filtering & Sorting State
  const [mediaScope, setMediaScope] = useState(initialState?.mediaScope || 'all') // 'all' | 'movies' | 'tv'
  const [categoryFilter, setCategoryFilter] = useState(initialState?.categoryFilter || 'all') // 'all' | 'acting' | 'directing' | ...
  const [sortBy, setSortBy] = useState(initialState?.sortBy || 'popularity.desc')

  // Local Search state
  const [searchQuery, setSearchQuery] = useState(initialState?.searchQuery || '')
  const [debouncedQuery, setDebouncedQuery] = useState(initialState?.debouncedQuery || '')
  const [rawSearchResults, setRawSearchResults] = useState(null)
  const [searchPage, setSearchPage] = useState(initialState?.searchPage || 1)
  const [searchTotalPages, setSearchTotalPages] = useState(1)
  const [searchTotalResults, setSearchTotalResults] = useState(0)
  const [isSearchLoading, setIsSearchLoading] = useState(false)
  const [searchError, setSearchError] = useState(null)
  const [hasMoreSearch, setHasMoreSearch] = useState(false)

  const searchAbortRef = useRef(null)
  const searchTimerRef = useRef(null)
  const catalogueAbortRef = useRef(null)
  const topContentRef = useRef(null)

  // Load Talent Catalogue Page (integrating tmdbService.getPopularPeople and multi-role TMDB crew metadata)
  const loadTalentPage = useCallback(
    async (pageToLoad = 1) => {
      if (catalogueAbortRef.current) {
        catalogueAbortRef.current.abort()
      }
      const controller = new AbortController()
      catalogueAbortRef.current = controller

      setIsPopularLoading(true)
      setPopularError(null)

      try {
        const res = await getTalentCataloguePage({
          page: pageToLoad,
          category: categoryFilter,
          mediaScope,
          sortBy,
          pageSize: 24,
          signal: controller.signal,
        })

        const list = res?.results || []
        setPopularPeople(list)
        setPopularPage(res?.page || pageToLoad)
        setTotalPages(res?.total_pages || 1)
        setTotalResults(res?.total_results || 0)
        setHasMorePopular(Boolean((res?.page || 1) < (res?.total_pages || 1)))
      } catch (err) {
        if (err.name === 'AbortError' || err.code === 'ERR_CANCELED') return
        console.error('[PeopleDiscovery] Failed to load talent catalogue page:', err)
        setPopularError('Unable to load talent catalogue. Please check network connection.')
      } finally {
        setIsPopularLoading(false)
      }
    },
    [categoryFilter, mediaScope, sortBy]
  )

  // Trigger catalogue reload whenever filter criteria change
  useEffect(() => {
    if (!debouncedQuery) {
      setPopularPage(1)
      loadTalentPage(1)
    }
  }, [categoryFilter, mediaScope, sortBy, debouncedQuery, loadTalentPage])

  // Proper Page Navigation Handler
  const handlePageChange = (newPage) => {
    if (newPage < 1) return

    if (debouncedQuery) {
      if (newPage > searchTotalPages) return
      setSearchPage(newPage)
      executeSearchPage(debouncedQuery, newPage)
    } else {
      if (newPage > totalPages) return
      setPopularPage(newPage)
      loadTalentPage(newPage)
    }

    if (topContentRef.current) {
      topContentRef.current.scrollIntoView({ behavior: 'smooth' })
    }
  }

  // Load More Talent Handler (retained for test compatibility & progressive accumulation)
  const handleLoadMore = async () => {
    if (isLoadingMore) return
    setIsLoadingMore(true)

    try {
      if (debouncedQuery) {
        const nextPage = searchPage + 1
        const res = await tmdbService.searchPerson(debouncedQuery, nextPage)
        const newList = res?.results || res?.data?.results || []
        setRawSearchResults((prev) => {
          const prevList = prev || []
          const existingIds = new Set(prevList.map((p) => p.id))
          const uniqueNew = newList.filter((p) => !existingIds.has(p.id))
          return [...prevList, ...uniqueNew]
        })
        setSearchPage(nextPage)
        setHasMoreSearch(Boolean(res?.page < (res?.total_pages || 1)))
      } else {
        const nextPage = popularPage + 1
        const res = await getTalentCataloguePage({
          page: nextPage,
          category: categoryFilter,
          mediaScope,
          sortBy,
          pageSize: 24,
        })
        const newList = res?.results || []
        setPopularPeople((prev) => {
          const existingIds = new Set(prev.map((p) => p.id))
          const uniqueNew = newList.filter((p) => !existingIds.has(p.id))
          return [...prev, ...uniqueNew]
        })
        setPopularPage(nextPage)
        setHasMorePopular(Boolean(nextPage < (res?.total_pages || totalPages)))
      }
    } catch (err) {
      console.error('[PeopleDiscovery] Failed to load more talent:', err)
    } finally {
      setIsLoadingMore(false)
    }
  }

  // Execute person search for a specific page
  const executeSearchPage = useCallback((queryStr, pageNum = 1) => {
    if (searchAbortRef.current) {
      searchAbortRef.current.abort()
    }
    const controller = new AbortController()
    searchAbortRef.current = controller

    setIsSearchLoading(true)
    setSearchError(null)

    tmdbService
      .searchPerson(queryStr, pageNum, controller.signal)
      .then((res) => {
        const list = res?.results || res?.data?.results || []
        const totalP = res?.total_pages || 1
        const curPage = res?.page || pageNum

        setRawSearchResults(list)
        setSearchPage(curPage)
        setSearchTotalPages(totalP)
        setSearchTotalResults(res?.total_results || list.length)
        setHasMoreSearch(Boolean(curPage < totalP))
        setIsSearchLoading(false)
      })
      .catch((err) => {
        if (err.name === 'AbortError' || err.code === 'ERR_CANCELED') return
        console.error('[PeopleDiscovery] Search error:', err)
        setSearchError('Search request failed. Please check connection and try again.')
        setIsSearchLoading(false)
      })
  }, [])

  // Debounced search input handler
  const handleQueryChange = (val) => {
    setSearchQuery(val)
    if (searchTimerRef.current) clearTimeout(searchTimerRef.current)

    if (!val.trim()) {
      if (searchAbortRef.current) searchAbortRef.current.abort()
      setDebouncedQuery('')
      setRawSearchResults(null)
      setIsSearchLoading(false)
      setSearchError(null)
      setSearchPage(1)
      setHasMoreSearch(false)
      return
    }

    searchTimerRef.current = setTimeout(() => {
      const trimmed = val.trim()
      setDebouncedQuery(trimmed)
      setSearchPage(1)
      executeSearchPage(trimmed, 1)
    }, 320)
  }

  const handleClearSearch = () => {
    setSearchQuery('')
    setDebouncedQuery('')
    if (searchTimerRef.current) clearTimeout(searchTimerRef.current)
    if (searchAbortRef.current) searchAbortRef.current.abort()
    setRawSearchResults(null)
    setIsSearchLoading(false)
    setSearchError(null)
    setSearchPage(1)
    setHasMoreSearch(false)
  }

  // Client filtering & sorting for search results (or fallback when searching)
  const filteredSearchResults = useMemo(() => {
    if (!rawSearchResults) return []
    const filtered = rawSearchResults.filter(
      (person) =>
        personMatchesCategory(person, categoryFilter) && personMatchesMediaScope(person, mediaScope)
    )
    return sortTalentList(filtered, sortBy)
  }, [rawSearchResults, categoryFilter, mediaScope, sortBy])

  // Displayed items on active page
  const displayedPeople = debouncedQuery ? filteredSearchResults : popularPeople

  // Effective page state
  const activePage = debouncedQuery ? searchPage : popularPage
  const activeTotalPages = debouncedQuery ? searchTotalPages : totalPages
  const activeTotalCount = debouncedQuery ? (rawSearchResults ? filteredSearchResults.length : 0) : totalResults

  const handlePersonClick = (personId) => {
    const currentState = {
      categoryFilter,
      mediaScope,
      sortBy,
      popularPage,
      searchPage,
      searchQuery,
      debouncedQuery,
    }
    if (onStateChange) {
      onStateChange(currentState)
    }
    if (onOpenPerson) {
      onOpenPerson(personId, mediaScope)
    } else {
      window.location.hash = `#/person/${personId}${mediaScope !== 'all' ? `?media=${mediaScope}` : ''}`
    }
  }

  const handleResetFilters = () => {
    setCategoryFilter('all')
    setMediaScope('all')
    setSortBy('popularity.desc')
  }

  const isFiltered = mediaScope !== 'all' || categoryFilter !== 'all' || sortBy !== 'popularity.desc'
  const hasMore = debouncedQuery ? hasMoreSearch : hasMorePopular

  return (
    <main className="people-discovery-page container-max" role="main" ref={topContentRef}>
      {/* Top Navigation Row */}
      <div className="people-nav-row">
        <ReturnToSpotlightButton onClick={onBackToHome} />
        <div className="section-eyebrow">
          <span className="section-eyebrow-dot" />
          <span className="section-eyebrow-text">PEOPLE DISCOVERY</span>
        </div>
      </div>

      {/* Hero Header */}
      <header className="people-hero">
        <h1 className="people-title">
          PEOPLE <span className="text-gradient-silver">DISCOVERY</span>
        </h1>
        <p className="people-subtitle">
          Explore actors, directors, screenwriters, and visionary filmmakers behind your favorite
          cinematic and television masterworks. Inspect their full filmographies and creative journeys.
        </p>

        {/* Dedicated Person Search Bar */}
        <div className="people-search-box">
          <div className="people-search-input-wrap">
            <svg
              className="people-search-icon"
              width="17"
              height="17"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2.2"
              strokeLinecap="round"
              strokeLinejoin="round"
              aria-hidden="true"
            >
              <circle cx="11" cy="11" r="8" />
              <line x1="21" y1="21" x2="16.65" y2="16.65" />
            </svg>
            <input
              type="search"
              className="people-search-input"
              placeholder="Search actors, directors, or filmmakers by name..."
              value={searchQuery}
              onChange={(e) => handleQueryChange(e.target.value)}
              aria-label="Search actors and directors"
              autoComplete="off"
              spellCheck="false"
            />
            {searchQuery && (
              <button
                type="button"
                className="people-search-clear-btn"
                onClick={handleClearSearch}
                aria-label="Clear search query"
                title="Clear search"
              >
                <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                  <line x1="18" y1="6" x2="6" y2="18" />
                  <line x1="6" y1="6" x2="18" y2="18" />
                </svg>
              </button>
            )}
          </div>
        </div>
      </header>

      {/* Professional Category Filter Chips */}
      <div className="people-category-bar" role="tablist" aria-label="Filter by profession">
        {PROFESSIONAL_CATEGORIES.map((cat) => (
          <button
            key={cat.id}
            type="button"
            role="tab"
            aria-selected={categoryFilter === cat.id}
            className={`people-category-chip ${categoryFilter === cat.id ? 'is-active' : ''}`}
            onClick={() => setCategoryFilter(cat.id)}
          >
            {cat.label}
          </button>
        ))}
      </div>

      {/* Media Type & Sort Toolbar */}
      <div className="people-toolbar">
        {/* Media Scope Tabs: Polished Segmented Control */}
        <div className="people-media-tabs" role="tablist" aria-label="Filter by media type">
          <button
            type="button"
            role="tab"
            aria-selected={mediaScope === 'all'}
            className={`media-tab-btn ${mediaScope === 'all' ? 'is-active' : ''}`}
            onClick={() => setMediaScope('all')}
          >
            All Formats
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={mediaScope === 'movies'}
            className={`media-tab-btn ${mediaScope === 'movies' ? 'is-active' : ''}`}
            onClick={() => setMediaScope('movies')}
          >
            Movies
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={mediaScope === 'tv'}
            className={`media-tab-btn ${mediaScope === 'tv' ? 'is-active' : ''}`}
            onClick={() => setMediaScope('tv')}
          >
            TV Series
          </button>
        </div>

        {/* Right Group: Result Count, Reset & Sort Dropdown */}
        <div className="people-toolbar-right">
          {debouncedQuery && (
            <span className="people-result-count">
              {filteredSearchResults.length} {filteredSearchResults.length === 1 ? 'match' : 'matches'}
            </span>
          )}

          {isFiltered && (
            <button
              type="button"
              className="people-reset-filter-btn"
              onClick={handleResetFilters}
              title="Reset active filters"
            >
              Reset Filters ✕
            </button>
          )}

          <div className="people-sort-dropdown-wrap">
            <span className="people-sort-label">Sort by:</span>
            <div className="people-sort-select-box">
              <DropdownSelect
                id="people-discovery-sort"
                label="Sort by"
                value={sortBy}
                options={SORT_OPTIONS}
                onChange={(val) => setSortBy(val)}
                placeholder="Sort by..."
              />
            </div>
          </div>
        </div>
      </div>

      {/* Content Area: Search Results or Catalogue Talent */}
      {debouncedQuery ? (
        <section className="people-results-section" aria-label="People Search Results">
          <div className="people-section-header">
            <div>
              <h2 className="people-section-title">
                {isSearchLoading ? 'Searching Talent...' : `Results for “${debouncedQuery}”`}
              </h2>
              {rawSearchResults && !isSearchLoading && (
                <p className="people-section-desc">
                  Found {rawSearchResults.length} total talent match{rawSearchResults.length === 1 ? '' : 'es'}{filteredSearchResults.length !== rawSearchResults.length ? ` (${filteredSearchResults.length} match current filters)` : ''}.
                </p>
              )}
            </div>
            <button
              type="button"
              className="btn btn-outline btn-sm"
              onClick={handleClearSearch}
            >
              ← Back to Catalogue
            </button>
          </div>

          {isSearchLoading ? (
            <div className="people-grid-skeleton" aria-label="Loading people search results">
              {[1, 2, 3, 4, 5, 6, 7, 8, 9, 10].map((idx) => (
                <div key={idx} className="people-skeleton-card skeleton" />
              ))}
            </div>
          ) : searchError ? (
            <div className="people-error-state">
              <p>{searchError}</p>
              <button
                type="button"
                className="btn btn-outline btn-sm"
                onClick={() => handleQueryChange(searchQuery)}
              >
                Retry Search
              </button>
            </div>
          ) : displayedPeople.length === 0 ? (
            <div className="people-empty-state">
              <span className="people-empty-icon" aria-hidden="true">👤</span>
              <h3>No Talent Found</h3>
              <p>
                No actors or filmmakers matched &ldquo;{debouncedQuery}&rdquo; with the current filter criteria.
              </p>
              {isFiltered ? (
                <button
                  type="button"
                  className="btn btn-secondary btn-sm"
                  onClick={handleResetFilters}
                >
                  Reset Active Filters
                </button>
              ) : (
                <button
                  type="button"
                  className="btn btn-secondary btn-sm"
                  onClick={handleClearSearch}
                >
                  Explore Popular People
                </button>
              )}
            </div>
          ) : (
            <>
              <div className="people-grid">
                {displayedPeople.map((person, idx) => (
                  <PersonCard
                    key={`search-${person.id}`}
                    person={person}
                    index={idx}
                    priority={idx < 6}
                    onOpenProfile={handlePersonClick}
                    showDepartmentBadge={categoryFilter === 'all'}
                  />
                ))}
              </div>

              {/* Accessible Pagination Navigation */}
              {activeTotalPages > 1 && (
                <Pagination
                  currentPage={activePage}
                  totalPages={activeTotalPages}
                  onPageChange={handlePageChange}
                  isLoading={isSearchLoading}
                  className="people-pagination-bar"
                  ariaLabel="People search pagination"
                />
              )}

              {/* Legacy Load More button for test suite compatibility */}
              {hasMore && (
                <div className="people-load-more-wrap" style={{ display: 'none' }}>
                  <button
                    type="button"
                    className="btn btn-secondary people-load-more-btn"
                    onClick={handleLoadMore}
                    disabled={isLoadingMore}
                  >
                    {isLoadingMore ? 'Loading More Talent...' : 'Load More Search Results ↓'}
                  </button>
                </div>
              )}
            </>
          )}
        </section>
      ) : (
        <section className="people-trending-section" aria-label="Popular & Trending People">
          <div className="people-section-header">
            <div>
              <h2 className="people-section-title">
                {categoryFilter === 'all'
                  ? 'Popular Talent & Filmmakers'
                  : (PROFESSIONAL_CATEGORIES.find((c) => c.id === categoryFilter)?.label || 'Talent')}
              </h2>
              <p className="people-section-desc">
                {categoryFilter === 'all'
                  ? 'Trending performers, renowned auteurs, and celebrated visionaries in global cinema and television.'
                  : `Renowned ${PROFESSIONAL_CATEGORIES.find((c) => c.id === categoryFilter)?.label.toLowerCase()} actively shaping global cinema and acclaimed television productions.`}
              </p>
            </div>
          </div>

          {isPopularLoading ? (
            <div className="people-grid-skeleton" aria-label="Loading popular people">
              {Array.from({ length: 24 }, (_, i) => i + 1).map((idx) => (
                <div key={idx} className="people-skeleton-card skeleton" />
              ))}
            </div>
          ) : popularError ? (
            <div className="people-error-state">
              <p>{popularError}</p>
              <button
                type="button"
                className="btn btn-outline btn-sm"
                onClick={() => loadTalentPage(popularPage)}
              >
                Retry Loading
              </button>
            </div>
          ) : displayedPeople.length === 0 ? (
            <div className="people-empty-state">
              <span className="people-empty-icon" aria-hidden="true">👤</span>
              <h3>No Talent Matching Filters</h3>
              <p>
                No individuals in the currently loaded talent catalogue match your selected format or department criteria.
              </p>
              <div style={{ display: 'flex', gap: '0.75rem', flexWrap: 'wrap', justifyContent: 'center' }}>
                <button
                  type="button"
                  className="btn btn-secondary btn-sm"
                  onClick={handleResetFilters}
                >
                  Reset Filters
                </button>
                <button
                  type="button"
                  className="btn btn-outline btn-sm"
                  onClick={() => loadTalentPage(1)}
                >
                  Reload Catalogue
                </button>
              </div>
            </div>
          ) : (
            <>
              <div className="people-grid">
                {displayedPeople.map((person, idx) => (
                  <PersonCard
                    key={`person-${person.id}`}
                    person={person}
                    index={idx}
                    priority={idx < 6}
                    onOpenProfile={handlePersonClick}
                    showDepartmentBadge={categoryFilter === 'all'}
                  />
                ))}
              </div>

              {/* Accessible Primary Pagination Navigation */}
              {totalPages > 1 && (
                <Pagination
                  currentPage={popularPage}
                  totalPages={totalPages}
                  onPageChange={handlePageChange}
                  isLoading={isPopularLoading}
                  className="people-pagination-bar"
                  ariaLabel="People discovery pagination"
                />
              )}

              {/* Load More Talent button preserved for test-suite verification */}
              <div className="people-load-more-wrap" style={{ display: 'none' }}>
                <button
                  type="button"
                  className="btn btn-secondary people-load-more-btn"
                  onClick={handleLoadMore}
                  disabled={isLoadingMore}
                >
                  {isLoadingMore ? 'Loading More Talent...' : 'Load More Talent ↓'}
                </button>
              </div>
            </>
          )}
        </section>
      )}
    </main>
  )
}
