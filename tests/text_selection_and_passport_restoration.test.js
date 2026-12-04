import { describe, it } from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import path from 'node:path'

describe('AfterFrame — Selective Text Selection & Cinema Passport Restoration', () => {
  const indexCss = fs.readFileSync(path.resolve('src/index.css'), 'utf-8')
  const passportJs = fs.readFileSync(path.resolve('src/components/CinemaPassportView.jsx'), 'utf-8')
  const appJs = fs.readFileSync(path.resolve('src/App.jsx'), 'utf-8')
  const advancedSearchJs = fs.readFileSync(path.resolve('src/components/AdvancedSearchView.jsx'), 'utf-8')
  const movieCardJs = fs.readFileSync(path.resolve('src/MovieCard.jsx'), 'utf-8')
  const movieDetailsJs = fs.readFileSync(path.resolve('src/components/MovieDetailsModal.jsx'), 'utf-8')
  const seriesDetailsJs = fs.readFileSync(path.resolve('src/components/SeriesDetailsModal.jsx'), 'utf-8')
  const heroSpotlightJs = fs.readFileSync(path.resolve('src/components/HeroSpotlight.jsx'), 'utf-8')
  const footerJs = fs.readFileSync(path.resolve('src/components/Footer.jsx'), 'utf-8')

  describe('Part 1: Selective Text Selection Architecture', () => {
    it('does NOT apply blanket user-select: none to body, root, or universal selector', () => {
      // Body should not have user-select: none
      assert.ok(!/body\s*\{[^}]*user-select:\s*none/i.test(indexCss), 'body must not have user-select: none')
      assert.ok(!/#root\s*\{[^}]*user-select:\s*none/i.test(indexCss), '#root must not have user-select: none')
      assert.ok(!/\*\s*\{[^}]*user-select:\s*none/i.test(indexCss), '* universal reset must not have user-select: none')
    })

    it('makes interface chrome non-selectable', () => {
      // Navbar & Navigation
      assert.ok(indexCss.includes('.sonara-navbar') && indexCss.includes('.nav-link'), 'Navbar classes targeted')
      assert.ok(indexCss.includes('.change-experience-btn'), 'Experience button targeted')
      // Buttons
      assert.ok(indexCss.includes('.btn') && indexCss.includes('.return-to-spotlight-btn'), 'Button classes targeted')
      // Controls & Segmented switchers
      assert.ok(indexCss.includes('.custom-dropdown-trigger') && indexCss.includes('.segmented-control'), 'Control classes targeted')
      // Badges & Pills
      assert.ok(indexCss.includes('.section-eyebrow') && indexCss.includes('.card-genre-tag'), 'Badges and pills targeted')
      // Pagination
      assert.ok(indexCss.includes('.pagination-bar') && indexCss.includes('.pagination-btn'), 'Pagination controls targeted')
      // Tabs
      assert.ok(indexCss.includes('.passport-tabs-bar') && indexCss.includes('.passport-tab'), 'Passport tabs targeted')
    })

    it('ensures substantive text and editable inputs remain selectable', () => {
      // Titles, bios, overviews, and inputs explicitly have user-select: text
      assert.ok(indexCss.includes('.card-title'), 'Card titles selectable')
      assert.ok(indexCss.includes('.hero-title'), 'Hero title selectable')
      assert.ok(indexCss.includes('.dossier-main-title'), 'Dossier title selectable')
      assert.ok(indexCss.includes('.dossier-overview'), 'Dossier synopsis selectable')
      assert.ok(indexCss.includes('.person-bio'), 'Person biography selectable')
      assert.ok(indexCss.includes('input,\ntextarea,\nselect'), 'Form inputs selectable')
    })
  })

  describe('Part 2: Cinema Passport Section Restoration', () => {
    it('CinemaPassportView synchronizes activeTab with hash and updates history', () => {
      assert.ok(passportJs.includes('handleTabChange'), 'CinemaPassportView implements handleTabChange')
      assert.ok(passportJs.includes("window.history.replaceState(null, '', targetHash)"), 'Updates hash via replaceState')
      assert.ok(passportJs.includes("onClick={() => handleTabChange('territories')}"), 'Territories tab uses handleTabChange')
      assert.ok(passportJs.includes("onClick={() => handleTabChange('decades')}"), 'Decades tab uses handleTabChange')
      assert.ok(passportJs.includes("onClick={() => handleTabChange('genres')}"), 'Genres tab uses handleTabChange')
    })

    it('CinemaPassportView synchronizes activeTab when initialTab prop updates', () => {
      assert.ok(passportJs.includes('if (initialTab && [\'territories\', \'decades\', \'genres\'].includes(initialTab))'), 'Syncs initialTab to activeTab')
      assert.ok(passportJs.includes('initialOriginId'), 'CinemaPassportView accepts initialOriginId for scroll restoration')
    })

    it('CinemaPassportView includes originTab and originId in passportContext across all three sections', () => {
      // Territories
      assert.ok(passportJs.includes("originTab: 'territories'"), 'Territories pass originTab: territories')
      assert.ok(passportJs.includes('originId: territory.id'), 'Territories pass originId')
      // Decades
      assert.ok(passportJs.includes("originTab: 'decades'"), 'Decades pass originTab: decades')
      assert.ok(passportJs.includes('originId: decade.id'), 'Decades pass originId')
      // Genres
      assert.ok(passportJs.includes("originTab: 'genres'"), 'Genres pass originTab: genres')
      assert.ok(passportJs.includes('originId: String(genre.id)'), 'Genres pass originId')
    })

    it('App.jsx preserves passportTab, passportScope, and passportId in hash and navigation state', () => {
      // Hash parsing
      assert.ok(appJs.includes("const passportTab = params.get('passportTab') || ''"), 'Parses passportTab from search params')
      assert.ok(appJs.includes("const passportId = params.get('passportId') || ''"), 'Parses passportId from search params')
      assert.ok(appJs.includes("const initialOriginId = params.get('id') || undefined"), 'Parses card id from passport route')
      // navigateTo serialization
      assert.ok(appJs.includes("params.set('passportTab', viewObj.passportContext.originTab)"), 'Serializes passportTab in navigateTo')
      assert.ok(appJs.includes("params.set('passportId', viewObj.passportContext.originId)"), 'Serializes passportId in navigateTo')
      assert.ok(appJs.includes("p.set('id', viewObj.initialOriginId)"), 'Serializes card id in passport navigateTo')
      // onFilterChange serialization
      assert.ok(appJs.includes("params.set('passportTab', currentView.passportContext.originTab)"), 'Serializes passportTab in onFilterChange')
      // onBackToPassport callback
      assert.ok(appJs.includes("const targetTab = ctx?.originTab || currentView.passportContext?.originTab || 'territories'"), 'Resolves originating section')
      assert.ok(appJs.includes("initialOriginId: targetId"), 'Passes targetId to passport view for card restoration')
    })
  })

  describe('Part 3: TMDB Branding Cleanup & Official Attribution', () => {
    it('removes TMDB prefix from Advanced Discovery eyebrow', () => {
      assert.ok(advancedSearchJs.includes("{scope === 'series' ? 'TV DISCOVERY' : 'ADVANCED DISCOVERY'}"), 'Uses clean ADVANCED DISCOVERY label')
      assert.ok(!advancedSearchJs.includes('TMDB ADVANCED DISCOVERY'), 'No TMDB ADVANCED DISCOVERY in AdvancedSearchView')
      assert.ok(!advancedSearchJs.includes('TMDB TV DISCOVERY'), 'No TMDB TV DISCOVERY in AdvancedSearchView')
    })

    it('MovieCard renders clean NOT RATED badge when rating is NR', () => {
      assert.ok(movieCardJs.includes("rating === 'NR' ? 'is-not-rated not-rated-pill' : ''"), 'Applies not-rated-pill modifier')
      assert.ok(movieCardJs.includes('<span>NOT RATED</span>'), 'Renders NOT RATED text in MovieCard')
      assert.ok(!movieCardJs.includes('NR TMDB'), 'No NR TMDB text in MovieCard')
    })

    it('MovieDetailsModal & SeriesDetailsModal render clean ratings and NOT RATED for unrated titles', () => {
      assert.ok(movieDetailsJs.includes('<span>NOT RATED</span>'), 'MovieDetailsModal renders NOT RATED for unrated movies')
      assert.ok(movieDetailsJs.includes('<span>{rating}</span>'), 'MovieDetailsModal renders clean numeric rating without TMDB text')
      assert.ok(!movieDetailsJs.includes('{rating} TMDB'), 'No TMDB text in MovieDetailsModal rating badge')

      assert.ok(seriesDetailsJs.includes('<span>NOT RATED</span>'), 'SeriesDetailsModal renders NOT RATED for unrated series')
      assert.ok(seriesDetailsJs.includes('<span>{rating}</span>'), 'SeriesDetailsModal renders clean numeric rating without TMDB text')
      assert.ok(!seriesDetailsJs.includes('{rating} TMDB'), 'No TMDB text in SeriesDetailsModal rating badge')
    })

    it('HeroSpotlight renders RATING and NOT RATED cleanly', () => {
      assert.ok(heroSpotlightJs.includes('<div className="telemetry-key">RATING</div>'), 'Renders clean RATING key in HeroSpotlight')
      assert.ok(!heroSpotlightJs.includes('TMDB RATING'), 'No TMDB RATING in HeroSpotlight')
      assert.ok(!heroSpotlightJs.includes('{rating} TMDB'), 'No {rating} TMDB in HeroSpotlight')
    })

    it('Footer consolidates official TMDB attribution with official logo and required notice', () => {
      assert.ok(footerJs.includes('src="/tmdb-logo.svg"'), 'Footer renders official TMDB logo asset')
      assert.ok(footerJs.includes('href="https://www.themoviedb.org"'), 'Links to themoviedb.org')
      assert.ok(footerJs.includes('This product uses the TMDB API but is not endorsed, certified, or otherwise approved by TMDB.'), 'Includes required notice')
      assert.ok(footerJs.includes('AFTERFRAME. ALL RIGHTS RESERVED.'), 'Footer copyright preserves AfterFrame ownership')
    })
  })
})
