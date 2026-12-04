import { spawn } from 'node:child_process';

const CHROME_PATH = 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe';

async function testPaginationAndSort() {
  const tempDir = `C:\\Users\\Shyam\\.gemini\\antigravity-ide\\brain\\dccd0128-28af-464d-949b-f928fc9e9a3d\\scratch\\chrome_test_p_${Date.now()}`;
  const chrome = spawn(CHROME_PATH, [
    '--headless=new',
    '--remote-debugging-port=9666',
    `--user-data-dir=${tempDir}`,
    '--disable-gpu',
    '--no-sandbox',
    'about:blank'
  ]);
  await new Promise(r => setTimeout(r, 2000));
  const targetsRes = await fetch('http://127.0.0.1:9666/json');
  const targets = await targetsRes.json();
  const page = targets.find(t => t.type === 'page');
  const ws = new WebSocket(page.webSocketDebuggerUrl);
  let id = 1;
  const send = (method, params = {}) => {
    const msgId = id++;
    ws.send(JSON.stringify({ id: msgId, method, params }));
    return new Promise(resolve => {
      const handler = evt => {
        const d = JSON.parse(evt.data);
        if (d.id === msgId) {
          ws.removeEventListener('message', handler);
          resolve(d.result);
        }
      };
      ws.addEventListener('message', handler);
    });
  };
  await new Promise(r => ws.addEventListener('open', r));
  await send('Page.enable');
  await send('Runtime.enable');

  console.log('1. Navigating to #/category/popular?page=1');
  await send('Page.navigate', { url: 'http://localhost:5173/#/category/popular?page=1' });
  
  // Wait for movies and pagination to appear
  let loaded = false;
  for (let i = 0; i < 40; i++) {
    const res = await send('Runtime.evaluate', { expression: `!!document.querySelector('[aria-label=\"Next Page\"]')`, returnByValue: true });
    if (res.result?.value) { loaded = true; break; }
    await new Promise(r => setTimeout(r, 300));
  }
  console.log('Page 1 Next button ready:', loaded);

  const p1State = await send('Runtime.evaluate', {
    expression: `(() => ({
      url: window.location.href,
      pageText: document.querySelector('.pagination-status')?.innerText,
      movieCount: document.querySelectorAll('.category-grid .cinema-card').length,
      firstMovie: document.querySelector('.category-grid .cinema-card h3')?.innerText || document.querySelector('.category-grid .cinema-card')?.innerText.slice(0, 40)
    }))()`,
    returnByValue: true
  });
  console.log('Page 1 state:', p1State.result?.value);

  // Click Next
  const clickNext = await send('Runtime.evaluate', {
    expression: `(() => {
      const btn = document.querySelector('[aria-label=\"Next Page\"]');
      if (btn && !btn.disabled) {
        btn.click();
        return 'Clicked Next';
      }
      return 'Btn disabled: ' + (btn ? btn.disabled : 'not found');
    })()`,
    returnByValue: true
  });
  console.log('Click next result:', clickNext.result?.value);

  // Wait for page 2 to reflect in URL and DOM
  for (let i = 0; i < 40; i++) {
    const res = await send('Runtime.evaluate', { expression: `window.location.href.includes('page=2') && document.querySelector('.pagination-current-page')?.innerText === '2'`, returnByValue: true });
    if (res.result?.value) break;
    await new Promise(r => setTimeout(r, 300));
  }

  // Wait for page 2 movies
  for (let i = 0; i < 40; i++) {
    const res = await send('Runtime.evaluate', { expression: `document.querySelectorAll('.category-grid .cinema-card').length > 0`, returnByValue: true });
    if (res.result?.value) break;
    await new Promise(r => setTimeout(r, 300));
  }

  const p2State = await send('Runtime.evaluate', {
    expression: `(() => ({
      url: window.location.href,
      pageText: document.querySelector('.pagination-status')?.innerText,
      movieCount: document.querySelectorAll('.category-grid .cinema-card').length,
      firstMovie: document.querySelector('.category-grid .cinema-card h3')?.innerText || document.querySelector('.category-grid .cinema-card')?.innerText.slice(0, 40)
    }))()`,
    returnByValue: true
  });
  console.log('Page 2 state:', p2State.result?.value);

  console.log('\n2. Testing Genre Sorting: Navigate to #/genres?id=28&sort=popularity.desc&page=1');
  await send('Page.navigate', { url: 'http://localhost:5173/#/genres?id=28&sort=popularity.desc&page=1' });
  for (let i = 0; i < 30; i++) {
    const res = await send('Runtime.evaluate', { expression: `document.querySelectorAll('.genre-grid .cinema-card').length`, returnByValue: true });
    if (res.result?.value > 0) break;
    await new Promise(r => setTimeout(r, 250));
  }

  const g1 = await send('Runtime.evaluate', {
    expression: `(() => ({
      activeSort: document.querySelector('.sort-pill-btn.active')?.innerText,
      movieCount: document.querySelectorAll('.genre-grid .cinema-card').length,
      firstMovie: document.querySelector('.genre-grid .cinema-card h3')?.innerText || document.querySelector('.genre-grid .cinema-card')?.innerText.slice(0, 40)
    }))()`,
    returnByValue: true
  });
  console.log('Genre popular state:', g1.result?.value);

  // Click Highest Rated
  console.log('Clicking "Highest Rated" sort...');
  const clickSort = await send('Runtime.evaluate', {
    expression: `(() => {
      const btn = Array.from(document.querySelectorAll('.sort-pill-btn')).find(b => b.innerText.includes('Highest Rated'));
      if (btn) {
        btn.click();
        return 'Clicked Highest Rated';
      }
      return 'Sort btn not found';
    })()`,
    returnByValue: true
  });
  console.log('Click sort result:', clickSort.result?.value);

  // Wait for sort update
  for (let i = 0; i < 30; i++) {
    const res = await send('Runtime.evaluate', { expression: `window.location.href.includes('vote_average')`, returnByValue: true });
    if (res.result?.value) break;
    await new Promise(r => setTimeout(r, 250));
  }
  await new Promise(r => setTimeout(r, 1500));

  const g2 = await send('Runtime.evaluate', {
    expression: `(() => ({
      url: window.location.href,
      activeSort: document.querySelector('.sort-pill-btn.active')?.innerText,
      movieCount: document.querySelectorAll('.genre-grid .cinema-card').length,
      firstMovie: document.querySelector('.genre-grid .cinema-card h3')?.innerText || document.querySelector('.genre-grid .cinema-card')?.innerText.slice(0, 40)
    }))()`,
    returnByValue: true
  });
  console.log('Genre highest rated state:', g2.result?.value);

  ws.close();
  chrome.kill();
}

testPaginationAndSort();
