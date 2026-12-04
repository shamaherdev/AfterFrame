import { describe, it } from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import path from 'node:path'

const rootDir = path.resolve('.')

const peopleDiscoveryJs = fs.readFileSync(path.join(rootDir, 'src/components/PeopleDiscoveryView.jsx'), 'utf8')
const peopleDiscoveryCss = fs.readFileSync(path.join(rootDir, 'src/components/PeopleDiscoveryView.css'), 'utf8')
const dropdownSelectJs = fs.readFileSync(path.join(rootDir, 'src/components/DropdownSelect.jsx'), 'utf8')
const dropdownSelectCss = fs.readFileSync(path.join(rootDir, 'src/components/DropdownSelect.css'), 'utf8')
const personCardCss = fs.readFileSync(path.join(rootDir, 'src/components/PersonCard.css'), 'utf8')

describe('AfterFrame — People Discovery Layout & Dropdown Stacking Fix', () => {
  describe('1. Excessive Blank Space Fix below Talent Grid', () => {
    it('.people-discovery-page eliminates forced viewport min-height to prevent empty vertical gaps', () => {
      assert.ok(peopleDiscoveryCss.includes('.people-discovery-page {'), 'Defines .people-discovery-page')
      assert.ok(peopleDiscoveryCss.includes('min-height: auto;'), 'Sets min-height: auto on .people-discovery-page')
      assert.ok(!peopleDiscoveryCss.includes('min-height: calc(100vh - 80px);'), 'Removes artificial 100vh - 80px constraint')
    })

    it('.people-trending-section and .people-results-section enforce content-driven sizing', () => {
      assert.ok(peopleDiscoveryCss.includes('.people-trending-section,'), 'Selects .people-trending-section')
      assert.ok(peopleDiscoveryCss.includes('.people-results-section {'), 'Selects .people-results-section')
      assert.ok(peopleDiscoveryCss.includes('height: auto;'), 'Defines height: auto for section containers')
      assert.ok(peopleDiscoveryCss.includes('min-height: 0;'), 'Resets min-height to 0 for section containers')
    })

    it('.people-grid defines align-items: start and align-content: start without row expansion', () => {
      assert.ok(peopleDiscoveryCss.includes('align-items: start;'), 'Sets align-items: start on .people-grid')
      assert.ok(peopleDiscoveryCss.includes('align-content: start;'), 'Sets align-content: start on .people-grid')
      assert.ok(
        peopleDiscoveryCss.includes('repeat(auto-fill, minmax(180px, 1fr))') ||
        peopleDiscoveryCss.includes('repeat(6, minmax(0, 1fr))') ||
        peopleDiscoveryCss.includes('justify-content: center;'),
        'Maintains responsive column sizing'
      )
    })

    it('.people-load-more-wrap does not occupy vertical layout space or margins', () => {
      assert.ok(peopleDiscoveryCss.includes('.people-load-more-wrap {'), 'Defines .people-load-more-wrap')
      assert.ok(peopleDiscoveryCss.includes('display: none;'), 'Sets display: none on .people-load-more-wrap')
      assert.ok(peopleDiscoveryCss.includes('margin-top: 0;'), 'Zeros out top margin on .people-load-more-wrap')
      assert.ok(peopleDiscoveryCss.includes('padding-top: 0;'), 'Zeros out top padding on .people-load-more-wrap')
    })

    it('.people-pagination-bar maintains compact margins directly below the last row of cards', () => {
      assert.ok(peopleDiscoveryCss.includes('.people-pagination-bar {'), 'Defines .people-pagination-bar')
      assert.ok(peopleDiscoveryCss.includes('margin-top: 2rem;'), 'Defines reasonable 2rem margin-top')
      assert.ok(peopleDiscoveryCss.includes('margin-bottom: 1.5rem;'), 'Defines reasonable 1.5rem margin-bottom')
    })
  })

  describe('2. Sorting Dropdown Stacking Context & Card Occlusion Fix', () => {
    it('.people-toolbar establishes positioned stacking context above person cards', () => {
      assert.ok(peopleDiscoveryCss.includes('.people-toolbar {'), 'Defines .people-toolbar')
      assert.ok(peopleDiscoveryCss.includes('position: relative;'), 'Positions toolbar relatively')
      assert.ok(peopleDiscoveryCss.includes('z-index: 20;'), 'Elevates toolbar with z-index: 20')
    })

    it('.people-sort-dropdown-wrap ensures dropdown cluster has elevated local stacking', () => {
      assert.ok(peopleDiscoveryCss.includes('.people-sort-dropdown-wrap {'), 'Defines .people-sort-dropdown-wrap')
      assert.ok(peopleDiscoveryCss.includes('position: relative;'), 'Positions dropdown wrap relatively')
      assert.ok(peopleDiscoveryCss.includes('z-index: 25;'), 'Elevates dropdown wrap with z-index: 25')
    })

    it('DropdownSelect.jsx applies open/is-open class to custom-dropdown-wrapper when expanded', () => {
      assert.ok(
        dropdownSelectJs.includes("${isOpen ? 'open is-open' : ''}") ||
        dropdownSelectJs.includes("isOpen ? 'open' : ''") ||
        dropdownSelectJs.includes('open is-open'),
        'Adds open classes to wrapper'
      )
    })

    it('DropdownSelect.css sets elevated z-index on open wrapper and menu', () => {
      assert.ok(dropdownSelectCss.includes('.custom-dropdown-wrapper.open'), 'Defines open wrapper rule')
      assert.ok(dropdownSelectCss.includes('z-index: 30;'), 'Elevates wrapper to z-index: 30')
      assert.ok(dropdownSelectCss.includes('.custom-dropdown-menu {'), 'Defines menu rule')
      assert.ok(dropdownSelectCss.includes('z-index: 60;'), 'Defines menu z-index: 60')
    })

    it('Preserves person card hardware acceleration without bleeding into dropdown stacking level', () => {
      assert.ok(personCardCss.includes('isolation: isolate;'), 'Card maintains isolated stacking context')
      assert.ok(personCardCss.includes('transform: translateZ(0);'), 'Card maintains translateZ GPU layer')
    })
  })

  describe('3. Wide Desktop Grid & Responsive Multi-Column Architecture', () => {
    it('.people-discovery-page eliminates restrictive max-width to align with shared container-max', () => {
      assert.ok(!peopleDiscoveryCss.includes('max-width: 1180px;'), 'Removes overly narrow 1180px max-width')
      assert.ok(peopleDiscoveryCss.includes('width: 100%;'), 'Uses 100% width on responsive scales')
      assert.ok(peopleDiscoveryJs.includes('container-max'), 'Uses shared container-max layout class')
    })

    it('.people-trending-section and .people-results-section share visual container with pagination', () => {
      assert.ok(peopleDiscoveryCss.includes('width: 100%;'), 'Keeps sections full-width inside the container')
    })

    it('Card grid supports responsive target columns: 6 large desktop, 4-5 laptop, 3 tablet, 2 mobile and centers incomplete final row', () => {
      assert.ok(
        peopleDiscoveryCss.includes('calc((100% - 5 * 1.25rem) / 6') ||
        peopleDiscoveryCss.includes('repeat(6, minmax(0, 1fr))'),
        'Supports 6 columns on large desktop'
      )
      assert.ok(
        peopleDiscoveryCss.includes('calc((100% - 4 * 1.25rem) / 5') ||
        peopleDiscoveryCss.includes('repeat(5, minmax(0, 1fr))'),
        'Supports 5 columns on standard desktop'
      )
      assert.ok(
        peopleDiscoveryCss.includes('calc((100% - 3 * 1.25rem) / 4') ||
        peopleDiscoveryCss.includes('repeat(4, minmax(0, 1fr))'),
        'Supports 4 columns on laptops'
      )
      assert.ok(
        peopleDiscoveryCss.includes('calc((100% - 2 * 1rem) / 3') ||
        peopleDiscoveryCss.includes('repeat(3, minmax(0, 1fr))'),
        'Supports 3 columns on tablet'
      )
      assert.ok(
        peopleDiscoveryCss.includes('calc((100% - 1 * 0.75rem) / 2') ||
        peopleDiscoveryCss.includes('repeat(2, minmax(0, 1fr))'),
        'Supports 2 columns on mobile'
      )
      assert.ok(
        peopleDiscoveryCss.includes('justify-content: center;'),
        'Centers incomplete final row horizontally'
      )
    })
  })
})


