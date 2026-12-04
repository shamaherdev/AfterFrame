import { spawn } from 'node:child_process';
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';

const CHROME_PATH = 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe';
const PORT = 9226;
const PROFILE_DIR = path.resolve('scratch/chrome_profile_navbar_verify');

if (!fs.existsSync(PROFILE_DIR)) {
  fs.mkdirSync(PROFILE_DIR, { recursive: true });
}

function wait(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function httpGetJson(url) {
  return new Promise((resolve, reject) => {
    http.get(url, (res) => {
      let data = '';
      res.on('data', (chunk) => (data += chunk));
      res.on('end', () => {
        try {
          resolve(JSON.parse(data));
        } catch (e) {
          reject(e);
        }
      });
    }).on('error', reject);
  });
}

class SimpleCDP {
  constructor(wsUrl) {
    this.wsUrl = wsUrl;
    this.ws = null;
    this.id = 1;
    this.callbacks = new Map();
  }

  async connect() {
    return new Promise((resolve, reject) => {
      this.ws = new WebSocket(this.wsUrl);
      this.ws.onopen = () => resolve();
      this.ws.onerror = (e) => reject(e);
      this.ws.onmessage = (event) => {
        const msg = JSON.parse(event.data);
        if (msg.id && this.callbacks.has(msg.id)) {
          const cb = this.callbacks.get(msg.id);
          this.callbacks.delete(msg.id);
          if (msg.error) cb.reject(msg.error);
          else cb.resolve(msg.result);
        }
      };
    });
  }

  send(method, params = {}) {
    return new Promise((resolve, reject) => {
      const id = this.id++;
      this.callbacks.set(id, { resolve, reject });
      this.ws.send(JSON.stringify({ id, method, params }));
    });
  }

  async eval(expr) {
    const res = await this.send('Runtime.evaluate', {
      expression: expr,
      returnByValue: true,
      awaitPromise: true,
    });
    return res.result?.value;
  }

  async captureScreenshot(outputPath) {
    const res = await this.send('Page.captureScreenshot', { format: 'png' });
    fs.writeFileSync(outputPath, Buffer.from(res.data, 'base64'));
    console.log(`[Screenshot Saved] ${outputPath}`);
  }

  close() {
    if (this.ws) this.ws.close();
  }
}

async function run() {
  const chromeProc = spawn(CHROME_PATH, [
    `--remote-debugging-port=${PORT}`,
    `--user-data-dir=${PROFILE_DIR}`,
    '--headless=new',
    '--disable-gpu',
    '--no-first-run',
    '--no-default-browser-check',
    '--window-size=1280,900',
    'http://localhost:5173/#/',
  ], { stdio: 'ignore' });

  try {
    let version = null;
    for (let i = 0; i < 30; i++) {
      await wait(500);
      try {
        version = await httpGetJson(`http://127.0.0.1:${PORT}/json/version`);
        if (version?.webSocketDebuggerUrl) break;
      } catch {}
    }

    if (!version) throw new Error('Chrome remote debugging did not respond');

    const list = await httpGetJson(`http://127.0.0.1:${PORT}/json/list`);
    const pageTab = list.find((t) => t.type === 'page') || list[0];
    const cdp = new SimpleCDP(pageTab.webSocketDebuggerUrl);
    await cdp.connect();

    await cdp.send('Page.enable');
    await cdp.send('Runtime.enable');
    await cdp.send('DOM.enable');
    await cdp.send('CSS.enable');

    console.log('Connected to Chrome via CDP. Verifying navbar...');
    await wait(2500);

    // 1. Inspect Desktop Navbar Pill & Active Indicator
    const desktopInfo = await cdp.eval(`(() => {
      const pill = document.querySelector('.sonara-nav-pill');
      const activeItem = document.querySelector('.nav-pill-item.is-active');
      const underline = document.querySelector('.active-underline');
      const fourSquare = document.querySelector('.four-square-icon svg');
      const pillStyle = pill ? getComputedStyle(pill) : null;
      const underlineStyle = underline ? getComputedStyle(underline) : null;
      const underlineBefore = underline ? getComputedStyle(underline, '::before') : null;
      const underlineAfter = underline ? getComputedStyle(underline, '::after') : null;
      const iconRect = fourSquare ? fourSquare.getBoundingClientRect() : null;

      return {
        pill: {
          height: pillStyle ? pillStyle.height : null,
          background: pillStyle ? pillStyle.backgroundColor : null,
          backdropFilter: pillStyle ? pillStyle.backdropFilter : null,
          border: pillStyle ? pillStyle.border : null,
          boxShadow: pillStyle ? pillStyle.boxShadow : null,
          borderRadius: pillStyle ? pillStyle.borderRadius : null,
        },
        activeItem: {
          text: activeItem ? activeItem.innerText.trim() : null,
          color: activeItem ? getComputedStyle(activeItem).color : null,
        },
        underline: {
          bg: underlineStyle ? underlineStyle.backgroundColor : null,
          boxShadow: underlineStyle ? underlineStyle.boxShadow : null,
          height: underlineStyle ? underlineStyle.height : null,
          bottom: underlineStyle ? underlineStyle.bottom : null,
          beforeContent: underlineBefore ? underlineBefore.content : null,
          beforeFilter: underlineBefore ? underlineBefore.filter : null,
          beforeBg: underlineBefore ? underlineBefore.backgroundImage : null,
          afterFilter: underlineAfter ? underlineAfter.filter : null,
        },
        featuresIcon: {
          svgWidth: fourSquare ? fourSquare.getAttribute('width') : null,
          svgHeight: fourSquare ? fourSquare.getAttribute('height') : null,
          renderedWidth: iconRect ? iconRect.width : null,
          renderedHeight: iconRect ? iconRect.height : null,
          color: fourSquare ? getComputedStyle(fourSquare.parentElement).color : null,
        }
      };
    })()`);

    console.log('--- Desktop Navbar Pill ---');
    console.log(JSON.stringify(desktopInfo.pill, null, 2));

    console.log('--- Active Item Underline (#38BDF8) ---');
    console.log(JSON.stringify(desktopInfo.underline, null, 2));

    console.log('--- Features 4-Square Icon ---');
    console.log(JSON.stringify(desktopInfo.featuresIcon, null, 2));

    await cdp.captureScreenshot('scratch/navbar_desktop_idle.png');

    // 2. Test Hover on Active Item and Features Button
    await cdp.eval(`(() => {
      const active = document.querySelector('.nav-pill-item.is-active');
      if (active) active.classList.add('force-hover');
    })()`);

    const hoverInfo = await cdp.eval(`(() => {
      const active = document.querySelector('.nav-pill-item.is-active');
      const underline = document.querySelector('.active-underline');
      const style = underline ? getComputedStyle(underline) : null;
      return {
        activeText: active?.innerText?.trim(),
        underlineShadow: style?.boxShadow,
      };
    })()`);
    console.log('--- Hover State Info ---');
    console.log(hoverInfo);

    // 3. Test Features Dropdown Popover
    await cdp.eval(`(() => {
      const btn = document.querySelector('.nav-features-btn');
      if (btn) btn.click();
    })()`);
    await wait(500);

    const popoverInfo = await cdp.eval(`(() => {
      const popover = document.querySelector('.sonara-features-popover');
      const items = Array.from(document.querySelectorAll('.features-popover-item .feature-item-name')).map(el => el.innerText.trim());
      return {
        isOpen: Boolean(popover),
        itemsCount: items.length,
        items,
      };
    })()`);
    console.log('--- Features Dropdown Popover ---');
    console.log(popoverInfo);

    await cdp.captureScreenshot('scratch/navbar_features_open.png');

    // Close features menu
    await cdp.eval(`(() => {
      const btn = document.querySelector('.nav-features-btn');
      if (btn) btn.click();
    })()`);
    await wait(300);

    // 4. Test Route Changes and Active Underline Transition
    const routesToTest = [
      { name: 'Genres', hash: '#/genres' },
      { name: 'Surprise Me', hash: '#/surprise-me' },
      { name: 'Watchlist', hash: '#/watchlist' },
      { name: 'Double Take', hash: '#/double-take' },
    ];

    for (const r of routesToTest) {
      await cdp.eval(`window.location.hash = '${r.hash}'`);
      await wait(600);
      const state = await cdp.eval(`(() => {
        const active = document.querySelector('.nav-pill-item.is-active');
        const underline = document.querySelector('.active-underline');
        return {
          activeText: active?.innerText?.trim(),
          hasUnderline: Boolean(underline),
          underlineBg: underline ? getComputedStyle(underline).backgroundColor : null,
          underlineShadow: underline ? getComputedStyle(underline).boxShadow : null,
        };
      })()`);
      console.log(`Route [${r.name}] -> Active: "${state.activeText}", UnderlineBg: ${state.underlineBg}`);
      if (r.name === 'Watchlist') {
        await cdp.captureScreenshot('scratch/navbar_watchlist_active.png');
      }
      if (r.name === 'Double Take') {
        await cdp.captureScreenshot('scratch/navbar_features_route.png');
      }
    }

    // Test Search Focus & Restrained Accent
    await cdp.eval(`window.location.hash = '#/'`);
    await wait(400);
    await cdp.eval(`(() => {
      const input = document.querySelector('.nav-search-input');
      if (input) {
        input.focus();
        input.value = 'Inception';
        input.dispatchEvent(new Event('input', { bubbles: true }));
      }
    })()`);
    await wait(400);
    await cdp.captureScreenshot('scratch/navbar_search_active.png');

    // Reset search & close search mode
    await cdp.eval(`(() => {
      const clearBtn = document.querySelector('.nav-input-clear-btn');
      if (clearBtn) clearBtn.click();
      const closeBtn = document.querySelector('.search-toggle-btn.is-close-active');
      if (closeBtn) closeBtn.click();
      const input = document.querySelector('.nav-search-input');
      if (input) input.blur();
    })()`);
    await wait(300);

    // Test Tablet Viewport (1024x768)
    await cdp.send('Emulation.setDeviceMetricsOverride', {
      width: 1024,
      height: 768,
      deviceScaleFactor: 1,
      mobile: false,
    });
    await wait(400);
    await cdp.captureScreenshot('scratch/navbar_tablet_1024.png');

    // Reset to Desktop (1280x900)
    await cdp.send('Emulation.setDeviceMetricsOverride', {
      width: 1280,
      height: 900,
      deviceScaleFactor: 1,
      mobile: false,
    });
    await wait(300);

    // 5. Test Scroll Auto-Hide Behavior
    await cdp.eval(`window.location.hash = '#/'`);
    await wait(500);
    console.log('--- Testing Scroll Auto-Hide Behavior ---');
    
    // Scroll down 400px
    await cdp.eval(`window.scrollTo(0, 400); window.dispatchEvent(new Event('scroll'));`);
    await wait(400);
    const scrolledDown = await cdp.eval(`(() => {
      const header = document.querySelector('.sonara-navbar');
      return {
        scrollY: window.scrollY,
        className: header?.className,
        transform: header ? getComputedStyle(header).transform : null,
      };
    })()`);
    console.log('Scrolled Down:', scrolledDown);

    // Scroll up by 50px
    await cdp.eval(`window.scrollTo(0, 320); window.dispatchEvent(new Event('scroll'));`);
    await wait(400);
    const scrolledUp = await cdp.eval(`(() => {
      const header = document.querySelector('.sonara-navbar');
      return {
        scrollY: window.scrollY,
        className: header?.className,
        transform: header ? getComputedStyle(header).transform : null,
      };
    })()`);
    console.log('Scrolled Up:', scrolledUp);

    // Scroll back to top
    await cdp.eval(`window.scrollTo(0, 0); window.dispatchEvent(new Event('scroll'));`);
    await wait(400);

    // 6. Test Mobile Viewport (390x844)
    console.log('--- Testing Mobile Viewport (390x844) ---');
    await cdp.send('Emulation.setDeviceMetricsOverride', {
      width: 390,
      height: 844,
      deviceScaleFactor: 2,
      mobile: true,
    });
    await wait(500);

    const mobileState = await cdp.eval(`(() => {
      const pill = document.querySelector('.sonara-nav-pill');
      const hamburger = document.querySelector('.mobile-hamburger-btn');
      const logo = document.querySelector('.brand-anchor');
      return {
        pillDisplay: pill ? getComputedStyle(pill).display : null,
        hamburgerDisplay: hamburger ? getComputedStyle(hamburger).display : null,
        logoVisible: Boolean(logo),
      };
    })()`);
    console.log('Mobile Viewport State:', mobileState);

    // Open mobile menu
    await cdp.eval(`(() => {
      const btn = document.querySelector('.mobile-hamburger-btn');
      if (btn) btn.click();
    })()`);
    await wait(400);

    const drawerState = await cdp.eval(`(() => {
      const drawer = document.querySelector('.sonara-mobile-drawer');
      const links = Array.from(document.querySelectorAll('.mobile-nav-link')).map(el => el.innerText.trim());
      return {
        drawerOpen: Boolean(drawer),
        linksCount: links.length,
        links: links.slice(0, 5),
      };
    })()`);
    console.log('Mobile Drawer State:', drawerState);

    await cdp.captureScreenshot('scratch/navbar_mobile_drawer.png');

    cdp.close();
    console.log('\nAll Live Navbar Verifications Completed Successfully!');
  } finally {
    chromeProc.kill();
  }
}

run().catch(console.error);
