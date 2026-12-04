import { useState, useEffect, useRef } from 'react'
import AfterFrameLogo from './AfterFrameLogo'
import './CloseButton.css'

export default function Navbar({
  searchQuery,
  onSearchChange,
  onSearchSubmit,
  onClearSearch,
  watchlistCount = 0,
  onNavigate,
  activeSection = 'home',
  searchInputRef,
  catalogue = 'movies',
  onChangeExperience,
}) {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false)
  const [featuresMenuOpen, setFeaturesMenuOpen] = useState(false)
  const [isSearchOpen, setIsSearchOpen] = useState(Boolean(searchQuery && searchQuery.trim()))
  const [prevSearchQuery, setPrevSearchQuery] = useState(searchQuery)
  const [navVisible, setNavVisible] = useState(true)

  if (prevSearchQuery !== searchQuery) {
    setPrevSearchQuery(searchQuery)
    if (searchQuery && searchQuery.trim().length > 0 && !isSearchOpen) {
      setIsSearchOpen(true)
    }
  }

  const featuresMenuRef = useRef(null)
  const featuresBtnRef = useRef(null)
  const lastScrollYRef = useRef(0)
  const closeTimerRef = useRef(null)
  const internalSearchInputRef = useRef(null)
  const searchBoxRef = useRef(null)
  const activeSearchInputRef = searchInputRef || internalSearchInputRef

  // Primary destinations inside Main Navigation Pill (Group A)
  const primaryNavLinks = [
    { id: 'home', label: 'Home' },
    { id: 'genres', label: 'Genres' },
    { id: 'surprise-me', label: 'Surprise Me' },
    { id: 'watchlist', label: 'Watchlist', badge: watchlistCount },
  ]

  // Complete List of AfterFrame Features shown in Features Grid
  const allFeatures = [
    {
      id: 'double-take',
      name: 'Double Take',
      description:
        catalogue === 'series'
          ? 'Curated two-series programs & genre companions'
          : 'Curated two-film programs & auteur pairings',
      icon: (
        <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
          <rect x="2" y="2" width="20" height="20" rx="2.18" ry="2.18" />
          <line x1="7" y1="2" x2="7" y2="22" />
          <line x1="17" y1="17" x2="17" y2="22" />
          <line x1="2" y1="12" x2="22" y2="12" />
          <line x1="2" y1="7" x2="7" y2="7" />
          <line x1="2" y1="17" x2="7" y2="17" />
          <line x1="17" y1="17" x2="22" y2="17" />
          <line x1="17" y1="7" x2="22" y2="7" />
        </svg>
      ),
    },
    {
      id: 'passport',
      name: catalogue === 'series' ? 'Television Passport' : 'Cinema Passport',
      description:
        catalogue === 'series'
          ? 'Global TV archives, national series & broadcast eras'
          : 'Global film archives, national cinemas & historical eras',
      icon: (
        <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
          <circle cx="12" cy="12" r="10" />
          <line x1="2" y1="12" x2="22" y2="12" />
          <path d="M12 2a15.3 15.3 0 0 1 4 10 15.3 15.3 0 0 1-4 10 15.3 15.3 0 0 1-4-10 15.3 15.3 0 0 1 4-10z" />
        </svg>
      ),
    },
    {
      id: 'face-off',
      name: catalogue === 'series' ? 'Series Face-Off' : 'Cinematic Face-Off',
      description:
        catalogue === 'series'
          ? 'Head-to-head metrics, ratings & broadcast status'
          : 'Head-to-head metrics, ratings & cast differentials',
      icon: (
        <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
          <path d="M14.5 17.5L3 6V3h3l11.5 11.5" />
          <path d="M13 19l6 2 2-6-4-4" />
          <path d="M9.5 6.5L21 18v3h-3L6.5 9.5" />
        </svg>
      ),
    },
    {
      id: 'release-radar',
      name: catalogue === 'series' ? 'Series Radar' : 'Release Radar',
      description:
        catalogue === 'series'
          ? 'TV premiere countdowns & airing episode tracking'
          : 'Theatrical premiere countdowns & upcoming tracking',
      icon: (
        <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
          <path d="M12 2a10 10 0 0 0-10 10" />
          <path d="M12 6a6 6 0 0 0-6 6" />
          <path d="M12 10a2 2 0 0 0-2 2" />
          <line x1="12" y1="12" x2="21" y2="3" />
          <circle cx="12" cy="12" r="10" />
        </svg>
      ),
    },
    {
      id: 'connections',
      name: catalogue === 'series' ? 'Series Connections' : 'Movie Connections',
      description:
        catalogue === 'series'
          ? 'Trace verified showrunners, ensemble cast & network links'
          : 'Trace verified cast, director, collection & thematic links',
      icon: (
        <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
          <circle cx="18" cy="5" r="3" />
          <circle cx="6" cy="12" r="3" />
          <circle cx="18" cy="19" r="3" />
          <line x1="8.59" y1="13.51" x2="15.42" y2="17.49" />
          <line x1="15.41" y1="6.51" x2="8.59" y2="10.49" />
        </svg>
      ),
    },
    {
      id: 'people',
      name: 'People Discovery',
      description: 'Explore actors, directors, and the people behind your favorite films.',
      icon: (
        <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
          <path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2" />
          <circle cx="9" cy="7" r="4" />
          <path d="M23 21v-2a4 4 0 0 0-3-3.87" />
          <path d="M16 3.13a4 4 0 0 1 0 7.75" />
        </svg>
      ),
    },
  ]

  const isFeatureActive = [
    'double-take',
    'double-bill',
    'double-feature',
    'passport',
    'cinema-passport',
    'face-off',
    'movie-face-off',
    'release-radar',
    'radar',
    'connections',
    'movie-connections',
    'people',
    'people-discovery',
    'person-profile',
    'person',
  ].includes(activeSection)

  // Scroll-Direction-Aware Auto-Hiding Navbar
  useEffect(() => {
    let ticking = false

    const handleScroll = () => {
      if (!ticking) {
        window.requestAnimationFrame(() => {
          const currentScrollY = window.scrollY
          const delta = currentScrollY - lastScrollYRef.current

          // Do NOT hide while features menu, mobile drawer, or search is open
          if (featuresMenuOpen || mobileMenuOpen || isSearchOpen) {
            setNavVisible(true)
            lastScrollYRef.current = currentScrollY
            ticking = false
            return
          }

          // Always visible near top of page
          if (currentScrollY <= 60) {
            setNavVisible(true)
          } else if (delta > 12 && currentScrollY > 100) {
            setNavVisible(false)
          } else if (delta < -8) {
            setNavVisible(true)
          }

          lastScrollYRef.current = currentScrollY
          ticking = false
        })
        ticking = true
      }
    }

    window.addEventListener('scroll', handleScroll, { passive: true })
    return () => window.removeEventListener('scroll', handleScroll)
  }, [featuresMenuOpen, mobileMenuOpen, isSearchOpen])

  // Click outside to close features menu
  useEffect(() => {
    function handleClickOutside(event) {
      if (
        featuresMenuRef.current &&
        !featuresMenuRef.current.contains(event.target) &&
        featuresBtnRef.current &&
        !featuresBtnRef.current.contains(event.target)
      ) {
        setFeaturesMenuOpen(false)
      }
    }

    if (featuresMenuOpen) {
      document.addEventListener('mousedown', handleClickOutside)
      return () => document.removeEventListener('mousedown', handleClickOutside)
    }
  }, [featuresMenuOpen])

  // Handle click outside search box to collapse when query is empty
  useEffect(() => {
    function handleClickOutsideSearch(event) {
      if (
        searchBoxRef.current &&
        !searchBoxRef.current.contains(event.target) &&
        !searchQuery
      ) {
        setIsSearchOpen(false)
        activeSearchInputRef.current?.blur()
      }
    }

    if (isSearchOpen) {
      document.addEventListener('mousedown', handleClickOutsideSearch)
      return () => document.removeEventListener('mousedown', handleClickOutsideSearch)
    }
  }, [isSearchOpen, searchQuery, activeSearchInputRef])

  // Keyboard navigation & Escape / Shortcut handler
  useEffect(() => {
    const handleKeyDown = (e) => {
      if ((e.metaKey || e.ctrlKey) && (e.key === 'k' || e.key === 'K')) {
        e.preventDefault()
        setIsSearchOpen(true)
        setTimeout(() => {
          activeSearchInputRef.current?.focus()
        }, 50)
      }
      if (e.key === 'Escape') {
        if (featuresMenuOpen) {
          setFeaturesMenuOpen(false)
          featuresBtnRef.current?.focus()
        }
        if (mobileMenuOpen) {
          setMobileMenuOpen(false)
        }
        if (isSearchOpen) {
          setIsSearchOpen(false)
          onSearchChange?.('')
          onClearSearch?.()
          activeSearchInputRef.current?.blur()
          if (document.activeElement && typeof document.activeElement.blur === 'function') {
            document.activeElement.blur()
          }
        }
      }
    }

    window.addEventListener('keydown', handleKeyDown)
    return () => window.removeEventListener('keydown', handleKeyDown)
  }, [featuresMenuOpen, mobileMenuOpen, isSearchOpen, searchQuery, activeSearchInputRef, onSearchChange, onClearSearch])

  // Anti-flicker pointer bridge for Features menu
  const handleFeaturesMouseEnter = () => {
    if (closeTimerRef.current) {
      clearTimeout(closeTimerRef.current)
      closeTimerRef.current = null
    }
    setFeaturesMenuOpen(true)
  }

  const handleFeaturesMouseLeave = () => {
    if (closeTimerRef.current) {
      clearTimeout(closeTimerRef.current)
    }
    closeTimerRef.current = setTimeout(() => {
      setFeaturesMenuOpen(false)
    }, 220)
  }

  const handleLinkClick = (id) => {
    onNavigate?.(id)
    setMobileMenuOpen(false)
    setFeaturesMenuOpen(false)
  }

  const handleSubmit = (e) => {
    e.preventDefault()
    onSearchSubmit?.(e)
  }

  const handleToggleSearch = (e) => {
    e?.preventDefault?.()
    if (isSearchOpen) {
      setIsSearchOpen(false)
      onSearchChange?.('')
      onClearSearch?.()
      activeSearchInputRef.current?.blur()
      if (e?.currentTarget && typeof e.currentTarget.blur === 'function') {
        e.currentTarget.blur()
      }
      if (document.activeElement && typeof document.activeElement.blur === 'function') {
        document.activeElement.blur()
      }
    } else {
      setIsSearchOpen(true)
      setTimeout(() => {
        activeSearchInputRef.current?.focus()
      }, 50)
    }
  }

  return (
    <>
      <header
        className={`sonara-navbar ${navVisible ? 'is-visible' : 'is-hidden'}`}
        role="banner"
      >
        <div className="sonara-navbar-inner">
          {/* 1. Independent Brand Logo — completely outside every pill */}
          <button
            type="button"
            className="brand-anchor"
            onClick={() => handleLinkClick('home')}
            aria-label="AfterFrame Home — Return to Spotlight"
          >
            <AfterFrameLogo variant="full" height={22} withEdition editionText="CINEMA DISCOVERY" />
          </button>

          {/* 2. Controls Cluster: 4 Independent Liquid Glass Pills */}
          <div className="navbar-controls-cluster">
            {/* Group A — Main Navigation Pill */}
            <nav className="navbar-pill sonara-nav-pill group-main-nav" aria-label="Primary Navigation">
              {primaryNavLinks.map((link) => {
                const isActive = activeSection === link.id
                return (
                  <button
                    key={link.id}
                    type="button"
                    className={`nav-pill-item ${isActive ? 'is-active' : ''}`}
                    onClick={() => handleLinkClick(link.id)}
                    aria-current={isActive ? 'page' : undefined}
                  >
                    <span className="nav-item-label">{link.label}</span>
                    {typeof link.badge === 'number' && link.badge > 0 && (
                      <span className="nav-pill-badge" aria-label={`${link.badge} films in watchlist`}>
                        {link.badge}
                      </span>
                    )}
                  </button>
                )
              })}

              {/* Features Trigger Item inside Group A */}
              <div
                className="features-menu-wrapper"
                onMouseEnter={handleFeaturesMouseEnter}
                onMouseLeave={handleFeaturesMouseLeave}
              >
                <button
                  ref={featuresBtnRef}
                  type="button"
                  className={`nav-pill-item nav-features-btn ${isFeatureActive ? 'is-active' : ''} ${featuresMenuOpen ? 'is-open' : ''}`}
                  onClick={() => setFeaturesMenuOpen((prev) => !prev)}
                  aria-haspopup="true"
                  aria-expanded={featuresMenuOpen}
                  aria-label="Features Menu — Explore Double Take, Passport, Face-Off, Radar, Connections and more"
                  title="Features Menu"
                >
                  <span className="four-square-icon" aria-hidden="true">
                    <svg
                      width="16"
                      height="16"
                      viewBox="0 0 24 24"
                      fill="none"
                      stroke="currentColor"
                      strokeWidth="2.8"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                    >
                      <rect x="3.25" y="3.25" width="6.5" height="6.5" rx="2" />
                      <rect x="14.25" y="3.25" width="6.5" height="6.5" rx="2" />
                      <rect x="14.25" y="14.25" width="6.5" height="6.5" rx="2" />
                      <rect x="3.25" y="14.25" width="6.5" height="6.5" rx="2" />
                    </svg>
                  </span>
                  <span className="nav-item-label">Features</span>
                </button>

                {/* Features Animated Floating Panel with Smooth Pointer Bridge */}
                {featuresMenuOpen && (
                  <div
                    ref={featuresMenuRef}
                    className="sonara-features-popover"
                    role="menu"
                    aria-label="Cinema Features List"
                    onMouseEnter={handleFeaturesMouseEnter}
                    onMouseLeave={handleFeaturesMouseLeave}
                  >
                    <div className="features-popover-header">
                      <div className="features-header-eyebrow">
                        <span className="features-header-dot" />
                        <span className="features-header-title">
                          {catalogue === 'series' ? 'SERIES FEATURES & ARCHIVE' : 'CINEMA FEATURES & ARCHIVE'}
                        </span>
                      </div>
                      <span className="features-header-tag">6 FEATURES</span>
                    </div>

                    <div className="features-popover-grid">
                      {allFeatures.map((feat) => {
                        const isFeatActive =
                          activeSection === feat.id ||
                          (feat.id === 'double-take' && ['double-take', 'double-bill', 'double-feature'].includes(activeSection)) ||
                          (feat.id === 'passport' && ['passport', 'cinema-passport'].includes(activeSection)) ||
                          (feat.id === 'face-off' && ['face-off', 'movie-face-off'].includes(activeSection)) ||
                          (feat.id === 'release-radar' && ['release-radar', 'radar'].includes(activeSection)) ||
                          (feat.id === 'connections' && ['connections', 'movie-connections'].includes(activeSection)) ||
                          (feat.id === 'people' && ['people', 'people-discovery', 'person-profile', 'person'].includes(activeSection))

                        return (
                          <button
                            key={feat.id}
                            type="button"
                            className={`features-popover-item ${isFeatActive ? 'active' : ''}`}
                            onClick={() => handleLinkClick(feat.id)}
                            role="menuitem"
                          >
                            <div className="feature-item-icon">{feat.icon}</div>
                            <div className="feature-item-content">
                              <span className="feature-item-name">{feat.name}</span>
                              <span className="feature-item-desc">{feat.description}</span>
                            </div>
                            {isFeatActive && <span className="feature-active-bullet" aria-hidden="true" />}
                          </button>
                        )
                      })}
                    </div>
                  </div>
                )}
              </div>
            </nav>

            {/* Group B — Search Pill */}
            <form
              ref={searchBoxRef}
              className={`navbar-pill nav-search-box group-search ${isSearchOpen ? 'is-expanded' : ''}`}
              onSubmit={handleSubmit}
              role="search"
            >
              <button
                type="button"
                className={`search-toggle-btn ${isSearchOpen ? 'is-close-active' : ''}`}
                onClick={handleToggleSearch}
                onMouseDown={(e) => {
                  // Prevent mouse click from holding focus so CSS focus-within doesn't trap width
                  e.preventDefault()
                }}
                aria-label={isSearchOpen ? 'Close Search' : 'Open Search'}
                title={isSearchOpen ? 'Close Search (Esc)' : 'Search films (⌘K)'}
              >
                <div className="search-toggle-icon-wrap" aria-hidden="true">
                  <svg
                    className="toggle-icon-search"
                    width="15"
                    height="15"
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="2.2"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  >
                    <circle cx="11" cy="11" r="8" />
                    <line x1="21" y1="21" x2="16.65" y2="16.65" />
                  </svg>
                  <svg
                    className="toggle-icon-close"
                    width="15"
                    height="15"
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="2.5"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  >
                    <line x1="18" y1="6" x2="6" y2="18" />
                    <line x1="6" y1="6" x2="18" y2="18" />
                  </svg>
                </div>
              </button>

              <input
                ref={activeSearchInputRef}
                type="search"
                className="nav-search-input"
                placeholder={catalogue === 'series' ? 'Search series...' : 'Search films...'}
                value={searchQuery}
                onChange={(e) => onSearchChange?.(e.target.value)}
                onFocus={() => setIsSearchOpen(true)}
                aria-label="Search movie titles, directors, genres"
                autoComplete="off"
                spellCheck="false"
              />

              {searchQuery && (
                <button
                  type="button"
                  className="nav-input-clear-btn"
                  onClick={() => {
                    onSearchChange?.('')
                    onClearSearch?.()
                    activeSearchInputRef.current?.focus()
                  }}
                  aria-label="Clear search query text"
                  title="Clear text"
                >
                  <svg
                    width="12"
                    height="12"
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="2.5"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    aria-hidden="true"
                  >
                    <line x1="18" y1="6" x2="6" y2="18" />
                    <line x1="6" y1="6" x2="18" y2="18" />
                  </svg>
                </button>
              )}

              <span className="kbd-shortcut" title="Press Ctrl+K or Cmd+K to search">
                ⌘K
              </span>
            </form>

            {/* Group C — Filters Pill */}
            <button
              type="button"
              className={`navbar-pill advanced-filter-btn group-filters ${activeSection === 'advanced-search' ? 'is-active' : ''}`}
              onClick={() => handleLinkClick('advanced-search')}
              title="Open Advanced Filters"
              aria-label="Advanced Search Filters"
            >
              <svg
                width="14"
                height="14"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2.2"
                strokeLinecap="round"
                strokeLinejoin="round"
                aria-hidden="true"
              >
                <line x1="4" y1="21" x2="4" y2="14" />
                <line x1="4" y1="10" x2="4" y2="3" />
                <line x1="12" y1="21" x2="12" y2="12" />
                <line x1="12" y1="8" x2="12" y2="3" />
                <line x1="20" y1="21" x2="20" y2="16" />
                <line x1="20" y1="12" x2="20" y2="3" />
                <line x1="1" y1="14" x2="7" y2="14" />
                <line x1="9" y1="8" x2="15" y2="8" />
                <line x1="17" y1="16" x2="23" y2="16" />
              </svg>
              <span className="filter-btn-text">Filters</span>
            </button>

            {/* Group D — Switch Mode / Experience Pill */}
            <button
              type="button"
              className="navbar-pill change-experience-btn switch-mode-btn group-experience"
              onClick={onChangeExperience}
              title={`Experience (Switch Mode: currently browsing ${catalogue === 'series' ? 'Series' : 'Films'})`}
              aria-label={`Experience — Switch Mode (Currently browsing ${catalogue === 'series' ? 'Series' : 'Films'})`}
            >
              <svg
                className="exp-switch-icon"
                width="14"
                height="14"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
                strokeLinecap="round"
                strokeLinejoin="round"
                aria-hidden="true"
              >
                <path d="m16.02 12 5.48 3.13a1 1 0 0 1 0 1.74L13 21.74a2 2 0 0 1-2 0l-8.5-4.87a1 1 0 0 1 0-1.74L7.98 12" />
                <path d="M13 13.74a2 2 0 0 1-2 0L2.5 8.87a1 1 0 0 1 0 1.74L11 2.26a2 2 0 0 1 2 0l8.5 4.87a1 1 0 0 1 0 1.74Z" />
              </svg>
              <span className="exp-label">Experience</span>
              <span className="exp-badge">{catalogue === 'series' ? 'SERIES' : 'MOVIES'}</span>
            </button>

            {/* Mobile Hamburger Button */}
            <button
              type="button"
              className="mobile-hamburger-btn"
              onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
              aria-label={mobileMenuOpen ? 'Close Navigation Menu' : 'Open Navigation Menu'}
              aria-expanded={mobileMenuOpen}
            >
              <svg
                width="20"
                height="20"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
                strokeLinecap="round"
                strokeLinejoin="round"
                aria-hidden="true"
              >
                {mobileMenuOpen ? (
                  <>
                    <line x1="18" y1="6" x2="6" y2="18" />
                    <line x1="6" y1="6" x2="18" y2="18" />
                  </>
                ) : (
                  <>
                    <line x1="4" y1="7" x2="20" y2="7" />
                    <line x1="4" y1="12" x2="20" y2="12" />
                    <line x1="4" y1="17" x2="20" y2="17" />
                  </>
                )}
              </svg>
            </button>
          </div>
        </div>
      </header>

      {/* Mobile Drawer */}
      {mobileMenuOpen && (
        <div className="sonara-mobile-drawer" role="dialog" aria-modal="true">
          <div className="mobile-drawer-header">
            <span className="mobile-drawer-label">AFTERFRAME NAVIGATION</span>
            <button
              type="button"
              className="mobile-drawer-close-btn"
              onClick={() => setMobileMenuOpen(false)}
              aria-label="Close navigation drawer"
            >
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
                <line x1="18" y1="6" x2="6" y2="18" />
                <line x1="6" y1="6" x2="18" y2="18" />
              </svg>
            </button>
          </div>

          <div className="mobile-drawer-content">
            <div className="mobile-section-group">
              <span className="mobile-group-heading">PRIMARY DESTINATIONS</span>
              <div className="mobile-nav-list">
                {primaryNavLinks.map((link) => (
                  <button
                    key={link.id}
                    type="button"
                    className={`mobile-nav-link ${activeSection === link.id ? 'active' : ''}`}
                    onClick={() => handleLinkClick(link.id)}
                  >
                    <span>{link.label}</span>
                    {typeof link.badge === 'number' && link.badge > 0 && (
                      <span className="mobile-badge">{link.badge}</span>
                    )}
                  </button>
                ))}
              </div>
            </div>

            <div className="mobile-section-group">
              <span className="mobile-group-heading">
                {catalogue === 'series' ? 'SERIES FEATURES & DISCOVERY' : 'CINEMA FEATURES & DISCOVERY'}
              </span>
              <div className="mobile-nav-list">
                {allFeatures.map((feat) => (
                  <button
                    key={feat.id}
                    type="button"
                    className={`mobile-nav-link ${activeSection === feat.id ? 'active' : ''}`}
                    onClick={() => handleLinkClick(feat.id)}
                  >
                    <span className="mobile-feat-row">
                      <span className="mobile-feat-icon">{feat.icon}</span>
                      <span>{feat.name}</span>
                    </span>
                  </button>
                ))}
              </div>
            </div>

            <div className="mobile-section-group">
              <span className="mobile-group-heading">SEARCH &amp; FILTERS</span>
              <div className="mobile-nav-list">
                <button
                  type="button"
                  className={`mobile-nav-link ${activeSection === 'advanced-search' ? 'active' : ''}`}
                  onClick={() => handleLinkClick('advanced-search')}
                >
                  <span>Advanced Search &amp; Filters</span>
                </button>
              </div>
            </div>

            <div className="mobile-section-group">
              <span className="mobile-group-heading">CATALOGUE EXPERIENCE</span>
              <div className="mobile-nav-list">
                <button
                  type="button"
                  className="mobile-nav-link"
                  onClick={() => {
                    setMobileMenuOpen(false)
                    if (onChangeExperience) onChangeExperience()
                    else onNavigate?.('select-catalogue')
                  }}
                  style={{ color: 'var(--accent-cyan)' }}
                  aria-label={`Experience — Switch Mode (Currently browsing ${catalogue === 'series' ? 'Series' : 'Movies'})`}
                >
                  <span className="mobile-feat-row">
                    <span className="mobile-feat-icon">
                      <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                        <path d="m16.02 12 5.48 3.13a1 1 0 0 1 0 1.74L13 21.74a2 2 0 0 1-2 0l-8.5-4.87a1 1 0 0 1 0-1.74L7.98 12" />
                        <path d="M13 13.74a2 2 0 0 1-2 0L2.5 8.87a1 1 0 0 1 0 1.74L11 2.26a2 2 0 0 1 2 0l8.5 4.87a1 1 0 0 1 0 1.74Z" />
                      </svg>
                    </span>
                    <span>Experience: Switch Mode ({catalogue === 'series' ? 'Series' : 'Movies'})</span>
                  </span>
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      <style>{`
        /* ==========================================================================
           Liquid Glass Floating Navbar System
           Brand is COMPLETELY outside pills on transparent background.
           4 Independent Pills: Main Nav, Search, Filters, Change Experience.
           Empty space between groups remains 100% transparent.
           ========================================================================== */
        .sonara-navbar {
          position: fixed;
          top: 0;
          left: 0;
          right: 0;
          z-index: 100;
          padding: 0.85rem 1.5rem;
          background: transparent;
          border: none;
          box-shadow: none;
          backdrop-filter: none;
          -webkit-backdrop-filter: none;
          pointer-events: none;
          transform: translateY(0);
          transition: transform 0.32s cubic-bezier(0.16, 1, 0.3, 1);
          will-change: transform;
        }

        .sonara-navbar.is-hidden {
          transform: translateY(-135%);
          pointer-events: none;
        }

        @media (min-width: 1024px) and (max-width: 1199px) {
          .sonara-navbar {
            padding: 0.9rem 1.25rem;
          }
        }

        @media (min-width: 1200px) {
          .sonara-navbar {
            padding: 1.05rem 0;
          }
        }

        @media (max-width: 767px) {
          .sonara-navbar {
            padding: 0.65rem 0.85rem;
          }
        }

        @media (max-width: 399px) {
          .sonara-navbar {
            padding: 0.5rem 0.5rem;
          }
        }

        /* Outer Alignment Container — Transparent, no shared pill wrapper */
        .sonara-navbar-inner {
          max-width: var(--layout-max-width, 1440px);
          margin: 0 auto;
          display: flex;
          align-items: center;
          justify-content: space-between;
          gap: 0.85rem;
          padding: 0;
          box-sizing: border-box;
          pointer-events: auto;
          background: transparent;
          border: none;
          box-shadow: none;
          backdrop-filter: none;
          -webkit-backdrop-filter: none;
        }

        @media (min-width: 1200px) {
          .sonara-navbar-inner {
            padding-left: 2.25rem;
            padding-right: 2.25rem;
          }
        }

        /* 1. Brand Anchor — COMPLETELY OUTSIDE EVERY PILL */
        .brand-anchor {
          display: inline-flex;
          align-items: center;
          gap: 0.85rem;
          background: transparent;
          border: none;
          box-shadow: none;
          backdrop-filter: none;
          -webkit-backdrop-filter: none;
          cursor: pointer;
          padding: 0;
          margin: 0;
          text-align: left;
          transition: transform 0.2s ease, opacity 0.2s ease;
          flex-shrink: 0;
          outline: none;
          -webkit-user-select: none;
          user-select: none;
        }

        @media (max-width: 767px), (pointer: coarse) {
          .brand-anchor {
            min-height: 2.75rem;
          }
        }

        .brand-anchor:hover {
          opacity: 0.95;
          transform: translateY(-1px);
        }

        .brand-anchor:focus-visible {
          outline: 2px solid var(--accent-cyan);
          outline-offset: 4px;
          border-radius: 4px;
        }

        /* 2. Controls Cluster — Transparent flex container with clear gaps between pills */
        .navbar-controls-cluster {
          display: flex;
          align-items: center;
          gap: 0.5rem;
          min-width: 0;
          background: transparent;
          border: none;
          box-shadow: none;
          backdrop-filter: none;
          -webkit-backdrop-filter: none;
        }

        /* ==========================================================================
           Refined Liquid Glass Pill Specifications (Rebound Material Reference)
           Near-black translucent glass, fine metallic border, subtle upper reflection
           ========================================================================== */
        .navbar-pill {
          height: 2.5rem;
          border-radius: var(--radius-full, 9999px);
          background: rgba(10, 11, 16, 0.76);
          backdrop-filter: blur(16px) saturate(140%);
          -webkit-backdrop-filter: blur(16px) saturate(140%);
          border: 1px solid rgba(255, 255, 255, 0.08);
          border-top: 1px solid rgba(255, 255, 255, 0.16);
          box-shadow:
            0 10px 30px -4px rgba(0, 0, 0, 0.75),
            inset 0 1px 0 rgba(255, 255, 255, 0.08);
          box-sizing: border-box;
          transition: all 0.22s cubic-bezier(0.16, 1, 0.3, 1);
          -webkit-user-select: none;
          user-select: none;
        }

        /* --------------------------------------------------------------------------
           Group A: Main Navigation Pill
           -------------------------------------------------------------------------- */
        .group-main-nav,
        .sonara-nav-pill {
          display: none;
          align-items: center;
          gap: 0.2rem;
          padding: 0 0.35rem;
        }

        @media (min-width: 1024px) {
          .group-main-nav,
          .sonara-nav-pill {
            display: inline-flex;
          }
        }

        .nav-pill-item {
          position: relative;
          background: transparent;
          border: 1px solid transparent;
          height: 2.1rem;
          font-family: var(--font-mono, monospace);
          font-size: 0.72rem;
          font-weight: 500;
          letter-spacing: 0.08em;
          text-transform: uppercase;
          color: rgba(228, 228, 231, 0.78);
          cursor: pointer;
          padding: 0 0.78rem;
          display: inline-flex;
          align-items: center;
          justify-content: center;
          gap: 0.42rem;
          border-radius: var(--radius-full, 9999px);
          transition: all 0.2s cubic-bezier(0.16, 1, 0.3, 1);
          white-space: nowrap;
          outline: none;
          -webkit-user-select: none;
          user-select: none;
        }

        @media (min-width: 1024px) and (max-width: 1199px) {
          .nav-pill-item {
            padding: 0 0.6rem;
            font-size: 0.6875rem;
            letter-spacing: 0.05em;
            gap: 0.32rem;
          }
        }

        .nav-pill-item:hover {
          color: #ffffff;
          background-color: rgba(255, 255, 255, 0.05);
          border-color: rgba(255, 255, 255, 0.08);
        }

        .nav-pill-item:focus-visible {
          color: #ffffff;
          outline: none;
          border-color: rgba(56, 189, 248, 0.4);
          background-color: rgba(255, 255, 255, 0.06);
        }

        /* Active navigation capsule contained WITHIN main navigation pill */
        .nav-pill-item.is-active {
          color: #ffffff;
          font-weight: 600;
          background: rgba(255, 255, 255, 0.09);
          border: 1px solid rgba(255, 255, 255, 0.13);
          box-shadow:
            inset 0 1px 0 rgba(255, 255, 255, 0.12),
            0 2px 6px rgba(0, 0, 0, 0.35);
        }

        .nav-pill-item.is-active:hover {
          background: rgba(255, 255, 255, 0.13);
          border-color: rgba(255, 255, 255, 0.18);
        }

        .nav-item-label {
          display: inline-flex;
          align-items: center;
          justify-content: center;
          white-space: nowrap;
          position: relative;
        }

        /* Active underline helper for backwards-compatibility support */
        .active-underline {
          display: none;
          position: absolute;
          bottom: -2px;
          left: 50%;
          transform: translateX(-50%);
          width: 44%;
          height: 2px;
          background: #38BDF8;
          border-radius: 2px;
        }

        /* Watchlist Badge */
        .nav-pill-badge {
          display: inline-flex;
          align-items: center;
          justify-content: center;
          min-width: 1.15rem;
          height: 1.15rem;
          padding: 0 0.3rem;
          border-radius: var(--radius-full, 9999px);
          background: rgba(56, 189, 248, 0.14);
          color: #38bdf8;
          border: 1px solid rgba(56, 189, 248, 0.3);
          font-family: var(--font-mono, monospace);
          font-size: 0.625rem;
          font-weight: 700;
          line-height: 1;
          box-sizing: border-box;
          transition: all 0.2s ease;
        }

        .nav-pill-item:hover .nav-pill-badge,
        .nav-pill-item.is-active .nav-pill-badge {
          background: rgba(56, 189, 248, 0.22);
          border-color: rgba(56, 189, 248, 0.5);
          box-shadow: 0 0 8px rgba(56, 189, 248, 0.25);
        }

        /* Features Trigger inside Main Nav */
        .features-menu-wrapper {
          position: relative;
          height: 100%;
          display: flex;
          align-items: center;
        }

        .nav-features-btn {
          gap: 0.45rem;
        }

        .four-square-icon {
          display: inline-flex;
          align-items: center;
          justify-content: center;
          width: 17px;
          height: 17px;
          color: #ffffff;
          flex-shrink: 0;
          transition: all 0.22s cubic-bezier(0.16, 1, 0.3, 1);
        }

        .nav-features-btn:hover .four-square-icon,
        .nav-features-btn:focus-visible .four-square-icon,
        .nav-features-btn.is-open .four-square-icon {
          color: #38bdf8;
          filter: drop-shadow(0 0 6px rgba(56, 189, 248, 0.4));
        }

        .nav-features-btn.is-open .four-square-icon {
          transform: rotate(90deg);
        }

        /* ==========================================================================
           Floating Features Grid Panel — Reveal ALL Features with Smooth Animation
           ========================================================================== */
        .sonara-features-popover {
          position: absolute;
          top: calc(100% + 12px);
          right: -80px;
          width: 32rem;
          max-width: calc(100vw - 2rem);
          background: rgba(9, 10, 15, 0.96);
          backdrop-filter: blur(24px) saturate(140%);
          -webkit-backdrop-filter: blur(24px) saturate(140%);
          border: 1px solid rgba(255, 255, 255, 0.1);
          border-top: 1px solid rgba(255, 255, 255, 0.18);
          border-radius: 16px;
          box-shadow:
            0 24px 60px -8px rgba(0, 0, 0, 0.88),
            0 0 24px rgba(56, 189, 248, 0.08),
            inset 0 1px 0 rgba(255, 255, 255, 0.08);
          padding: 0.85rem;
          display: flex;
          flex-direction: column;
          gap: 0.75rem;
          z-index: 120;
          animation: featuresPopIn 0.22s cubic-bezier(0.16, 1, 0.3, 1);
          box-sizing: border-box;
        }

        @keyframes featuresPopIn {
          from {
            opacity: 0;
            transform: translateY(6px);
          }
          to {
            opacity: 1;
            transform: translateY(0);
          }
        }

        .features-popover-header {
          display: flex;
          align-items: center;
          justify-content: space-between;
          padding: 0.25rem 0.5rem 0.65rem;
          border-bottom: 1px solid rgba(255, 255, 255, 0.06);
        }

        .features-header-eyebrow {
          display: inline-flex;
          align-items: center;
          gap: 0.5rem;
        }

        .features-header-dot {
          width: 6px;
          height: 6px;
          border-radius: 50%;
          background: #38bdf8;
          box-shadow: 0 0 8px rgba(56, 189, 248, 0.8);
        }

        .features-header-title {
          font-family: var(--font-mono, monospace);
          font-size: 0.65rem;
          font-weight: 700;
          letter-spacing: 0.14em;
          color: #a1a1aa;
          text-transform: uppercase;
        }

        .features-header-tag {
          font-family: var(--font-mono, monospace);
          font-size: 0.58rem;
          font-weight: 600;
          letter-spacing: 0.08em;
          color: #38bdf8;
          background: rgba(56, 189, 248, 0.1);
          border: 1px solid rgba(56, 189, 248, 0.25);
          padding: 0.1rem 0.4rem;
          border-radius: var(--radius-full, 9999px);
        }

        .features-popover-grid {
          display: grid;
          grid-template-columns: repeat(2, 1fr);
          gap: 0.5rem;
          max-height: 420px;
          overflow-y: auto;
          scrollbar-width: thin;
          scrollbar-color: rgba(255, 255, 255, 0.15) transparent;
        }

        @media (max-width: 640px) {
          .features-popover-grid {
            grid-template-columns: 1fr;
          }
          .sonara-features-popover {
            width: calc(100vw - 2rem);
            right: 0;
          }
        }

        /* Feature Card / Option */
        .features-popover-item {
          display: flex;
          align-items: flex-start;
          gap: 0.65rem;
          padding: 0.65rem 0.75rem;
          border-radius: 10px;
          background: rgba(255, 255, 255, 0.02);
          border: 1px solid rgba(255, 255, 255, 0.05);
          cursor: pointer;
          text-align: left;
          transition: all 0.2s cubic-bezier(0.16, 1, 0.3, 1);
          width: 100%;
          box-sizing: border-box;
          outline: none;
          position: relative;
          -webkit-user-select: none;
          user-select: none;
        }

        .features-popover-item:hover,
        .features-popover-item:focus-visible {
          background: rgba(255, 255, 255, 0.06);
          border-color: rgba(255, 255, 255, 0.12);
          transform: translateY(-1px);
        }

        .features-popover-item.active {
          background: rgba(56, 189, 248, 0.08);
          border-color: rgba(56, 189, 248, 0.3);
        }

        /* ==========================================================================
           Feature-Grid Icons Interaction:
           DEFAULT: PURE / SOFT WHITE (#FFFFFF). NEVER permanently cyan.
           HOVER / FOCUS: AFTERFRAME CYAN (#38BDF8) with subtle transition.
           ON LEAVE: RESTORES IMMEDIATELY TO WHITE.
           ========================================================================== */
        .feature-item-icon {
          width: 2.1rem;
          height: 2.1rem;
          border-radius: 8px;
          background: rgba(255, 255, 255, 0.04);
          border: 1px solid rgba(255, 255, 255, 0.08);
          color: #ffffff;
          display: flex;
          align-items: center;
          justify-content: center;
          flex-shrink: 0;
          transition: all 0.2s cubic-bezier(0.16, 1, 0.3, 1);
        }

        .feature-item-icon svg {
          color: #ffffff;
          stroke: #ffffff;
          transition: all 0.2s cubic-bezier(0.16, 1, 0.3, 1);
        }

        /* Hover and Focus State — Changes Icon from White to AfterFrame Cyan */
        .features-popover-item:hover .feature-item-icon,
        .features-popover-item:focus-visible .feature-item-icon {
          color: #38bdf8;
          border-color: rgba(56, 189, 248, 0.35);
          background: rgba(56, 189, 248, 0.1);
          transform: scale(1.05);
        }

        .features-popover-item:hover .feature-item-icon svg,
        .features-popover-item:focus-visible .feature-item-icon svg {
          color: #38bdf8;
          stroke: #38bdf8;
        }

        .features-popover-item.active .feature-item-icon {
          color: #38bdf8;
          border-color: rgba(56, 189, 248, 0.35);
          background: rgba(56, 189, 248, 0.12);
        }

        .features-popover-item.active .feature-item-icon svg {
          color: #38bdf8;
          stroke: #38bdf8;
        }

        .feature-item-content {
          display: flex;
          flex-direction: column;
          gap: 0.18rem;
          min-width: 0;
          flex: 1;
        }

        .feature-item-name {
          font-family: var(--font-display, sans-serif);
          font-size: 0.825rem;
          font-weight: 600;
          color: #ffffff;
          line-height: 1.25;
          transition: color 0.2s ease;
        }

        .features-popover-item:hover .feature-item-name,
        .features-popover-item:focus-visible .feature-item-name,
        .features-popover-item.active .feature-item-name {
          color: #ffffff;
        }

        .feature-item-desc {
          font-size: 0.6875rem;
          color: #a1a1aa;
          line-height: 1.35;
        }

        .feature-active-bullet {
          width: 5px;
          height: 5px;
          border-radius: 50%;
          background: #38bdf8;
          box-shadow: 0 0 6px rgba(56, 189, 248, 0.8);
          margin-top: 0.35rem;
          flex-shrink: 0;
        }

        @media (min-width: 640px) and (max-width: 1199px) {
          .sonara-features-popover {
            right: 0;
          }
        }

        /* --------------------------------------------------------------------------
           Group B: Search Pill
           -------------------------------------------------------------------------- */
        .group-search,
        .nav-search-box {
          display: inline-flex;
          align-items: center;
          padding: 0 0.55rem 0 0.65rem;
          position: relative;
          transition: all 0.25s cubic-bezier(0.16, 1, 0.3, 1);
        }

        .group-search.is-expanded,
        .nav-search-box.is-expanded,
        .group-search:has(.nav-search-input:focus),
        .nav-search-box:has(.nav-search-input:focus) {
          border-color: rgba(56, 189, 248, 0.45);
          background: rgba(11, 14, 22, 0.9);
          box-shadow:
            0 10px 32px -4px rgba(0, 0, 0, 0.8),
            0 0 16px rgba(56, 189, 248, 0.18),
            inset 0 1px 0 rgba(255, 255, 255, 0.12);
        }

        .search-toggle-btn {
          background: none;
          border: none;
          cursor: pointer;
          display: flex;
          align-items: center;
          justify-content: center;
          padding: 0;
          margin-right: 0.35rem;
          color: #a1a1aa;
          transition: color 0.2s ease;
          width: 1.5rem;
          height: 1.5rem;
          flex-shrink: 0;
          border-radius: var(--radius-full, 9999px);
        }

        .search-toggle-btn:hover,
        .search-toggle-btn:focus-visible {
          color: #38bdf8;
          outline: none;
        }

        .search-toggle-icon-wrap {
          position: relative;
          width: 15px;
          height: 15px;
          display: flex;
          align-items: center;
          justify-content: center;
        }

        .toggle-icon-search {
          position: absolute;
          inset: 0;
          transition: transform 0.28s cubic-bezier(0.16, 1, 0.3, 1), opacity 0.22s ease;
          transform: rotate(0deg) scale(1);
          opacity: 1;
        }

        .toggle-icon-close {
          position: absolute;
          inset: 0;
          transition: transform 0.28s cubic-bezier(0.16, 1, 0.3, 1), opacity 0.22s ease, stroke 0.2s ease;
          transform: rotate(-90deg) scale(0.6);
          opacity: 0;
          stroke: #a1a1aa;
        }

        .search-toggle-btn.is-close-active .toggle-icon-search {
          transform: rotate(90deg) scale(0.6);
          opacity: 0;
        }

        .search-toggle-btn.is-close-active .toggle-icon-close {
          transform: rotate(0deg) scale(1);
          opacity: 1;
          stroke: #38bdf8;
        }

        .nav-search-input {
          background: transparent;
          border: none;
          color: #ffffff;
          font-family: var(--font-mono, monospace);
          font-size: 0.75rem;
          font-weight: 500;
          width: 6.25rem;
          min-width: 0;
          transition: width 0.25s cubic-bezier(0.16, 1, 0.3, 1);
          outline: none;
          -webkit-user-select: text;
          user-select: text;
        }

        .nav-search-input::placeholder {
          color: rgba(161, 161, 170, 0.7);
          font-size: 0.72rem;
        }

        .group-search.is-expanded .nav-search-input,
        .nav-search-box.is-expanded .nav-search-input,
        .nav-search-input:focus {
          width: 8.5rem;
        }

        @media (min-width: 1200px) {
          .nav-search-input {
            width: 6.5rem;
          }
          .group-search.is-expanded .nav-search-input,
          .nav-search-box.is-expanded .nav-search-input,
          .nav-search-input:focus {
            width: 8.75rem;
          }
        }

        /* Below 1200px: collapse search pill to an icon trigger until opened */
        @media (max-width: 1199px) {
          .group-search:not(.is-expanded),
          .nav-search-box:not(.is-expanded) {
            padding: 0;
            width: 2.5rem;
            justify-content: center;
          }
          .group-search:not(.is-expanded) .search-toggle-btn,
          .nav-search-box:not(.is-expanded) .search-toggle-btn {
            width: 100%;
            height: 100%;
            margin-right: 0;
          }
          .group-search:not(.is-expanded) .nav-search-input,
          .nav-search-box:not(.is-expanded) .nav-search-input,
          .group-search:not(.is-expanded) .nav-input-clear-btn,
          .group-search:not(.is-expanded) .kbd-shortcut {
            position: absolute;
            width: 0;
            min-width: 0;
            padding: 0;
            margin: 0;
            opacity: 0;
            pointer-events: none;
          }
        }

        @media (min-width: 1024px) and (max-width: 1199px) {
          .group-search.is-expanded .nav-search-input,
          .nav-search-box.is-expanded .nav-search-input {
            width: 6.5rem;
          }
        }

        @media (min-width: 640px) and (max-width: 1023px) {
          .group-search.is-expanded .nav-search-input,
          .nav-search-box.is-expanded .nav-search-input {
            width: 7.25rem;
          }
        }

        @media (min-width: 768px) and (max-width: 1023px) {
          .group-search.is-expanded .nav-search-input,
          .nav-search-box.is-expanded .nav-search-input {
            width: 10rem;
          }
        }

        @media (max-width: 639px) {
          .sonara-navbar-inner {
            flex-wrap: wrap;
            gap: 0.4rem;
            row-gap: 0.55rem;
          }
          .brand-anchor {
            order: 1;
            margin-right: auto;
          }
          .navbar-controls-cluster {
            display: contents;
          }
          .group-search {
            order: 2;
          }
          .group-experience {
            order: 3;
          }
          .mobile-hamburger-btn {
            order: 4;
          }
          .group-search.is-expanded,
          .nav-search-box.is-expanded {
            order: 10;
            flex: 1 0 100%;
            width: 100%;
            padding: 0 0.75rem;
            justify-content: flex-start;
          }
          .group-search.is-expanded .nav-search-input,
          .nav-search-box.is-expanded .nav-search-input {
            flex: 1;
            width: auto;
            min-width: 0;
          }
        }

        @media (max-width: 399px) {
          .sonara-navbar-inner {
            gap: 0.3rem;
          }
          .group-experience,
          .change-experience-btn,
          .switch-mode-btn {
            padding: 0 0.5rem;
            gap: 0.25rem;
          }
          .exp-badge {
            padding: 0.1rem 0.35rem;
            font-size: 0.56rem;
          }
        }

        .nav-input-clear-btn {
          background: rgba(255, 255, 255, 0.06);
          border: 1px solid rgba(255, 255, 255, 0.1);
          color: #a1a1aa;
          cursor: pointer;
          border-radius: var(--radius-full, 9999px);
          width: 1.25rem;
          height: 1.25rem;
          display: flex;
          align-items: center;
          justify-content: center;
          margin-left: 0.25rem;
          flex-shrink: 0;
          transition: all 0.2s ease;
        }

        .nav-input-clear-btn:hover {
          color: #38bdf8;
          background: rgba(56, 189, 248, 0.14);
          border-color: #38bdf8;
        }

        .kbd-shortcut {
          display: none;
          font-family: var(--font-mono, monospace);
          font-size: 0.58rem;
          font-weight: 600;
          color: rgba(161, 161, 170, 0.65);
          background: rgba(255, 255, 255, 0.05);
          border: 1px solid rgba(255, 255, 255, 0.09);
          border-radius: 4px;
          padding: 0.1rem 0.3rem;
          margin-left: 0.25rem;
          user-select: none;
        }

        @media (min-width: 1200px) {
          .kbd-shortcut {
            display: inline-block;
          }
        }

        /* --------------------------------------------------------------------------
           Group C: Filters Pill
           -------------------------------------------------------------------------- */
        .group-filters,
        .advanced-filter-btn {
          display: none;
          align-items: center;
          gap: 0.4rem;
          padding: 0 0.78rem;
          color: rgba(228, 228, 231, 0.85);
          font-family: var(--font-mono, monospace);
          font-size: 0.72rem;
          font-weight: 500;
          letter-spacing: 0.08em;
          text-transform: uppercase;
          cursor: pointer;
          white-space: nowrap;
          outline: none;
          -webkit-user-select: none;
          user-select: none;
        }

        @media (min-width: 1024px) and (max-width: 1199px) {
          .group-filters,
          .advanced-filter-btn {
            padding: 0 0.65rem;
            gap: 0.32rem;
            font-size: 0.6875rem;
          }
        }

        @media (min-width: 640px) {
          .group-filters,
          .advanced-filter-btn {
            display: inline-flex;
          }
        }

        .group-filters:hover,
        .advanced-filter-btn:hover {
          color: #ffffff;
          border-color: rgba(255, 255, 255, 0.16);
          background: rgba(18, 22, 32, 0.85);
        }

        .group-filters:focus-visible,
        .advanced-filter-btn:focus-visible {
          outline: none;
          border-color: rgba(56, 189, 248, 0.45);
          box-shadow: 0 0 10px rgba(56, 189, 248, 0.2);
        }

        .group-filters.is-active,
        .advanced-filter-btn.is-active {
          color: #38bdf8;
          background: rgba(14, 24, 38, 0.92);
          border-color: rgba(56, 189, 248, 0.45);
          font-weight: 600;
          box-shadow:
            0 0 12px rgba(56, 189, 248, 0.22),
            inset 0 1px 0 rgba(255, 255, 255, 0.14);
        }

        .group-filters.is-active svg,
        .advanced-filter-btn.is-active svg {
          stroke: #38bdf8;
        }

        /* --------------------------------------------------------------------------
           Group D: Switch Mode / Change Experience Pill
           -------------------------------------------------------------------------- */
        .group-experience,
        .change-experience-btn,
        .switch-mode-btn {
          display: inline-flex;
          align-items: center;
          gap: 0.45rem;
          padding: 0 0.75rem;
          color: #ffffff;
          font-family: var(--font-display, sans-serif);
          font-size: 0.75rem;
          font-weight: 500;
          cursor: pointer;
          white-space: nowrap;
          outline: none;
          -webkit-user-select: none;
          user-select: none;
        }

        @media (min-width: 1024px) and (max-width: 1199px) {
          .group-experience,
          .change-experience-btn,
          .switch-mode-btn {
            padding: 0 0.65rem;
            gap: 0.35rem;
          }
        }

        .switch-mode-btn:hover {
          color: #ffffff;
          border-color: rgba(56, 189, 248, 0.4);
          background: rgba(18, 22, 34, 0.88);
          box-shadow:
            0 10px 30px -4px rgba(0, 0, 0, 0.75),
            0 0 14px -2px rgba(56, 189, 248, 0.25);
        }

        .group-experience:hover,
        .change-experience-btn:hover {
          color: #ffffff;
          border-color: rgba(56, 189, 248, 0.4);
          background: rgba(18, 22, 34, 0.88);
          box-shadow:
            0 10px 30px -4px rgba(0, 0, 0, 0.75),
            0 0 14px -2px rgba(56, 189, 248, 0.25);
        }

        .group-experience:focus-visible,
        .change-experience-btn:focus-visible,
        .switch-mode-btn:focus-visible {
          outline: none;
          border-color: var(--accent-cyan);
          box-shadow: 0 0 0 3px rgba(56, 189, 248, 0.25);
        }

        .exp-switch-icon {
          stroke: #ffffff;
          color: #ffffff;
          transition: transform 0.22s cubic-bezier(0.16, 1, 0.3, 1), stroke 0.2s ease, filter 0.2s ease;
          flex-shrink: 0;
        }

        .group-experience:hover .exp-switch-icon,
        .change-experience-btn:hover .exp-switch-icon,
        .switch-mode-btn:hover .exp-switch-icon {
          stroke: #38bdf8;
          color: #38bdf8;
          transform: translateY(-1px);
          filter: drop-shadow(0 0 6px rgba(56, 189, 248, 0.45));
        }

        .exp-label {
          color: #ffffff;
          font-family: var(--font-mono, monospace);
          font-size: 0.7rem;
          font-weight: 500;
          letter-spacing: 0.06em;
          text-transform: uppercase;
          transition: color 0.2s ease;
        }

        .group-experience:hover .exp-label,
        .change-experience-btn:hover .exp-label,
        .switch-mode-btn:hover .exp-label {
          color: #38bdf8;
        }

        .exp-badge {
          font-family: var(--font-mono, monospace);
          font-size: 0.6rem;
          font-weight: 700;
          color: #38bdf8;
          background: rgba(56, 189, 248, 0.12);
          border: 1px solid rgba(56, 189, 248, 0.3);
          padding: 0.12rem 0.45rem;
          border-radius: var(--radius-full, 9999px);
          text-transform: uppercase;
          letter-spacing: 0.06em;
          transition: background 0.2s ease, border-color 0.2s ease, box-shadow 0.2s ease;
        }

        .group-experience:hover .exp-badge,
        .change-experience-btn:hover .exp-badge,
        .switch-mode-btn:hover .exp-badge {
          background: rgba(56, 189, 248, 0.18);
          border-color: rgba(56, 189, 248, 0.5);
          box-shadow: 0 0 8px rgba(56, 189, 248, 0.25);
        }

        @media (max-width: 1199px) {
          .exp-label {
            display: none;
          }
        }

        /* --------------------------------------------------------------------------
           Mobile Hamburger & Drawer
           -------------------------------------------------------------------------- */
        .mobile-hamburger-btn {
          width: 2.5rem;
          height: 2.5rem;
          border-radius: var(--radius-full, 9999px);
          background: rgba(10, 11, 16, 0.78);
          backdrop-filter: blur(16px) saturate(140%);
          -webkit-backdrop-filter: blur(16px) saturate(140%);
          border: 1px solid rgba(255, 255, 255, 0.08);
          border-top: 1px solid rgba(255, 255, 255, 0.16);
          box-shadow: 0 8px 24px -4px rgba(0, 0, 0, 0.6);
          color: #ffffff;
          display: flex;
          align-items: center;
          justify-content: center;
          cursor: pointer;
          flex-shrink: 0;
          transition: all 0.2s ease;
          outline: none;
        }

        @media (max-width: 767px), (pointer: coarse) {
          .navbar-pill {
            min-height: 2.75rem;
          }
          .mobile-hamburger-btn {
            width: 2.75rem;
            height: 2.75rem;
          }
          .group-search:not(.is-expanded),
          .nav-search-box:not(.is-expanded) {
            width: 2.75rem;
          }
          .mobile-drawer-close-btn {
            width: 2.75rem;
            height: 2.75rem;
          }
          .mobile-nav-link {
            min-height: 2.75rem;
          }
        }

        @media (min-width: 1024px) {
          .mobile-hamburger-btn {
            display: none;
          }
        }

        .mobile-hamburger-btn:hover {
          color: #ffffff;
          border-color: rgba(255, 255, 255, 0.2);
          background: rgba(255, 255, 255, 0.05);
        }

        .sonara-mobile-drawer {
          position: fixed;
          inset: 0;
          z-index: 150;
          background: rgba(7, 7, 9, 0.98);
          backdrop-filter: blur(28px);
          -webkit-backdrop-filter: blur(28px);
          display: flex;
          flex-direction: column;
          padding: 2rem 2rem 3rem;
          animation: drawerFadeIn 0.2s ease-out;
          overflow-y: auto;
        }

        @keyframes drawerFadeIn {
          from { opacity: 0; transform: translateY(-8px); }
          to { opacity: 1; transform: translateY(0); }
        }

        .mobile-drawer-header {
          display: flex;
          align-items: center;
          justify-content: space-between;
          margin-bottom: 2rem;
          padding-bottom: 1rem;
          border-bottom: 1px solid rgba(255, 255, 255, 0.08);
        }

        .mobile-drawer-label {
          font-family: var(--font-mono, monospace);
          font-size: 0.6875rem;
          letter-spacing: 0.25em;
          color: var(--accent-cyan);
          text-transform: uppercase;
        }

        .mobile-drawer-close-btn {
          width: 2.25rem;
          height: 2.25rem;
          border-radius: var(--radius-full, 9999px);
          background: rgba(255, 255, 255, 0.08);
          border: 1px solid rgba(255, 255, 255, 0.12);
          color: #ffffff;
          display: flex;
          align-items: center;
          justify-content: center;
          cursor: pointer;
          transition: all 0.2s ease;
        }

        .mobile-drawer-close-btn:hover {
          color: var(--accent-cyan);
          border-color: var(--accent-cyan);
        }

        .mobile-drawer-content {
          max-width: 24rem;
          margin: 0 auto;
          width: 100%;
          display: flex;
          flex-direction: column;
          gap: 2rem;
        }

        .mobile-section-group {
          display: flex;
          flex-direction: column;
          gap: 0.75rem;
        }

        .mobile-group-heading {
          font-family: var(--font-mono, monospace);
          font-size: 0.625rem;
          letter-spacing: 0.2em;
          color: #71717a;
          text-transform: uppercase;
          -webkit-user-select: none;
          user-select: none;
        }

        .mobile-nav-list {
          display: flex;
          flex-direction: column;
          gap: 0.65rem;
        }

        .mobile-nav-link {
          background: none;
          border: none;
          color: #ffffff;
          font-family: var(--font-display, sans-serif);
          font-size: 1.15rem;
          font-weight: 500;
          text-align: left;
          cursor: pointer;
          display: flex;
          align-items: center;
          justify-content: space-between;
          padding: 0.45rem 0;
          border-bottom: 1px solid rgba(255, 255, 255, 0.04);
          transition: color 0.2s ease;
          -webkit-user-select: none;
          user-select: none;
        }

        .mobile-nav-link:hover,
        .mobile-nav-link.active {
          color: var(--accent-cyan);
        }

        .mobile-feat-row {
          display: flex;
          align-items: center;
          gap: 0.75rem;
        }

        .mobile-feat-icon {
          color: #ffffff;
          display: flex;
          transition: color 0.2s ease;
        }

        .mobile-nav-link:hover .mobile-feat-icon {
          color: var(--accent-cyan);
        }

        .mobile-badge {
          font-family: var(--font-mono, monospace);
          font-size: 0.75rem;
          padding: 0.2rem 0.6rem;
          border-radius: var(--radius-full, 9999px);
          background: var(--accent-cyan-soft, rgba(56, 189, 248, 0.1));
          color: var(--accent-cyan, #38bdf8);
          border: 1px solid var(--accent-cyan-border, rgba(56, 189, 248, 0.3));
        }

        /* --------------------------------------------------------------------------
           Reduced Motion
           -------------------------------------------------------------------------- */
        @media (prefers-reduced-motion: reduce) {
          .sonara-navbar,
          .toggle-icon-search,
          .toggle-icon-close,
          .search-toggle-btn.is-close-active:hover .toggle-icon-close,
          .nav-input-clear-btn svg,
          .four-square-icon,
          .nav-features-btn:hover .four-square-icon,
          .sonara-features-popover,
          .exp-switch-icon,
          .group-experience:hover .exp-switch-icon,
          .features-popover-item {
            transition: none !important;
            transform: none !important;
            animation: none !important;
          }
        }
      `}</style>
    </>
  )
}
