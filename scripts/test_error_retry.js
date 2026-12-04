import { spawn } from 'node:child_process';

const CHROME_PATH = 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe';

async function testErrorAndRetry() {
  const tempDir = `C:\\Users\\Shyam\\.gemini\\antigravity-ide\\brain\\dccd0128-28af-464d-949b-f928fc9e9a3d\\scratch\\chrome_err_${Date.now()}`;
  const chrome = spawn(CHROME_PATH, [
    '--headless=new',
    '--remote-debugging-port=9777',
    `--user-data-dir=${tempDir}`,
    '--disable-gpu',
    '--no-sandbox',
    'about:blank'
  ]);
  await new Promise(r => setTimeout(r, 2000));
  const targetsRes = await fetch('http://127.0.0.1:9777/json');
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
  await send('Network.enable');

  console.log('1. Enabling offline mode to simulate failed request...');
  await send('Network.emulateNetworkConditions', {
    offline: true,
    latency: 0,
    downloadThroughput: 0,
    uploadThroughput: 0
  });

  console.log('2. Navigating to #/category/upcoming?page=1 while offline...');
  await send('Page.navigate', { url: 'http://localhost:5173/#/category/upcoming?page=1' });
  await new Promise(r => setTimeout(r, 2000));

  // Verify that an error state is displayed and skeletons are NOT stuck indefinitely
  let errorFound = false;
  for (let i = 0; i < 20; i++) {
    const res = await send('Runtime.evaluate', {
      expression: `(() => ({
        hasError: !!document.querySelector('.error-state-card'),
        skeletons: document.querySelectorAll('.category-skeleton').length,
        retryBtn: !!document.querySelector('.error-retry-btn')
      }))()`,
      returnByValue: true
    });
    if (res.result?.value?.hasError) {
      errorFound = true;
      console.log('Error state successfully shown (no endless skeletons):', res.result.value);
      break;
    }
    await new Promise(r => setTimeout(r, 250));
  }

  console.log('3. Restoring online network...');
  await send('Network.emulateNetworkConditions', {
    offline: false,
    latency: 0,
    downloadThroughput: 10000000,
    uploadThroughput: 10000000
  });

  console.log('4. Clicking "Retry Connection" button...');
  await send('Runtime.evaluate', {
    expression: `document.querySelector('.error-retry-btn')?.click()`
  });

  // Verify that retry succeeds and movies render
  let recovered = false;
  for (let i = 0; i < 30; i++) {
    const res = await send('Runtime.evaluate', {
      expression: `(() => ({
        moviesCount: document.querySelectorAll('.category-grid .cinema-card').length,
        hasError: !!document.querySelector('.error-state-card'),
        skeletons: document.querySelectorAll('.category-skeleton').length
      }))()`,
      returnByValue: true
    });
    if (res.result?.value?.moviesCount > 0) {
      recovered = true;
      console.log('Retry succeeded! Rendered movies:', res.result.value);
      break;
    }
    await new Promise(r => setTimeout(r, 300));
  }

  console.log('Recovery verified:', recovered);
  ws.close();
  chrome.kill();
}

testErrorAndRetry();
