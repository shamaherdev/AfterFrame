import http from 'node:http'
import fs from 'node:fs'
import path from 'node:path'

const PORT = 9223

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

async function verifyModalAndDates() {
  const list = await httpGetJson(`http://127.0.0.1:${PORT}/json/list`)
  const pageTab = list.find((t) => t.type === 'page') || list[0]
  const cdp = new SimpleCDP(pageTab.webSocketDebuggerUrl)
  await cdp.connect()

  console.log('Navigating to homepage #/ ...')
  await cdp.eval(`window.location.hash = '#/'`)

  // Wait until cards are rendered
  let cardCount = 0
  for (let i = 0; i < 20; i++) {
    await wait(500)
    cardCount = await cdp.eval(`document.querySelectorAll('.cinema-card').length`)
    if (cardCount > 0) break
  }
  console.log(`Rendered cinema cards: ${cardCount}`)

  // Analyze dates in Latest and Upcoming sections
  const dateAnalysis = await cdp.eval(`
    (() => {
      const today = new Date().toISOString().split('T')[0]
      const getDatesFromSection = (id) => {
        const sec = document.getElementById(id)
        if (!sec) return []
        return Array.from(sec.querySelectorAll('.card-year')).map(el => el.textContent.trim())
      }
      return {
        today,
        latest: getDatesFromSection('latest'),
        upcoming: getDatesFromSection('upcoming'),
      }
    })()
  `)
  console.log('Catalog Dates Analysis:', JSON.stringify(dateAnalysis, null, 2))

  // Click card
  console.log('Clicking first cinema-card...')
  await cdp.eval(`document.querySelector('.cinema-card').click()`)
  await wait(2500)

  // Inspect modal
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
        title: modal.querySelector('.dossier-main-title')?.textContent,
      }
    })()
  `)

  console.log('Modal Inspection:', JSON.stringify(modalInspection, null, 2))
  await cdp.captureScreenshot('scratch/phase3_movie_details_live.png')

  cdp.close()
}

verifyModalAndDates().catch(console.error)
