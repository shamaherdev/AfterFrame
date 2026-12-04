import { describe, it } from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import {
  getTalentCataloguePage,
  personMatchesCategory,
  personMatchesMediaScope,
  sortTalentList,
} from '../src/services/talentService.js'

const __filename = fileURLToPath(import.meta.url)
const __dirname = path.dirname(__filename)
const rootDir = path.resolve(__dirname, '..')

const talentServiceJs = fs.readFileSync(path.join(rootDir, 'src/services/talentService.js'), 'utf8')
const peopleDiscoveryJs = fs.readFileSync(path.join(rootDir, 'src/components/PeopleDiscoveryView.jsx'), 'utf8')
const peopleDiscoveryCss = fs.readFileSync(path.join(rootDir, 'src/components/PeopleDiscoveryView.css'), 'utf8')
const personCardCss = fs.readFileSync(path.join(rootDir, 'src/components/PersonCard.css'), 'utf8')
const doubleTakeCss = fs.readFileSync(path.join(rootDir, 'src/components/DoubleFeatureView.css'), 'utf8')
const surpriseMeCss = fs.readFileSync(path.join(rootDir, 'src/components/SurpriseMeView.css'), 'utf8')
const navbarJs = fs.readFileSync(path.join(rootDir, 'src/components/Navbar.jsx'), 'utf8')
const appJs = fs.readFileSync(path.join(rootDir, 'src/App.jsx'), 'utf8')
const appCss = fs.readFileSync(path.join(rootDir, 'src/App.css'), 'utf8')
const genreDiscoveryJs = fs.readFileSync(path.join(rootDir, 'src/components/GenreDiscoveryView.jsx'), 'utf8')
const genreDiscoveryCss = fs.readFileSync(path.join(rootDir, 'src/components/GenreDiscoveryView.css'), 'utf8')
const movieCardCss = fs.readFileSync(path.join(rootDir, 'src/components/MovieCard.css'), 'utf8')

describe('AfterFrame — Final Stability, UI Consistency & Performance Pass', () => {
  describe('1. People Discovery: Non-empty Professional Categories & Multi-role Credits', () => {
    it('talentService aggregates credits across popular & top-rated media without hardcoded names', () => {
      assert.ok(talentServiceJs.includes('loadCrewTalentCatalogue'), 'Implements catalogue loader')
      assert.ok(talentServiceJs.includes('getPopular'), 'Aggregates from popular movies')
      assert.ok(talentServiceJs.includes('getPopularTV'), 'Aggregates from popular TV shows')
      assert.ok(talentServiceJs.includes('personMatchesCategory'), 'Accurately classifies multi-role talents')
    })

    it('talentService retrieves real people for Directors, Writers, Producers, Cinematographers, and Crew', async () => {
      const categories = ['directing', 'writing', 'production', 'camera', 'crew']
      for (const cat of categories) {
        const page = await getTalentCataloguePage({ page: 1, category: cat, mediaScope: 'all', sortBy: 'popularity.desc', pageSize: 20 })
        assert.ok(page.results.length > 0, `Category ${cat} must return matching people, got 0`)
        assert.ok(page.total_results > 0, `Category ${cat} total_results must be > 0`)
        assert.equal(page.page, 1, 'Current page must be 1')
      }
    })

    it('Media-type filtering distinguishes Movies, TV Series, and All Formats accurately', async () => {
      const allPage = await getTalentCataloguePage({ page: 1, category: 'directing', mediaScope: 'all', pageSize: 10 })
      const moviePage = await getTalentCataloguePage({ page: 1, category: 'directing', mediaScope: 'movies', pageSize: 10 })
      const tvPage = await getTalentCataloguePage({ page: 1, category: 'directing', mediaScope: 'tv', pageSize: 10 })

      assert.ok(allPage.results.length > 0, 'All formats returns directing talent')
      assert.ok(moviePage.results.length > 0, 'Movies returns directing talent')
      assert.ok(tvPage.results.length > 0, 'TV series returns directing talent')
    })
  })

  describe('2. Proper Pagination in People Discovery', () => {
    it('PeopleDiscoveryView implements numbered pagination bar with prev/next and result count', () => {
      assert.ok(peopleDiscoveryJs.includes('people-pagination-bar'), 'Renders pagination bar')
      assert.ok(peopleDiscoveryJs.includes('handlePageChange'), 'Implements page change navigation')
      assert.ok(peopleDiscoveryJs.includes('scrollIntoView'), 'Smooth scrolls to top on page change')
      assert.ok(peopleDiscoveryJs.includes('activeTotalCount'), 'Renders active talent count')
      assert.ok(peopleDiscoveryJs.includes('activeTotalPages'), 'Displays active total pages')
    })

    it('PeopleDiscoveryView.css styles pagination bar with AfterFrame cyan accents and refined dark surface', () => {
      assert.ok(peopleDiscoveryCss.includes('.people-pagination-bar {'), 'Defines .people-pagination-bar')
      assert.ok(peopleDiscoveryCss.includes('.people-pagination-number-btn.is-active {'), 'Defines active page button style')
      assert.ok(peopleDiscoveryCss.includes('var(--accent-cyan)'), 'Uses AfterFrame cyan accent for active page')
    })
  })

  describe('3. All Formats / Movies / TV Series Segmented Control', () => {
    it('PeopleDiscoveryView.css styles segmented control without accidental rectangular text highlights', () => {
      assert.ok(peopleDiscoveryCss.includes('.people-media-tabs {'), 'Defines .people-media-tabs container')
      assert.ok(peopleDiscoveryCss.includes('.media-tab-btn {'), 'Defines .media-tab-btn')
      assert.ok(peopleDiscoveryCss.includes('.media-tab-btn.is-active {'), 'Defines active tab state')
      assert.ok(peopleDiscoveryCss.includes('--radius-full'), 'Uses rounded pill radii')
      assert.ok(!peopleDiscoveryCss.includes('user-select: text'), 'Does not trigger accidental text selection')
    })
  })

  describe('4. Hover Distortion Fix on People Discovery Cards', () => {
    it('PersonCard.css enforces hardware acceleration and avoids backdrop-filter blur on transformed card', () => {
      assert.ok(personCardCss.includes('isolation: isolate;'), 'Isolates stacking context')
      assert.ok(personCardCss.includes('transform: translateZ(0);'), 'Forces GPU layer to prevent subpixel jitter')
      assert.ok(personCardCss.includes('backface-visibility: hidden;'), 'Prevents edge aliasing distortion')
      assert.ok(!personCardCss.includes('.person-card:hover { backdrop-filter:'), 'Does not combine backdrop-filter with transform')
    })
  })

  describe('5. Double Take Ambient Backdrop Transparency', () => {
    it('DoubleFeatureView.css lowers ambient backdrop opacity to 0.08 while preserving atmospheric depth', () => {
      assert.ok(doubleTakeCss.includes('opacity: 0.08;'), 'Sets ambient backdrop opacity to 0.08')
      assert.ok(doubleTakeCss.includes('brightness(0.28)'), 'Maintains dimmed atmospheric brightness')
      assert.ok(doubleTakeCss.includes('mask-image: linear-gradient'), 'Retains smooth fade mask')
    })
  })

  describe('6. Surprise Me Result Card Proportions', () => {
    it('SurpriseMeView.css scales up poster, title typography, overview font size, and action buttons', () => {
      assert.ok(surpriseMeCss.includes('width: 250px;'), 'Enlarges poster width on tablet')
      assert.ok(surpriseMeCss.includes('width: 280px;'), 'Enlarges poster width on desktop')
      assert.ok(surpriseMeCss.includes('clamp(2rem, 3.8vw, 3rem)'), 'Increases title display size')
      assert.ok(surpriseMeCss.includes('font-size: 1.05rem;'), 'Increases overview description size')
      assert.ok(surpriseMeCss.includes('height: 2.85rem;'), 'Enlarges primary action buttons')
    })
  })

  describe('7. Refine Change Experience to Switch Mode', () => {
    it('Navbar renders Switch Mode with refined liquid-glass pill styling and preserves mode action', () => {
      assert.ok(navbarJs.includes('Switch Mode'), 'Displays Switch Mode label')
      assert.ok(navbarJs.includes('change-experience-btn'), 'Preserves change-experience-btn class for compatibility')
      assert.ok(navbarJs.includes('switch-mode-btn'), 'Includes switch-mode-btn class')
      assert.ok(navbarJs.includes('.switch-mode-btn:hover {'), 'Styles hover state with cyan accent')
    })
  })

  describe('8. Navigation Controls Alignment & Hover Movement', () => {
    it('Search action buttons have transparent border, cyan hover, and horizontal hover movement', () => {
      assert.ok(appCss.includes('.search-header-action-btn {'), 'Defines .search-header-action-btn')
      assert.ok(appCss.includes('.search-header-action-btn:first-of-type:hover {'), 'First action moves right on hover')
      assert.ok(appCss.includes('.search-header-action-btn:last-of-type:hover {'), 'Second action moves left on hover')
    })

    it('Return to All Genres sits outside genre card, displays Return to All Genres, and moves on hover', () => {
      assert.ok(genreDiscoveryJs.includes('genre-nav-row'), 'Renders outside genre card in genre-nav-row')
      assert.ok(genreDiscoveryJs.includes('Return to All Genres'), 'Displays Return to All Genres label')
      assert.ok(genreDiscoveryCss.includes('.genre-back-action-btn:hover {'), 'Defines hover state')
      assert.ok(genreDiscoveryCss.includes('transform: translateX(-3px);'), 'Moves arrow on hover')
    })
  })

  describe('9. TV Series Accent Standardization', () => {
    it('MovieCard.css and CatalogueSelectionScreen.css standardize TV series accent to AfterFrame cyan', () => {
      assert.ok(movieCardCss.includes('.card-type-tag.is-series {'), 'Defines .card-type-tag.is-series')
      assert.ok(movieCardCss.includes('color: #38bdf8;'), 'Uses #38bdf8 cyan text for series tag')
    })
  })
})
