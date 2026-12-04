import { spawn } from 'node:child_process';
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';

const CHROME_PATH = 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe';
const PORT = 9224;
const PROFILE_DIR = path.resolve('scratch/chrome_profile_test');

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
    'http://localhost:5173/#/double-take',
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

    console.log('Connected to CDP, waiting for page and cards...');

    for (let i = 0; i < 30; i++) {
      await wait(500);
      const ready = await cdp.eval('Boolean(document.querySelector(".df-film-card"))');
      if (ready) {
        console.log(`Cards found after ${(i + 1) * 500}ms`);
        break;
      }
    }

    await wait(1000);

    const widths = [1440, 1360, 1280, 1150, 1080, 1024, 800, 500, 375];
    for (const w of widths) {
      await cdp.send('Emulation.setDeviceMetricsOverride', {
        width: w,
        height: 900,
        deviceScaleFactor: 1,
        mobile: w < 768
      });
      await wait(400);

      const info = await cdp.eval(`(() => {
        const card = document.querySelector('.df-film-card');
        const inner = document.querySelector('.df-card-inner');
        const poster = document.querySelector('.df-poster-frame');
        const details = document.querySelector('.df-details-column');
        const actions = document.querySelector('.df-actions-row');
        const btn = document.querySelector('.df-btn-inspect');
        const trailer = document.querySelector('.df-btn-trailer');
        const bookmark = document.querySelector('.df-btn-bookmark');
        const getBox = el => el ? el.getBoundingClientRect().toJSON() : null;
        return {
          w: window.innerWidth,
          card: getBox(card),
          inner: getBox(inner),
          poster: getBox(poster),
          details: getBox(details),
          actions: getBox(actions),
          btn: getBox(btn),
          trailer: getBox(trailer),
          bookmark: getBox(bookmark),
          actionsWrap: actions ? getComputedStyle(actions).flexWrap : null
        };
      })()`);

      console.log(`\n--- Viewport ${w}px ---`);
      console.log('actionsWrap:', info.actionsWrap);
      console.log('card width:', info.card?.width, 'details width:', info.details?.width);
      console.log('btn x:', info.btn?.x, 'width:', info.btn?.width, 'left vs card.left:', info.btn?.left - info.card?.left);
      console.log('btn right vs card.right:', info.card?.right - info.btn?.right);
      console.log('actions width vs sum of children:', info.actions?.width, 'btn:', info.btn?.width, 'trailer:', info.trailer?.width, 'bm:', info.bookmark?.width);

      if ([1440, 1150, 1024, 500].includes(w)) {
        await cdp.eval(`document.querySelector('.df-cards-grid')?.scrollIntoView({ block: 'center' })`);
        await wait(300);
        await cdp.captureScreenshot(`scratch/cards_${w}.png`);
      }
    }

    cdp.close();
  } finally {
    chromeProc.kill();
  }
}

run().catch(console.error);
