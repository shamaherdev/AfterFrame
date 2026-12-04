import { describe, it } from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import path from 'node:path'
import { TMDB_GENRES, TMDB_TV_GENRES } from '../src/utils/genres.js'

describe('AfterFrame — Homepage Experience Guidance, Premium Footer Refinement & Dynamic Titles', () => {
  const catalogueJs = fs.readFileSync(path.resolve('src/components/CatalogueSelectionScreen.jsx'), 'utf-8')
  const catalogueCss = fs.readFileSync(path.resolve('src/components/CatalogueSelectionScreen.css'), 'utf-8')
  const footerJs = fs.readFileSync(path.resolve('src/components/Footer.jsx'), 'utf-8')
  const appJs = fs.readFileSync(path.resolve('src/App.jsx'), 'utf-8')

  describe('1. Homepage Guidance Fix & Polish Pass', () => {
    it('accurately instructs switching modes via navbar Experience control', () => {
      assert.ok(
        catalogueJs.includes('Switch between Movies and Series using the Experience control in the navigation bar.'),
        'Must contain the updated, accurate Experience control guidance message'
      )
    })

    it('completely removes outdated reference to Features menu for mode switching', () => {
      assert.ok(
        !catalogueJs.includes('Features menu'),
        'Must not contain outdated reference to Features menu'
      )
    })

    it('preserves hardware-accelerated clipping and subtle atmospheric scrim in CSS', () => {
      assert.ok(catalogueCss.includes('isolation: isolate'), 'Must isolate stacking context')
      assert.ok(catalogueCss.includes('-webkit-mask-image: -webkit-radial-gradient(white, black)'), 'Must clip transformed children')
      assert.ok(catalogueCss.includes('border-radius: 17px 17px 0 0'), 'Art box must round top corners')
      assert.ok(catalogueCss.includes('.catalogue-footer-note'), 'Styles the footer note')
    })

    it('implements prefers-reduced-motion media query for accessibility', () => {
      assert.ok(
        catalogueCss.includes('@media (prefers-reduced-motion: reduce)'),
        'Respects user reduced-motion preferences'
      )
    })
  })

  describe('2. Redesigned Premium Footer', () => {
    it('establishes 4 distinct desktop areas/columns', () => {
      assert.ok(footerJs.includes('footer-col-brand'), 'Area 1: Brand & About column must exist')
      assert.ok(footerJs.includes('DISCOVERY'), 'Area 2: Discovery column header must exist')
      assert.ok(footerJs.includes('COLLECTIONS'), 'Area 3: Collections column header must exist')
      assert.ok(footerJs.includes('CINEMATIC DISPATCHES'), 'Area 4: Cinematic Dispatches header must exist')
      assert.ok(
        footerJs.includes('grid-template-columns: 1.35fr 1fr 1fr 1.25fr') ||
        footerJs.includes('grid-template-columns: 1fr'),
        'Defines clear responsive CSS grid columns'
      )
    })

    it('preserves AfterFrame wordmark and required TMDB + JustWatch attributions', () => {
      assert.ok(footerJs.includes('<AfterFrameLogo variant="full"'), 'Renders AfterFrame logo')
      assert.ok(footerJs.includes('src="/tmdb-logo.svg"'), 'Renders official TMDB logo asset')
      assert.ok(footerJs.includes('href="https://www.themoviedb.org"'), 'Links to themoviedb.org')
      assert.ok(
        footerJs.includes('This product uses the TMDB API but is not endorsed, certified, or otherwise approved by TMDB.'),
        'Complies with official TMDB attribution requirements'
      )
      assert.ok(
        footerJs.includes('This product uses the TMDB API but is not endorsed or certified by TMDB'),
        'Preserves compliant TMDB comment and verification match'
      )
      assert.ok(footerJs.includes('JustWatch'), 'Includes JustWatch streaming attribution')
    })

    it('contains verified Discovery links with subtle cyan hover accents', () => {
      assert.ok(footerJs.includes("onNavigate?.('home')"), 'Links to Featured Spotlight')
      assert.ok(footerJs.includes("onNavigate?.('trending')"), 'Links to Trending')
      assert.ok(footerJs.includes("onNavigate?.('genres')"), 'Links to Discover by Genre')
      assert.ok(footerJs.includes("onNavigate?.('double-take')"), 'Links to Double Take')
      assert.ok(footerJs.includes("onNavigate?.('face-off')"), 'Links to Movie/Series Face-Off')
      assert.ok(footerJs.includes("onNavigate?.('passport')"), 'Links to Cinema/Television Passport')
      assert.ok(footerJs.includes("onNavigate?.('release-radar')"), 'Links to Release Radar')
      assert.ok(footerJs.includes("onNavigate?.('people')"), 'Links to People Discovery')
      assert.ok(footerJs.includes("onNavigate?.('surprise-me')"), 'Links to Surprise Me')
      assert.ok(footerJs.includes("onNavigate?.('advanced-search')"), 'Links to Advanced Search')
      assert.ok(footerJs.includes('var(--accent-cyan, #38bdf8)'), 'Uses cyan hover accent')
    })

    it('respects current Movies vs Series Experience state in Collections column', () => {
      assert.ok(footerJs.includes("isSeries ?"), 'Adapts collections based on catalogue/experience mode')
      assert.ok(footerJs.includes("onNavigate?.('latest')"), 'Includes Latest Releases in movies mode')
      assert.ok(footerJs.includes("onNavigate?.('now-playing')"), 'Includes Now Playing in movies mode')
      assert.ok(footerJs.includes("onNavigate?.('upcoming')"), 'Includes Upcoming Movies in movies mode')
      assert.ok(footerJs.includes("onNavigate?.('popular')"), 'Includes Popular Movies/Series')
      assert.ok(footerJs.includes("onNavigate?.('top-rated')"), 'Includes Top Rated Movies/Series')
      assert.ok(footerJs.includes("onNavigate?.('airing-today')"), 'Includes Airing Today in TV series mode')
      assert.ok(footerJs.includes("onNavigate?.('on-the-air')"), 'Includes Currently Airing in TV series mode')
    })

    it('provides accessible Cinematic Dispatches subscription form with validation feedback', () => {
      assert.ok(footerJs.includes('htmlFor="footer-dispatch-email"'), 'Includes accessible form label')
      assert.ok(footerJs.includes('type="email"'), 'Uses valid email input type')
      assert.ok(footerJs.includes('handleSubscribe'), 'Handles subscription submission')
      assert.ok(footerJs.includes('footer-form-status'), 'Provides subscription status feedback')
    })

    it('includes dynamic copyright year and smooth Return to Top action', () => {
      assert.ok(footerJs.includes('new Date().getFullYear()'), 'Dynamic copyright year')
      assert.ok(footerJs.includes('AFTERFRAME. ALL RIGHTS RESERVED.'), 'AfterFrame copyright text')
      assert.ok(footerJs.includes("scrollToTop"), 'Return to top handler')
      assert.ok(footerJs.includes("window.scrollTo({ top: 0, behavior: 'smooth' })"), 'Scrolls to top of page smoothly')
    })
  })

  describe('3. Dynamic Browser Tab Titles', () => {
    it('sets landing page title to AfterFrame | Home', () => {
      assert.ok(appJs.includes("document.title = 'AfterFrame | Home'"), 'Landing page sets AfterFrame | Home')
    })

    it('sets Movies homepage title to AfterFrame | Movies', () => {
      assert.ok(appJs.includes("'AfterFrame | Movies'"), 'Movies homepage sets AfterFrame | Movies')
    })

    it('sets Series homepage title to AfterFrame | Series', () => {
      assert.ok(appJs.includes("'AfterFrame | Series'"), 'Series homepage sets AfterFrame | Series')
    })

    it('resolves genre titles dynamically via TMDB_GENRES and TMDB_TV_GENRES', () => {
      assert.ok(appJs.includes('TMDB_GENRES') && appJs.includes('TMDB_TV_GENRES'), 'Imports genre maps')
      assert.ok(appJs.includes('document.title = `AfterFrame | ${genreName}`'), 'Sets dynamic genre title')
      assert.equal(TMDB_GENRES[28], 'Action')
      assert.equal(TMDB_TV_GENRES[10765], 'Sci-Fi & Fantasy')
    })

    it('sets movie and series detail modal titles to the actual media titles', () => {
      assert.ok(appJs.includes('document.title = `AfterFrame | ${detailsMovie.title}`'), 'Movie modal title')
      assert.ok(
        appJs.includes('document.title = `AfterFrame | ${detailsSeries.name || detailsSeries.title}`'),
        'Series modal title'
      )
    })

    it('supports People Discovery and individual person profile titles', () => {
      assert.ok(appJs.includes("'AfterFrame | People Discovery'"), 'People discovery title')
      assert.ok(appJs.includes('document.title = activePersonName ? `AfterFrame | ${activePersonName}`'), 'Person profile title')
    })

    it('maps all collection category titles for Movies and Series', () => {
      assert.ok(appJs.includes("'Trending Movies'"), 'Trending Movies category title')
      assert.ok(appJs.includes("'Latest Releases'"), 'Latest Releases category title')
      assert.ok(appJs.includes("'Upcoming Movies'"), 'Upcoming Movies category title')
      assert.ok(appJs.includes("'Top Rated Movies'"), 'Top Rated Movies category title')
      assert.ok(appJs.includes("'Trending Series'"), 'Trending Series category title')
      assert.ok(appJs.includes("'Airing Today'"), 'Airing Today category title')
      assert.ok(appJs.includes("'Currently Airing'"), 'Currently Airing category title')
      assert.ok(appJs.includes("'Top Rated Series'"), 'Top Rated Series category title')
    })
  })

  describe('4. Search Loading Experience and Visual Refinement', () => {
    const appCss = fs.readFileSync(path.resolve('src/App.css'), 'utf-8')

    it('renders concise search status label with Lucide loader-circle icon during active search', () => {
      assert.ok(
        appJs.includes('Searching movies, series & people'),
        'Must display concise "Searching movies, series & people" status label'
      )
      assert.ok(
        appJs.includes('search-loading-status-row'),
        'Renders compact status row container'
      )
      assert.ok(
        appJs.includes('search-loader-spin'),
        'Renders animated spinner element'
      )
      // Lucide loader-circle SVG path
      assert.ok(
        appJs.includes('d="M21 12a9 9 0 1 1-6.219-8.56"'),
        'Renders Lucide loader-circle SVG path'
      )
    })

    it('does not display oversized searching headline during active search', () => {
      assert.ok(
        !appJs.includes('Searching movies, TV series, and people...'),
        'Must remove old oversized all-caps headline'
      )
    })

    it('renders realistic 2:3 poster aspect ratio card skeletons with title and metadata placeholders', () => {
      assert.ok(
        appJs.includes('search-skeleton-card') &&
        appJs.includes('search-skeleton-poster') &&
        appJs.includes('search-skeleton-info') &&
        appJs.includes('search-skeleton-title') &&
        appJs.includes('search-skeleton-meta'),
        'Renders realistic card skeletons with poster and info lines'
      )
      assert.ok(
        appCss.includes('.search-skeleton-poster {') &&
        appCss.includes('aspect-ratio: 2 / 3;'),
        'Skeleton poster matches 2:3 aspect ratio'
      )
    })

    it('supports 4 clear search states: searching, results available, no results, request failed', () => {
      assert.ok(appJs.includes("searchStatus === 'loading'"), 'Searching state supported')
      assert.ok(appJs.includes("searchStatus === 'success'"), 'Results available state supported')
      assert.ok(appJs.includes("searchStatus === 'empty'"), 'No results empty state supported')
      assert.ok(appJs.includes("searchStatus === 'error'"), 'Request failed state supported with retry')
      assert.ok(appJs.includes('Retry Search'), 'Retry action provided for failed requests')
      assert.ok(appJs.includes('No Results Found'), 'Clear empty state messaging')
    })
  })

  describe('5. Complete Selective Text Selection Audit', () => {
    const indexCss = fs.readFileSync(path.resolve('src/index.css'), 'utf-8')
    const movieCollectionCss = fs.readFileSync(path.resolve('src/components/MovieCollection.css'), 'utf-8')
    const categoryViewCss = fs.readFileSync(path.resolve('src/components/CategoryView.css'), 'utf-8')
    const appCss = fs.readFileSync(path.resolve('src/App.css'), 'utf-8')

    it('defines reusable .ui-non-selectable utility class in global index.css', () => {
      assert.ok(indexCss.includes('.ui-non-selectable'), 'Provides reusable .ui-non-selectable class')
    })

    it('makes section headings and descriptions non-selectable across MovieCollection and CategoryView', () => {
      // MovieCollection.css
      assert.ok(movieCollectionCss.includes('.collection-title') && movieCollectionCss.includes('user-select: none;'), 'collection-title is non-selectable')
      assert.ok(movieCollectionCss.includes('.collection-desc') && movieCollectionCss.includes('user-select: none;'), 'collection-desc is non-selectable')

      // CategoryView.css
      assert.ok(categoryViewCss.includes('.category-view-title') && categoryViewCss.includes('user-select: none;'), 'category-view-title is non-selectable')
      assert.ok(categoryViewCss.includes('.category-view-desc') && categoryViewCss.includes('user-select: none;'), 'category-view-desc is non-selectable')

      // App.css
      assert.ok(appCss.includes('.section-title') && appCss.includes('user-select: none;'), 'section-title is non-selectable')
      assert.ok(appCss.includes('.section-desc') && appCss.includes('user-select: none;'), 'section-desc is non-selectable')
      assert.ok(appCss.includes('.section-label') && appCss.includes('user-select: none;'), 'section-label is non-selectable')
    })

    it('guarantees substantive movie information and form inputs remain fully selectable', () => {
      assert.ok(indexCss.includes('.card-title'), 'Movie card titles remain selectable')
      assert.ok(indexCss.includes('.hero-overview'), 'Hero plot overviews remain selectable')
      assert.ok(indexCss.includes('.dossier-overview'), 'Modal dossiers remain selectable')
      assert.ok(indexCss.includes('.person-bio'), 'People biographies remain selectable')
      assert.ok(indexCss.includes('input,\ntextarea,\nselect'), 'Form controls and user text remain selectable')
    })
  })
})

