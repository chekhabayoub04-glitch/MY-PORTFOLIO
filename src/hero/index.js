// Hero: the name and the badge.
// The opening screen plays its minimum, then lifts: the name's lines rise and
// the words follow. The badge hangs as a picture until the visitor's first
// move, then the 3D card takes over from it in the same place.
// Reduced motion, no WebGL, or a failed load: the card is a still picture.
// Lenis smooths the wheel on desktop.
import { runIntro } from './intro.js';

const root = document.documentElement;
const $ = (s, el = document) => el.querySelector(s);

export function initHero({ onLenis } = {}) {
  const hero = $('#top');
  if (!hero) return;
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;

  if (matchMedia('(min-width: 1024px) and (hover: hover) and (pointer: fine)').matches && !reduce) smoothScroll(onLenis);

  const still = () => root.classList.add('badge-static');
  if (reduce) {
    $('#intro')?.remove();
    root.classList.add('hero-in');
    still();
    return;
  }

  // The 3D card (three.js, ~130 KB, plus its first frames' GPU work) loads on
  // the visitor's first move: mouse, touch, wheel, key or scroll. Until then
  // the picture hangs in its place, so the first seconds stay light and an
  // idle tab (or a page-speed robot) never pays for it.
  const SIGNALS = ['pointermove', 'pointerdown', 'touchstart', 'wheel', 'keydown', 'scroll'];
  const opts = { passive: true, capture: true };
  const wake = () => {
    SIGNALS.forEach(t => removeEventListener(t, wake, opts));
    import('./badge.js').then(async ({ webglOK, createBadge }) => {
      if (!webglOK()) throw new Error('no WebGL');
      const live = await createBadge({ canvas: $('.badge-canvas', hero), area: hero, rtl: root.dir === 'rtl', rest: true });
      await intro;
      // let the picture finish its drop-and-bounce, then take over where it rests
      await Promise.all($('.badge-poster', hero).getAnimations().map(a => a.finished.catch(() => {})));
      root.classList.add('badge-live');
      live.start();
      hero.addEventListener('pointerdown', () => {
        if (hero.classList.contains('is-grabbing')) root.classList.add('badge-touched');
      });
    }).catch(err => { console.warn('Badge: showing the picture.', err); still(); });
  };
  SIGNALS.forEach(t => addEventListener(t, wake, opts));

  const intro = runIntro(() => 1).then(() => { root.classList.add('hero-in'); });
}

async function smoothScroll(onLenis) {
  const { default: Lenis } = await import('lenis');
  const lenis = new Lenis({ lerp: .1, smoothWheel: true, autoRaf: true });
  onLenis?.(lenis);
}
