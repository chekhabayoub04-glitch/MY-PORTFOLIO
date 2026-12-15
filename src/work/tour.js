// The whole site inside one phone of the carousel: a column of full-page
// slices (public/work/<slug>/tour-N.webp) that scrolls from the top of the page
// to its footer, rests there, then goes back up.
//
// Kept light on phones: a long site is up to 8 slices of 600x3692 (some 70 MB
// once decoded). So only the slices near the screen are in the layout (each
// sits at its own top, the rest are display:none, so the moving layer stays
// about two screens tall), a slice is fetched just before the scroll reaches
// it, and when the phone turns away its slices are let go entirely, so
// visiting every site never piles them up in memory.
const START = 1.2, END = 1.8;   // s of rest at the top and at the footer
const DPS = 34;                 // a long site takes about this many seconds…
const MIN = 130, MAX = 330;     // …within these speeds, px per second
const AHEAD = 1.5;              // screens of slices kept ready below the view
const RELEASE = 600;            // ms after turning away, the slices are dropped

export function createTour(el, slug) {
  const sizes = el.dataset.slices.split(' ').filter(Boolean).map(s => s.split('x').map(Number));
  if (!sizes.length) return null;
  let page = null, thumb = null, imgs = [], tops = [], hs = [], view = 0, travel = 0, bar = 0;
  let y = 0, v = 0, rest = START, dir = 1, ready = false, on = false, drop = 0;

  function build() {
    page = document.createElement('span');
    page.className = 'tour-page';
    imgs = sizes.map(([w, h]) => {
      const img = new Image(w, h);
      img.alt = ''; img.decoding = 'async'; img.draggable = false;
      img.hidden = true;
      page.append(img);
      return img;
    });
    thumb = document.createElement('span');
    thumb.className = 'tour-thumb';
    el.append(page, thumb);
    measure();
  }
  function release() {
    page?.remove(); thumb?.remove();
    page = thumb = null; imgs = []; ready = false;
  }
  function measure() {
    if (!page) return;
    view = el.clientHeight;
    const k = el.clientWidth / sizes[0][0];
    let sum = 0;
    hs = sizes.map(([, h]) => h * k);
    // slices overlap by a pixel, so no seam shows between them
    tops = hs.map(h => { const t = sum; sum += h - 1; return t; });
    imgs.forEach((img, i) => { img.style.top = `${tops[i]}px`; });
    travel = Math.max(0, sum - view);
    bar = view - 68 - 44;   // the thumb's way, clear of the rounded corners
    y = Math.min(y, travel);
    show();
  }
  // in the layout (and fetched): the slices from one screen above to AHEAD below
  function show() {
    const lo = y - view, hi = y + view * (1 + AHEAD);
    imgs.forEach((img, i) => {
      const near = tops[i] < hi && tops[i] + hs[i] > lo;
      if (near && !img.src) img.src = `/work/${slug}/tour-${i + 1}.webp`;
      if (img.hidden === near) img.hidden = !near;
    });
  }
  const draw = () => {
    page.style.transform = `translate3d(0, ${-y.toFixed(2)}px, 0)`;
    thumb.style.transform = `translateY(${(travel ? y / travel * bar : 0).toFixed(1)}px)`;
  };

  return {
    measure,
    start() {
      on = true;
      clearTimeout(drop);
      if (!page) build();
      y = v = 0; dir = 1; rest = START;
      show(); draw();
      imgs[0].decode().then(() => { ready = true; if (on) el.classList.add('is-on'); }, () => {});
    },
    // fades back to the first screen, then lets the slices go; start() rebuilds
    stop() {
      on = false;
      el.classList.remove('is-on');
      clearTimeout(drop);
      drop = setTimeout(release, RELEASE);
    },
    tick(dt) {
      if (!on || !ready || !travel) return;
      if (rest > 0) { rest -= dt; return; }
      const left = dir > 0 ? travel - y : y;
      const top = dir > 0 ? Math.min(MAX, Math.max(MIN, travel / DPS)) : Math.max(900, travel / 3);
      // eases in, and brakes before the end
      v += (Math.min(top, left * 2.2 + 8) - v) * (1 - Math.exp(-dt * 3.5));
      y = Math.min(travel, Math.max(0, y + dir * v * dt));
      if (left < 1) { y = dir > 0 ? travel : 0; v = 0; rest = dir > 0 ? END : START; dir = -dir; }
      show();
      draw();
    },
  };
}
