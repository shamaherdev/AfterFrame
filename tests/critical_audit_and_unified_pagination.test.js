import { describe, it } from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { tmdbService } from '../src/services/tmdb.js'

const __filename = fileURLToPath(import.meta.url)
const __dirname = path.dirname(__filename)
const rootDir = path.resolve(__dirname, '..')

const appJs = fs.readFileSync(path.join(rootDir, 'src/App.jsx'), 'utf8')
const paginationJs = fs.readFileSync(path.join(rootDir, 'src/components/Pagination.jsx'), 'utf8')
const paginationCss = fs.readFileSync(path.join(rootDir, 'src/components/Pagination.css'), 'utf8')
const genreViewJs = fs.readFileSync(path.join(rootDir, 'src/components/GenreDiscoveryView.jsx'), 'utf8')
const categoryViewJs = fs.readFileSync(path.join(rootDir, 'src/components/CategoryView.jsx'), 'utf8')
const advancedSearchJs = fs.readFileSync(path.join(rootDir, 'src/components/AdvancedSearchView.jsx'), 'utf8')
const cinemaPassportJs = fs.readFileSync(path.join(rootDir, 'src/components/CinemaPassportView.jsx'), 'utf8')
const errorBoundaryJs = fs.readFileSync(path.join(rootDir, 'src/components/ErrorBoundary.jsx'), 'utf8')
const errorBoundaryCss = fs.readFileSync(path.join(rootDir, 'src/components/ErrorBoundary.css'), 'utf8')

describe('AfterFrame — Critical Functional Audit, Black Screen Fixes & Unified Pagination', () => {
  describe('Phase 1 & 2: Genre Navigation & Black Screen Fixes', () => {
    it('GenreDiscoveryView defines handlePageChange to prevent runtime ReferenceError', () => {
      assert.ok(genreViewJs.includes('const handlePageChange = (newPage) =>'), 'GenreDiscoveryView defines handlePageChange')
      assert.ok(genreViewJs.includes('onPageChange={handlePageChange}'), 'Passes handlePageChange to Pagination')
    })

    it('GenreDiscoveryView resets movies state on genre or mode switch to eliminate stale results', () => {
      assert.ok(genreViewJs.includes('setMovies([])'), 'Resets movies array')
      assert.ok(genreViewJs.includes('[selectedGenreId, isSeries]'), 'Watches selectedGenreId and isSeries')
    })

    it('Discovers titles via TMDB API for multiple genres without throwing', async () => {
      const genresToTest = [
        { id: 28, name: 'Action' },
        { id: 35, name: 'Comedy' },
        { id: 18, name: 'Drama' },
        { id: 16, name: 'Animation' },
      ]

      for (const genre of genresToTest) {
        const res = await tmdbService.discoverMovies({ genreId: genre.id, page: 1 })
        assert.ok(Array.isArray(res?.results), `discoverMovies returns array for ${genre.name}`)
        assert.ok(res.results.length > 0, `Returns titles for ${genre.name}`)
        assert.ok(res.total_pages > 1, `Total pages > 1 for ${genre.name}`)
      }
    })

    it('CategoryView defines handlePageChange and clears stale results on category change', () => {
      assert.ok(categoryViewJs.includes('const handlePageChange = (newPage) =>'), 'CategoryView defines handlePageChange')
      assert.ok(categoryViewJs.includes('onPageChange={handlePageChange}'), 'Passes handlePageChange to Pagination')
      assert.ok(categoryViewJs.includes('setMovies([])'), 'Clears movies on category change')
    })
  })

  describe('Phase 3: Filters and Advanced Search Repairs', () => {
    it('AdvancedSearchView defines handlePageChange to prevent black screen on pagination', () => {
      assert.ok(advancedSearchJs.includes('const handlePageChange = (next) =>'), 'AdvancedSearchView defines handlePageChange')
      assert.ok(advancedSearchJs.includes('onPageChange={handlePageChange}'), 'Wires handlePageChange to Pagination')
    })

    it('AdvancedSearchView synchronizes state when incoming initialFilters change', () => {
      assert.ok(advancedSearchJs.includes('initialFilters.scope'), 'Syncs scope from initialFilters')
      assert.ok(advancedSearchJs.includes('initialFilters.genre'), 'Syncs genre from initialFilters')
      assert.ok(advancedSearchJs.includes('initialFilters.country'), 'Syncs country from initialFilters')
      assert.ok(advancedSearchJs.includes('initialFilters.year'), 'Syncs year from initialFilters')
    })

    it('App.jsx mounts AdvancedSearchView with stable key so filter changes do not unmount component', () => {
      assert.ok(appJs.includes('<AdvancedSearchView\n                key="advanced-search"'), 'Uses static key for AdvancedSearchView')
      assert.ok(!appJs.includes('key={window.location.hash || \'advanced-search\'}'), 'Removed dynamic hash key that caused unmounting')
    })

    it('App.jsx preserves scope in onFilterChange, handleHash, and navigateTo', () => {
      assert.ok(appJs.includes("if (newFilters.scope) params.set('scope', newFilters.scope)"), 'Saves scope in onFilterChange')
      assert.ok(appJs.includes("const scope = params.get('scope') || ''"), 'Extracts scope in handleHash')
      assert.ok(appJs.includes("if (f.scope) params.set('scope', f.scope)"), 'Preserves scope in navigateTo')
    })

    it('handleBackFromPerson restores advanced-search route, query params, and pagination state', () => {
      assert.ok(appJs.includes("lastEntry.view.type === 'advanced-search'"), 'Detects advanced-search context on back')
      assert.ok(appJs.includes("window.location.hash = paramStr ? `#/search/advanced?${paramStr}` : '#/search/advanced'"), 'Restores full hash')
    })
  })

  describe('Phase 4: Cinema Passport Repairs', () => {
    it('CinemaPassportView initiates navigation to advanced-search with filters and passportContext', () => {
      assert.ok(cinemaPassportJs.includes("type: 'advanced-search'"), 'Navigates to advanced-search')
      assert.ok(cinemaPassportJs.includes('country: territory.countryCode'), 'Passes territory country code')
      assert.ok(cinemaPassportJs.includes('language: territory.languageCode'), 'Passes territory language code')
      assert.ok(cinemaPassportJs.includes('passportContext:'), 'Includes passportContext')
    })

    it('App.jsx provides onBackToHome prop to CinemaPassportView', () => {
      assert.ok(appJs.includes('<CinemaPassportView'), 'Renders CinemaPassportView')
      assert.ok(appJs.includes("onBackToHome={() => navigateTo({ type: 'home' })}"), 'Provides onBackToHome prop')
    })

    it('tmdbService supports discovery with country and language for passport explore', async () => {
      const frRes = await tmdbService.discoverMovies({ withOriginCountry: 'FR', originalLanguage: 'fr', page: 1 })
      assert.ok(Array.isArray(frRes?.results), 'Discovers French cinema titles')
      assert.ok(frRes.results.length > 0, 'French cinema results non-empty')
      assert.ok(frRes.total_pages > 1, 'Total pages > 1')

      const jpRes = await tmdbService.discoverMovies({ withOriginCountry: 'JP', originalLanguage: 'ja', page: 1 })
      assert.ok(Array.isArray(jpRes?.results), 'Discovers Japanese cinema titles')
      assert.ok(jpRes.results.length > 0, 'Japanese cinema results non-empty')
    })
  })

  describe('Phase 5: ErrorBoundary Safeguard & Blank Screen Prevention', () => {
    it('ErrorBoundary component exists with getDerivedStateFromError and recovery UI', () => {
      assert.ok(errorBoundaryJs.includes('class ErrorBoundary extends React.Component'), 'Exports class component')
      assert.ok(errorBoundaryJs.includes('static getDerivedStateFromError'), 'Implements getDerivedStateFromError')
      assert.ok(errorBoundaryJs.includes('componentDidCatch'), 'Implements componentDidCatch')
      assert.ok(errorBoundaryJs.includes('Return to Home Spotlight'), 'Offers recovery to home spotlight')
      assert.ok(errorBoundaryJs.includes('Reload Application'), 'Offers recovery reload action')
    })

    it('ErrorBoundary styles provide dark cinematic presentation card', () => {
      assert.ok(errorBoundaryCss.includes('.error-boundary-card'), 'Defines .error-boundary-card')
      assert.ok(errorBoundaryCss.includes('.error-boundary-wrapper'), 'Defines .error-boundary-wrapper')
      assert.ok(errorBoundaryCss.includes('backdrop-filter: blur'), 'Uses cinematic glass backdrop blur')
    })

    it('App.jsx wraps primary view rendering inside ErrorBoundary', () => {
      assert.ok(appJs.includes('<ErrorBoundary onReset={() => navigateTo({ type: \'home\' })}>'), 'Wraps view router in ErrorBoundary')
      assert.ok(appJs.includes('</ErrorBoundary>'), 'Closes ErrorBoundary tag')
    })

    it('Direct #/series hash cleanly maps to home view in Series catalogue mode', () => {
      assert.ok(appJs.includes("hash === '#/series'"), 'Supports #/series direct hash')
      assert.ok(appJs.includes("setCatalogue('series')"), 'Switches catalogue to series')
    })
  })

  describe('Phase 6: Unified Compact Pagination UI', () => {
    it('Pagination.jsx renders PREV, compact central indicator (1 of 500), and NEXT without numbered buttons', () => {
      assert.ok(paginationJs.includes('pagination-prev-btn'), 'Includes Previous button')
      assert.ok(paginationJs.includes('pagination-next-btn'), 'Includes Next button')
      assert.ok(paginationJs.includes('pagination-status'), 'Includes central indicator')
      assert.ok(paginationJs.includes('pagination-current-page'), 'Includes current page element')
      assert.ok(paginationJs.includes('pagination-separator'), 'Includes separator')
      assert.ok(paginationJs.includes('pagination-total-pages'), 'Includes total pages element')
      assert.ok(!paginationJs.includes('<div className="pagination-numbers"'), 'Does not render numbered button list')
    })

    it('Pagination.css removes the separate bordered capsule from the central indicator', () => {
      assert.ok(paginationCss.includes('.pagination-status'), 'Defines .pagination-status')
      assert.ok(paginationCss.includes('background: transparent;'), 'Unbordered transparent background')
      assert.ok(paginationCss.includes('border: none;'), 'No border around status')
      assert.ok(paginationCss.includes('color: var(--accent-cyan'), 'Cyan accent for active current page')
    })

    it('Pagination disables Previous on page 1 and Next on last page', () => {
      assert.ok(paginationJs.includes('disabled={current <= 1 || isLoading}'), 'Disables prev on page 1')
      assert.ok(paginationJs.includes('disabled={current >= total || isLoading}'), 'Disables next on last page')
    })

    it('All paginated catalogues use shared Pagination component', () => {
      assert.ok(genreViewJs.includes('<Pagination'), 'GenreDiscoveryView uses shared Pagination')
      assert.ok(categoryViewJs.includes('<Pagination'), 'CategoryView uses shared Pagination')
      assert.ok(advancedSearchJs.includes('<Pagination'), 'AdvancedSearchView uses shared Pagination')
    })
  })
})
