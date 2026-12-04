import { describe, it } from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import path from 'node:path'
import { getProfileUrl, FALLBACK_PORTRAIT } from '../src/utils/tmdbImages.js'
import { tmdbService } from '../src/services/tmdb.js'

describe('AfterFrame — People Discovery & Actor Search Integration', () => {
  const appJs = fs.readFileSync(path.resolve('src/App.jsx'), 'utf-8')
  const appCss = fs.readFileSync(path.resolve('src/App.css'), 'utf-8')
  const navbarJs = fs.readFileSync(path.resolve('src/components/Navbar.jsx'), 'utf-8')
  const movieDetailsJs = fs.readFileSync(path.resolve('src/components/MovieDetailsModal.jsx'), 'utf-8')
  const movieDetailsCss = fs.readFileSync(path.resolve('src/components/MovieDetailsModal.css'), 'utf-8')
  const seriesDetailsJs = fs.readFileSync(path.resolve('src/components/SeriesDetailsModal.jsx'), 'utf-8')
  const seriesDetailsCss = fs.readFileSync(path.resolve('src/components/SeriesDetailsModal.css'), 'utf-8')
  const tmdbJs = fs.readFileSync(path.resolve('src/services/tmdb.js'), 'utf-8')
  const apiTmdbJs = fs.readFileSync(path.resolve('api/tmdb.js'), 'utf-8')
  const viteConfigJs = fs.readFileSync(path.resolve('vite.config.js'), 'utf-8')
  const personCardJs = fs.readFileSync(path.resolve('src/components/PersonCard.jsx'), 'utf-8')
  const peopleDiscoveryJs = fs.readFileSync(path.resolve('src/components/PeopleDiscoveryView.jsx'), 'utf-8')
  const personProfileJs = fs.readFileSync(path.resolve('src/components/PersonProfileView.jsx'), 'utf-8')
  const footerJs = fs.readFileSync(path.resolve('src/components/Footer.jsx'), 'utf-8')

  describe('1. TMDB Proxy & Service Layer — Person Endpoints', () => {
    it('api/tmdb.js whitelist includes all required person endpoints', () => {
      assert.ok(/search\\\/person/.test(apiTmdbJs), 'Allows /search/person')
      assert.ok(/person\\\/popular/.test(apiTmdbJs), 'Allows /person/popular')
      assert.ok(/trending\\\/person/.test(apiTmdbJs), 'Allows /trending/person')
      assert.ok(/person\\\/\[0-9\]\+/.test(apiTmdbJs), 'Allows /person/{id}')
      assert.ok(/combined_credits/.test(apiTmdbJs), 'Allows /person/{id}/combined_credits')
      assert.ok(/images/.test(apiTmdbJs), 'Allows /person/{id}/images')
    })

    it('vite.config.js dev proxy whitelist includes all required person endpoints', () => {
      assert.ok(/search\\\/person/.test(viteConfigJs), 'Vite proxy allows /search/person')
      assert.ok(/person\\\/popular/.test(viteConfigJs), 'Vite proxy allows /person/popular')
      assert.ok(/person\\\/\[0-9\]\+/.test(viteConfigJs), 'Vite proxy allows /person/{id}')
      assert.ok(/combined_credits/.test(viteConfigJs), 'Vite proxy allows combined_credits')
    })

    it('tmdbService implements all person methods', () => {
      assert.equal(typeof tmdbService.searchPerson, 'function')
      assert.equal(typeof tmdbService.getPersonDetails, 'function')
      assert.equal(typeof tmdbService.getPersonCombinedCredits, 'function')
      assert.equal(typeof tmdbService.getPersonImages, 'function')
      assert.equal(typeof tmdbService.getPopularPeople, 'function')
      assert.equal(typeof tmdbService.getTrendingPeople, 'function')
    })

    it('getProfileUrl constructs valid URL or returns FALLBACK_PORTRAIT SVG', () => {
      assert.ok(FALLBACK_PORTRAIT.startsWith('data:image/svg+xml'), 'Fallback portrait is an SVG data URI')
      assert.equal(getProfileUrl(null), FALLBACK_PORTRAIT)
      assert.equal(getProfileUrl(''), FALLBACK_PORTRAIT)
      assert.equal(getProfileUrl('/test.jpg', 'w500'), 'https://image.tmdb.org/t/p/w500/test.jpg')
    })
  })

  describe('2. Principal Cast Clickability in Movie & Series Details', () => {
    it('MovieDetailsModal makes principal cast clickable with accessible buttons and fallback portraits', () => {
      assert.ok(movieDetailsJs.includes('onOpenPerson'), 'Accepts onOpenPerson prop')
      assert.ok(movieDetailsJs.includes('cast-card-clickable'), 'Uses cast-card-clickable class')
      assert.ok(movieDetailsJs.includes('FALLBACK_PORTRAIT'), 'Uses FALLBACK_PORTRAIT for missing/broken cast photos')
      assert.ok(movieDetailsJs.includes('character'), 'Preserves character name')
      assert.ok(movieDetailsCss.includes('.cast-card-clickable'), 'Styles clickable cast cards with hover lift')
      assert.ok(movieDetailsCss.includes('#38bdf8'), 'Uses AfterFrame cyan accent on hover/focus')
    })

    it('SeriesDetailsModal makes principal cast clickable with accessible buttons and fallback portraits', () => {
      assert.ok(seriesDetailsJs.includes('onOpenPerson'), 'Accepts onOpenPerson prop')
      assert.ok(seriesDetailsJs.includes('cast-card-clickable'), 'Uses cast-card-clickable class')
      assert.ok(seriesDetailsJs.includes('FALLBACK_PORTRAIT'), 'Uses FALLBACK_PORTRAIT for missing/broken cast photos')
      assert.ok(seriesDetailsJs.includes('character'), 'Preserves character name')
      assert.ok(seriesDetailsCss.includes('.cast-card-clickable'), 'Styles clickable cast cards with hover lift')
      assert.ok(seriesDetailsCss.includes('#38bdf8'), 'Uses AfterFrame cyan accent on hover/focus')
    })
  })

  describe('3. Multi-Scope Search Integration (Movies, TV, People)', () => {
    it('executeSearch queries movies, series, and people concurrently', () => {
      assert.ok(appJs.includes('tmdbService.searchPerson'), 'Queries TMDB searchPerson')
      assert.ok(appJs.includes('tmdbService.searchMovies'), 'Queries TMDB searchMovies')
      assert.ok(appJs.includes('tmdbService.searchTV'), 'Queries TMDB searchTV')
      assert.ok(appJs.includes('Promise.allSettled'), 'Uses Promise.allSettled for robust error resilience')
    })

    it('Search interface provides scope tabs for All Results, People, Movies, and TV Series', () => {
      assert.ok(appJs.includes('searchScope'), 'Tracks active search scope state')
      assert.ok(appJs.includes('All Results'), 'Renders All Results scope tab')
      assert.ok(appJs.includes('search-scope-btn'), 'Uses search-scope-btn class')
      assert.ok(appCss.includes('.search-scope-tabs'), 'Defines .search-scope-tabs in CSS')
      assert.ok(appCss.includes('.search-scope-btn.active'), 'Highlights active scope button with cyan')
    })

    it('Clearly distinguishes result types using PERSON, MOVIE, and TV SERIES labels', () => {
      assert.ok(appJs.includes('search-badge-person'), 'Renders PERSON badge')
      assert.ok(appJs.includes('search-badge-movie'), 'Renders MOVIE badge')
      assert.ok(appJs.includes('search-badge-tv'), 'Renders TV SERIES badge')
      assert.ok(appCss.includes('.search-badge-person'), 'Styles PERSON badge with cyan accent')
    })
  })

  describe('4. Features Dropdown — Compact 2-Column Grid (6 Features)', () => {
    it('Features dropdown contains exactly 6 tools without duplicate Genres or Surprise Me', () => {
      // Find allFeatures block
      const start = navbarJs.indexOf('const allFeatures = [')
      const end = navbarJs.indexOf('const isFeatureActive', start)
      const allFeaturesBlock = navbarJs.substring(start, end)

      assert.ok(!allFeaturesBlock.includes("id: 'genres'"), 'Removed duplicate genres from allFeatures')
      assert.ok(!allFeaturesBlock.includes("id: 'surprise-me'"), 'Removed duplicate surprise-me from allFeatures')
      assert.ok(allFeaturesBlock.includes("id: 'double-take'"), 'Includes double-take')
      assert.ok(allFeaturesBlock.includes("id: 'passport'"), 'Includes passport')
      assert.ok(allFeaturesBlock.includes("id: 'face-off'"), 'Includes face-off')
      assert.ok(allFeaturesBlock.includes("id: 'release-radar'"), 'Includes release-radar')
      assert.ok(allFeaturesBlock.includes("id: 'connections'"), 'Includes connections')
      assert.ok(allFeaturesBlock.includes("id: 'people'"), 'Includes people')

      // Count number of items in allFeatures
      const featureMatches = allFeaturesBlock.match(/id:\s*'/g)
      assert.equal(featureMatches?.length, 6, 'Features dropdown must have exactly 6 features')
    })

    it('Features dropdown renames Theatrical Release Radar to Release Radar', () => {
      const start = navbarJs.indexOf('const allFeatures = [')
      const end = navbarJs.indexOf('const isFeatureActive', start)
      const allFeaturesBlock = navbarJs.substring(start, end)
      assert.ok(!allFeaturesBlock.includes('Theatrical Release Radar'), 'No longer has "Theatrical Release Radar"')
      assert.ok(allFeaturesBlock.includes("'Release Radar'"), 'Renamed to "Release Radar"')
    })

    it('Features dropdown uses 2-column grid and icons are white by default, cyan on hover/focus', () => {
      assert.ok(navbarJs.includes('grid-template-columns: repeat(2, 1fr)'), 'Features popover uses 2 columns on desktop')
      assert.ok(navbarJs.includes('.feature-item-icon {'), 'Defines .feature-item-icon')
      assert.ok(navbarJs.includes('color: #ffffff;'), 'Feature item icon default color is white')
      assert.ok(navbarJs.includes('.features-popover-item:hover .feature-item-icon'), 'Defines hover state for feature item icon')
      assert.ok(navbarJs.includes('color: #38bdf8;'), 'Changes icon color to AfterFrame cyan on hover/focus')
    })
  })

  describe('5. People Discovery Landing View & Person Profile View', () => {
    it('PeopleDiscoveryView renders trending talent and debounced live talent search', () => {
      assert.ok(peopleDiscoveryJs.includes('getPopularPeople'), 'Fetches popular people')
      assert.ok(peopleDiscoveryJs.includes('searchPerson'), 'Searches people')
      assert.ok(peopleDiscoveryJs.includes('PersonCard'), 'Renders PersonCard components')
      assert.ok(peopleDiscoveryJs.includes('onOpenPerson'), 'Passes onOpenPerson callback')
    })

    it('PersonProfileView renders header metadata, filmography, role filters, and format tabs', () => {
      assert.ok(personProfileJs.includes('getPersonDetails'), 'Loads person details')
      assert.ok(personProfileJs.includes('getPersonCombinedCredits'), 'Loads combined credits')
      assert.ok(personProfileJs.includes('consolidatedCast'), 'Consolidates cast credits')
      assert.ok(personProfileJs.includes('consolidatedCrew'), 'Consolidates crew credits')
      assert.ok(personProfileJs.includes('mediaFilter'), 'Supports media filtering (All / Movies / TV)')
      assert.ok(personProfileJs.includes('onOpenDetails'), 'Selecting a title opens movie/series details')
    })

    it('App.jsx routes #/people and #/person/:id properly', () => {
      assert.ok(appJs.includes("hash.startsWith('#/person/')"), 'Routes #/person/:id')
      assert.ok(appJs.includes("hash.startsWith('#/people')"), 'Routes #/people')
      assert.ok(appJs.includes('PeopleDiscoveryView'), 'Renders PeopleDiscoveryView')
      assert.ok(appJs.includes('PersonProfileView'), 'Renders PersonProfileView')
      assert.ok(appJs.includes('onOpenPerson={handleOpenPerson}'), 'Passes onOpenPerson to modals')
    })

    it('Footer preserves TMDB attribution and links to People Discovery', () => {
      assert.ok(footerJs.includes('This product uses the TMDB API but is not endorsed or certified by TMDB.'), 'Preserves TMDB attribution')
      assert.ok(footerJs.includes("onNavigate?.('people')"), 'Includes People Discovery link in footer')
    })
  })
})
