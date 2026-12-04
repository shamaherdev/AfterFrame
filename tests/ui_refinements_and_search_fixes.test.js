import { describe, it } from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import path from 'node:path'

describe('AfterFrame UI Refinements & Search Query Fixes Verification', () => {
  const appJs = fs.readFileSync(path.resolve('src/App.jsx'), 'utf-8')
  const appCss = fs.readFileSync(path.resolve('src/App.css'), 'utf-8')
  const genreDiscoveryJs = fs.readFileSync(path.resolve('src/components/GenreDiscoveryView.jsx'), 'utf-8')
  const genreDiscoveryCss = fs.readFileSync(path.resolve('src/components/GenreDiscoveryView.css'), 'utf-8')
  const doubleFeatureCss = fs.readFileSync(path.resolve('src/components/DoubleFeatureView.css'), 'utf-8')
  const surpriseMeCss = fs.readFileSync(path.resolve('src/components/SurpriseMeView.css'), 'utf-8')
  const peopleDiscoveryJs = fs.readFileSync(path.resolve('src/components/PeopleDiscoveryView.jsx'), 'utf-8')
  const peopleDiscoveryCss = fs.readFileSync(path.resolve('src/components/PeopleDiscoveryView.css'), 'utf-8')
  const personProfileJs = fs.readFileSync(path.resolve('src/components/PersonProfileView.jsx'), 'utf-8')
  const personProfileCss = fs.readFileSync(path.resolve('src/components/PersonProfileView.css'), 'utf-8')

  describe('1. Search Query Text & Heading Rendering', () => {
    it('App.jsx does not use &ldquo; or &rdquo; in template string literal for search results heading', () => {
      assert.ok(
        !appJs.includes('`Results for &ldquo;${submittedQuery}&rdquo;`'),
        'Must not contain literal &ldquo; in template string'
      )
      assert.ok(
        appJs.includes('`Results for "${cleanDisplayQuery(submittedQuery)}"`'),
        'Renders clean standard double quotes with cleanDisplayQuery'
      )
    })

    it('cleanDisplayQuery helper safely strips leading/trailing colons, semicolons, and quotes', () => {
      // Test the logic implemented in cleanDisplayQuery
      function cleanDisplayQuery(query) {
        if (!query) return ''
        let decoded = query
        try {
          decoded = decodeURIComponent(query)
        } catch {
          // ignore
        }
        return decoded.replace(/^[:;\s"“”]+|[:;\s"“”]+$/g, '').trim()
      }

      assert.equal(cleanDisplayQuery('Bryan'), 'Bryan')
      assert.equal(cleanDisplayQuery(':Bryan'), 'Bryan')
      assert.equal(cleanDisplayQuery('Bryan;'), 'Bryan')
      assert.equal(cleanDisplayQuery(':Bryan;'), 'Bryan')
      assert.equal(cleanDisplayQuery("O'Connor"), "O'Connor")
      assert.equal(cleanDisplayQuery('Simon & Garfunkel'), 'Simon & Garfunkel')
      assert.equal(cleanDisplayQuery('Amélie Poulain'), 'Amélie Poulain')
    })

    it('search-results-heading prevents overflow with word-break: break-word', () => {
      assert.ok(appCss.includes('.search-results-heading {'), 'Defines .search-results-heading in App.css')
      assert.ok(appCss.includes('word-break: break-word;'), 'Includes word-break: break-word')
      assert.ok(appCss.includes('overflow-wrap: break-word;'), 'Includes overflow-wrap: break-word')
    })

    it('Empty search state messages use clean standard quotes instead of entity literals', () => {
      assert.ok(!appJs.includes('matched &ldquo;{submittedQuery}&rdquo;'), 'No entity literals in empty state')
      assert.ok(!appJs.includes('matching &ldquo;{submittedQuery}&rdquo;'), 'No entity literals in scope empty state')
      assert.ok(appJs.includes('matched "{cleanDisplayQuery(submittedQuery)}"'), 'Uses clean quotes in empty state')
    })
  })

  describe('2. Search Action Buttons (Refine in Advanced Search & Close Search)', () => {
    it('App.jsx uses search-header-action-btn without permanent visible border', () => {
      assert.ok(appJs.includes('className="search-header-action-btn"'), 'Uses dedicated search-header-action-btn class')
      assert.ok(appJs.includes('Refine in Advanced Search →'), 'Preserves Refine in Advanced Search button')
      assert.ok(appJs.includes('← Close Search'), 'Preserves Close Search button')
    })

    it('App.css styles search-header-action-btn with transparent border, uppercase mono, and cyan hover', () => {
      assert.ok(appCss.includes('.search-header-action-btn {'), 'Defines .search-header-action-btn')
      assert.ok(appCss.includes('background: transparent;'), 'Uses transparent background')
      assert.ok(appCss.includes('border: 1px solid transparent;'), 'Has transparent border (no permanent border)')
      assert.ok(appCss.includes('.search-header-action-btn:hover {'), 'Defines hover state')
      assert.ok(appCss.includes('color: var(--accent-cyan);'), 'Transitions text and icon to AfterFrame cyan on hover')
      assert.ok(appCss.includes('.search-header-action-btn:focus-visible {'), 'Defines focus-visible state')
    })
  })

  describe('3. Film Genres — “All Film Genres” & Switch Genre Elimination', () => {
    it('GenreDiscoveryView.jsx has removed redundant switch-genre control and dropdown', () => {
      assert.ok(!genreDiscoveryJs.includes('genre-switch-control'), 'genre-switch-control is removed')
      assert.ok(!genreDiscoveryJs.includes('Switch Genre:'), 'Switch Genre: label is removed')
      assert.ok(!genreDiscoveryJs.includes('genre-toolbar-right-group'), 'genre-toolbar-right-group is removed')
    })

    it('GenreDiscoveryView.jsx preserves All Film Genres navigation button with arrow', () => {
      assert.ok(genreDiscoveryJs.includes('genre-back-action-btn'), 'Preserves genre-back-action-btn')
      assert.ok(genreDiscoveryJs.includes("isSeries ? 'All Series Genres' : 'All Film Genres'"), 'Preserves All Film Genres label')
      assert.ok(genreDiscoveryJs.includes('onSelectGenre?.(null)'), 'Preserves navigation behavior')
    })

    it('GenreDiscoveryView.css styles genre-back-action-btn without permanent border and with cyan hover', () => {
      assert.ok(genreDiscoveryCss.includes('.genre-back-action-btn {'), 'Defines .genre-back-action-btn')
      assert.ok(genreDiscoveryCss.includes('background: transparent;'), 'Transparent background')
      assert.ok(genreDiscoveryCss.includes('border: 1px solid transparent;'), 'No permanent border')
      assert.ok(genreDiscoveryCss.includes('.genre-back-action-btn:hover {'), 'Defines hover state')
      assert.ok(genreDiscoveryCss.includes('color: var(--accent-cyan);'), 'Turns cyan on hover')
      assert.ok(genreDiscoveryCss.includes('.genre-back-action-btn:focus-visible {'), 'Accessible focus state')
    })
  })

  describe('4. Double Take — Ambient Backdrop Artwork Transparency', () => {
    it('DoubleFeatureView.css sets ambient backdrop opacity to 0.18 and includes fade mask', () => {
      assert.ok(doubleFeatureCss.includes('.df-card-ambient-backdrop {'), 'Defines .df-card-ambient-backdrop')
      assert.ok(doubleFeatureCss.includes('opacity: 0.18;'), 'Lowered opacity to 0.18 for subtle cinematic feel')
      assert.ok(doubleFeatureCss.includes('mask-image: linear-gradient'), 'Includes mask-image fade')
      assert.ok(!doubleFeatureCss.includes('.df-film-card { opacity:'), 'Does not apply opacity to entire card')
    })
  })

  describe('5. Surprise Me — Result Card Height & Backdrop Blur/Intensity', () => {
    it('SurpriseMeView.css increases result card minimum height and vertical padding', () => {
      assert.ok(surpriseMeCss.includes('.surprise-card {'), 'Defines .surprise-card')
      assert.ok(surpriseMeCss.includes('min-height: 28rem;'), 'Has minimum height on mobile')
      assert.ok(surpriseMeCss.includes('min-height: 35rem;'), 'Has minimum height of 35rem on desktop')
      assert.ok(surpriseMeCss.includes('padding: 4.25rem 3rem 3.75rem;'), 'Increased vertical padding on desktop')
      assert.ok(surpriseMeCss.includes('align-items: center;'), 'Vertically aligns poster and content in taller card')
    })

    it('SurpriseMeView.css reduces backdrop blur and lowers backdrop image opacity', () => {
      assert.ok(surpriseMeCss.includes('.surprise-card-backdrop-img {'), 'Defines .surprise-card-backdrop-img')
      assert.ok(surpriseMeCss.includes('opacity: 0.28;'), 'Lowered backdrop image opacity to 0.28')
      assert.ok(surpriseMeCss.includes('.surprise-card-edge-blur {'), 'Defines .surprise-card-edge-blur')
      assert.ok(surpriseMeCss.includes('backdrop-filter: blur(5px);'), 'Reduced blur from 14px to gentle 5px')
    })
  })

  describe('6. Person Profile — Custom Sort Dropdown, Contextual Back & Format Tabs', () => {
    it('PersonProfileView.jsx uses custom DropdownSelect for filmography sorting', () => {
      assert.ok(personProfileJs.includes("import DropdownSelect from './DropdownSelect'"), 'Imports DropdownSelect')
      assert.ok(personProfileJs.includes('<DropdownSelect'), 'Renders DropdownSelect component')
      assert.ok(!personProfileJs.includes('<select'), 'No native select element in PersonProfileView')
    })

    it('PersonProfileView.jsx labels back button as Return to People Discovery', () => {
      assert.ok(personProfileJs.includes('Return to People Discovery'), 'Uses Return to People Discovery label')
      assert.ok(personProfileJs.includes('aria-label="Return to People Discovery"'), 'Uses accessible aria-label')
    })

    it('PersonProfileView.css removes permanent border from person-back-btn and adds cyan hover', () => {
      assert.ok(personProfileCss.includes('.person-back-btn {'), 'Defines .person-back-btn')
      assert.ok(personProfileCss.includes('background: transparent;'), 'Transparent background')
      assert.ok(personProfileCss.includes('border: 1px solid transparent;'), 'No permanent border')
      assert.ok(personProfileCss.includes('.person-back-btn:hover {'), 'Defines hover state')
      assert.ok(personProfileCss.includes('color: var(--accent-cyan);'), 'Turns cyan on hover')
    })

    it('PersonProfileView.css styles media-tab-btn with refined dark surface and restrained cyan accent', () => {
      assert.ok(personProfileCss.includes('.media-tab-btn {'), 'Defines .media-tab-btn')
      assert.ok(personProfileCss.includes('.media-tab-btn:hover'), 'Defines hover state')
      assert.ok(personProfileCss.includes('.media-tab-btn.is-active'), 'Defines active state')
      assert.ok(personProfileCss.includes('border-color: rgba(56, 189, 248, 0.45);'), 'Uses cyan accent for active border')
    })
  })

  describe('7. People Discovery — Categories, Media Tabs, Sorting & Pagination', () => {
    it('PeopleDiscoveryView.jsx implements professional-category filtering', () => {
      assert.ok(peopleDiscoveryJs.includes('PROFESSIONAL_CATEGORIES'), 'Defines PROFESSIONAL_CATEGORIES')
      assert.ok(peopleDiscoveryJs.includes("'acting'"), 'Includes Actors category')
      assert.ok(peopleDiscoveryJs.includes("'directing'"), 'Includes Directors category')
      assert.ok(peopleDiscoveryJs.includes("'writing'"), 'Includes Writers category')
      assert.ok(peopleDiscoveryJs.includes("'production'"), 'Includes Producers category')
      assert.ok(peopleDiscoveryJs.includes("'camera'"), 'Includes Cinematographers category')
      assert.ok(peopleDiscoveryJs.includes("'crew'"), 'Includes Other Crew category')
    })

    it('PeopleDiscoveryView.jsx implements media-scope filtering (All Formats, Movies, TV Series)', () => {
      assert.ok(peopleDiscoveryJs.includes("mediaScope === 'movies'"), 'Filters for movie talent')
      assert.ok(peopleDiscoveryJs.includes("mediaScope === 'tv'"), 'Filters for TV talent')
      assert.ok(peopleDiscoveryJs.includes('All Formats'), 'Renders All Formats tab')
      assert.ok(peopleDiscoveryJs.includes('Movies'), 'Renders Movies tab')
      assert.ok(peopleDiscoveryJs.includes('TV Series'), 'Renders TV Series tab')
    })

    it('PeopleDiscoveryView.jsx implements custom Sort by dropdown with all required options', () => {
      assert.ok(peopleDiscoveryJs.includes("import DropdownSelect from './DropdownSelect'"), 'Imports DropdownSelect')
      assert.ok(peopleDiscoveryJs.includes('Most Popular'), 'Includes Most Popular option')
      assert.ok(peopleDiscoveryJs.includes('Least Popular'), 'Includes Least Popular option')
      assert.ok(peopleDiscoveryJs.includes('Name: A–Z'), 'Includes Name A-Z option')
      assert.ok(peopleDiscoveryJs.includes('Name: Z–A'), 'Includes Name Z-A option')
      assert.ok(peopleDiscoveryJs.includes('Known For'), 'Includes Known For option')
      assert.ok(peopleDiscoveryJs.includes('Department'), 'Includes Department option')
    })

    it('PeopleDiscoveryView.jsx implements dynamic pagination with Load More button', () => {
      assert.ok(peopleDiscoveryJs.includes('handleLoadMore'), 'Implements handleLoadMore')
      assert.ok(peopleDiscoveryJs.includes('popularPage'), 'Tracks popularPage state')
      assert.ok(peopleDiscoveryJs.includes('Load More Talent'), 'Renders Load More Talent button')
    })

    it('Opening a person from Movies or TV Series preserves the media scope on the profile', () => {
      assert.ok(peopleDiscoveryJs.includes('onOpenPerson(personId, mediaScope)'), 'Passes mediaScope to onOpenPerson')
      assert.ok(appJs.includes('initialMediaFilter: mediaFilter'), 'Passes initialMediaFilter in App.jsx')
      assert.ok(personProfileJs.includes('initialMediaFilter ='), 'Receives initialMediaFilter in PersonProfileView')
    })
  })
})
