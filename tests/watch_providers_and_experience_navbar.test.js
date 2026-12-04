import { describe, it } from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import path from 'node:path'
import { getProviderWatchUrl, PROVIDER_CATEGORIES } from '../src/utils/watchProviders.js'

describe('AfterFrame — Where to Watch Clickable Providers & Navbar Experience Refinement', () => {
  describe('1. Watch Provider URL Resolution Utility', () => {
    it('generates direct search destinations for known streaming services', () => {
      const title = 'Inception'
      
      const netflixUrl = getProviderWatchUrl({ provider_name: 'Netflix' }, title, 'movie')
      assert.equal(netflixUrl, 'https://www.netflix.com/search?q=Inception')

      const primeUrl = getProviderWatchUrl({ provider_name: 'Amazon Prime Video' }, title, 'movie')
      assert.equal(primeUrl, 'https://www.amazon.com/s?k=Inception&i=instant-video')

      const hotstarUrl = getProviderWatchUrl({ provider_name: 'Disney+ Hotstar' }, title, 'movie')
      assert.equal(hotstarUrl, 'https://www.hotstar.com/in/explore?search_query=Inception')

      const disneyUrl = getProviderWatchUrl({ provider_name: 'Disney Plus' }, title, 'movie')
      assert.equal(disneyUrl, 'https://www.disneyplus.com/search?q=Inception')

      const appleUrl = getProviderWatchUrl({ provider_name: 'Apple TV' }, title, 'movie')
      assert.equal(appleUrl, 'https://tv.apple.com/search?term=Inception')

      const huluUrl = getProviderWatchUrl({ provider_name: 'Hulu' }, title, 'movie')
      assert.equal(huluUrl, 'https://www.hulu.com/search?q=Inception')

      const maxUrl = getProviderWatchUrl({ provider_name: 'Max' }, title, 'movie')
      assert.equal(maxUrl, 'https://www.max.com/search?q=Inception')

      const jioUrl = getProviderWatchUrl({ provider_name: 'JioCinema' }, title, 'movie')
      assert.equal(jioUrl, 'https://www.jiocinema.com/search/Inception')

      const zeeUrl = getProviderWatchUrl({ provider_name: 'Zee5' }, title, 'movie')
      assert.equal(zeeUrl, 'https://www.zee5.com/search?q=Inception')

      const sonyUrl = getProviderWatchUrl({ provider_name: 'SonyLIV' }, title, 'movie')
      assert.equal(sonyUrl, 'https://www.sonyliv.com/search/Inception')

      const criterionUrl = getProviderWatchUrl({ provider_name: 'The Criterion Channel' }, title, 'movie')
      assert.equal(criterionUrl, 'https://www.criterionchannel.com/search?q=Inception')

      const mubiUrl = getProviderWatchUrl({ provider_name: 'MUBI' }, title, 'movie')
      assert.equal(mubiUrl, 'https://mubi.com/search/films?query=Inception')
    })

    it('adapts YouTube destination based on mediaType (movie vs tv series)', () => {
      const movieUrl = getProviderWatchUrl({ provider_name: 'YouTube' }, 'Severance', 'movie')
      assert.ok(movieUrl.includes('Severance%20movie'))

      const tvUrl = getProviderWatchUrl({ provider_name: 'YouTube' }, 'Severance', 'tv')
      assert.ok(tvUrl.includes('Severance%20TV%20series'))
    })

    it('safely falls back to TMDB/JustWatch availability link for unmapped providers', () => {
      const fallback = 'https://www.themoviedb.org/movie/550/watch?locale=IN'
      const unmappedUrl = getProviderWatchUrl(
        { provider_name: 'Obscure Regional Cable Indie Stream' },
        'Fight Club',
        'movie',
        fallback
      )
      assert.equal(unmappedUrl, fallback)
    })

    it('safely falls back to JustWatch query when unmapped and no TMDB link is supplied', () => {
      const unmappedUrl = getProviderWatchUrl(
        { provider_name: 'Obscure Regional Cable Indie Stream' },
        'Fight Club',
        'movie',
        ''
      )
      assert.equal(unmappedUrl, 'https://www.justwatch.com/search?q=Fight%20Club')
    })

    it('exports all 5 provider categories distinctively', () => {
      const keys = PROVIDER_CATEGORIES.map((c) => c.key)
      assert.deepEqual(keys, ['flatrate', 'free', 'ads', 'rent', 'buy'])
      const labels = PROVIDER_CATEGORIES.map((c) => c.label)
      assert.deepEqual(labels, ['Stream', 'Free', 'Free with Ads', 'Rent', 'Buy'])
    })
  })

  describe('2. MovieDetailsModal Where to Watch Integration', () => {
    const movieModalJs = fs.readFileSync(path.resolve('src/components/MovieDetailsModal.jsx'), 'utf-8')
    const movieModalCss = fs.readFileSync(path.resolve('src/components/MovieDetailsModal.css'), 'utf-8')

    it('renders provider badges as accessible anchor links with secure attributes', () => {
      assert.ok(movieModalJs.includes('<a'), 'Renders <a> elements')
      assert.ok(movieModalJs.includes('className="provider-badge"'), 'Uses provider-badge class')
      assert.ok(movieModalJs.includes('target="_blank"'), 'Opens destination in new tab')
      assert.ok(movieModalJs.includes('rel="noopener noreferrer"'), 'Uses safe external link attributes')
      assert.ok(movieModalJs.includes('aria-label='), 'Provides descriptive aria-label')
      assert.ok(movieModalJs.includes('getProviderWatchUrl'), 'Uses getProviderWatchUrl utility')
    })

    it('completely removes the "View all viewing options on JustWatch / TMDB ↗" text link', () => {
      assert.ok(
        !movieModalJs.includes('View all viewing options on JustWatch / TMDB'),
        'Must not contain the viewing options link text'
      )
      assert.ok(
        !movieModalJs.includes('providers-tmdb-link'),
        'Must not render the .providers-tmdb-link element'
      )
    })

    it('completely removes the JustWatch attribution line per request', () => {
      assert.ok(!movieModalJs.includes('Streaming availability provided by'), 'Must not contain attribution text')
      assert.ok(!movieModalJs.includes('justwatch-attribution-link'), 'Must not render justwatch-attribution-link')
    })

    it('respects country/region setting and supports all categories', () => {
      assert.ok(movieModalJs.includes('localStorage.getItem(\'afterframe_watch_region\')'), 'Respects regional setting')
      assert.ok(movieModalJs.includes('PROVIDER_CATEGORIES'), 'Iterates over PROVIDER_CATEGORIES')
    })
  })

  describe('3. SeriesDetailsModal Where to Watch Integration', () => {
    const seriesModalJs = fs.readFileSync(path.resolve('src/components/SeriesDetailsModal.jsx'), 'utf-8')
    const seriesModalCss = fs.readFileSync(path.resolve('src/components/SeriesDetailsModal.css'), 'utf-8')

    it('renders provider badges as accessible anchor links with secure attributes', () => {
      assert.ok(seriesModalJs.includes('<a'), 'Renders <a> elements')
      assert.ok(seriesModalJs.includes('className="provider-badge"'), 'Uses provider-badge class')
      assert.ok(seriesModalJs.includes('target="_blank"'), 'Opens destination in new tab')
      assert.ok(seriesModalJs.includes('rel="noopener noreferrer"'), 'Uses safe external link attributes')
      assert.ok(seriesModalJs.includes('aria-label='), 'Provides descriptive aria-label')
      assert.ok(seriesModalJs.includes('getProviderWatchUrl'), 'Uses getProviderWatchUrl utility')
    })

    it('completely removes the "View all viewing options on JustWatch / TMDB ↗" text link', () => {
      assert.ok(
        !seriesModalJs.includes('View all viewing options on JustWatch / TMDB'),
        'Must not contain the viewing options link text'
      )
      assert.ok(
        !seriesModalJs.includes('providers-tmdb-link'),
        'Must not render the .providers-tmdb-link element'
      )
    })

    it('completely removes the JustWatch attribution line per request', () => {
      assert.ok(!seriesModalJs.includes('Streaming availability provided by'), 'Must not contain attribution text')
      assert.ok(!seriesModalJs.includes('justwatch-attribution-link'), 'Must not render justwatch-attribution-link')
    })

    it('respects country/region setting and supports all categories', () => {
      assert.ok(seriesModalJs.includes('localStorage.getItem(\'afterframe_watch_region\')'), 'Respects regional setting')
      assert.ok(seriesModalJs.includes('PROVIDER_CATEGORIES'), 'Iterates over PROVIDER_CATEGORIES')
    })
  })

  describe('4. Navbar Experience Mode-Switching Control', () => {
    const navbarJs = fs.readFileSync(path.resolve('src/components/Navbar.jsx'), 'utf-8')

    it('displays visible "Experience" label instead of "Switch Mode"', () => {
      assert.ok(navbarJs.includes('<span className="exp-label">Experience</span>'), 'Renders Experience label')
    })

    it('uses Lucide layers-2 modern icon', () => {
      // Lucide layers-2 paths
      assert.ok(navbarJs.includes('m16.02 12 5.48 3.13a1 1 0 0 1 0 1.74L13 21.74a2 2 0 0 1-2 0l-8.5-4.87a1 1 0 0 1 0-1.74L7.98 12'), 'Uses layers-2 lower layer path')
      assert.ok(navbarJs.includes('M13 13.74a2 2 0 0 1-2 0L2.5 8.87a1 1 0 0 1 0 1.74L11 2.26a2 2 0 0 1 2 0l8.5 4.87a1 1 0 0 1 0 1.74Z'), 'Uses layers-2 upper layer path')
    })

    it('completely removes the old refresh/switch polyline icon', () => {
      assert.ok(!navbarJs.includes('polyline points="17 1 21 5 17 9"'), 'Old refresh icon polyline points removed')
      assert.ok(!navbarJs.includes('polyline points="7 23 3 19 7 15"'), 'Old refresh icon polyline points removed')
    })

    it('renders active mode indicator as compact pill beside Experience label', () => {
      assert.ok(navbarJs.includes('className="exp-badge"'), 'Renders exp-badge')
      assert.ok(navbarJs.includes('catalogue === \'series\' ? \'SERIES\' : \'MOVIES\''), 'Capitalized mode badge')
    })

    it('preserves mode switching functionality and keyboard accessibility', () => {
      assert.ok(navbarJs.includes('onClick={onChangeExperience}'), 'Invokes onChangeExperience')
      assert.ok(navbarJs.includes('aria-label='), 'Has accessible label')
      assert.ok(navbarJs.includes('switch-mode-btn'), 'Keeps switch-mode-btn class for compatibility')
      assert.ok(navbarJs.includes('change-experience-btn'), 'Keeps change-experience-btn class for compatibility')
    })

    it('styles icon and label white by default and cyan accent on hover in CSS', () => {
      assert.ok(navbarJs.includes('.exp-switch-icon {'), 'Defines .exp-switch-icon')
      assert.ok(navbarJs.includes('.switch-mode-btn:hover .exp-switch-icon'), 'Styles hover icon')
      assert.ok(navbarJs.includes('.switch-mode-btn:hover .exp-label'), 'Styles hover label')
      assert.ok(navbarJs.includes('#38bdf8'), 'Uses cyan accent')
    })
  })
})
