import { describe, it } from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import path from 'node:path'

describe('AfterFrame — Premium Liquid Glass Navbar (Rebound Specification)', () => {
  const navbarJs = fs.readFileSync(path.resolve('src/components/Navbar.jsx'), 'utf-8')

  it('1. Brand identity is completely outside every pill on a transparent background', () => {
    assert.ok(navbarJs.includes('.brand-anchor'), 'Must define .brand-anchor')
    assert.ok(navbarJs.includes('background: transparent;'), 'Brand and outer containers must have transparent background')
    assert.ok(!navbarJs.includes('brand-pill'), 'Brand must not be wrapped inside a pill')
    assert.ok(navbarJs.includes('editionText="CINEMA DISCOVERY"'), 'Preserves CINEMA DISCOVERY subtitle')
    assert.ok(navbarJs.includes('AfterFrameLogo'), 'Preserves AfterFrame logo')
  })

  it('2. Main navigation pill contains only Home, Genres, Surprise Me, Watchlist, and Features', () => {
    assert.ok(navbarJs.includes("id: 'home', label: 'Home'"), 'Includes Home')
    assert.ok(navbarJs.includes("id: 'genres', label: 'Genres'"), 'Includes Genres')
    assert.ok(navbarJs.includes("id: 'surprise-me', label: 'Surprise Me'"), 'Includes Surprise Me')
    assert.ok(navbarJs.includes("id: 'watchlist', label: 'Watchlist'"), 'Includes Watchlist')
    assert.ok(navbarJs.includes('Features'), 'Includes Features trigger')

    // Ensure it does not include Search, Filters, or Change Experience in main nav
    const primaryNavDef = navbarJs.substring(navbarJs.indexOf('primaryNavLinks = ['), navbarJs.indexOf('allFeatures = ['))
    assert.ok(!primaryNavDef.includes('Search'), 'Primary nav must not contain Search')
    assert.ok(!primaryNavDef.includes('Filters'), 'Primary nav must not contain Filters')
    assert.ok(!primaryNavDef.includes('Change Experience'), 'Primary nav must not contain Change Experience')
  })

  it('3. Four distinct independent pills exist: Main Nav, Search, Filters, and Change Experience', () => {
    assert.ok(navbarJs.includes('group-main-nav'), 'Group A: Main navigation pill')
    assert.ok(navbarJs.includes('group-search'), 'Group B: Search pill')
    assert.ok(navbarJs.includes('group-filters'), 'Group C: Filters pill')
    assert.ok(navbarJs.includes('group-experience'), 'Group D: Change Experience pill')
  })

  it('4. Refined dark glass material matches Rebound specifications', () => {
    assert.ok(navbarJs.includes('rgba(10, 11, 16,'), 'Uses deep near-black translucent glass surface')
    assert.ok(navbarJs.includes('backdrop-filter: blur('), 'Uses restrained background blur')
    assert.ok(navbarJs.includes('border: 1px solid rgba(255, 255, 255,'), 'Uses thin metallic border')
    assert.ok(navbarJs.includes('border-top: 1px solid rgba(255, 255, 255,'), 'Uses subtle upper inner highlight reflection')
  })

  it('5. Active navigation item has a subtle inner highlight capsule contained within main nav pill', () => {
    assert.ok(navbarJs.includes('.nav-pill-item.is-active'), 'Defines .nav-pill-item.is-active')
    assert.ok(navbarJs.includes('background: rgba(255, 255, 255,'), 'Active item uses subtle translucent inner highlight')
  })

  it('6. Features menu displays the complete list of ALL features', () => {
    assert.ok(navbarJs.includes("'double-take'"), 'Includes Double Take')
    assert.ok(navbarJs.includes("'passport'"), 'Includes Cinema Passport / Television Passport')
    assert.ok(navbarJs.includes("'face-off'"), 'Includes Cinematic Face-Off / Series Face-Off')
    assert.ok(navbarJs.includes("'release-radar'"), 'Includes Theatrical Release Radar / Series Radar')
    assert.ok(navbarJs.includes("'connections'"), 'Includes Movie Connections / Series Connections')
    assert.ok(navbarJs.includes("'genres'"), 'Includes Genre Discovery Archive')
    assert.ok(navbarJs.includes("'surprise-me'"), 'Includes Surprise Me')
  })

  it('7. Features-grid icons are WHITE by default and change to AfterFrame Cyan on hover', () => {
    // Default state: white
    assert.ok(navbarJs.includes('.feature-item-icon {'), 'Defines .feature-item-icon')
    assert.ok(navbarJs.includes('.feature-item-icon svg {'), 'Defines .feature-item-icon svg')
    assert.ok(navbarJs.includes('color: #ffffff;'), 'Feature item icon default color is white')

    // Hover state: AfterFrame Cyan (#38bdf8)
    assert.ok(
      navbarJs.includes('.features-popover-item:hover .feature-item-icon') ||
      navbarJs.includes('.features-popover-item:focus-visible .feature-item-icon'),
      'Must define hover/focus state for feature item icon'
    )
    assert.ok(navbarJs.includes('color: #38bdf8;'), 'Changes icon color to AfterFrame cyan on hover/focus')
  })

  it('8. Anti-flicker pointer bridge is implemented with timers', () => {
    assert.ok(navbarJs.includes('handleFeaturesMouseEnter'), 'Defines handleFeaturesMouseEnter')
    assert.ok(navbarJs.includes('handleFeaturesMouseLeave'), 'Defines handleFeaturesMouseLeave')
    assert.ok(navbarJs.includes('closeTimerRef'), 'Uses closeTimerRef to prevent premature closing')
  })

  it('9. Search field expands on open and cleanly collapses back to normal width when X is clicked', () => {
    assert.ok(navbarJs.includes('.group-search.is-expanded .nav-search-input'), 'Expands when .is-expanded is present')
    assert.ok(!navbarJs.includes('.group-search:focus-within .nav-search-input'), 'Must NOT keep input expanded on container focus-within when X button is clicked')
    assert.ok(navbarJs.includes('setIsSearchOpen(false)'), 'Closes search state on toggle')
    assert.ok(navbarJs.includes('activeSearchInputRef.current?.blur()'), 'Blurs search input when closing')
    assert.ok(navbarJs.includes('handleClickOutsideSearch'), 'Collapses search when clicking outside with empty query')
  })

  it('10. Features trigger icon uses modern 4-square grid outlined/empty from inside', () => {
    assert.ok(navbarJs.includes('four-square-icon'), 'Defines four-square-icon container')
    assert.ok(navbarJs.includes('fill="none"'), 'Icon must be hollow / empty from inside')
    assert.ok(navbarJs.includes('stroke="currentColor"'), 'Icon must use stroke="currentColor"')
    assert.ok(!navbarJs.includes('<svg width="15" height="15" viewBox="0 0 16 16" fill="currentColor">'), 'Must not use solid filled squares')
  })
})

describe('AfterFrame — Modern Season Selector Redesign', () => {
  const seriesModalJs = fs.readFileSync(path.resolve('src/components/SeriesDetailsModal.jsx'), 'utf-8')
  const seriesModalCss = fs.readFileSync(path.resolve('src/components/SeriesDetailsModal.css'), 'utf-8')

  it('1. Formats season labels cleanly to prevent displaying series names or arcs as season titles', () => {
    assert.ok(seriesModalJs.includes('formatSeasonLabel'), 'Defines formatSeasonLabel helper')
    assert.ok(seriesModalJs.includes("'Specials'"), 'Handles season 0 as Specials')
    assert.ok(seriesModalJs.includes('cleanSeries'), 'Detects and cleans duplicate series title from season name')
    assert.ok(seriesModalJs.includes('Season ${num}'), 'Formats clean Season number string')
  })

  it('2. Implements custom modern dropdown selector replacing browser native select', () => {
    assert.ok(seriesModalJs.includes('CustomSeasonSelector'), 'Defines CustomSeasonSelector')
    assert.ok(!seriesModalJs.includes('<select'), 'Must not render native <select> element')
    assert.ok(!seriesModalJs.includes('<option'), 'Must not render native <option> elements')
    assert.ok(seriesModalJs.includes('custom-season-trigger'), 'Renders custom season trigger button')
    assert.ok(seriesModalJs.includes('custom-season-dropdown-panel'), 'Renders custom floating dropdown panel')
    assert.ok(seriesModalJs.includes('season-trigger-chevron'), 'Renders rotating chevron SVG')
  })

  it('3. Custom dropdown styles match AfterFrame dark liquid glass aesthetic', () => {
    assert.ok(seriesModalCss.includes('.custom-season-trigger'), 'Styles .custom-season-trigger')
    assert.ok(seriesModalCss.includes('.custom-season-dropdown-panel'), 'Styles .custom-season-dropdown-panel')
    assert.ok(seriesModalCss.includes('.season-dropdown-option'), 'Styles .season-dropdown-option')
    assert.ok(seriesModalCss.includes('backdrop-filter: blur(16px)'), 'Uses liquid glass backdrop filter on trigger')
    assert.ok(seriesModalCss.includes('backdrop-filter: blur(24px)'), 'Uses liquid glass backdrop filter on floating panel')
    assert.ok(seriesModalCss.includes('max-height: 240px'), 'Restricts height and supports scrolling for many seasons')
  })

  it('4. Season selector works independently of View Episodes button', () => {
    assert.ok(seriesModalJs.includes('setSelectedSeasonNumber'), 'Updates selected season number on click')
    assert.ok(seriesModalJs.includes('ep-toggle-btn'), 'Keeps ep-toggle-btn independent')
    assert.ok(seriesModalJs.includes('isEpisodesExpanded'), 'Preserves independent isEpisodesExpanded state')
  })
})

describe('AfterFrame — Pagination Alignment & Spacing', () => {
  const catViewJs = fs.readFileSync(path.resolve('src/components/CategoryView.jsx'), 'utf-8')
  const catViewCss = fs.readFileSync(path.resolve('src/components/CategoryView.css'), 'utf-8')
  const genreViewJs = fs.readFileSync(path.resolve('src/components/GenreDiscoveryView.jsx'), 'utf-8')
  const genreViewCss = fs.readFileSync(path.resolve('src/components/GenreDiscoveryView.css'), 'utf-8')

  it('1. CategoryView has proper pagination layout, horizontal flex alignment, and spacing', () => {
    assert.ok(catViewCss.includes('.pagination-bar'), 'CategoryView.css defines .pagination-bar')
    assert.ok(catViewCss.includes('display: flex;'), 'Pagination bar must be a flex container')
    assert.ok(catViewCss.includes('justify-content: center;'), 'Pagination bar must be centered')
    assert.ok(catViewCss.includes('gap: 1.25rem;'), 'Pagination bar must have clean gap between controls')
    assert.ok(catViewCss.includes('.pagination-status'), 'CategoryView.css defines .pagination-status')
    assert.ok(catViewCss.includes('.pagination-btn'), 'CategoryView.css defines .pagination-btn')
  })

  it('2. Pagination status renders proper spacing and does not run together as Page1of500', () => {
    assert.ok(catViewJs.includes("<span>Page</span>{' '}"), 'Includes space after Page label')
    assert.ok(catViewJs.includes("<span>of</span>{' '}"), 'Includes space after of label')
    assert.ok(genreViewJs.includes("<span>Page</span>{' '}"), 'GenreDiscoveryView includes space after Page label')
    assert.ok(genreViewJs.includes("<span>of</span>{' '}"), 'GenreDiscoveryView includes space after of label')
    assert.ok(catViewCss.includes('gap: 0.45rem;'), 'Status capsule has flex gap between numbers and words')
  })
})
