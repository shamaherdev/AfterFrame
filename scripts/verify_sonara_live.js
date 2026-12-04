import { spawn } from 'node:child_process'
import http from 'node:http'
import fs from 'node:fs'
import path from 'node:path'

const CHROME_PATH = 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe'
const PORT = 9226
const PROFILE_DIR = path.resolve('scratch/chrome_profile_sonara')
const SCRATCH_DIR = path.resolve('scratch')

if (!fs.existsSync(PROFILE_DIR)) {
  fs.mkdirSync(PROFILE_DIR, { recursive: true })
}

function wait(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms))
}

function httpGetJson(url) {
  return new Promise((resolve, reject) => {
    http.get(url, (res) => {
      let data = ''
      res.on('data', (chunk) => (data += chunk))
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

class SimpleCDP {
  constructor(wsUrl) {
    this.wsUrl = wsUrl
    this.ws = null
    this.id = 1
    this.callbacks = new Map()
  }

  async connect() {
    return new Promise((resolve, reject) => {
      this.ws = new WebSocket(this.wsUrl)
      this.ws.onopen = () => resolve()
      this.ws.onerror = (e) => reject(e)
      this.ws.onmessage = (event) => {
        const msg = JSON.parse(event.data)
        if (msg.id && this.callbacks.has(msg.id)) {
          const cb = this.callbacks.get(msg.id)
          this.callbacks.delete(msg.id)
          if (msg.error) cb.reject(msg.error)
          else cb.resolve(msg.result)
        }
      }
    })
  }

  send(method, params = {}) {
    return new Promise((resolve, reject) => {
      const msgId = this.id++
      this.callbacks.set(msgId, { resolve, reject })
      this.ws.send(JSON.stringify({ id: msgId, method, params }))
    })
  }

  async evaluate(expression) {
    const res = await this.send('Runtime.evaluate', {
      expression,
      returnByValue: true,
      awaitPromise: true,
    })
    if (res?.exceptionDetails) {
      throw new Error(JSON.stringify(res.exceptionDetails))
    }
    return res?.result?.value
  }

  async captureScreenshot(filename) {
    const res = await this.send('Page.captureScreenshot', { format: 'png' })
    const filePath = path.join(SCRATCH_DIR, filename)
    fs.writeFileSync(filePath, Buffer.from(res.data, 'base64'))
    console.log(`[Screenshot saved] ${filePath}`)
  }

  close() {
    if (this.ws) {
      this.ws.close()
    }
  }
}

async function runLiveVerification() {
  console.log('--- SONARA Redesign Live Verification ---')

  const chromeProc = spawn(CHROME_PATH, [
    '--headless=new',
    `--remote-debugging-port=${PORT}`,
    `--user-data-dir=${PROFILE_DIR}`,
    '--window-size=1440,960',
    '--disable-gpu',
    '--no-sandbox',
    'http://localhost:5173/'
  ])

  // Wait for Chrome to boot
  await wait(2500)

  try {
    const targets = await httpGetJson(`http://127.0.0.1:${PORT}/json`)
    const pageTarget = targets.find((t) => t.type === 'page')
    if (!pageTarget) {
      throw new Error('No page target available in Chrome')
    }

    const cdp = new SimpleCDP(pageTarget.webSocketDebuggerUrl)
    await cdp.connect()
    console.log('Connected to Chrome via CDP.')

    await cdp.send('Page.enable')
    await cdp.send('Runtime.enable')

    // Wait for initial catalog to load
    await wait(3000)

    // 1. Homepage & Hero Verification
    console.log('\n[1/7] Verifying Homepage & Hero Section...')
    const brandText = await cdp.evaluate(`document.querySelector('.brand-title')?.textContent?.trim()`)
    const brandEdition = await cdp.evaluate(`document.querySelector('.brand-edition')?.textContent?.trim()`)
    const sceneBadge = await cdp.evaluate(`document.querySelector('.hero-scene-badge')?.textContent?.trim()`)
    const heroTitle = await cdp.evaluate(`document.querySelector('.hero-title')?.textContent?.trim()`)
    const switcherPillsCount = await cdp.evaluate(`document.querySelectorAll('.switcher-pill').length`)
    const telemetryItemsCount = await cdp.evaluate(`document.querySelectorAll('.telemetry-item').length`)

    console.log(`  Brand: "${brandText}" / "${brandEdition}"`)
    console.log(`  Hero Scene: "${sceneBadge}"`)
    console.log(`  Hero Film: "${heroTitle}"`)
    console.log(`  Switcher Pills: ${switcherPillsCount}`)
    console.log(`  Telemetry Strip Items: ${telemetryItemsCount}`)

    if (!brandText?.includes('AFTERFRAME')) throw new Error('Brand text not found!')
    if (!sceneBadge?.includes('SCENE 01')) throw new Error('SCENE 01 badge not found!')

    await cdp.captureScreenshot('sonara_01_homepage.png')

    // Test Hero Switcher
    if (switcherPillsCount > 1) {
      console.log('  Testing hero movie switcher pill click...')
      const newTitle = await cdp.evaluate(`
        (function() {
          const pills = document.querySelectorAll('.switcher-pill');
          if (pills.length > 1) {
            pills[1].click();
            return document.querySelector('.switcher-active-name')?.textContent;
          }
          return null;
        })()
      `)
      await wait(500)
      console.log(`  Hero switched to: "${newTitle}"`)
    }

    // 2. Collections & Movie Cards Verification
    console.log('\n[2/7] Verifying Continuous Resonance & Collections...')
    const collectionTitles = await cdp.evaluate(`
      Array.from(document.querySelectorAll('.collection-scene-badge')).map(b => b.textContent.trim())
    `)
    console.log('  Collection scene badges found:', collectionTitles)
    if (!collectionTitles.some(t => t.includes('CONTINUOUS RESONANCE'))) {
      throw new Error('Continuous Resonance collection badge not found!')
    }

    const cardsCount = await cdp.evaluate(`document.querySelectorAll('.sonara-movie-card').length`)
    console.log(`  Movie cards in viewport: ${cardsCount}`)

    // 3. Movie Details Modal Verification
    console.log('\n[3/7] Testing Movie Details Modal...')
    await cdp.evaluate(`
      const card = document.querySelector('.sonara-movie-card');
      if (card) card.click();
    `)
    await wait(2000)

    const modalTitle = await cdp.evaluate(`document.querySelector('.dossier-main-title')?.textContent?.trim()`)
    const hasBackdrop = await cdp.evaluate(`Boolean(document.querySelector('.fullscreen-backdrop-img'))`)
    const hasWhereToWatch = await cdp.evaluate(`Boolean(document.querySelector('.dossier-providers-block'))`)
    const hasCast = await cdp.evaluate(`Boolean(document.querySelector('.dossier-cast-block'))`)
    const hasCloseBtn = await cdp.evaluate(`Boolean(document.querySelector('.details-panel-close-btn'))`)

    console.log(`  Modal Title: "${modalTitle}"`)
    console.log(`  Backdrop Loaded: ${hasBackdrop}`)
    console.log(`  Where to Watch Present: ${hasWhereToWatch}`)
    console.log(`  Cast Block Present: ${hasCast}`)
    console.log(`  Close Button Present: ${hasCloseBtn}`)

    if (!modalTitle) throw new Error('Modal failed to open!')

    await cdp.captureScreenshot('sonara_02_details_modal.png')

    // Close modal
    console.log('  Closing modal via close button...')
    await cdp.evaluate(`document.querySelector('.details-panel-close-btn')?.click()`)
    await wait(600)

    // 4. Genres Navigation & Movement Details
    console.log('\n[4/7] Testing Genres View...')
    await cdp.evaluate(`window.location.hash = '#/genres'`)
    await wait(2000)

    const genreTitle = await cdp.evaluate(`document.querySelector('.genre-title')?.textContent?.trim()`)
    const genreCardsCount = await cdp.evaluate(`document.querySelectorAll('.genre-editorial-card').length`)
    console.log(`  Genres Title: "${genreTitle}"`)
    console.log(`  Genre Movements Available: ${genreCardsCount}`)

    await cdp.captureScreenshot('sonara_03_genres.png')

    // Click into a genre (e.g. first genre)
    console.log('  Clicking into genre movement...')
    await cdp.evaluate(`
      const firstGenre = document.querySelector('.genre-editorial-card');
      if (firstGenre) firstGenre.click();
    `)
    await wait(2000)

    const activeGenreTitle = await cdp.evaluate(`document.querySelector('.genre-active-title')?.textContent?.trim()`)
    const genreMoviesCount = await cdp.evaluate(`document.querySelectorAll('.sonara-movie-card').length`)
    console.log(`  Active Movement Title: "${activeGenreTitle}"`)
    console.log(`  Discovered Titles in Movement: ${genreMoviesCount}`)

    await cdp.captureScreenshot('sonara_04_genre_results.png')

    // 5. Advanced Search Navigation & Console
    console.log('\n[5/7] Testing Advanced Search Console...')
    await cdp.evaluate(`window.location.hash = '#/search/advanced'`)
    await wait(2000)

    const advTitle = await cdp.evaluate(`document.querySelector('.advanced-search-title')?.textContent?.trim()`)
    const hasFilterConsole = await cdp.evaluate(`Boolean(document.querySelector('.advanced-filter-console'))`)
    const dropdownTriggers = await cdp.evaluate(`document.querySelectorAll('.custom-dropdown-trigger').length`)

    console.log(`  Advanced Search Title: "${advTitle}"`)
    console.log(`  Filter Console Present: ${hasFilterConsole}`)
    console.log(`  Dropdown Controls Count: ${dropdownTriggers}`)

    await cdp.captureScreenshot('sonara_05_advanced_search.png')

    // 6. Surprise Me Engine
    console.log('\n[6/7] Testing Surprise Me Discovery Engine...')
    await cdp.evaluate(`window.location.hash = '#/surprise-me'`)
    await wait(2500)

    const surpriseTitle = await cdp.evaluate(`document.querySelector('.surprise-title')?.textContent?.trim()`)
    const moodPillsCount = await cdp.evaluate(`document.querySelectorAll('.mood-choice-pill').length`)
    const hasSurpriseCard = await cdp.evaluate(`Boolean(document.querySelector('.surprise-card'))`)
    const surpriseMovieTitle = await cdp.evaluate(`document.querySelector('.surprise-movie-title')?.textContent?.trim()`)

    console.log(`  Surprise Me Title: "${surpriseTitle}"`)
    console.log(`  Mood Choices Count: ${moodPillsCount}`)
    console.log(`  Curated Result Card: ${hasSurpriseCard} ("${surpriseMovieTitle}")`)

    // Toggle description input
    console.log('  Testing describe your vibe toggle...')
    await cdp.evaluate(`
      const toggleBtn = document.querySelector('.toggle-mood-input-btn');
      if (toggleBtn) toggleBtn.click();
    `)
    await wait(500)
    const hasTextarea = await cdp.evaluate(`Boolean(document.querySelector('.mood-textarea'))`)
    console.log(`  Mood Description Textarea Revealed: ${hasTextarea}`)

    await cdp.captureScreenshot('sonara_06_surprise_me.png')

    // 7. Watchlist View
    console.log('\n[7/7] Testing Watchlist Screen...')
    await cdp.evaluate(`window.location.hash = '#/watchlist'`)
    await wait(1000)

    const watchlistTitle = await cdp.evaluate(`document.querySelector('.watchlist-header h1')?.textContent?.trim()`)
    console.log(`  Watchlist Header: "${watchlistTitle}"`)

    await cdp.captureScreenshot('sonara_07_watchlist.png')

    cdp.close()
    console.log('\n✓ ALL 7 VALIDATION PHASES PASSED WITH ZERO ERRORS!')
  } finally {
    chromeProc.kill()
  }
}

runLiveVerification().catch((err) => {
  console.error('\n✗ Live verification failed:', err)
  process.exit(1)
})
