import { spawn } from 'node:child_process';
import http from 'node:http';

const CHROME_PATH = 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe';

async function run() {
  console.log('Starting headless Chrome...');
  const tempDir = `C:\\Users\\Shyam\\.gemini\\antigravity-ide\\brain\\dccd0128-28af-464d-949b-f928fc9e9a3d\\scratch\\chrome_profile_${Date.now()}`;
  const chrome = spawn(CHROME_PATH, [
    '--headless=new',
    '--remote-debugging-port=9333',
    `--user-data-dir=${tempDir}`,
    '--disable-gpu',
    '--no-sandbox',
    'http://localhost:5173/#/category/popular'
  ]);

  // Wait 2 seconds for Chrome to start
  await new Promise((r) => setTimeout(r, 2000));

  try {
    // Get debug targets
    const targetsRes = await fetch('http://127.0.0.1:9333/json');
    const targets = await targetsRes.json();
    console.log('Targets:', targets.map(t => ({ title: t.title, url: t.url })));

    const pageTarget = targets.find(t => t.type === 'page');
    if (!pageTarget) {
      console.log('No page target found');
      chrome.kill();
      return;
    }

    console.log('Connecting to WebSocket:', pageTarget.webSocketDebuggerUrl);
    const ws = new WebSocket(pageTarget.webSocketDebuggerUrl);

    let id = 1;
    const send = (method, params = {}) => {
      const msgId = id++;
      ws.send(JSON.stringify({ id: msgId, method, params }));
      return new Promise((resolve) => {
        const handler = (evt) => {
          const data = JSON.parse(evt.data);
          if (data.id === msgId) {
            ws.removeEventListener('message', handler);
            resolve(data.result);
          }
        };
        ws.addEventListener('message', handler);
      });
    };

    await new Promise((r) => ws.addEventListener('open', r));
    console.log('Connected to Chrome DevTools Protocol!');

    // Enable console and runtime
    ws.addEventListener('message', (evt) => {
      const data = JSON.parse(evt.data);
      if (data.method === 'Runtime.consoleAPICalled') {
        console.log('[BROWSER CONSOLE]', data.params.type, data.params.args.map(a => a.value || a.description || JSON.stringify(a)).join(' '));
      }
      if (data.method === 'Runtime.exceptionThrown') {
        console.log('[BROWSER EXCEPTION]', JSON.stringify(data.params.exceptionDetails));
      }
      if (data.method === 'Network.responseReceived') {
        console.log('[BROWSER NETWORK RESPONSE]', data.params.response.status, data.params.response.url);
      }
      if (data.method === 'Network.requestWillBeSent') {
        if (data.params.request.url.includes('/api/')) {
          console.log('[BROWSER NETWORK REQUEST]', data.params.request.method, data.params.request.url);
        }
      }
      if (data.method === 'Network.loadingFailed') {
        console.log('[BROWSER NETWORK FAILED]', data.params.errorText, data.params.canceled);
      }
    });

    await send('Runtime.enable');
    await send('Network.enable');

    console.log('Navigating to http://localhost:5173/');
    await send('Page.navigate', { url: 'http://localhost:5173/' });

    // Wait 8 seconds for homepage catalog to fully resolve
    console.log('Waiting for homepage catalog to load...');
    await new Promise((r) => setTimeout(r, 8000));

    const evalHome = await send('Runtime.evaluate', {
      expression: `(() => {
        return {
          skeletonCount: document.querySelectorAll('.skeleton').length,
          movieCardCount: document.querySelectorAll('.movie-card, .card-item-slot').length,
          viewAllBtnCount: document.querySelectorAll('.view-all-btn').length,
          heroTitle: document.querySelector('.hero-title')?.innerText
        };
      })()`,
      returnByValue: true
    });
    console.log('HOMEPAGE EVAL RESULT:', JSON.stringify(evalHome.result?.value, null, 2));

    // Find and click "View All" on Popular Movies
    console.log('\n--- Clicking View All on Popular Movies ---');
    const clickRes = await send('Runtime.evaluate', {
      expression: `(() => {
        const viewAllBtns = Array.from(document.querySelectorAll('.view-all-btn'));
        const popBtn = viewAllBtns.find(b => b.getAttribute('aria-label')?.includes('Popular'));
        if (popBtn) {
          popBtn.click();
          return 'Clicked Popular View All';
        }
        return 'Popular View All button not found, total btns: ' + viewAllBtns.length;
      })()`,
      returnByValue: true
    });
    console.log('Click result:', clickRes.result?.value);

    // Wait 4 seconds and evaluate category view
    await new Promise((r) => setTimeout(r, 4000));

    const evalCategory = await send('Runtime.evaluate', {
      expression: `(() => {
        return {
          url: window.location.href,
          skeletonCount: document.querySelectorAll('.category-skeleton, .skeleton').length,
          movieCardCount: document.querySelectorAll('.movie-card').length,
          h1: document.querySelector('.category-view-title')?.innerText,
          error: document.querySelector('.error-state')?.innerText
        };
      })()`,
      returnByValue: true
    });
    console.log('CATEGORY EVAL RESULT:', JSON.stringify(evalCategory.result?.value, null, 2));

    // Now click Back to Home
    console.log('\n--- Clicking Back to Home ---');
    await send('Runtime.evaluate', {
      expression: `document.querySelector('.back-breadcrumb-btn')?.click();`
    });
    await new Promise((r) => setTimeout(r, 2000));

    // Click Browse by Genre button
    console.log('\n--- Clicking Browse by Genre ---');
    const genreClickRes = await send('Runtime.evaluate', {
      expression: `(() => {
        const btn = Array.from(document.querySelectorAll('button')).find(b => b.innerText.includes('Browse by Genre'));
        if (btn) {
          btn.click();
          return 'Clicked Browse by Genre';
        }
        return 'Browse by Genre button not found';
      })()`,
      returnByValue: true
    });
    console.log('Genre click result:', genreClickRes.result?.value);

    await new Promise((r) => setTimeout(r, 4000));

    const evalGenres = await send('Runtime.evaluate', {
      expression: `(() => {
        return {
          url: window.location.href,
          skeletonCount: document.querySelectorAll('.genre-skeleton, .skeleton').length,
          movieCardCount: document.querySelectorAll('.movie-card').length,
          h1: document.querySelector('.genre-view-title')?.innerText,
          error: document.querySelector('.error-state')?.innerText
        };
      })()`,
      returnByValue: true
    });
    console.log('GENRES EVAL RESULT:', JSON.stringify(evalGenres.result?.value, null, 2));

    ws.close();
  } catch (e) {
    console.error('Test error:', e);
  } finally {
    chrome.kill();
  }
}

run();
