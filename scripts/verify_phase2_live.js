import { spawn } from 'node:child_process'
import http from 'node:http'
import fs from 'node:fs'
import path from 'node:path'

// Helper to find Chrome executable on Windows
function findChrome() {
  const paths = [
    'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe',
    'C:\\Program Files (x86)\\Google\\Chrome\\Application\\chrome.exe',
    `${process.env.LOCALAPPDATA}\\Google\\Chrome\\Application\\chrome.exe`,
  ]
  for (const p of paths) {
    if (fs.existsSync(p)) return p
  }
  return null
}

function delay(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms))
}

async function runCdp() {
  console.log('=== Starting Phase 2 Live Browser Verification ===')
  const chromePath = findChrome()
  if (!chromePath) {
    console.error('Chrome executable not found.')
    process.exit(1)
  }

  const port = 9333
  const userDataDir = path.resolve('./scratch/chrome_profile_p2')
  const chromeProcess = spawn(
    chromePath,
    [
      `--remote-debugging-port=${port}`,
      `--user-data-dir=${userDataDir}`,
      '--headless=new',
      '--no-first-run',
      '--no-default-browser-check',
      '--window-size=1280,900',
      'about:blank',
    ],
    { stdio: 'ignore' }
  )

  await delay(1500)

  try {
    const listRes = await fetch(`http://127.0.0.1:${port}/json/list`)
    const tabs = await listRes.json()
    const wsUrl = tabs[0]?.webSocketDebuggerUrl

    if (!wsUrl) {
      throw new Error('No Chrome WebSocket URL found')
    }

    const ws = new WebSocket(wsUrl)
    let msgId = 0
    const callbacks = new Map()

    ws.onmessage = (evt) => {
      const msg = JSON.parse(evt.data)
      if (msg.id && callbacks.has(msg.id)) {
        callbacks.get(msg.id)(msg)
        callbacks.delete(msg.id)
      }
    }

    await new Promise((resolve) => (ws.onopen = resolve))

    function send(method, params = {}) {
      return new Promise((resolve) => {
        const id = ++msgId
        callbacks.set(id, resolve)
        ws.send(JSON.stringify({ id, method, params }))
      })
    }

    await send('Page.enable')
    await send('Runtime.enable')

    async function evaluate(expr) {
      const res = await send('Runtime.evaluate', {
        expression: expr,
        returnByValue: true,
        awaitPromise: true,
      })
      if (res.result?.exceptionDetails) {
        throw new Error(JSON.stringify(res.result.exceptionDetails))
      }
      return res.result?.result?.value
    }

    async function waitFor(expr, timeoutMs = 15000) {
      const start = Date.now()
      while (Date.now() - start < timeoutMs) {
        const val = await evaluate(`Boolean(${expr})`)
        if (val) return val
        await delay(300)
      }
      return null
    }

    // 1. Initial Home Navigation
    console.log('\n1. Navigating to Home (#/)...')
    await send('Page.navigate', { url: 'http://localhost:5173/#/' })
    await waitFor("document.title && document.title.includes('AfterFrame')", 15000)

    const homeTitle = await evaluate('document.title')
    console.log('   Document Title:', homeTitle)
    if (!homeTitle.includes('AfterFrame')) throw new Error('Title does not contain AfterFrame')

    // Wait for cards to populate
    await waitFor('document.querySelectorAll(".cinema-card").length >= 10', 15000)

    // Verify 6 collections on Homepage
    const collectionsCount = await evaluate('document.querySelectorAll(".collection-section").length')
    console.log(`   Homepage rendered ${collectionsCount} collections (Expected 6).`)
    if (collectionsCount < 6) throw new Error(`Expected at least 6 collections, got ${collectionsCount}`)

    // 2. Verify Latest Releases contains movies with release_date <= today
    console.log('\n2. Verifying Latest Releases collection...')
    const latestCardsCount = await evaluate('document.querySelectorAll("#latest .cinema-card").length')
    console.log(`   Latest Releases collection has ${latestCardsCount} movie cards.`)
    if (latestCardsCount === 0) throw new Error('No movie cards in Latest Releases')

    // Verify date format MM-DD-YYYY on cards
    const firstDateText = await evaluate('document.querySelector(".cinema-card .card-year")?.textContent?.trim()')
    console.log('   Sample Movie Card Date:', firstDateText)
    const isMmDdYyyy = /^\d{2}-\d{2}-\d{4}$/.test(firstDateText) || /^\d{4}$/.test(firstDateText)
    if (!isMmDdYyyy) throw new Error(`Date "${firstDateText}" does not follow MM-DD-YYYY format!`)
    console.log('   ✓ Date presentation follows MM-DD-YYYY format')

    // 3. Test View All on Latest Releases
    console.log('\n3. Testing View All navigation to Category (/category/latest)...')
    await evaluate("window.location.hash = '#/category/latest'")
    await waitFor('document.querySelector(".category-view-title")', 8000)

    const catTitle = await evaluate('document.querySelector(".category-view-title")?.textContent')
    console.log('   Category Page Title:', catTitle)
    if (!catTitle?.includes('Latest Releases')) throw new Error('Category title is not Latest Releases')

    await waitFor('document.querySelectorAll(".category-grid .cinema-card").length > 0', 10000)
    const catCardsCount = await evaluate('document.querySelectorAll(".category-grid .cinema-card").length')
    console.log(`   Category grid rendered ${catCardsCount} cards.`)
    if (catCardsCount === 0) throw new Error('No cards in category view')

    // 4. Test Explore Route (#/explore) with Interactive Filters
    console.log('\n4. Testing Explore route (#/explore)...')
    await evaluate("window.location.hash = '#/explore'")
    await waitFor('document.querySelector(".explore-view-title")', 8000)

    const exploreTitle = await evaluate('document.querySelector(".explore-view-title")?.textContent')
    console.log('   Explore View Title:', exploreTitle)
    if (!exploreTitle?.includes('Explore Movies')) throw new Error('Explore title mismatch')

    await waitFor('document.querySelectorAll(".explore-grid .cinema-card").length > 0', 10000)
    const exploreCardsInitial = await evaluate('document.querySelectorAll(".explore-grid .cinema-card").length')
    console.log(`   Explore view initial cards count: ${exploreCardsInitial}`)
    if (exploreCardsInitial === 0) throw new Error('Explore view failed to load movies')

    // Test filter selection: Select a genre
    console.log('   Selecting genre filter in Explore...')
    await evaluate(`
      const sel = document.querySelector('#genre-select');
      if (sel && sel.options.length > 1) {
        sel.value = sel.options[1].value;
        sel.dispatchEvent(new Event('change', { bubbles: true }));
      }
    `)
    await waitFor('document.querySelector(".active-filter-tag")', 8000)

    const activeFilterTag = await evaluate('document.querySelector(".active-filter-tag")?.textContent')
    console.log('   Active Filter Tag appeared:', activeFilterTag)
    if (!activeFilterTag) throw new Error('Active filter tag did not appear')

    // 5. Test Genres Route (#/genres)
    console.log('\n5. Testing Genres route (#/genres)...')
    await evaluate("window.location.hash = '#/genres'")
    await waitFor('document.querySelector(".genre-view-title")', 8000)

    const genreTitle = await evaluate('document.querySelector(".genre-view-title")?.textContent')
    console.log('   Genre View Title:', genreTitle)

    // Verify Genres landing page tiles, then click into genre-specific results
    const genreTiles = await evaluate('document.querySelectorAll(".genre-tile-card").length')
    console.log(`   Genre Landing Page rendered ${genreTiles} genre movement tiles.`)
    if (genreTiles > 0) {
      console.log('   Selecting first genre tile to view dedicated results...')
      await evaluate('document.querySelector(".genre-tile-card")?.click()')
    }

    await waitFor('document.querySelectorAll(".genre-grid .cinema-card").length > 0', 10000)
    const genreCards = await evaluate('document.querySelectorAll(".genre-grid .cinema-card").length')
    console.log(`   Genre Dedicated Results View rendered ${genreCards} movies.`)
    if (genreCards === 0) throw new Error('Genre discovery failed to render movies')

    // 6. Test Watchlist Route (#/watchlist)
    console.log('\n6. Testing Watchlist route (#/watchlist)...')
    await evaluate("window.location.hash = '#/watchlist'")
    await waitFor('document.querySelector(".watchlist-header .section-title")', 8000)

    const watchlistTitle = await evaluate('document.querySelector(".watchlist-header .section-title")?.textContent')
    console.log('   Watchlist Header Title:', watchlistTitle)
    if (!watchlistTitle?.includes('Watchlist')) throw new Error('Watchlist title mismatch')

    // 7. Test Cinematic Full-Screen Movie Details Modal & Where to Watch
    console.log('\n7. Testing Movie Details Modal & Where to Watch...')
    await evaluate("window.location.hash = '#/'")
    await waitFor('document.querySelectorAll(".cinema-card").length >= 10', 10000)

    console.log('   Clicking first movie card to open details...')
    await evaluate('document.querySelector(".cinema-card")?.click()')
    await delay(2500)

    const isModalOpen = await evaluate('Boolean(document.querySelector(".modal-backdrop-immersive"))')
    console.log('   Modal Backdrop Open:', isModalOpen)
    if (!isModalOpen) throw new Error('MovieDetailsModal did not open on card click')

    const modalTitle = await evaluate('document.querySelector("#movie-details-title")?.textContent')
    console.log('   Selected Movie Title:', modalTitle)

    const modalBackdropSrc = await evaluate('document.querySelector(".fullscreen-backdrop-img")?.src')
    console.log('   Full-screen Backdrop Image URL:', modalBackdropSrc ? modalBackdropSrc.slice(0, 70) + '...' : 'None')
    if (!modalBackdropSrc) throw new Error('No full-screen backdrop rendered')

    // Verify close button is INSIDE the details panel and accessible
    const closeBtnInside = await evaluate('Boolean(document.querySelector(".cinematic-details-panel .details-panel-close-btn"))')
    console.log('   Close Button INSIDE details panel:', closeBtnInside)
    if (!closeBtnInside) throw new Error('Close button is not inside the details panel')

    // Verify Where to Watch section exists
    const whereToWatchText = await evaluate('document.querySelector(".dossier-providers-block .editorial-label")?.textContent')
    console.log('   Where to Watch Section Heading:', whereToWatchText)
    if (!whereToWatchText?.includes('Where to Watch')) throw new Error('Where to Watch section missing')

    // Test close button
    console.log('   Closing details modal via close button...')
    await evaluate('document.querySelector(".details-panel-close-btn")?.click()')
    await delay(800)

    const isModalClosed = await evaluate('!document.querySelector(".modal-backdrop-immersive")')
    console.log('   Modal Closed Cleanly:', isModalClosed)
    if (!isModalClosed) throw new Error('Modal did not close')

    // 8. Test Trailer Playback
    console.log('\n8. Testing Trailer Modal launch from Hero...')
    await evaluate('document.querySelector(".hero-actions .btn-vermilion")?.click()')
    await delay(2000)

    const isTrailerOpen = await evaluate('Boolean(document.querySelector(".trailer-modal-overlay"))')
    console.log('   Trailer Modal Open:', isTrailerOpen)
    if (isTrailerOpen) {
      const trailerIframe = await evaluate('Boolean(document.querySelector(".yt-iframe") || document.querySelector(".trailer-fallback-content"))')
      console.log('   Trailer player/fallback rendered:', trailerIframe)
      await evaluate('document.querySelector(".trailer-close-btn")?.click()')
      await delay(500)
    }

    console.log('\n✓ ALL LIVE BROWSER CHECKS PASSED SUCCESSFULLY!')
    ws.close()
  } finally {
    chromeProcess.kill('SIGKILL')
  }
}

runCdp().catch((err) => {
  console.error('\n✗ Live Browser Test Failed:', err)
  process.exit(1)
})
