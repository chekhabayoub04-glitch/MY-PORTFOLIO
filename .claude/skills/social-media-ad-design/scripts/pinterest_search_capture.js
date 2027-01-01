// Pinterest SEARCH capture. Run on a signed-in search page via the browser's javascript tool.
// (Boards: pinterest_board_capture.js. Signed out: pinterest_capture.js.)
//
//   1. py capture_server.py --out research/captures --port 8765      (once)
//   2. localStorage.__srch = `<this file>`                            (once per site, so it isn't resent)
//   3. open https://in.pinterest.com/search/pins/?q=<query>           (use the host Pinterest redirects you to;
//      a www -> country redirect in the middle of a browser batch stops the batch)
//   4. eval(localStorage.__srch);1     in a call of its own: the page blocks eval in a call that also uses await. Then wait ~20 s (40 s in a background tab; leaving early loses the capture): the tab lands on 127.0.0.1/recv showing "saved"
//   5. py pinterest_ingest.py "research/captures/pinsearch-*.json" --out research/pins.jsonl
//   6. localStorage.removeItem('__srch') when finished
// At most 3 searches per browser batch (1 in a background tab); longer batches time out on the tool side (the capture itself still finishes).
// Scrolls and reads what the page shows, nothing else. window.__MAX (default 72) caps the pins per search.
(async () => {
  const PORT = window.__PORT || 8765, MAX = window.__MAX || 72;
  const sleep = ms => new Promise(r => setTimeout(r, ms));
  const items = new Map();
  const grab = () => {
    for (const c of document.querySelectorAll('[data-grid-item="true"], [data-test-id="pin"]')) {
      if (items.size >= MAX) return;
      const i = c.querySelector('img[src*="pinimg"]');
      const a = c.querySelector('a[href*="/pin/"]');
      if (!i || !a) continue;
      const u = new URL(a.getAttribute('href'), location.origin);
      const pin = u.origin + u.pathname;
      if (items.has(pin)) continue;
      const alt = Array.from((a.getAttribute('aria-label') || i.alt || '').replace(/\s+/g, ' ')).slice(0, 160).join('');
      items.set(pin, {image: i.src.replace(/\/\d+x(\d+)?(_RS)?\//, '/736x/'), pin_url: pin, alt});
    }
  };
  let last = -1, stall = 0;
  while (items.size < MAX && stall < 6) {
    grab();
    window.scrollBy(0, Math.round(innerHeight * 0.8));
    await sleep(700);
    if (items.size === last) stall++; else { stall = 0; last = items.size; }
  }
  const q = new URLSearchParams(location.search).get('q') || 'search';
  const payload = {page: location.href, captured_at: new Date().toISOString(), items: [...items.values()]};
  const name = 'pinsearch-' + q.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 60) + '.json';
  location.href = `http://127.0.0.1:${PORT}/recv#` + encodeURIComponent(JSON.stringify({name, payload}));
})();
