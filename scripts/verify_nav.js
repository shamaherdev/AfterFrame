import { spawn } from 'node:child_process';
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';

const CHROME_PATH = 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe';
const PORT = 9225;
const PROFILE_DIR = path.resolve('scratch/chrome_profile_nav');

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

async function verifyNav() {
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

    console.log('Connected to CDP for navbar verification...');
    await wait(2000);

    const routes = [
      { name: 'Home', hash: '#/' },
      { name: 'Genres', hash: '#/genres' },
      { name: 'Surprise Me', hash: '#/surprise-me' },
      { name: 'Watchlist', hash: '#/watchlist' },
      { name: 'Features - Double Take', hash: '#/double-take' },
      { name: 'Features - Passport', hash: '#/passport' },
    ];

    for (const r of routes) {
      await cdp.eval(`window.location.hash = '${r.hash}'`);
      await wait(800);

      const navState = await cdp.eval(`(() => {
        const activeItem = document.querySelector('.nav-pill-item.is-active');
        const underline = document.querySelector('.active-underline');
        return {
          activeText: activeItem ? activeItem.innerText.trim() : null,
          hasUnderline: Boolean(underline),
          underlineBox: underline ? underline.getBoundingClientRect().toJSON() : null,
          underlineBg: underline ? getComputedStyle(underline).backgroundColor : null,
          underlineShadow: underline ? getComputedStyle(underline).boxShadow : null,
          underlineHeight: underline ? getComputedStyle(underline).height : null,
        };
      })()`);

      console.log(`\nRoute [${r.name}] (${r.hash}):`);
      console.log('Active nav item:', navState.activeText);
      console.log('Underline bgColor:', navState.underlineBg);
      console.log('Underline boxShadow:', navState.underlineShadow);
      console.log('Underline height:', navState.underlineHeight);
      console.log('Underline box:', navState.underlineBox);

      if (r.name === 'Home' || r.name === 'Features - Double Take') {
        const slug = r.name.toLowerCase().replace(/[^a-z0-9]/g, '_');
        await cdp.captureScreenshot(`scratch/nav_${slug}.png`);
      }
    }

    // Test back navigation
    console.log('\n--- Testing Browser Back Navigation ---');
    await cdp.eval(`window.history.back()`);
    await wait(800);
    const backState = await cdp.eval(`(() => {
      const activeItem = document.querySelector('.nav-pill-item.is-active');
      return {
        hash: window.location.hash,
        activeText: activeItem ? activeItem.innerText.trim() : null
      };
    })()`);
    console.log('After back():', backState);

    // Test forward navigation
    console.log('\n--- Testing Browser Forward Navigation ---');
    await cdp.eval(`window.history.forward()`);
    await wait(800);
    const fwdState = await cdp.eval(`(() => {
      const activeItem = document.querySelector('.nav-pill-item.is-active');
      return {
        hash: window.location.hash,
        activeText: activeItem ? activeItem.innerText.trim() : null
      };
    })()`);
    console.log('After forward():', fwdState);

    cdp.close();
  } finally {
    chromeProc.kill();
  }
}

verifyNav().catch(console.error);
