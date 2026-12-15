// The Selected work carousel: a ring of 3D phones.
// One number, `pos`, says which phone faces the visitor; every card is placed
// from its distance to it, with transforms and opacity only. A finger or the
// mouse moves `pos` one to one, and a spring that keeps the speed of the swipe
// takes it to the nearest phone. The track has touch-action: pan-y, so the
// browser keeps the vertical scroll: the page never stops on the phones.
// Once a phone is settled it scrolls through its whole site (tour.js); nothing
// is loaded or decoded while the row moves.
// Without JS the row is a plain scroll-snap list (work.css).
import { createTour } from './tour.js';

const KEY = 'work-slug';
const REST = 9000, TOUCHED = 14000;   // ms on a phone: by itself, after a gesture
const USER = 11, AUTO = 4.2;          // spring speed: a swipe, the row by itself
const TURN = 42, DEPTH = 190;         // a neighbour's angle (deg) and distance (px)
const mod = (a, n) => ((a % n) + n) % n;
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));

export function initCarousel() {
  const root = document.getElementById('carousel');
  if (!root) return;
  const track = root.querySelector('.carousel-track');
  const cards = [...track.children];
  const n = cards.length;
  const [prevBtn, nextBtn] = root.querySelectorAll('.carousel-arrow[data-dir]');
  const pauseBtn = root.querySelector('.carousel-pause');
  const dots = [...root.querySelectorAll('.carousel-dot')];
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const fine = matchMedia('(hover: hover) and (pointer: fine)').matches;
  const sign = getComputedStyle(track).direction === 'rtl' ? -1 : 1;
  const still = reduce || navigator.connection?.saveData;

  // The body of each phone: two plates behind the glass give it its thickness
  const phones = cards.map(c => {
    const phone = c.querySelector('.phone');
    for (const cls of ['phone-plate phone-plate--back', 'phone-plate']) {
      const plate = document.createElement('span');
      plate.className = cls;
      phone.prepend(plate);
    }
    return phone;
  });
  const tours = cards.map(c => (still ? null : createTour(c.querySelector('.tour'), c.dataset.slug)));
  root.classList.add('is-3d');

  let pos = 0, vel = 0, target = 0, stiff = USER, settled = false, dirty = true;
  let step = 1, named = 1.5;   // px from one card to the next; names show up to this distance
  let active = -1, touring = -1, visible = false;
  let mode = '';   // '', 'drag' or 'wheel': who moves `pos`
  let hover = false, focus = false, paused = false, resumeAt = 0;

  // Signed distance from the front, the short way round the ring
  const dist = i => mod(i - pos + n / 2, n) - n / 2;
  // x of a card, in steps: a little faster near the centre
  const along = d => .62 * d + .38 * Math.tanh(1.3 * d) / Math.tanh(1.3);
  const SLOPE = .62 + .38 * 1.3 / Math.tanh(1.3);

  const hold = (ms = REST) => { resumeAt = performance.now() + ms; };
  function go(to, speed = USER) {
    target = to; stiff = speed; settled = false;
    if (reduce) { pos = to; vel = 0; dirty = true; }
  }
  const goCard = i => go(Math.round(pos + dist(i)));   // the short way to card i

  function measure() {
    const w = cards[0].offsetWidth;
    const narrow = track.clientWidth < 700;
    step = w * (narrow ? .84 : 1.06);
    named = narrow ? .55 : 1.5;
    tours.forEach(t => t?.measure());
    dirty = true;
  }
  new ResizeObserver(measure).observe(track);

  // Back from a portal: the carousel opens on the project you came from
  try {
    const i = cards.findIndex(c => c.dataset.slug === sessionStorage.getItem(KEY));
    if (i >= 0) pos = target = i;
  } catch {}
  measure();

  new IntersectionObserver(([e]) => {
    visible = e.isIntersecting;
    root.classList.toggle('is-near', visible);
    if (visible) hold();
  }, { rootMargin: '200px 0px' }).observe(root);

  // ── Swipe and drag ───────────────────────────────────────
  let id = null, x0 = 0, y0 = 0, from = 0, lastX = 0, lastT = 0, downTarget = 0, dragEnd = 0;
  const SWIPE = 1 / SLOPE;
  track.addEventListener('pointerdown', e => {
    if (id !== null || (e.pointerType === 'mouse' && e.button !== 0)) return;
    id = e.pointerId; x0 = e.clientX; y0 = e.clientY; downTarget = mod(target, n);
  });
  track.addEventListener('pointermove', e => {
    if (e.pointerId !== id) return;
    if (mode !== 'drag') {
      const dx = e.clientX - x0;
      if (Math.abs(dx) < 6 || Math.abs(dx) < Math.abs(e.clientY - y0)) return;
      mode = 'drag'; settled = false; vel = 0;
      x0 = lastX = e.clientX; lastT = e.timeStamp; from = pos;
      track.setPointerCapture(id);
      root.classList.add('is-dragging');
      return;
    }
    pos = from - sign * (e.clientX - x0) / step * SWIPE;
    const dt = e.timeStamp - lastT;
    if (dt > 0) {
      const v = -sign * (e.clientX - lastX) / step * SWIPE / dt * 1000;
      vel += (v - vel) * Math.min(1, dt / 40);
      lastX = e.clientX; lastT = e.timeStamp;
    }
    dirty = true;
  });
  function release(e) {
    if (e.pointerId !== id) return;
    id = null;
    if (mode !== 'drag') return;
    mode = '';
    dragEnd = performance.now();
    root.classList.remove('is-dragging');
    if (e.timeStamp - lastT > 90) vel = 0;   // the finger had stopped
    vel = clamp(vel, -9, 9);
    const start = Math.round(from);
    go(clamp(Math.round(pos + vel * .16), start - 2, start + 2));
    hold(TOUCHED);
  }
  track.addEventListener('pointerup', release);
  track.addEventListener('pointercancel', release);
  // (a touch starts captured by the link: losing that one is not the end)
  track.addEventListener('lostpointercapture', e => { if (e.target === track) release(e); });
  track.addEventListener('dragstart', e => e.preventDefault());

  // Trackpads: a sideways swipe turns the ring, a vertical one scrolls the page
  let wheelIdle = 0;
  track.addEventListener('wheel', e => {
    if (Math.abs(e.deltaX) <= Math.abs(e.deltaY)) return;
    e.preventDefault();
    mode = 'wheel'; settled = false; vel = 0;
    pos += sign * clamp(e.deltaX, -120, 120) / step * .9;
    dirty = true;
    hold(TOUCHED);
    clearTimeout(wheelIdle);
    wheelIdle = setTimeout(() => { if (mode === 'wheel') { mode = ''; go(Math.round(pos)); } }, 90);
  }, { passive: false });

  // A tap on the front phone opens the project, on another one it brings it forward
  track.addEventListener('click', e => {
    const i = cards.findIndex(c => c.contains(e.target));
    if (performance.now() - dragEnd < 300) { e.preventDefault(); return; }
    if (i < 0) return;
    if (e.detail && i !== downTarget) { e.preventDefault(); hold(TOUCHED); goCard(i); return; }
    try { sessionStorage.setItem(KEY, cards[i].dataset.slug); } catch {}
  });

  // ── Buttons and keyboard ─────────────────────────────────
  prevBtn.addEventListener('click', () => { hold(TOUCHED); go(Math.round(target) - 1); });
  nextBtn.addEventListener('click', () => { hold(TOUCHED); go(Math.round(target) + 1); });
  dots.forEach((d, i) => d.addEventListener('click', () => { hold(TOUCHED); goCard(i); }));
  pauseBtn.addEventListener('click', () => {
    paused = !paused;
    pauseBtn.setAttribute('aria-pressed', String(paused));
    hold(1500);
  });
  track.addEventListener('focusin', e => {
    if (!e.target.matches(':focus-visible')) return;
    focus = true;
    goCard(cards.findIndex(c => c.contains(e.target)));
  });
  track.addEventListener('focusout', () => { focus = false; hold(); });
  track.addEventListener('keydown', e => {
    if (e.key !== 'ArrowRight' && e.key !== 'ArrowLeft') return;
    const i = cards.findIndex(c => c.contains(document.activeElement));
    cards[mod(i + (e.key === 'ArrowRight' ? sign : -sign), n)].querySelector('a').focus();
    e.preventDefault();
  });

  // ── Mouse: the row waits, the front phone leans towards it ──
  root.addEventListener('pointerenter', e => { if (e.pointerType === 'mouse') hover = true; });
  root.addEventListener('pointerleave', e => { if (e.pointerType === 'mouse') { hover = false; hold(2500); } });
  let tx = 0, ty = 0, rx = 0, ry = 0, lean = false;
  if (fine && !reduce) {
    track.addEventListener('pointermove', e => {
      lean = active >= 0 && phones[active].contains(e.target);
      if (!lean) return;
      ty = ((e.clientX - box.left) / box.width - .5) * 16;
      tx = (.5 - (e.clientY - box.top) / box.height) * 10;
    }, { passive: true });
    track.addEventListener('pointerover', e => { if (active >= 0 && phones[active].contains(e.target)) box = phones[active].getBoundingClientRect(); });
    track.addEventListener('pointerleave', () => { lean = false; });
  }
  let box = { left: 0, top: 0, width: 1, height: 1 };

  // ── Every frame ──────────────────────────────────────────
  function place() {
    for (let i = 0; i < n; i++) {
      const d = dist(i), a = Math.abs(d), c = cards[i];
      const far = a > 2.4;
      c.classList.toggle('is-far', far);
      c.classList.toggle('is-side', a > named);
      if (far) { c.style.opacity = 0; continue; }
      const turn = Math.tanh(1.3 * d) / Math.tanh(1.3);
      c.style.transform = `translate3d(${(sign * along(d) * step).toFixed(2)}px, 0, 0)`;
      c.style.opacity = (a < 1.2 ? 1 - a * .42 : Math.max(0, .496 * (2.4 - a) / 1.2)).toFixed(3);
      c.style.zIndex = 10 - Math.round(a * 2);
      turnPhone(i, d, turn);
    }
    const front = mod(Math.round(pos), n);
    if (front === active) return;
    cards[active]?.classList.remove('is-active');
    dots[active]?.removeAttribute('aria-current');
    active = front;
    cards[active].classList.add('is-active');
    dots[active].setAttribute('aria-current', 'true');
  }
  function turnPhone(i, d, turn) {
    const near = Math.max(0, 1 - Math.abs(d) * 2);   // the lean belongs to the front phone
    const y = -sign * turn * TURN + ry * near, x = rx * near;
    phones[i].style.transform = `perspective(1100px) translate3d(0, 0, ${(-Math.min(Math.abs(turn), 1.2) * DEPTH).toFixed(1)}px) rotateX(${x.toFixed(2)}deg) rotateY(${y.toFixed(2)}deg)`;
  }

  let clock = 0, sway = 0;
  // one rAF loop of its own (no animation library to download for it)
  let last = performance.now();
  const frame = now => {
    requestAnimationFrame(frame);
    const deltaMs = now - last; last = now;
    if (!visible || document.hidden) return;
    const dt = Math.min(deltaMs, 50) / 1000;

    if (!still && settled && !mode && id === null && !hover && !focus && !paused && performance.now() > resumeAt) {
      go(Math.round(pos) + 1, AUTO);
    }
    if (!mode && !settled) {
      // critically damped spring: no overshoot, keeps the swipe's speed
      const x = pos - target, c = vel + stiff * x, e = Math.exp(-stiff * dt);
      pos = target + (x + c * dt) * e;
      vel = (vel - stiff * c * dt) * e;
      if (Math.abs(pos - target) < .0008 && Math.abs(vel) < .01) {
        pos = target = mod(target, n); vel = 0; settled = true;
        if (touring !== pos) { tours[touring]?.stop(); touring = pos; tours[touring]?.start(); }
        if (stiff === AUTO) hold();
      }
      dirty = true;
    }

    // The front phone breathes on its axis, or leans towards the mouse
    if (!reduce) {
      const calm = settled && !paused && !hover;
      sway += ((calm ? 1 : 0) - sway) * (1 - Math.exp(-dt * 2));
      if (calm) clock += dt;
      const k = 1 - Math.exp(-dt * 7);
      const wantY = lean ? ty : Math.sin(clock * .9) * 9 * sway;
      const wantX = lean ? tx : Math.sin(clock * .6) * 2 * sway;
      rx += (wantX - rx) * k; ry += (wantY - ry) * k;
    }
    if (dirty) { place(); dirty = false; }
    else if (!reduce && active >= 0) turnPhone(active, 0, 0);

    if (!paused) tours[touring]?.tick(dt);
  };
  requestAnimationFrame(frame);
}
