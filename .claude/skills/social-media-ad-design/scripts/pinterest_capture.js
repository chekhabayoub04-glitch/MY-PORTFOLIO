// Pinterest capture: run in the browser pane on a Pinterest search, board or pin page
// (your agent's browser JavaScript tool, or the DevTools console), after scrolling to load as many pins as you want.
// Reads only what the page already shows you. Returns JSON — save it to research/pinterest-<query>.json
// and ingest with:  py scripts/pinterest_ingest.py research/pinterest-<query>.json --query "<query>"
//
// Logged out, Pinterest serves "gated" pins: image URLs only (no pin link, title or source).
// Logged in (user signs in in the pane), pin links, titles and outbound source domains are captured too —
// always trace a pin back to its original creator before citing it.
(() => {
  const best = (img) => {
    const set = (img.srcset || '').split(',').map(s => s.trim().split(' ')[0]).filter(Boolean);
    const pick = set.find(u => u.includes('/736x/')) || set[set.length - 1] || img.src;
    return pick;
  };
  const items = [], seen = new Set();
  for (const cell of document.querySelectorAll('[data-grid-item="true"], [role="listitem"]')) {
    const img = cell.querySelector('img[src*="pinimg"]');
    if (!img) continue;
    const image = best(img);
    const key = image.replace(/\/(\d+x|originals)\//, '/');
    if (seen.has(key)) continue;
    seen.add(key);
    const a = cell.querySelector('a[href*="/pin/"]');
    const pin = a ? (a.href.match(/\/pin\/([\w-]+)/) || [])[0] : '';
    const ext = [...cell.querySelectorAll('a[href^="http"]')].map(x => x.href).find(h => !/pinterest\./.test(h)) || '';
    const title = (cell.querySelector('[data-test-id="pinrep-footer"], [data-test-id="pin-title"]') || {}).innerText || '';
    items.push({
      image, original: (img.srcset.match(/https:\/\/i\.pinimg\.com\/originals\/[^\s,]+/) || [''])[0],
      pin_url: pin ? 'https://www.pinterest.com' + pin + '/' : '', alt: img.alt === 'Pin' ? '' : img.alt,
      title: title.trim().slice(0, 160), outbound: ext,
      gated: !!cell.querySelector('[data-test-id="gated-pin-rep"]'),
      ratio: img.naturalWidth && img.naturalHeight ? +(img.naturalWidth / img.naturalHeight).toFixed(3) : null
    });
  }
  const guides = [...document.querySelectorAll('[data-test-id*="guide"], [aria-label*="filters" i] button, section[aria-label] button')]
    .map(b => b.innerText.trim()).filter(t => t && t.length < 40).slice(0, 20);
  return {page: location.href, captured_at: new Date().toISOString(), count: items.length, related_searches: guides, items};
})()
