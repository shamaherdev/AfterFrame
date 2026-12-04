import { describe, it } from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import path from 'node:path'
import {
  normalizeImagePath,
  isEligibleSceneStill,
  filterEligibleStills,
  curatePreviewStills,
} from '../src/utils/stillsFilter.js'
import { tmdbService } from '../src/services/tmdb.js'

describe('AfterFrame — Stills Gallery Refinement, Image Optimization & Loading Performance', () => {
  const rootDir = process.cwd()

  describe('1. Image Filtering and Deduplication Engine', () => {
    it('normalizes file paths correctly for reliable deduplication', () => {
      assert.equal(normalizeImagePath('/TestImage.JPG'), 'testimage.jpg')
      assert.equal(normalizeImagePath('///path/to/frame.jpg'), 'path/to/frame.jpg')
      assert.equal(normalizeImagePath('   /scene.png   '), 'scene.png')
      assert.equal(normalizeImagePath(null), '')
      assert.equal(normalizeImagePath(''), '')
    })

    it('rejects images matching the title poster path', () => {
      const still = { file_path: '/main_poster.jpg', aspect_ratio: 1.78 }
      assert.equal(isEligibleSceneStill(still, '/main_poster.jpg'), false)
      assert.equal(isEligibleSceneStill(still, 'main_poster.jpg'), false)
      assert.equal(isEligibleSceneStill(still, '/other_poster.jpg'), true)
    })

    it('strictly excludes portrait-oriented poster assets and unsuitable aspect ratios', () => {
      // 2:3 standard poster ratio (~0.67)
      assert.equal(isEligibleSceneStill({ file_path: '/p1.jpg', aspect_ratio: 0.667 }), false)
      // Height greater than width
      assert.equal(isEligibleSceneStill({ file_path: '/p2.jpg', width: 1000, height: 1500 }), false)
      // Extreme website banner ratio (> 2.8)
      assert.equal(isEligibleSceneStill({ file_path: '/b1.jpg', aspect_ratio: 3.2 }), false)
      // Missing or invalid file_path
      assert.equal(isEligibleSceneStill({ file_path: '' }), false)
      assert.equal(isEligibleSceneStill(null), false)
    })

    it('preserves valid cinematic aspect ratios across film formats', () => {
      // 1.33:1 Academy ratio
      assert.equal(isEligibleSceneStill({ file_path: '/c1.jpg', aspect_ratio: 1.333, width: 1440, height: 1080 }), true)
      // 1.66:1 European theatrical
      assert.equal(isEligibleSceneStill({ file_path: '/c2.jpg', aspect_ratio: 1.666, width: 1920, height: 1154 }), true)
      // 1.78:1 16:9 standard HDTV/IMAX
      assert.equal(isEligibleSceneStill({ file_path: '/c3.jpg', aspect_ratio: 1.778, width: 1920, height: 1080 }), true)
      // 1.85:1 Flat theatrical
      assert.equal(isEligibleSceneStill({ file_path: '/c4.jpg', aspect_ratio: 1.85, width: 1920, height: 1038 }), true)
      // 2.39:1 Anamorphic Scope
      assert.equal(isEligibleSceneStill({ file_path: '/c5.jpg', aspect_ratio: 2.39, width: 1920, height: 803 }), true)
      // 2.76:1 Ultra Panavision
      assert.equal(isEligibleSceneStill({ file_path: '/c6.jpg', aspect_ratio: 2.76, width: 1920, height: 695 }), true)
    })

    it('deduplicates identical paths and calculates accurate eligible frame counts', () => {
      const mockRawBackdrops = [
        { file_path: '/still_1.jpg', aspect_ratio: 1.78, vote_count: 50, vote_average: 8.5 },
        { file_path: '/still_2.jpg', aspect_ratio: 1.78, vote_count: 20, vote_average: 7.0 },
        { file_path: '/STILL_1.JPG', aspect_ratio: 1.78, vote_count: 10, vote_average: 6.0 }, // Duplicate
        { file_path: '/poster_item.jpg', aspect_ratio: 0.67 }, // Poster
        { file_path: '/still_3.jpg', aspect_ratio: 2.39, vote_count: 15, vote_average: 7.5 },
        { file_path: '/still_4.jpg', aspect_ratio: 1.85, vote_count: 5, vote_average: 6.5 },
        { file_path: '/still_5.jpg', aspect_ratio: 1.78, vote_count: 2, vote_average: 6.0 },
        { file_path: '/still_6.jpg', aspect_ratio: 1.78, vote_count: 1, vote_average: 5.5 },
        { file_path: '/still_7.jpg', aspect_ratio: 1.78, vote_count: 1, vote_average: 5.0 },
      ]

      const eligible = filterEligibleStills(mockRawBackdrops, '/poster_item.jpg')
      // 9 raw items -> 1 duplicate removed, 1 poster removed -> exactly 7 eligible
      assert.equal(eligible.length, 7)
      // Verify top scored frame is first
      assert.equal(eligible[0].file_path, '/still_1.jpg')

      // Curate preview of up to 5 stills for preview when total > 6
      const curated = curatePreviewStills(eligible, 5)
      assert.equal(curated.length, 5)
      assert.equal(curated[0].file_path, '/still_1.jpg')
    })
  })

  describe('2. ScreenshotsGallery Architecture & Visual Experience', () => {
    it('ScreenshotsGallery component adheres to Phase 1 & Phase 2 specs', () => {
      const code = fs.readFileSync(path.join(rootDir, 'src', 'components', 'ScreenshotsGallery.jsx'), 'utf-8')

      // Phase 1 preview specifications
      assert.ok(code.includes('filterEligibleStills'), 'Integrates filtering and deduplication pipeline')
      assert.ok(code.includes('curatePreviewStills'), 'Curates varied preview stills')
      assert.ok(code.includes('screenshot-more-card'), 'Renders dedicated More Stills tile when additional frames exist')
      assert.ok(code.includes('additionalStillsCount'), 'Accurately computes remaining eligible stills')
      assert.ok(code.includes('screenshots-count-badge'), 'Preserves frames count badge')
      assert.ok(code.includes('screenshots-grid'), 'Preserves 4-column preview grid')

      // Phase 2 Full Gallery overlay specifications
      assert.ok(code.includes('screenshot-full-gallery-backdrop'), 'Renders dedicated full-gallery browsing overlay')
      assert.ok(code.includes('full-gallery-2x2-grid'), 'Uses 2x2 grid container on desktop')
      assert.ok(code.includes('full-gallery-scroll-body'), 'Provides independent vertical scrolling')
      assert.ok(code.includes('full-gallery-close-btn'), 'Includes accessible close button')
      assert.ok(code.includes('full-gallery-load-btn'), 'Includes incremental loader for extensive galleries')

      // Phase 2 Immersive Viewer specifications
      assert.ok(code.includes('screenshot-lightbox-backdrop'), 'Provides immersive high-res image viewer')
      assert.ok(code.includes('lightbox-stage'), 'Provides centered viewport stage')
      assert.ok(code.includes('lightbox-prev-btn'), 'Provides previous still control')
      assert.ok(code.includes('lightbox-next-btn'), 'Provides next still control')
      assert.ok(code.includes('e.stopPropagation()'), 'Stops event bubbling to protect parent modal')
      assert.ok(code.includes("document.body.style.overflow = 'hidden'"), 'Locks scroll while viewer is active')

      // Phase 2.4 Removal of bottom instruction bar
      assert.ok(!code.includes('lightbox-bottom-bar'), 'Completely removes bottom instruction bar')
      assert.ok(!code.includes('lightbox-shortcut-hint'), 'Completely removes shortcut hint text')
    })

    it('ScreenshotsGallery.css implements responsive 2x2 desktop grid and transparent styling', () => {
      const css = fs.readFileSync(path.join(rootDir, 'src', 'components', 'ScreenshotsGallery.css'), 'utf-8')

      assert.ok(css.includes('full-gallery-2x2-grid'), 'Styles 2x2 full gallery grid')
      assert.ok(css.includes('grid-template-columns: repeat(2, minmax(0, 1fr))'), '2-column desktop layout')
      assert.ok(css.includes('screenshot-full-gallery-backdrop'), 'Styles full gallery translucent backdrop')
      assert.ok(css.includes('backdrop-filter: blur'), 'Applies restrained backdrop blur')
      assert.ok(css.includes('overflow-y: auto'), 'Allows independent scrolling')
      assert.ok(css.includes('aspect-ratio: 16 / 9'), 'Enforces 16:9 cinematic thumbnail ratios')
    })
  })

  describe('3. Site-Wide Progressive Loading & Performance', () => {
    it('MovieDetailsModal passes posterPath for filtering and accelerates secondary requests', () => {
      const code = fs.readFileSync(path.join(rootDir, 'src', 'components', 'MovieDetailsModal.jsx'), 'utf-8')
      assert.ok(code.includes('posterPath={details.poster_path'), 'Supplies posterPath to ScreenshotsGallery')
      assert.ok(code.includes('AbortController'), 'Uses AbortController for clean teardown')
      assert.ok(code.includes('getCachedMovieDetails'), 'Supports frame-0 hydration from cache')
    })

    it('SeriesDetailsModal passes posterPath for filtering and accelerates secondary requests', () => {
      const code = fs.readFileSync(path.join(rootDir, 'src', 'components', 'SeriesDetailsModal.jsx'), 'utf-8')
      assert.ok(code.includes('posterPath={details.poster_path'), 'Supplies posterPath to ScreenshotsGallery')
      assert.ok(code.includes('AbortController'), 'Uses AbortController for clean teardown')
      assert.ok(code.includes('getCachedTVDetails'), 'Supports frame-0 hydration from cache')
    })

    it('MovieCard supports priority and lazy loading with layout-shift prevention', () => {
      const code = fs.readFileSync(path.join(rootDir, 'src', 'MovieCard.jsx'), 'utf-8')
      assert.ok(code.includes('priority = false'), 'Accepts priority prop')
      assert.ok(code.includes("loading={priority ? 'eager' : 'lazy'}"), 'Eager loading for priority cards')
      assert.ok(code.includes("fetchPriority={priority ? 'high' : 'auto'}"), 'High fetch priority for above-the-fold cards')
      assert.ok(code.includes('width="300"'), 'Explicit width prevents layout shift')
      assert.ok(code.includes('height="450"'), 'Explicit height prevents layout shift')
      assert.ok(code.includes("'w342'"), 'Uses optimal w342 image variant for fast loading')
    })

    it('MovieCollection passes priority to initial viewport cards', () => {
      const code = fs.readFileSync(path.join(rootDir, 'src', 'components', 'MovieCollection.jsx'), 'utf-8')
      assert.ok(code.includes('priority={idx < 4}'), 'Gives priority to top visible cards')
    })

    it('App.jsx loads discovery collections progressively without Promise.allSettled bottleneck', () => {
      const code = fs.readFileSync(path.join(rootDir, 'src', 'App.jsx'), 'utf-8')
      assert.ok(code.includes('// Independent TMDB Movie Collection Fetchers (Progressive Resolution)'), 'Labels progressive movie fetchers')
      assert.ok(code.includes('// Independent TMDB TV Collection Fetchers (Progressive Resolution)'), 'Labels progressive TV fetchers')
      assert.ok(!code.includes('await Promise.allSettled(requests.map((r) => r.promise))'), 'Eliminated blocking Promise.allSettled on discovery rows')
    })

    it('tmdbService supports regional watch providers and frame-0 cache accessor', () => {
      assert.equal(typeof tmdbService.getCachedData, 'function')
      assert.equal(typeof tmdbService.getCachedMovieWatchProviders, 'function')
      assert.equal(typeof tmdbService.getCachedTVWatchProviders, 'function')

      // Safe against null/empty calls
      assert.equal(tmdbService.getCachedMovieWatchProviders(null), null)
      assert.equal(tmdbService.getCachedTVWatchProviders(null), null)
      assert.equal(tmdbService.getCachedMovieWatchProviders(null, 'IN'), null)
    })
  })
})
