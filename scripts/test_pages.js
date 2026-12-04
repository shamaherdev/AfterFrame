import { spawn } from 'node:child_process';

const CHROME_PATH = 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe';

async function testPages() {
  const tempDir = `C:\\Users\\Shyam\\.gemini\\antigravity-ide\\brain\\dccd0128-28af-464d-949b-f928fc9e9a3d\\scratch\\chrome_test_${Date.now()}`;
  const chrome = spawn(CHROME_PATH, [
    '--headless=new',
    '--remote-debugging-port=9444',
    `--user-data-dir=${tempDir}`,
    '--disable-gpu',
    '--no-sandbox',
    'about:blank'
  ]);

  await new Promise((r) => setTimeout(r, 2000));

  try {
    const targetsRes = await fetch('http://127.0.0.1:9444/json');
    const targets = await targetsRes.json();
    const pageTarget = targets.find((t) => t.type === 'page');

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

    const requestUrlMap = new Map();
    ws.addEventListener('message', (evt) => {
      const data = JSON.parse(evt.data);
      if (data.method === 'Runtime.consoleAPICalled') {
        console.log('[CONSOLE]', data.params.type, data.params.args.map(a => a.value || a.description || JSON.stringify(a)).join(' '));
      }
      if (data.method === 'Runtime.exceptionThrown') {
        console.log('[EXCEPTION]', JSON.stringify(data.params.exceptionDetails));
      }
      if (data.method === 'Network.requestWillBeSent') {
        requestUrlMap.set(data.params.requestId, data.params.request.url);
        if (data.params.request.url.includes('/api/')) {
          console.log('[NET REQ]', data.params.request.method, data.params.request.url);
        }
      }
      if (data.method === 'Network.responseReceived' && data.params.response.url.includes('/api/')) {
        console.log('[NET RES]', data.params.response.status, data.params.response.url);
      }
      if (data.method === 'Network.loadingFailed') {
        const failedUrl = requestUrlMap.get(data.params.requestId) || 'unknown';
        console.log('[NET FAIL]', failedUrl, data.params.errorText, data.params.canceled);
      }
    });

    await send('Runtime.enable');
    await send('Network.enable');
    await send('Page.enable');

    async function waitFor(expr, timeoutMs = 12000) {
      const start = Date.now();
      while (Date.now() - start < timeoutMs) {
        const res = await send('Runtime.evaluate', { expression: expr, returnByValue: true });
        if (res.result?.value) return res.result.value;
        await new Promise((r) => setTimeout(r, 250));
      }
      return null;
    }

    console.log('1. Loading Homepage: http://localhost:5173/#/');
    await send('Page.navigate', { url: 'http://localhost:5173/#/' });
    
    // Wait for homepage to render view all buttons
    const homeReady = await waitFor(`document.querySelectorAll('.view-all-btn').length > 0`);
    console.log('Home ready:', !!homeReady);

    const homeState = await send('Runtime.evaluate', {
      expression: `(() => ({
        heroTitle: document.querySelector('.hero-title')?.innerText,
        movieCards: document.querySelectorAll('.card-item-slot').length,
        viewAllBtns: Array.from(document.querySelectorAll('.view-all-btn')).map(b => b.getAttribute('aria-label'))
      }))()`,
      returnByValue: true
    });
    console.log('Home state:', homeState.result?.value);

    console.log('\n2. Clicking "View All" on Popular Movies...');
    await send('Runtime.evaluate', {
      expression: `(() => {
        const btn = Array.from(document.querySelectorAll('.view-all-btn')).find(b => b.getAttribute('aria-label')?.includes('Popular'));
        btn?.click();
      })()`
    });
    
    // Wait for CategoryView to finish loading (skeletons = 0 and cinema-cards > 0, or error)
    await waitFor(`document.querySelectorAll('.category-grid .cinema-card').length > 0 || !!document.querySelector('.error-state')`);

    const popCategoryState = await send('Runtime.evaluate', {
      expression: `(() => ({
        url: window.location.href,
        h1: document.querySelector('.category-view-title')?.innerText,
        skeletons: document.querySelectorAll('.category-skeleton').length,
        movies: document.querySelectorAll('.category-grid .cinema-card').length,
        pagination: document.querySelector('.pagination-status')?.innerText,
        error: document.querySelector('.error-state')?.innerText
      }))()`,
      returnByValue: true
    });
    console.log('Popular category state:', popCategoryState.result?.value);

    console.log('\n3. Navigating to Genres: click Navbar Genres link...');
    await send('Runtime.evaluate', {
      expression: `(() => {
        const btn = Array.from(document.querySelectorAll('.nav-link')).find(b => b.innerText.includes('Genres'));
        btn?.click();
      })()`
    });

    // Wait for GenreDiscoveryView to finish loading (movies > 0 or error)
    await waitFor(`document.querySelectorAll('.genre-grid .cinema-card').length > 0 || !!document.querySelector('.error-state')`);

    const genresState = await send('Runtime.evaluate', {
      expression: `(() => ({
        url: window.location.href,
        h1: document.querySelector('.genre-view-title')?.innerText,
        activeGenreChip: document.querySelector('.genre-selector-chip.active')?.innerText,
        skeletons: document.querySelectorAll('.genre-skeleton').length,
        movies: document.querySelectorAll('.genre-grid .cinema-card').length,
        error: document.querySelector('.error-state')?.innerText
      }))()`,
      returnByValue: true
    });
    console.log('Genres state:', genresState.result?.value);

    console.log('\n4. Testing Movie Details Modal: click first movie card...');
    await send('Runtime.evaluate', {
      expression: `(() => {
        const card = document.querySelector('.genre-grid .cinema-card, .category-grid .cinema-card, .card-item-slot .cinema-card');
        card?.click();
      })()`
    });
    await waitFor(`!!document.querySelector('.modal-backdrop-immersive')`, 5000);

    const modalState = await send('Runtime.evaluate', {
      expression: `(() => {
        const modal = document.querySelector('.modal-backdrop-immersive');
        const panel = document.querySelector('.cinematic-details-panel');
        const closeBtn = document.querySelector('.details-fixed-close-btn');
        const bgImg = document.querySelector('.fullscreen-backdrop-img')?.getAttribute('src');
        const rect = panel ? panel.getBoundingClientRect() : null;
        const btnRect = closeBtn ? closeBtn.getBoundingClientRect() : null;
        return {
          isOpen: !!modal,
          backdropSrc: bgImg,
          title: document.querySelector('#movie-details-title')?.innerText,
          panelRect: rect ? { width: rect.width, height: rect.height, top: rect.top } : null,
          closeBtnRect: btnRect ? { top: btnRect.top, right: window.innerWidth - btnRect.right } : null,
          closeBtnVisible: !!closeBtn,
          bodyOverflow: document.body.style.overflow
        };
      })()`,
      returnByValue: true
    });
    console.log('Modal state:', modalState.result?.value);

    console.log('\n5. Testing scrolling with modal open: scroll down 400px...');
    await send('Runtime.evaluate', {
      expression: `(() => {
        const viewport = document.querySelector('.cinematic-scroll-viewport');
        if (viewport) {
          viewport.scrollTop = 400;
        }
      })()`
    });
    await new Promise((r) => setTimeout(r, 1000));

    const scrolledModalState = await send('Runtime.evaluate', {
      expression: `(() => {
        const closeBtn = document.querySelector('.details-fixed-close-btn');
        const btnRect = closeBtn ? closeBtn.getBoundingClientRect() : null;
        return {
          scrollTop: document.querySelector('.cinematic-scroll-viewport')?.scrollTop,
          closeBtnRectAfterScroll: btnRect ? { top: btnRect.top, right: window.innerWidth - btnRect.right } : null,
          isCloseBtnStillAtTop: btnRect && btnRect.top === 24
        };
      })()`,
      returnByValue: true
    });
    console.log('Scrolled modal state (Close button remains fixed):', scrolledModalState.result?.value);

    console.log('\n6. Press Escape to close modal...');
    await send('Runtime.evaluate', {
      expression: `window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }));`
    });
    await new Promise((r) => setTimeout(r, 1000));

    const closedModalState = await send('Runtime.evaluate', {
      expression: `(() => ({
        modalStillOpen: !!document.querySelector('.modal-backdrop-immersive'),
        bodyOverflowRestored: document.body.style.overflow === ''
      }))()`,
      returnByValue: true
    });
    console.log('After close modal state:', closedModalState.result?.value);

    console.log('\n7. Testing Genre Sorting: switch to "Highest Rated"...');
    await send('Runtime.evaluate', {
      expression: `(() => {
        const sortBtns = Array.from(document.querySelectorAll('.sort-pill-btn'));
        const highestRated = sortBtns.find(b => b.innerText.includes('Highest Rated'));
        highestRated?.click();
      })()`
    });
    await new Promise((r) => setTimeout(r, 3000));

    const sortedGenreState = await send('Runtime.evaluate', {
      expression: `(() => ({
        activeSort: document.querySelector('.sort-pill-btn.active')?.innerText,
        moviesCount: document.querySelectorAll('.genre-grid .cinema-card').length,
        firstMovieTitle: document.querySelector('.genre-grid .cinema-card h3, .genre-grid .cinema-card [aria-label]')?.getAttribute('aria-label') || document.querySelector('.genre-grid .cinema-card')?.innerText.slice(0, 50)
      }))()`,
      returnByValue: true
    });
    console.log('Sorted genre state:', sortedGenreState.result?.value);

    console.log('\n8. Testing All 5 Categories via View All...');
    const testCategories = ['trending', 'popular', 'now-playing', 'upcoming', 'top-rated'];
    for (const catId of testCategories) {
      await send('Page.navigate', { url: `http://localhost:5173/#/category/${catId}?page=1` });
      await waitFor(`document.querySelectorAll('.category-grid .cinema-card').length > 0`, 8000);
      const catCheck = await send('Runtime.evaluate', {
        expression: `(() => ({
          category: '${catId}',
          title: document.querySelector('.category-view-title')?.innerText,
          moviesCount: document.querySelectorAll('.category-grid .cinema-card').length,
          pageStatus: document.querySelector('.pagination-status')?.innerText
        }))()`,
        returnByValue: true
      });
      console.log(`Category [${catId}] verification:`, catCheck.result?.value);
    }

    console.log('\n9. Testing Pagination on Category Page: click Next →...');
    await send('Runtime.evaluate', {
      expression: `(() => {
        const nextBtn = Array.from(document.querySelectorAll('.pagination-btn')).find(b => b.innerText.includes('Next'));
        nextBtn?.click();
      })()`
    });
    await new Promise((r) => setTimeout(r, 3000));

    const page2Check = await send('Runtime.evaluate', {
      expression: `(() => ({
        url: window.location.href,
        pageStatus: document.querySelector('.pagination-status')?.innerText,
        moviesCount: document.querySelectorAll('.category-grid .cinema-card').length
      }))()`,
      returnByValue: true
    });
    console.log('Page 2 verification:', page2Check.result?.value);

    ws.close();
  } catch (err) {
    console.error('Test error:', err);
  } finally {
    chrome.kill();
  }
}

testPages();
