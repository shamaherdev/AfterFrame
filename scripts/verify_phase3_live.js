import { spawn } from 'node:child_process'
import http from 'node:http'
import fs from 'node:fs'
import path from 'node:path'

const CHROME_PATH = 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe'
const PORT = 9223
const PROFILE_DIR = path.resolve('scratch/chrome_profile_phase3')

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
      const id = this.id++
      this.callbacks.set(id, { resolve, reject })
      this.ws.send(JSON.stringify({ id, method, params }))
    })
  }

  async eval(expr) {
    const res = await this.send('Runtime.evaluate', {
      expression: expr,
      returnByValue: true,
      awaitPromise: true,
    })
    return res.result?.value
  }

  async captureScreenshot(outputPath) {
    const res = await this.send('Page.captureScreenshot', { format: 'png' })
    fs.writeFileSync(outputPath, Buffer.from(res.data, 'base64'))
    console.log(`[Screenshot Saved] ${outputPath}`)
  }

  close() {
    if (this.ws) this.ws.close()
  }
}

async function runLiveVerification() {
  console.log('=== STARTING PHASE 3 LIVE BROWSER VERIFICATION ===')

  const chromeProc = spawn(CHROME_PATH, [
    `--remote-debugging-port=${PORT}`,
    `--user-data-dir=${PROFILE_DIR}`,
    '--headless=new',
    '--disable-gpu',
    '--no-first-run',
    '--no-default-browser-check',
    '--window-size=1440,960',
    'http://localhost:5173/',
  ], { stdio: 'ignore' })

  try {
    let version = null
    for (let i = 0; i < 30; i++) {
      await wait(500)
      try {
        version = await httpGetJson(`http://127.0.0.1:${PORT}/json/version`)
        if (version?.webSocketDebuggerUrl) break
      } catch {}
    }

    if (!version) throw new Error('Chrome remote debugging did not respond')

    const list = await httpGetJson(`http://127.0.0.1:${PORT}/json/list`)
    const pageTab = list.find((t) => t.type === 'page') || list[0]
    const cdp = new SimpleCDP(pageTab.webSocketDebuggerUrl)
    await cdp.connect()

    await cdp.send('Page.enable')
    await cdp.send('DOM.enable')
    await cdp.send('Runtime.enable')

    console.log('[1/7] Waiting for App to hydrate & collections to render...')
    for (let i = 0; i < 25; i++) {
      await wait(600)
      const count = await cdp.eval(`document.querySelectorAll('.cinema-card').length`)
      if (count > 0) {
        console.log(`Rendered ${count} cinema cards.`)
        break
      }
    }

    // CHECK 1: Number of DOM <style> elements
    const styleCount = await cdp.eval(`document.querySelectorAll('style').length`)
    console.log(`[Check 1: DOM <style> Elements]: Found ${styleCount} style elements (formerly 100+).`)

    // CHECK 2: Latest Releases vs Upcoming Dates
    const catalogAnalysis = await cdp.eval(`
      (() => {
        const today = new Date().toISOString().split('T')[0]
        const getDatesFromSection = (id) => {
          const sec = document.getElementById(id)
          if (!sec) return []
          const years = Array.from(sec.querySelectorAll('.card-year')).map(el => el.textContent.trim())
          return years
        }

        return {
          today,
          latestDates: getDatesFromSection('latest'),
          upcomingDates: getDatesFromSection('upcoming'),
        }
      })()
    `)
    console.log(`[Check 2: Catalog Dates Verification]: Today is ${catalogAnalysis.today}`)
    console.log(`  Latest sample dates (${catalogAnalysis.latestDates.length} movies): ${JSON.stringify(catalogAnalysis.latestDates.slice(0, 5))}`)
    console.log(`  Upcoming sample dates (${catalogAnalysis.upcomingDates.length} movies): ${JSON.stringify(catalogAnalysis.upcomingDates.slice(0, 5))}`)

    // CHECK 3: Open Movie Details Modal & Inspect Backdrop Visibility & Translucency
    console.log('[3/7] Clicking first movie card to test MovieDetailsModal...')
    await cdp.eval(`
      (() => {
        const firstCard = document.querySelector('.cinema-card')
        if (firstCard) firstCard.click()
      })()
    `)
    await wait(2500)

    const modalInspection = await cdp.eval(`
      (() => {
        const modal = document.querySelector('.modal-backdrop-immersive')
        if (!modal) return { open: false }

        const backdropImg = modal.querySelector('.fullscreen-backdrop-img')
        const panel = modal.querySelector('.cinematic-details-panel')
        const closeBtn = modal.querySelector('.details-panel-close-btn')
        const navBar = modal.querySelector('.panel-top-nav-bar')
        const tmdbIdVisible = modal.innerText.includes('TMDB #')

        const panelComputed = panel ? window.getComputedStyle(panel) : null
        const imgComputed = backdropImg ? window.getComputedStyle(backdropImg) : null

        return {
          open: true,
          backdropSrc: backdropImg?.src || '',
          backdropFilter: imgComputed?.filter || '',
          panelBg: panelComputed?.backgroundColor || '',
          panelBackdropFilter: panelComputed?.backdropFilter || '',
          panelBorderRadius: panelComputed?.borderRadius || '',
          closeBtnInsidePanel: Boolean(panel && closeBtn && panel.contains(closeBtn)),
          closeBtnInsideNav: Boolean(navBar && closeBtn && navBar.contains(closeBtn)),
          tmdbIdVisible,
        }
      })()
    `)

    console.log('[Check 3: Movie Details Dossier Inspection]:', JSON.stringify(modalInspection, null, 2))
    await cdp.captureScreenshot('scratch/phase3_movie_details.png')

    // Close details modal
    console.log('[4/7] Testing Escape-to-close behavior...')
    await cdp.send('Input.dispatchKeyEvent', { type: 'rawKeyDown', key: 'Escape', windowsVirtualKeyCode: 27 })
    await cdp.send('Input.dispatchKeyEvent', { type: 'keyUp', key: 'Escape', windowsVirtualKeyCode: 27 })
    await wait(800)

    const modalClosed = await cdp.eval(`!document.querySelector('.modal-backdrop-immersive')`)
    console.log(`[Check 4: Modal Closed via Esc]: ${modalClosed}`)

    // CHECK 5: Explore View
    console.log('[5/7] Navigating to #/explore...')
    await cdp.eval(`window.location.hash = '#/explore'`)
    await wait(2000)

    const exploreInspection = await cdp.eval(`
      (() => {
        const selects = Array.from(document.querySelectorAll('.filter-select'))
        const searchInput = document.querySelector('.explore-search-input')
        const cards = document.querySelectorAll('.cinema-card')
        const selectStyles = selects.map(s => {
          const comp = window.getComputedStyle(s)
          return {
            id: s.id,
            bg: comp.backgroundColor,
            height: comp.height,
            borderRadius: comp.borderRadius,
            color: comp.color
          }
        })

        return {
          selectCount: selects.length,
          selectStyles,
          hasSearch: Boolean(searchInput),
          cardCount: cards.length,
        }
      })()
    `)
    console.log('[Check 5: Explore Page Inspection]:', JSON.stringify(exploreInspection, null, 2))
    await cdp.captureScreenshot('scratch/phase3_explore_view.png')

    // CHECK 6: Genres Visual Landing Page vs Genre Results View
    console.log('[6/7] Navigating to #/genres (Landing Page)...')
    await cdp.eval(`window.location.hash = '#/genres'`)
    await wait(2000)

    const genresLandingInspection = await cdp.eval(`
      (() => {
        const title = document.querySelector('.genre-view-title')?.textContent
        const cards = Array.from(document.querySelectorAll('.genre-tile-card'))
        return {
          title,
          genreTileCount: cards.length,
          sampleTiles: cards.slice(0, 4).map(c => ({
            name: c.querySelector('.genre-tile-name')?.textContent,
            desc: c.querySelector('.genre-tile-desc')?.textContent,
          }))
        }
      })()
    `)
    console.log('[Check 6A: Genres Landing Page Inspection]:', JSON.stringify(genresLandingInspection, null, 2))
    await cdp.captureScreenshot('scratch/phase3_genres_landing.png')

    // Click a genre tile to open Genre Results View
    console.log('[7/7] Clicking Action genre tile to open dedicated genre results...')
    await cdp.eval(`
      (() => {
        const firstGenreTile = document.querySelector('.genre-tile-card')
        if (firstGenreTile) firstGenreTile.click()
      })()
    `)
    await wait(2500)

    const genreResultsInspection = await cdp.eval(`
      (() => {
        const title = document.querySelector('.genre-view-title')?.textContent
        const backBtn = document.querySelector('.back-breadcrumb-btn')?.textContent
        const chips = Array.from(document.querySelectorAll('.genre-selector-chip')).length
        const sortPills = Array.from(document.querySelectorAll('.sort-pill-btn')).length
        const movieCards = Array.from(document.querySelectorAll('.cinema-card')).length

        return {
          title,
          backBtn,
          chipsCount: chips,
          sortPillsCount: sortPills,
          movieCardsCount: movieCards,
        }
      })()
    `)
    console.log('[Check 6B: Genre Results View Inspection]:', JSON.stringify(genreResultsInspection, null, 2))
    await cdp.captureScreenshot('scratch/phase3_genre_results.png')

    cdp.close()
    console.log('=== ALL PHASE 3 LIVE BROWSER CHECKS COMPLETED SUCCESSFULLY ===')
  } finally {
    try {
      chromeProc.kill('SIGKILL')
    } catch {}
  }
}

runLiveVerification().catch((err) => {
  console.error('Phase 3 live verification failed:', err)
  process.exit(1)
})
