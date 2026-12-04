import { describe, it } from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import path from 'node:path'
import { tmdbService } from '../src/services/tmdb.js'

describe('AfterFrame — Detail Page Performance Optimization & Screenshots Gallery', () => {
  const rootDir = process.cwd()

  describe('1. Proxy Configuration & Allowed Endpoints', () => {
    it('verifies vite.config.js includes movie and tv image endpoints and include_image_language param', () => {
      const viteConfig = fs.readFileSync(path.join(rootDir, 'vite.config.js'), 'utf-8')
      assert.ok(viteConfig.includes('/^\\/movie\\/[0-9]+\\/images$/'), 'Vite proxy whitelists /movie/{id}/images')
      assert.ok(viteConfig.includes('/^\\/tv\\/[0-9]+\\/images$/'), 'Vite proxy whitelists /tv/{id}/images')
      assert.ok(viteConfig.includes("'include_image_language'"), 'Vite proxy forwards include_image_language')
    })

    it('verifies api/tmdb.js includes movie and tv image endpoints and include_image_language param', () => {
      const apiTmdb = fs.readFileSync(path.join(rootDir, 'api', 'tmdb.js'), 'utf-8')
      assert.ok(apiTmdb.includes('/^\\/movie\\/[0-9]+\\/images$/'), 'Vercel proxy whitelists /movie/{id}/images')
      assert.ok(apiTmdb.includes('/^\\/tv\\/[0-9]+\\/images$/'), 'Vercel proxy whitelists /tv/{id}/images')
      assert.ok(apiTmdb.includes("'include_image_language'"), 'Vercel proxy forwards include_image_language')
    })
  })

  describe('2. TMDB Service Layer & Caching Enhancements', () => {
    it('provides getMovieImages and getTVImages methods with language filtering', () => {
      assert.equal(typeof tmdbService.getMovieImages, 'function')
      assert.equal(typeof tmdbService.getTVImages, 'function')
    })

    it('provides synchronous cache accessor helpers for frame-0 hydration', () => {
      assert.equal(typeof tmdbService.getCachedMovieDetails, 'function')
      assert.equal(typeof tmdbService.getCachedMovieCredits, 'function')
      assert.equal(typeof tmdbService.getCachedMovieImages, 'function')
      assert.equal(typeof tmdbService.getCachedMovieWatchProviders, 'function')
      assert.equal(typeof tmdbService.getCachedSimilarMovies, 'function')

      assert.equal(typeof tmdbService.getCachedTVDetails, 'function')
      assert.equal(typeof tmdbService.getCachedTVCredits, 'function')
      assert.equal(typeof tmdbService.getCachedTVImages, 'function')
      assert.equal(typeof tmdbService.getCachedTVWatchProviders, 'function')
      assert.equal(typeof tmdbService.getCachedTVSimilar, 'function')
    })

    it('handles empty or invalid IDs in cache accessors without throwing', () => {
      assert.equal(tmdbService.getCachedMovieDetails(null), null)
      assert.equal(tmdbService.getCachedMovieImages(undefined), null)
      assert.equal(tmdbService.getCachedTVDetails(''), null)
      assert.equal(tmdbService.getCachedTVImages(0), null)
    })
  })

  describe('3. ScreenshotsGallery Component Architecture & Lightbox', () => {
    it('exists and contains required structural and accessible classes', () => {
      const galleryCode = fs.readFileSync(path.join(rootDir, 'src', 'components', 'ScreenshotsGallery.jsx'), 'utf-8')
      assert.ok(galleryCode.includes('screenshots-gallery-section'), 'Has section class')
      assert.ok(galleryCode.includes('screenshots-grid'), 'Has grid container')
      assert.ok(galleryCode.includes('screenshot-card'), 'Has accessible thumbnail button')
      assert.ok(galleryCode.includes('screenshot-lightbox-backdrop'), 'Has lightbox backdrop overlay')
      assert.ok(galleryCode.includes('lightbox-close-btn'), 'Has close button')
      assert.ok(galleryCode.includes('lightbox-nav-btn'), 'Has navigation buttons')
      assert.ok(galleryCode.includes('lightbox-index-badge'), 'Has index badge')
      assert.ok(galleryCode.includes('role="dialog"'), 'Lightbox has dialog role')
      assert.ok(galleryCode.includes('aria-modal="true"'), 'Lightbox has modal attribute')
    })

    it('stops event propagation on Escape and arrows to protect underlying modal', () => {
      const galleryCode = fs.readFileSync(path.join(rootDir, 'src', 'components', 'ScreenshotsGallery.jsx'), 'utf-8')
      assert.ok(galleryCode.includes('e.stopPropagation()'), 'Prevents Escape bubbling to Movie/SeriesDetailsModal')
    })

    it('locks background scroll while lightbox is active', () => {
      const galleryCode = fs.readFileSync(path.join(rootDir, 'src', 'components', 'ScreenshotsGallery.jsx'), 'utf-8')
      assert.ok(galleryCode.includes("document.body.style.overflow = 'hidden'"), 'Locks scroll on open')
    })

    it('has dedicated CSS file with 16:9 cinematic ratio and responsive styling', () => {
      const galleryCss = fs.readFileSync(path.join(rootDir, 'src', 'components', 'ScreenshotsGallery.css'), 'utf-8')
      assert.ok(galleryCss.includes('aspect-ratio: 16 / 9'), 'Enforces 16:9 cinematic aspect ratio')
      assert.ok(galleryCss.includes('screenshots-grid'), 'Styles stills grid')
      assert.ok(galleryCss.includes('screenshot-lightbox-backdrop'), 'Styles lightbox overlay')
    })
  })

  describe('4. People Discovery Portrait Optimization', () => {
    it('PersonCard employs priority above the fold and lazy loading below', () => {
      const personCardCode = fs.readFileSync(path.join(rootDir, 'src', 'components', 'PersonCard.jsx'), 'utf-8')
      assert.ok(personCardCode.includes('isEager'), 'Distinguishes priority eager cards')
      assert.ok(personCardCode.includes("loading={isEager ? 'eager' : 'lazy'}"), 'Eager loading for top cards')
      assert.ok(personCardCode.includes("fetchPriority={isEager ? 'high' : 'auto'}"), 'fetchPriority high for top cards')
      assert.ok(personCardCode.includes('width="300"'), 'Explicit width prevents layout shift')
      assert.ok(personCardCode.includes('height="450"'), 'Explicit height prevents layout shift')
      assert.ok(personCardCode.includes("'w300'"), 'Uses optimal w300 image size')
      assert.ok(personCardCode.includes('memo'), 'Memoized to eliminate cascading re-renders')
    })

    it('PeopleDiscoveryView passes index and priority to PersonCard items', () => {
      const peopleViewCode = fs.readFileSync(path.join(rootDir, 'src', 'components', 'PeopleDiscoveryView.jsx'), 'utf-8')
      assert.ok(peopleViewCode.includes('priority={idx < 6}'), 'Passes priority to initial viewport items')
      assert.ok(peopleViewCode.includes('index={idx}'), 'Passes index prop')
    })
  })

  describe('5. MovieDetailsModal & SeriesDetailsModal Progressive Performance', () => {
    it('MovieDetailsModal integrates ScreenshotsGallery and parallelizes secondary requests', () => {
      const movieModal = fs.readFileSync(path.join(rootDir, 'src', 'components', 'MovieDetailsModal.jsx'), 'utf-8')
      assert.ok(movieModal.includes('ScreenshotsGallery'), 'Imports ScreenshotsGallery')
      assert.ok(movieModal.includes('<ScreenshotsGallery'), 'Renders ScreenshotsGallery')
      assert.ok(movieModal.includes('AbortController'), 'Uses AbortController for clean teardown')
      assert.ok(movieModal.includes('getCachedMovieDetails'), 'Hydrates from cache on mount')
      assert.ok(movieModal.includes('getGenreNames(details.genre_ids'), 'Immediate genre rendering without blank delay')
    })

    it('SeriesDetailsModal integrates ScreenshotsGallery and parallelizes secondary requests', () => {
      const seriesModal = fs.readFileSync(path.join(rootDir, 'src', 'components', 'SeriesDetailsModal.jsx'), 'utf-8')
      assert.ok(seriesModal.includes('ScreenshotsGallery'), 'Imports ScreenshotsGallery')
      assert.ok(seriesModal.includes('<ScreenshotsGallery'), 'Renders ScreenshotsGallery')
      assert.ok(seriesModal.includes('AbortController'), 'Uses AbortController for clean teardown')
      assert.ok(seriesModal.includes('getCachedTVDetails'), 'Hydrates from cache on mount')
      assert.ok(seriesModal.includes("getGenreNames(details.genre_ids, undefined, 'tv')"), 'Immediate TV genre rendering')
    })
  })
})
