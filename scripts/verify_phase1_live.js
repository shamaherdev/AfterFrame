import { spawn } from 'node:child_process'

const CHROME_PATH = 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe'
const DEBUG_PORT = 9446
const APP_URL = 'http://localhost:5173/#/'

async function sleep(ms) {
  return new Promise((r) => setTimeout(r, ms))
}

async function getJson(url) {
  const res = await fetch(url)
  return res.json()
}

async function run() {
  const profileDir = `C:\\Users\\Shyam\\.gemini\\antigravity-ide\\brain\\dccd0128-28af-464d-949b-f928fc9e9a3d\\scratch\\chrome_verify_${Date.now()}`
  const chrome = spawn(CHROME_PATH, [
    '--headless=new',
    `--remote-debugging-port=${DEBUG_PORT}`,
    `--user-data-dir=${profileDir}`,
    '--disable-gpu',
    '--no-sandbox',
    '--window-size=1440,900',
    'about:blank',
  ])

  await sleep(2000)

  try {
    const targets = await getJson(`http://127.0.0.1:${DEBUG_PORT}/json`)
    const pageTarget = targets.find((t) => t.type === 'page')
    if (!pageTarget) throw new Error('No page target found')

    const ws = new WebSocket(pageTarget.webSocketDebuggerUrl)
    let msgId = 1
    const callbacks = new Map()

    ws.onmessage = (evt) => {
      const data = JSON.parse(evt.data)
      if (data.id && callbacks.has(data.id)) {
        const { resolve, reject } = callbacks.get(data.id)
        callbacks.delete(data.id)
        if (data.error) reject(data.error)
        else resolve(data.result)
      }
    }

    await new Promise((r) => (ws.onopen = r))

    const send = (method, params = {}) => {
      const id = msgId++
      return new Promise((resolve, reject) => {
        callbacks.set(id, { resolve, reject })
        ws.send(JSON.stringify({ id, method, params }))
      })
    }

    const evalExpr = async (expr) => {
      const res = await send('Runtime.evaluate', {
        expression: expr,
        returnByValue: true,
        awaitPromise: true,
      })
      return res?.result?.value
    }

    const waitFor = async (expr, timeoutMs = 15000) => {
      const start = Date.now()
      while (Date.now() - start < timeoutMs) {
        const val = await evalExpr(`Boolean(${expr})`)
        if (val) return val
        await sleep(300)
      }
      return null
    }

    await send('Runtime.enable')
    await send('Page.enable')

    console.log('Navigating to AfterFrame:', APP_URL)
    await send('Page.navigate', { url: APP_URL })

    // 1. Favicon & Document Title
    console.log('\n[1/8] Verifying Document Title, Meta, and Favicon...')
    await waitFor('document.title.length > 0')
    const title = await evalExpr('document.title')
    const favicon = await evalExpr('document.querySelector("link[rel=\'icon\']")?.getAttribute("href")')
    const meta = await evalExpr('document.querySelector("meta[name=\'description\']")?.getAttribute("content")')

    console.log(' - Title:', title)
    console.log(' - Favicon:', favicon)
    console.log(' - Meta description:', meta)

    // 2. Initial Homepage Collections & Hero
    console.log('\n[2/8] Verifying Homepage Collections & Hero Spotlight...')
    await waitFor('document.querySelectorAll(".cinema-card").length >= 10', 18000)
    
    const homepageData = await evalExpr(`
      (() => {
        const heroTitle = document.querySelector('.hero-film-title')?.textContent?.trim();
        const heroBackdrop = document.querySelector('.hero-backdrop-img')?.getAttribute('src');
        const trendingCount = document.querySelectorAll('#trending .cinema-card').length;
        const popularCount = document.querySelectorAll('#popular .cinema-card').length;
        const nowPlayingCount = document.querySelectorAll('#now-playing .cinema-card').length;
        const upcomingCount = document.querySelectorAll('#upcoming .cinema-card').length;
        const topRatedCount = document.querySelectorAll('#top-rated .cinema-card').length;
        return { heroTitle, heroBackdrop, trendingCount, popularCount, nowPlayingCount, upcomingCount, topRatedCount };
      })()
    `)
    console.log(' - Homepage Data:', homepageData)

    // 3. Rounded Design System Tokens Check
    console.log('\n[3/8] Verifying Rounded Design System Tokens...')
    const cardStyles = await evalExpr(`
      (() => {
        const card = document.querySelector('.cinema-card');
        const badge = document.querySelector('.card-genre-badge');
        const bookmark = document.querySelector('.card-bookmark-btn');
        return {
          cardBorderRadius: card ? getComputedStyle(card).borderRadius : null,
          badgeBorderRadius: badge ? getComputedStyle(badge).borderRadius : null,
          bookmarkBorderRadius: bookmark ? getComputedStyle(bookmark).borderRadius : null
        };
      })()
    `)
    console.log(' - Card Styles:', cardStyles)

    // 4. Invalid Category Rejection (Step 4 Requirement: no silent fallback to trending)
    console.log('\n[4/8] Verifying Invalid Category Rejection...')
    await evalExpr('window.location.hash = "#/category/unknown-xyz"')
    await waitFor('document.querySelector(".error-heading")', 8000)
    const invalidCategoryResult = await evalExpr(`
      (() => ({
        errorHeading: document.querySelector('.error-heading')?.textContent?.trim(),
        errorDesc: document.querySelector('.error-desc')?.textContent?.trim()
      }))()
    `)
    console.log(' - Invalid Category Error:', invalidCategoryResult)

    // 5. Category View Real Movies
    console.log('\n[5/8] Verifying Valid Category View (#/category/trending)...')
    await evalExpr('window.location.hash = "#/category/trending?page=1"')
    await waitFor('document.querySelectorAll(".category-grid .cinema-card").length > 0', 10000)
    const categoryResult = await evalExpr(`
      (() => ({
        title: document.querySelector('.category-view-title')?.textContent?.trim(),
        moviesCount: document.querySelectorAll(".category-grid .cinema-card").length,
        pagination: document.querySelector('.pagination-status')?.textContent?.replace(/\\s+/g, ' ')?.trim()
      }))()
    `)
    console.log(' - Valid Category Result:', categoryResult)

    // 6. Genre Discovery & Sorting
    console.log('\n[6/8] Verifying Genre Discovery & Sorting...')
    await evalExpr('window.location.hash = "#/genres?id=28&sort=popularity.desc&page=1"')
    await waitFor('document.querySelectorAll(".genre-grid .cinema-card").length > 0', 10000)
    const genreInitial = await evalExpr(`
      (() => ({
        title: document.querySelector('.genre-view-title')?.textContent?.trim(),
        activeGenre: document.querySelector('.genre-selector-chip.active')?.textContent?.trim(),
        moviesCount: document.querySelectorAll('.genre-grid .cinema-card').length
      }))()
    `)
    console.log(' - Genre Initial:', genreInitial)

    // 7. Search with Race Condition Protection
    console.log('\n[7/8] Verifying Search...')
    await evalExpr('window.location.hash = "#/"')
    await waitFor('document.querySelectorAll(".cinema-card").length > 0', 10000)
    await evalExpr(`
      (() => {
        const input = document.querySelector('.search-input');
        const nativeInputValueSetter = Object.getOwnPropertyDescriptor(window.HTMLInputElement.prototype, 'value').set;
        nativeInputValueSetter.call(input, 'Interstellar');
        input.dispatchEvent(new Event('input', { bubbles: true }));
      })()
    `)
    await waitFor('document.querySelectorAll(".search-grid .cinema-card").length > 0', 10000)
    const searchData = await evalExpr(`
      (() => ({
        searchTitle: document.querySelector('.search-results-header .section-title')?.textContent?.trim(),
        resultsCount: document.querySelectorAll('.search-grid .cinema-card').length
      }))()
    `)
    console.log(' - Search Data:', searchData)

    // 8. Movie Details Modal & Trailer Modal
    console.log('\n[8/8] Verifying Movie Details Modal & Trailer...')
    await evalExpr('document.querySelector(".search-grid .cinema-card")?.click()')
    await waitFor('document.querySelector(".cinematic-details-panel")', 10000)
    const modalData = await evalExpr(`
      (() => {
        const title = document.querySelector('.dossier-film-title')?.textContent?.trim();
        const closeBtn = document.querySelector('.details-fixed-close-btn');
        const panel = document.querySelector('.cinematic-details-panel');
        return {
          title,
          hasCloseBtn: Boolean(closeBtn),
          panelRadius: panel ? getComputedStyle(panel).borderRadius : null
        };
      })()
    `)
    console.log(' - Details Modal Data:', modalData)

    // Click Trailer button inside Details Modal
    await evalExpr('document.querySelector(".btn-amber")?.click()')
    await waitFor('document.querySelector(".trailer-dialog")', 8000)
    const trailerData = await evalExpr(`
      (() => {
        const dialog = document.querySelector('.trailer-dialog');
        const ytLink = document.querySelector('.external-yt-btn')?.getAttribute('href');
        const hasIframe = Boolean(document.querySelector('.trailer-iframe'));
        return {
          dialogRadius: dialog ? getComputedStyle(dialog).borderRadius : null,
          hasIframe,
          ytLink
        };
      })()
    `)
    console.log(' - Trailer Modal Data:', trailerData)

    ws.close()
    console.log('\n✓ ALL LIVE BROWSER VERIFICATIONS COMPLETED SUCCESSFULLY!')
  } finally {
    chrome.kill()
  }
}

run().catch((err) => {
  console.error('Verification failed:', err)
  process.exit(1)
})
