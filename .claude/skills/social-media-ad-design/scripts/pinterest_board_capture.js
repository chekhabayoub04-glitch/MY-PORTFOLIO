// Pinterest full-board capture (v2). Run in the browser pane ON A BOARD PAGE via the javascript tool.
//
// Pinterest's grid is virtualised (pins leave the DOM as you scroll), so this collects while scrolling,
// stops when the board stops growing or __MAX is reached, then hands the result to capture_server.py.
// Signed in: every pin with pin link and title. Signed out: ~25 gated, image-only pins.
//
// Hand-off: Pinterest's Content-Security-Policy blocks fetch() to localhost, so the result is passed
// by NAVIGATING to http://127.0.0.1:<port>/recv#<urlencoded json>. The URL fragment never leaves the
// browser; the /recv page served by capture_server.py reads it and POSTs it to /save on the same origin.
//
// Usage (one javascript_tool call per board):
//   1. Start the receiver once:  py capture_server.py --out research/captures --port 8765
//   2. Store this file once per session so you don't resend it:  localStorage.__cap = `<this file>`
//   3. On each board page:  window.__NAME='owner__board'; window.__MAX=120; eval(localStorage.__cap)
//      (__MAX optional: sample cap for very large boards; omit for the whole board)
//   4. Wait until the tab lands on 127.0.0.1/recv showing "saved", then go to the next board.
// Rows: [pin_id, image_hash, ext, title/alt (<=140 chars), carousel_slides]. Carousel pins: first slide only.
// Then: py pinterest_library.py ingest --captures research/captures --lib research/library
window.__S = {items: new Map(), done: false};
(async () => {
  const PORT = window.__PORT || 8765;
  const S = window.__S;
  const sleep = ms => new Promise(r => setTimeout(r, ms));
  await sleep(2500);
  S.total = parseInt(([...document.querySelectorAll('div,span')].map(d => d.innerText)
    .find(t => /^\d[\d,]* Pins/.test(t || '')) || '0').replace(/,/g, ''));
  S.target = Math.min(S.total || 1e9, window.__MAX || 1e9);
  const grab = () => {
    for (const c of document.querySelectorAll('[data-grid-item="true"]')) {
      if (S.items.size >= S.target) return;
      const i = c.querySelector('img[src*="pinimg"]');
      if (!i) continue;
      const s = (i.srcset || '').split(',').map(x => x.trim().split(' ')[0]).find(u => u.includes('/736x/')) || i.src;
      const h = s.match(/[0-9a-f]{2}\/[0-9a-f]{2}\/[0-9a-f]{2}\/([0-9a-f]{32})\.(\w+)/);
      if (!h || S.items.has(h[1])) continue;
      const a = c.querySelector('a[href*="/pin/"]');
      const p = a ? (a.getAttribute('href').match(/\/pin\/([\w-]+)/) || [])[1] : '';
      const sl = (c.innerText.match(/of (\d+)/) || [])[1] || '';
      // Array.from keeps surrogate pairs (emoji) intact when truncating
      const title = Array.from((a?.getAttribute('aria-label') || i.alt || '').replace(/\s+/g, ' ')).slice(0, 140).join('');
      S.items.set(h[1], [p, h[1], h[2], title, sl]);
    }
  };
  let last = -1, stall = 0;
  window.scrollTo(0, 0);
  await sleep(800);
  while (S.items.size < S.target && stall < 8) {
    grab();
    window.scrollBy(0, Math.round(innerHeight * 0.8));
    await sleep(800);
    if (S.items.size === last) stall++; else { stall = 0; last = S.items.size; }
  }
  grab();
  S.done = true;
  const payload = {
    board: location.pathname, page: location.href.split('?')[0], board_total: S.total,
    cap: window.__MAX || null, captured_at: new Date().toISOString(),
    fields: ['pin_id', 'hash', 'ext', 'title', 'carousel_slides'],
    note: 'carousel pins: first slide image only', rows: [...S.items.values()],
  };
  const name = (window.__NAME || location.pathname.replace(/\W+/g, '-').replace(/^-|-$/g, '')) + '.json';
  location.href = `http://127.0.0.1:${PORT}/recv#` + encodeURIComponent(JSON.stringify({name, payload}));
})();
