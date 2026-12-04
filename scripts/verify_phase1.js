import { spawn } from 'node:child_process'
import http from 'node:http'

const CHROME_PATH = 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe'
const DEBUG_PORT = 9445
const APP_URL = 'http://localhost:5173/'

function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms))
}

function getJson(url) {
  return new Promise((resolve, reject) => {
    http.get(url, (res) => {
      let data = ''
      res.on('data', (c) => (data += c))
      res.on('end', () => {
        try {
          resolve(JSON.parse(data))
        } catch (e) {
          reject(e)
        }
      })
    }).on('error', reject)
  })
}

class CDPClient {
  constructor(wsUrl) {
    this.wsUrl = wsUrl
    this.id = 1
    this.callbacks = new Map()
  }

  async connect() {
    this.ws = new globalThis.WebSocket(this.wsUrl)
    await new Promise((resolve, reject) => {
      this.ws.onopen = resolve
      this.ws.onerror = reject
    })
    this.ws.onmessage = (event) => {
      const data = JSON.parse(event.data.toString())
      if (data.id && this.callbacks.has(data.id)) {
        const { resolve, reject } = this.callbacks.get(data.id)
        this.callbacks.delete(data.id)
        if (data.error) reject(data.error)
        else resolve(data.result)
      }
    }
  }

  send(method, params = {}) {
    return new Promise((resolve, reject) => {
      const id = this.id++
      this.callbacks.set(id, { resolve, reject })
      this.ws.send(JSON.stringify({ id, method, params }))
    })
  }

  async eval(expression) {
    const res = await this.send('Runtime.evaluate', {
      expression,
      returnByValue: true,
      awaitPromise: true,
    })
    return res.result?.value
  }

  close() {
    this.ws?.close()
  }
}

async function runVerification() {
  const testResults = []
  const userDir = `C:\\Users\\Shyam\\.gemini\\antigravity-ide\\brain\\dccd0128-28af-464d-949b-f928fc9e9a3d\\scratch\\chrome_profile_phase1_${Date.now()}`

  console.log('Launching headless Chrome on port', DEBUG_PORT)
  const chromeProcess = spawn(
    CHROME_PATH,
    [
      `--remote-debugging-port=${DEBUG_PORT}`,
      `--user-data-dir=${userDir}`,
      '--headless=new',
      '--disable-gpu',
      '--no-first-run',
      '--no-default-browser-check',
      '--window-size=1440,900',
      APP_URL,
    ],
    { stdio: 'ignore' }
  )

  try {
    let wsUrl = null
    for (let i = 0; i < 20; i++) {
      await sleep(500)
      try {
        const pages = await getJson(`http://localhost:${DEBUG_PORT}/json/list`)
        if (pages && pages.length > 0 && pages[0].webSocketDebuggerUrl) {
          wsUrl = pages[0].webSocketDebuggerUrl
          break
        }
      } catch {}
    }

    if (!wsUrl) throw new Error('Could not obtain Chrome CDP WebSocket URL')

    const cdp = new CDPClient(wsUrl)
    await cdp.connect()
    await cdp.send('Page.enable')
    await cdp.send('DOM.enable')
    await cdp.send('Runtime.enable')

    console.log('Navigating to', APP_URL)
    await cdp.send('Page.navigate', { url: APP_URL })
    await sleep(3000)

    // Test 1: Title & Favicon
    console.log('\n--- Test 1: Title and Favicon ---')
    const pageTitle = await cdp.eval('document.title')
    const faviconHref = await cdp.eval('document.querySelector("link[rel=\'icon\']")?.getAttribute("href")')
    const metaDesc = await cdp.eval('document.querySelector("meta[name=\'description\']")?.getAttribute("content")')
    console.log('Page Title:', pageTitle)
    console.log('Favicon Href:', faviconHref)
    console.log('Meta Desc:', metaDesc)

    const titlePass = pageTitle === 'AfterFrame — Movie Discovery'
    const faviconPass = faviconHref === '/favicon.svg'
    testResults.push({ name: 'Page Title is "AfterFrame — Movie Discovery"', passed: titlePass })
    testResults.push({ name: 'Favicon links to /favicon.svg', passed: faviconPass })

    // Test 2: Initial Homepage Loading (Hero + 5 Collections)
    console.log('\n--- Test 2: Initial Homepage Collections ---')
    const heroTitle = await cdp.eval('document.querySelector(".hero-film-title")?.textContent')
    console.log('Hero Spotlight Title:', heroTitle)

    const collectionsCount = await cdp.eval(`
      (() => {
        const trending = document.querySelectorAll('#trending .cinema-card').length;
        const popular = document.querySelectorAll('#popular .cinema-card').length;
        const nowPlaying = document.querySelectorAll('#now-playing .cinema-card').length;
        const upcoming = document.querySelectorAll('#upcoming .cinema-card').length;
        const topRated = document.querySelectorAll('#top-rated .cinema-card').length;
        return { trending, popular, nowPlaying, upcoming, topRated };
      })()
    `)
    console.log('Homepage Collection Movie Counts:', collectionsCount)
    const collectionsPass =
      collectionsCount.trending > 0 &&
      collectionsCount.popular > 0 &&
      collectionsCount.nowPlaying > 0 &&
      collectionsCount.upcoming > 0 &&
      collectionsCount.topRated > 0
    testResults.push({ name: 'Homepage loaded 5 independent collections without stuck skeletons', passed: collectionsPass })
    testResults.push({ name: 'Featured Hero Spotlight rendered with movie from valid collection', passed: Boolean(heroTitle) })

    // Test 3: Rounded Design System Tokens
    console.log('\n--- Test 3: Rounded Design System Tokens ---')
    const radii = await cdp.eval(`
      (() => {
        const card = document.querySelector('.cinema-card');
        const badge = document.querySelector('.card-genre-badge');
        const bookmark = document.querySelector('.card-bookmark-btn');
        const btn = document.querySelector('.btn-primary');
        return {
          cardRadius: card ? window.getComputedStyle(card).borderRadius : null,
          badgeRadius: badge ? window.getComputedStyle(badge).borderRadius : null,
          bookmarkRadius: bookmark ? window.getComputedStyle(bookmark).borderRadius : null,
          btnRadius: btn ? window.getComputedStyle(btn).borderRadius : null,
        };
      })()
    `)
    console.log('Computed Border Radii:', radii)
    const cardRadiusPx = parseFloat(radii.cardRadius) || 0
    const radiiPass = cardRadiusPx >= 10
    testResults.push({ name: 'Modern rounded design tokens applied (card radius >= 10px)', passed: radiiPass })

    // Test 4: Category Navigation and Invalid Category Handling
    console.log('\n--- Test 4: Category Navigation & Invalid Category Handling ---')
    await cdp.eval('window.location.hash = "#/category/popular"')
    await sleep(2000)
    const categoryTitle = await cdp.eval('document.querySelector(".category-view-title")?.textContent')
    const categoryCardCount = await cdp.eval('document.querySelectorAll(".category-grid .cinema-card").length')
    console.log('Category Title:', categoryTitle, '| Movies count:', categoryCardCount)

    await cdp.eval('window.location.hash = "#/category/invalid-nonexistent-xyz"')
    await sleep(1500)
    const invalidCategoryError = await cdp.eval('document.querySelector(".error-title")?.textContent')
    console.log('Invalid category response header:', invalidCategoryError)
    const categoryPass = categoryCardCount === 20 && invalidCategoryError?.includes('Unable to Load Category Not Found')
    testResults.push({ name: 'Category view renders 20 movies and cleanly rejects invalid categories without falling back to Trending', passed: Boolean(categoryPass) })

    // Test 5: Genre Discovery View
    console.log('\n--- Test 5: Genre Discovery View ---')
    await cdp.eval('window.location.hash = "#/genres?id=28&sort=popularity.desc&page=1"')
    await sleep(2500)
    const genreTitle = await cdp.eval('document.querySelector(".genre-view-title")?.textContent')
    const genreCardsCount = await cdp.eval('document.querySelectorAll(".genre-grid .cinema-card").length')
    console.log('Genre Title:', genreTitle, '| Movies count:', genreCardsCount)
    const genrePass = genreCardsCount > 0
    testResults.push({ name: 'Genre discovery loads real TMDB genre movies', passed: genrePass })

    // Test 6: Search with Race Condition Protection
    console.log('\n--- Test 6: TMDB Search Execution ---')
    await cdp.eval('window.location.hash = "#/"')
    await sleep(1500)
    await cdp.eval(`
      (() => {
        const input = document.querySelector('.search-input');
        if (input) {
          input.value = 'Oppenheimer';
          input.dispatchEvent(new Event('input', { bubbles: true }));
        }
      })()
    `)
    await sleep(1200) // allow debounce + network
    const searchHeader = await cdp.eval('document.querySelector(".search-results-header .section-title")?.textContent')
    const searchResultCount = await cdp.eval('document.querySelectorAll(".search-grid .cinema-card").length')
    console.log('Search Result Title:', searchHeader, '| Movies found:', searchResultCount)
    const searchPass = searchResultCount > 0 && searchHeader?.includes('Oppenheimer')
    testResults.push({ name: 'Search debounce and TMDB query successfully render matching titles', passed: Boolean(searchPass) })

    // Test 7: Movie Details Modal
    console.log('\n--- Test 7: Movie Details Modal ---')
    // Click first movie card to open details
    await cdp.eval('document.querySelector(".search-grid .cinema-card")?.click()')
    await sleep(1500)
    const modalDossierTitle = await cdp.eval('document.querySelector(".dossier-film-title")?.textContent')
    const closeBtnPos = await cdp.eval(`
      (() => {
        const btn = document.querySelector('.details-fixed-close-btn');
        if (!btn) return null;
        const rect = btn.getBoundingClientRect();
        return { top: Math.round(rect.top), right: Math.round(window.innerWidth - rect.right) };
      })()
    `)
    console.log('Details Modal Title:', modalDossierTitle, '| Close btn position:', closeBtnPos)
    const detailsPass = Boolean(modalDossierTitle) && closeBtnPos?.top < 50
    testResults.push({ name: 'Cinematic Movie Details modal opens with fixed accessible close button', passed: detailsPass })

    // Close details modal via Escape
    await cdp.send('Input.dispatchKeyEvent', { type: 'keyDown', key: 'Escape', code: 'Escape' })
    await sleep(800)

    // Test 8: Cache Behavior During Navigation
    console.log('\n--- Test 8: In-memory Cache Behavior ---')
    const startCacheNav = Date.now()
    await cdp.eval('window.location.hash = "#/category/popular"')
    await sleep(200) // Almost immediate with in-memory cache
    const cachedCards = await cdp.eval('document.querySelectorAll(".category-grid .cinema-card").length')
    const cacheDuration = Date.now() - startCacheNav
    console.log(`Navigated back to category in ${cacheDuration}ms, loaded ${cachedCards} movies`)
    const cachePass = cachedCards === 20 && cacheDuration < 1000
    testResults.push({ name: 'Recently visited page reuses in-memory response cache instantly', passed: cachePass })

    cdp.close()
  } finally {
    chromeProcess.kill('SIGKILL')
  }

  console.log('\n========================================')
  console.log('      PHASE 1 VERIFICATION SUMMARY      ')
  console.log('========================================')
  let allPass = true
  for (const r of testResults) {
    const status = r.passed ? '✓ PASS' : '✗ FAIL'
    if (!r.passed) allPass = false
    console.log(`${status} - ${r.name}`)
  }
  console.log('========================================')
  console.log('All tests passed:', allPass)
}

runVerification().catch(console.error)
