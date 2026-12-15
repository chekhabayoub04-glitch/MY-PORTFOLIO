// Hero: the poster. The opening screen waits for the portrait, then the
// entrance plays (CSS, started by .hero-in) and the headline lines rise.
// After that one small loop keeps the layers alive:
//   - scroll (every device): the light sinks slowest, he follows, the tapes
//     drift; the poster seems deep without anything being pinned
//   - pointer (desktop mouse only): each layer leans by its own depth
// The loop writes `transform` only, runs while something is still moving,
// and sleeps when the hero is off screen. Lenis smooths the wheel on desktop.
import gsap from 'gsap';
import { SplitText } from 'gsap/SplitText';
import { runIntro } from './intro.js';

gsap.registerPlugin(SplitText);

const root = document.documentElement;
const $ = (s, el = document) => el.querySelector(s);
const FINE = '(hover: hover) and (pointer: fine)';

export function initHero({ onLenis } = {}) {
  const hero = $('#top');
  if (!hero) return;
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const img = $('.hero-figure img', hero);

  if (reduce) {
    $('#intro')?.remove();
    root.classList.add('hero-in');
    return;
  }

  if (matchMedia(`(min-width: 1024px) and ${FINE}`).matches) smoothScroll(onLenis);

  // The portrait is the page's one heavy asset: the opening screen holds for it
  const ready = () => (img.complete && img.naturalWidth ? 1 : 0);
  img.decode?.().catch(() => {});
  runIntro(ready).then(() => {
    root.classList.add('hero-in');
    revealHeadline();
  });

  depth(hero);
}

async function smoothScroll(onLenis) {
  const { default: Lenis } = await import('lenis');
  const lenis = new Lenis({ lerp: .1, smoothWheel: true });
  gsap.ticker.add(t => lenis.raf(t * 1000));
  gsap.ticker.lagSmoothing(0);
  onLenis?.(lenis);
}

function revealHeadline() {
  // Real text from the first paint; the line reveal is only a flourish
  const h1 = $('.hero-h1');
  const split = SplitText.create(h1, { type: 'lines', mask: 'lines' });
  gsap.from(split.lines, {
    yPercent: 105, duration: .7, stagger: .07, ease: 'expo.out',
    onComplete: () => split.revert(),
  });
}

function depth(hero) {
  const disc = $('.hero-disc', hero);
  const figure = $('.hero-figure', hero);
  const back = $('.tape--back', hero);
  const front = $('.tape--front', hero);
  const fine = matchMedia(FINE).matches;
  const rtl = root.dir === 'rtl';

  let height = hero.offsetHeight;
  let inView = true, raf = 0;
  // where the layers are (now) and where they are heading (to)
  const now = { s: 0, x: 0, y: 0 };
  const to = { s: 0, x: 0, y: 0 };

  const write = () => {
    const { s, x, y } = now;
    const h = height * s;
    disc.style.transform = `translate3d(${(-x * 16).toFixed(2)}px, ${(h * .34 - y * 12).toFixed(2)}px, 0) scale(${(1 + s * .12).toFixed(4)})`;
    figure.style.transform = `translate3d(${(x * 10).toFixed(2)}px, ${(h * .16 + y * 6).toFixed(2)}px, 0)`;
    back.style.transform = `translate3d(${((rtl ? 1 : -1) * h * .18 - x * 8).toFixed(2)}px, ${(h * .06).toFixed(2)}px, 0)`;
    front.style.transform = `translate3d(${((rtl ? -1 : 1) * h * .24 + x * 18).toFixed(2)}px, ${(-h * .04).toFixed(2)}px, 0)`;
  };

  const frame = () => {
    raf = 0;
    // scroll follows closely (the page is already moving), the pointer lags more
    now.s += (to.s - now.s) * .22;
    now.x += (to.x - now.x) * .08;
    now.y += (to.y - now.y) * .08;
    write();
    const moving = Math.abs(to.s - now.s) > .0005 || Math.abs(to.x - now.x) > .001 || Math.abs(to.y - now.y) > .001;
    if (moving && inView) raf = requestAnimationFrame(frame);
  };
  const kick = () => { if (!raf && inView) raf = requestAnimationFrame(frame); };

  const onScroll = () => { to.s = Math.min(1, Math.max(0, scrollY / height)); kick(); };
  addEventListener('scroll', onScroll, { passive: true });
  addEventListener('resize', () => { height = hero.offsetHeight; onScroll(); }, { passive: true });

  if (fine) {
    addEventListener('pointermove', e => {
      if (e.pointerType !== 'mouse') return;
      to.x = (e.clientX / innerWidth) * 2 - 1;
      to.y = (e.clientY / innerHeight) * 2 - 1;
      kick();
    }, { passive: true });
    document.documentElement.addEventListener('pointerleave', () => { to.x = 0; to.y = 0; kick(); });
  }

  // Off screen: the tapes pause and the loop sleeps
  new IntersectionObserver(([e]) => {
    inView = e.isIntersecting;
    hero.classList.toggle('is-off', !inView);
    if (inView) onScroll();
  }).observe(hero);

  onScroll();
}
