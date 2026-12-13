// The whole site inside one phone of the carousel: a column of full-page
// slices (public/work/<slug>/tour-N.webp) that scrolls from the top of the page
// to its footer, rests there, then goes back up. A slice is fetched only when
// the scroll is about to reach it.
const START = 1.2, END = 1.8;   // s of rest at the top and at the footer
const DPS = 34;                 // a long site takes about this many seconds…
const MIN = 130, MAX = 330;     // …within these speeds, px per second

export function createTour(el, slug) {
  const sizes = el.dataset.slices.split(' ').filter(Boolean).map(s => s.split('x').map(Number));
  if (!sizes.length) return null;
  let page, thumb, imgs = [], tops = [], view = 0, travel = 0, bar = 0;
  let y = 0, v = 0, rest = START, dir = 1, ready = false, on = false;

  function build() {
    page = document.createElement('span');
    page.className = 'tour-page';
    imgs = sizes.map(([w, h]) => {
      const img = new Image(w, h);
      img.alt = ''; img.decoding = 'async'; img.draggable = false;
      page.append(img);
      return img;
    });
    thumb = document.createElement('span');
    thumb.className = 'tour-thumb';
    el.append(page, thumb);
    measure();
  }
  function measure() {
    if (!page) return;
    view = el.clientHeight;
    const k = el.clientWidth / sizes[0][0];
    let sum = 0;
    tops = sizes.map(([, h]) => { const t = sum; sum += h * k - 1; return t; });
    travel = Math.max(0, sum - view);
    bar = view - 68 - 44;   // the thumb's way, clear of the rounded corners
    y = Math.min(y, travel);
  }
  const load = i => { if (imgs[i] && !imgs[i].src) imgs[i].src = `/work/${slug}/tour-${i + 1}.webp`; };
  const draw = () => {
    page.style.transform = `translate3d(0, ${-y.toFixed(2)}px, 0)`;
    thumb.style.transform = `translateY(${(travel ? y / travel * bar : 0).toFixed(1)}px)`;
  };

  return {
    measure,
    start() {
      on = true;
      if (!page) build();
      y = v = 0; dir = 1; rest = START;
      draw();
      load(0);
      imgs[0].decode().then(() => { ready = true; if (on) el.classList.add('is-on'); }, () => {});
    },
    // fades back to the first screen; start() rewinds it
    stop() { on = false; el.classList.remove('is-on'); },
    tick(dt) {
      if (!on || !ready || !travel) return;
      if (rest > 0) { rest -= dt; return; }
      const left = dir > 0 ? travel - y : y;
      const top = dir > 0 ? Math.min(MAX, Math.max(MIN, travel / DPS)) : Math.max(900, travel / 3);
      // eases in, and brakes before the end
      v += (Math.min(top, left * 2.2 + 8) - v) * (1 - Math.exp(-dt * 3.5));
      y = Math.min(travel, Math.max(0, y + dir * v * dt));
      tops.forEach((t, i) => { if (t < y + view * 2.5) load(i); });
      if (left < 1) { y = dir > 0 ? travel : 0; v = 0; rest = dir > 0 ? END : START; dir = -dir; }
      draw();
    },
  };
}
