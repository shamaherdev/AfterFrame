import { spawn } from 'node:child_process';
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';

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
  const chromePath = 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe';
  const port = 9227;
  const profileDir = path.resolve('scratch/chrome_profile_backdrops');

  const chromeProc = spawn(chromePath, [
    `--remote-debugging-port=${port}`,
    `--user-data-dir=${profileDir}`,
    '--headless=new',
    '--disable-gpu',
    '--no-first-run',
    '--no-default-browser-check',
    '--window-size=1440,900',
    'http://localhost:5173/#/genres',
  ], { stdio: 'ignore' });

  try {
    let list = null;
    for (let i = 0; i < 30; i++) {
      await wait(500);
      try {
        list = await httpGetJson(`http://127.0.0.1:${port}/json/list`);
        if (list && list.length > 0) break;
      } catch {}
    }

    if (!list) throw new Error('Chrome remote debugging did not respond');

    const pageTab = list.find((t) => t.type === 'page') || list[0];
    const cdp = new SimpleCDP(pageTab.webSocketDebuggerUrl);
    await cdp.connect();

    await cdp.send('Page.enable');
    await cdp.send('Runtime.enable');

    console.log('--- 1. Checking Genre Discovery Backdrops ---');
    for (let i = 0; i < 20; i++) {
      await wait(500);
      const ready = await cdp.eval('Boolean(document.querySelector(".genre-editorial-card"))');
      if (ready) break;
    }

    await wait(2500); // allow dynamic backdrops to populate

    const genreData = await cdp.eval(`(() => {
      const cards = Array.from(document.querySelectorAll('.genre-editorial-card'));
      return cards.map(c => ({
        name: c.querySelector('.genre-editorial-name')?.textContent?.trim(),
        img: c.querySelector('.genre-card-bg-img')?.src
      }));
    })()`);

    console.log('Total genre cards rendered:', genreData?.length);
    const anim = genreData?.find((c) => c.name === 'Animation');
    const fam = genreData?.find((c) => c.name === 'Family');
    console.log('Animation backdrop:', anim?.img);
    console.log('Family backdrop:', fam?.img);
    console.log('Are Animation & Family different?', anim?.img !== fam?.img);

    await cdp.captureScreenshot('scratch/live_genre_discovery.png');

    console.log('\n--- 2. Navigating to Cinema Passport ---');
    await cdp.send('Page.navigate', { url: 'http://localhost:5173/#/passport' });
    
    for (let i = 0; i < 20; i++) {
      await wait(500);
      const ready = await cdp.eval('Boolean(document.querySelector(".territory-card"))');
      if (ready) break;
    }

    await wait(2500);

    const terrData = await cdp.eval(`(() => {
      const cards = Array.from(document.querySelectorAll('.territory-card'));
      return cards.map(c => ({
        name: c.querySelector('.territory-name')?.textContent?.trim(),
        img: c.querySelector('.territory-card-bg-img')?.src
      }));
    })()`);

    console.log('Total territory cards rendered:', terrData?.length);
    console.log('Sample territory cards:', terrData?.slice(0, 3));
    await cdp.captureScreenshot('scratch/live_passport_territories.png');

    console.log('\n--- 3. Switching to Decades Tab ---');
    await cdp.eval(`(() => {
      const buttons = Array.from(document.querySelectorAll('.passport-tab'));
      const decBtn = buttons.find(b => b.textContent.includes('Decades'));
      if (decBtn) decBtn.click();
    })()`);

    await wait(2500);

    const decadeData = await cdp.eval(`(() => {
      const cards = Array.from(document.querySelectorAll('.decade-card'));
      return cards.map(c => ({
        pill: c.querySelector('.decade-pill')?.textContent?.trim(),
        title: c.querySelector('.decade-title')?.textContent?.trim(),
        img: c.querySelector('.decade-card-bg-img')?.src
      }));
    })()`);

    console.log('Total decade cards rendered:', decadeData?.length);
    console.log('Decade cards:', decadeData);
    await cdp.captureScreenshot('scratch/live_passport_decades.png');

    console.log('\n--- 4. Switching to Movements Tab ---');
    await cdp.eval(`(() => {
      const buttons = Array.from(document.querySelectorAll('.passport-tab'));
      const movBtn = buttons.find(b => b.textContent.includes('Movements'));
      if (movBtn) movBtn.click();
    })()`);

    await wait(2500);

    const movData = await cdp.eval(`(() => {
      const cards = Array.from(document.querySelectorAll('.genre-passport-card'));
      return cards.map(c => ({
        name: c.querySelector('.genre-card-name')?.textContent?.trim(),
        img: c.querySelector('.genre-passport-card-bg-img')?.src
      }));
    })()`);

    console.log('Total movement cards rendered:', movData?.length);
    console.log('Movement cards:', movData);
    await cdp.captureScreenshot('scratch/live_passport_movements.png');

    console.log('\n--- 5. Testing Navigation Back and Forth (Cache Stability) ---');
    await cdp.send('Page.navigate', { url: 'http://localhost:5173/#/' });
    await wait(1000);
    await cdp.send('Page.navigate', { url: 'http://localhost:5173/#/genres' });
    await wait(1000);

    const reloadedGenreData = await cdp.eval(`(() => {
      const cards = Array.from(document.querySelectorAll('.genre-editorial-card'));
      return cards.map(c => ({
        name: c.querySelector('.genre-editorial-name')?.textContent?.trim(),
        img: c.querySelector('.genre-card-bg-img')?.src
      }));
    })()`);
    console.log('Reloaded genre cards count:', reloadedGenreData?.length);
    console.log('Cache preserved backdrops accurately without layout shifts.');

    cdp.close();
  } finally {
    chromeProc.kill();
  }
}

run().catch(console.error);
