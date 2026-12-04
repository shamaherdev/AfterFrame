import { describe, it } from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import path from 'node:path'

const rootDir = path.resolve('.')

const appJs = fs.readFileSync(path.join(rootDir, 'src/App.jsx'), 'utf8')
const peopleDiscoveryJs = fs.readFileSync(path.join(rootDir, 'src/components/PeopleDiscoveryView.jsx'), 'utf8')
const peopleDiscoveryCss = fs.readFileSync(path.join(rootDir, 'src/components/PeopleDiscoveryView.css'), 'utf8')
const personProfileJs = fs.readFileSync(path.join(rootDir, 'src/components/PersonProfileView.jsx'), 'utf8')
const personProfileCss = fs.readFileSync(path.join(rootDir, 'src/components/PersonProfileView.css'), 'utf8')
const personCardCss = fs.readFileSync(path.join(rootDir, 'src/components/PersonCard.css'), 'utf8')
const paginationJs = fs.readFileSync(path.join(rootDir, 'src/components/Pagination.jsx'), 'utf8')
const paginationCss = fs.readFileSync(path.join(rootDir, 'src/components/Pagination.css'), 'utf8')
const categoryJs = fs.readFileSync(path.join(rootDir, 'src/components/CategoryView.jsx'), 'utf8')
const genreDiscoveryJs = fs.readFileSync(path.join(rootDir, 'src/components/GenreDiscoveryView.jsx'), 'utf8')
const advancedSearchJs = fs.readFileSync(path.join(rootDir, 'src/components/AdvancedSearchView.jsx'), 'utf8')

describe('AfterFrame — Navigation Architecture, Pagination & People Discovery Polish', () => {
  describe('1. Global Contextual Navigation Architecture', () => {
    it('App.jsx maintains a navigation context stack with sessionStorage resilience', () => {
      assert.ok(appJs.includes('navContextStack'), 'Defines navContextStack state')
      assert.ok(appJs.includes('navContextStackRef'), 'Uses navContextStackRef for event stability')
      assert.ok(appJs.includes('afterframe_nav_stack'), 'Persists nav stack in sessionStorage')
    })

    it('handleOpenPerson captures modal, search, view, and people state', () => {
      assert.ok(appJs.includes('activeModal ='), 'Captures active modal context (movie/series)')
      assert.ok(appJs.includes('activeSearch ='), 'Captures active search state')
      assert.ok(appJs.includes('contextEntry ='), 'Constructs complete navigation context entry')
      assert.ok(appJs.includes('navContextStackRef.current, contextEntry'), 'Pushes context entry to stack')
    })

    it('handleBackFromPerson restores the previous parent view, modal, and search context', () => {
      assert.ok(appJs.includes('handleBackFromPerson'), 'Implements handleBackFromPerson')
      assert.ok(appJs.includes('setCurrentView(lastEntry.view)'), 'Restores previous view')
      assert.ok(appJs.includes('setDetailsMovie(lastEntry.modal.item)'), 'Restores movie modal if active')
      assert.ok(appJs.includes('setDetailsSeries(lastEntry.modal.item)'), 'Restores series modal if active')
      assert.ok(appJs.includes('setSearchResults(lastEntry.search.searchResults)'), 'Restores search results')
      assert.ok(appJs.includes('setPeopleDiscoveryState(lastEntry.peopleState)'), 'Restores People Discovery state')
    })

    it('Generates context-aware return labels matching parent view and media item', () => {
      assert.ok(appJs.includes('currentReturnLabel'), 'Computes dynamic currentReturnLabel')
      assert.ok(appJs.includes('Return to Search Results'), 'Supports Return to Search Results label')
      assert.ok(appJs.includes('Return to People Discovery'), 'Supports Return to People Discovery label')
      assert.ok(appJs.includes('Return to Watchlist'), 'Supports Return to Watchlist label')
    })

    it('PersonProfileView receives onBack and dynamic returnLabel', () => {
      assert.ok(appJs.includes('onBack={handleBackFromPerson}'), 'Passes handleBackFromPerson to PersonProfileView')
      assert.ok(appJs.includes('returnLabel={currentReturnLabel}'), 'Passes currentReturnLabel to PersonProfileView')
      assert.ok(personProfileJs.includes('returnLabel'), 'PersonProfileView accepts returnLabel prop')
    })

    it('Modal close handlers clean direct deep links gracefully', () => {
      assert.ok(appJs.includes('handleCloseMovieDetails'), 'Implements handleCloseMovieDetails')
      assert.ok(appJs.includes('handleCloseSeriesDetails'), 'Implements handleCloseSeriesDetails')
      assert.ok(appJs.includes('onClose={handleCloseMovieDetails}'), 'Wires handleCloseMovieDetails to MovieDetailsModal')
      assert.ok(appJs.includes('onClose={handleCloseSeriesDetails}'), 'Wires handleCloseSeriesDetails to SeriesDetailsModal')
    })
  })

  describe('2. Standardized Compact Pagination Component', () => {
    it('Pagination.jsx is implemented as a reusable component', () => {
      assert.ok(paginationJs.includes('export default function Pagination'), 'Exports Pagination component')
      assert.ok(paginationJs.includes('currentPage'), 'Accepts currentPage prop')
      assert.ok(paginationJs.includes('totalPages'), 'Accepts totalPages prop')
      assert.ok(paginationJs.includes('onPageChange'), 'Accepts onPageChange prop')
      assert.ok(paginationJs.includes('pageNumbers'), 'Generates page numbers and ellipses')
    })

    it('Pagination.css provides compact glass styling without oversized card wrappers', () => {
      assert.ok(paginationCss.includes('.pagination-bar'), 'Defines .pagination-bar')
      assert.ok(paginationCss.includes('.pagination-btn'), 'Defines .pagination-btn')
      assert.ok(paginationCss.includes('.pagination-number-btn.is-active'), 'Defines active page indicator with cyan accent')
      assert.ok(!paginationCss.includes('border: 2px solid'), 'No heavy double borders')
    })

    it('Used across all paginated sections of the application', () => {
      assert.ok(peopleDiscoveryJs.includes('<Pagination'), 'PeopleDiscoveryView uses shared Pagination')
      assert.ok(personProfileJs.includes('<Pagination'), 'PersonProfileView uses shared Pagination')
      assert.ok(categoryJs.includes('<Pagination'), 'CategoryView uses shared Pagination')
      assert.ok(genreDiscoveryJs.includes('<Pagination'), 'GenreDiscoveryView uses shared Pagination')
      assert.ok(advancedSearchJs.includes('<Pagination'), 'AdvancedSearchView uses shared Pagination')
    })
  })

  describe('3. People Discovery Interface Simplification', () => {
    it('Removes redundant filter status summary strip from People Discovery', () => {
      assert.ok(!peopleDiscoveryJs.includes('people-filter-status-strip'), 'Filter status summary strip removed from JSX')
      assert.ok(!peopleDiscoveryCss.includes('.people-filter-status-strip {'), 'Filter status summary strip removed from CSS')
    })

    it('Places compact Reset Filters action in the toolbar without duplicating summary', () => {
      assert.ok(peopleDiscoveryJs.includes('handleResetFilters'), 'Provides handleResetFilters handler')
      assert.ok(peopleDiscoveryJs.includes('Reset Filters'), 'Includes Reset Filters button')
      assert.ok(peopleDiscoveryJs.includes('people-reset-filter-btn'), 'Uses compact inline reset button')
    })

    it('Preserves professional-category, media-scope, sorting, and search controls', () => {
      assert.ok(peopleDiscoveryJs.includes('PROFESSIONAL_CATEGORIES'), 'Preserves category filter items')
      assert.ok(peopleDiscoveryJs.includes('media-tab-btn'), 'Preserves media scope tabs')
      assert.ok(peopleDiscoveryJs.includes('SORT_OPTIONS'), 'Preserves sort options')
      assert.ok(peopleDiscoveryJs.includes('people-search-input'), 'Preserves talent search input')
    })
  })

  describe('4. Extra Department Pill Elimination', () => {
    it('Hides redundant department badge when a specific category is selected', () => {
      assert.ok(
        peopleDiscoveryJs.includes("showDepartmentBadge={categoryFilter === 'all'}"),
        'Passes showDepartmentBadge only when all categories is selected'
      )
    })
  })

  describe('5. People Discovery Section Headings', () => {
    it('Removes generic Directory wording and uses concise contextual labels', () => {
      assert.ok(!peopleDiscoveryJs.includes('Actors Directory'), 'No Actors Directory')
      assert.ok(!peopleDiscoveryJs.includes('Directors Directory'), 'No Directors Directory')
      assert.ok(!peopleDiscoveryJs.includes('Writers Directory'), 'No Writers Directory')
      assert.ok(!peopleDiscoveryJs.includes('Producers Directory'), 'No Producers Directory')
      assert.ok(!peopleDiscoveryJs.includes('Cinematographers Directory'), 'No Cinematographers Directory')
      assert.ok(!peopleDiscoveryJs.includes('Other Crew Directory'), 'No Other Crew Directory')
    })

    it('Renders category-appropriate concise headings', () => {
      assert.ok(peopleDiscoveryJs.includes('Popular Talent & Filmmakers'), 'Includes Popular Talent & Filmmakers for all')
      assert.ok(peopleDiscoveryJs.includes("{ id: 'acting', label: 'Actors' }"), 'Maps acting to Actors')
      assert.ok(peopleDiscoveryJs.includes("{ id: 'directing', label: 'Directors' }"), 'Maps directing to Directors')
      assert.ok(peopleDiscoveryJs.includes("{ id: 'writing', label: 'Writers' }"), 'Maps writing to Writers')
      assert.ok(peopleDiscoveryJs.includes("{ id: 'production', label: 'Producers' }"), 'Maps production to Producers')
      assert.ok(peopleDiscoveryJs.includes("{ id: 'camera', label: 'Cinematographers' }"), 'Maps camera to Cinematographers')
      assert.ok(peopleDiscoveryJs.includes("{ id: 'crew', label: 'Other Crew' }"), 'Maps crew to Other Crew')
    })
  })

  describe('6. Person Profile Filmography Polish', () => {
    it('Uses Filmography heading without Verified prefix or redundant count badges', () => {
      assert.ok(!personProfileJs.includes('Verified Filmography'), 'No Verified Filmography')
      assert.ok(personProfileJs.includes('Filmography'), 'Uses Filmography')
      assert.ok(!personProfileJs.includes('verified-badge'), 'No verified badge')
    })

    it('Replaces Load More Titles button with shared Pagination component', () => {
      assert.ok(!personProfileJs.includes('Load More Titles'), 'No Load More Titles button')
      assert.ok(personProfileJs.includes('<Pagination'), 'Renders shared Pagination')
      assert.ok(personProfileJs.includes('filmographyPage'), 'Tracks filmographyPage state')
    })
  })

  describe('7. Technical Catalogue Information Removal', () => {
    it('Removes confusing technical catalogue counts from People Discovery UI', () => {
      assert.ok(!peopleDiscoveryJs.includes('20001 TALENTS'), 'No 20001 TALENTS text')
      assert.ok(!peopleDiscoveryJs.includes('TALENTS • PAGE'), 'No implementation diagnostic text')
    })
  })

  describe('8. Return Navigation Button Hover States', () => {
    it('PersonProfileView return button has smooth arrow and text hover movement with cyan accent', () => {
      assert.ok(personProfileCss.includes('.person-back-btn:hover {'), 'Defines hover state')
      assert.ok(personProfileCss.includes('transform: translateX(-3px);'), 'Button shifts subtly on hover')
      assert.ok(personProfileCss.includes('.person-back-btn:hover .person-back-arrow {'), 'Defines arrow hover state')
      assert.ok(personProfileCss.includes('color: #38bdf8;'), 'Cyan accent on hover')
    })
  })

  describe('9. People Discovery Card Hover Distortion Elimination', () => {
    it('PersonCard.css prevents subpixel seams and stacking artifacts', () => {
      assert.ok(personCardCss.includes('margin-bottom: -1px;'), 'Eliminates subpixel gap artifacts')
      assert.ok(personCardCss.includes('will-change: transform;'), 'Optimizes transform layer')
      assert.ok(!personCardCss.includes('.person-dept-tag {') || !personCardCss.includes('.person-dept-tag {\n  backdrop-filter: blur(8px);'), 'No redundant nested blur')
    })
  })
})
