// Behance capture. Run with the browser javascript tool on a Behance page; it detects the page type.
//   Grid page (search, /galleries/<field>, profile): scrolls and collects project covers, links, owners, likes, views.
//   Project page (/gallery/<id>/...): title, owners, text, tags, tools and the case study's images in order.
//     Set window.__PROJECTS = ['/gallery/123/Name', ...] on any project page to read a whole shortlist from one tab.
// Start here, best first: /galleries/advertising, /galleries/graphic-design, /galleries/best-of-behance (picked by
// Behance's curators), then searches sorted by appreciations. Likes measure popularity inside Behance, not quality.
//
// Usage: py capture_server.py --out research/captures --port 8765
//   once per session:  localStorage.__bh = `<this file>`        (remove it when done: localStorage.removeItem('__bh'))
//   on each page:      window.__MAX=60; eval(localStorage.__bh)  -> the tab lands on 127.0.0.1/recv showing "saved"
// Then: py behance_ingest.py research/captures/behance-*.json --out research/candidates.jsonl --append
(async () => {
  const PORT = window.__PORT || 8765, MAX = window.__MAX || 60;
  const sleep = ms => new Promise(r => setTimeout(r, ms));
  const txt = e => (e?.innerText || '').replace(/\s+/g, ' ').trim();
  const num = s => { const m = (s || '').replace(/^(\d{2,})\1$/, '$1').replace(/,/g, '').match(/([\d.]+)\s*([KM])?/i); return m ? Math.round(m[1] * ({k: 1e3, m: 1e6}[(m[2] || '').toLowerCase()] || 1)) : 0; };
  const best = i => {
    const c = [...(i.closest('picture')?.querySelectorAll('source') || []), i].flatMap(e => (e.srcset || '').split(',').map(x => x.trim().split(/\s+/)));
    const u = c.filter(x => x[0]).sort((a, b) => parseFloat(b[1] || 0) - parseFloat(a[1] || 0)).map(x => x[0]);
    return u[0] || i.currentSrc || i.src;
  };
  const isProject = /^\/gallery\/\d+/.test(location.pathname);
  await sleep(1500);
  let payload;
  if (isProject) {
    // The page ships its own data as JSON, which is complete and does not depend on scrolling or class names.
    const strip = x => new DOMParser().parseFromString((x || '').replace(/<(br|\/p|\/div)[^>]*>/g, '\n'), 'text/html').body.textContent.replace(/[ \t]+/g, ' ').replace(/\n\s*\n+/g, '\n').trim();
    const img = m => {
      const c = (m.imageSizes?.allAvailable || m.allAvailable || []).filter(x => !/webp/.test(x.type || x.url || '') && x.width <= 1100).sort((x, y) => y.width - x.width)[0];
      const u = c?.url || m.imageSizes?.size_max_1200?.url || m.imageSizes?.size_disp?.url || m.src;
      return u ? {url: u, w: m.width, h: m.height, alt: m.altText || '', caption: strip(m.caption)} : null;
    };
    const read = async url => {
      const d = new DOMParser().parseFromString(url ? await fetch(url).then(r => r.text()) : document.documentElement.outerHTML, 'text/html');
      const p = JSON.parse(d.querySelector('#beconfig-store_state').textContent).project.project, out = [], text = [];
      for (const m of p.allModules || p.modules || []) {
        for (const c of m.components || [m]) { const i = img(c); if (i) out.push(i); }
        if (m.text || m.textPlain) text.push(strip(m.text || m.textPlain));
      }
      return {
        page: p.url, title: p.name, description: strip(p.description), owners: (p.owners || []).map(o => o.displayName), published: p.publishedOn,
        tags: (p.tags || []).map(t => t.title), fields: (p.features || []).map(f => f.name), tools: (p.tools || []).map(t => t.title), likes: p.stats?.appreciations?.all,
        views: p.stats?.views?.all, text: text.join('\n').slice(0, 6000), videos: (p.allModules || []).filter(m => m.embed).length, items: out.slice(0, MAX),
      };
    };
    const list = window.__PROJECTS || [''], projects = [], failed = [];
    for (const u of list) {
      try { projects.push(await read(u)); } catch (e) { failed.push(`${u}: ${e.message}`); }
      if (list.length > 1) await sleep(1500 + Math.random() * 1500);
    }
    payload = {kind: 'behance-projects', captured_at: new Date().toISOString(), failed, items: projects};
  } else {
    const items = new Map();
    for (let stall = 0, last = -1; items.size < MAX && stall < 6;) {
      for (const a of document.querySelectorAll('a[href*="/gallery/"]')) {
        const m = new URL(a.href).pathname.match(/\/gallery\/(\d+)\/([^/]*)/);
        if (!m || items.has(m[1])) continue;
        let c = a;
        while (c && !(c.querySelector('img[src*="behance.net/project"],img[srcset*="behance.net/project"]'))) c = c.parentElement;
        const i = c?.querySelector('img[src*="behance.net/project"],img[srcset*="behance.net/project"]');
        if (!i || c.querySelectorAll('a[href*="/gallery/"]').length > 6) continue;
        while (c.parentElement && [...c.parentElement.querySelectorAll('a[href*="/gallery/"]')].every(x => x.href.includes(m[1]))) c = c.parentElement;
        const t = txt(c);
        items.set(m[1], {
          id: m[1], url: `${location.origin}/gallery/${m[1]}/${m[2]}`, title: (i.alt || decodeURIComponent(m[2]).replace(/-/g, ' ')).slice(0, 160), image: best(i),
          owner: [...c.querySelectorAll('a')].filter(x => !/\/gallery\//.test(x.href)).map(txt).find(Boolean) || '',
          likes: num((t.match(/([\d.,]+[KM]?) appreciations/i) || [])[1]), views: num((t.match(/([\d.,]+[KM]?) views/i) || [])[1]),
        });
        if (items.size >= MAX) break;
      }
      if (items.size === last) stall++; else { stall = 0; last = items.size; }
      scrollBy(0, innerHeight * 0.9);
      await sleep(900);
    }
    const q = decodeURIComponent((location.pathname.match(/search\/projects\/([^/]+)/) || [])[1] || new URLSearchParams(location.search).get('search') || location.pathname.split('/').filter(Boolean).join(' '));
    payload = {kind: 'behance-grid', page: location.origin + location.pathname, query: q, captured_at: new Date().toISOString(), items: [...items.values()]};
  }
  const name = 'behance-' + (isProject ? (window.__PROJECTS ? 'projects-' + Date.now() : 'project-') : 'grid-') + location.pathname.replace(/^\/|gallery\/|search\/projects\/|galleries\//g, '').replace(/%20|\W+/g, '-').slice(0, 60) + '.json';
  location.href = `http://127.0.0.1:${PORT}/recv#` + encodeURIComponent(JSON.stringify({name, payload}));
})();
