// Hero: the name and the badge.
// The opening screen plays its minimum while three.js and the badge textures
// load (a few hundred KB), then lifts: the name's lines rise and the words
// follow. The card swings in on its strap as soon as it is ready, so a slow
// network never holds the words back.
// Reduced motion, no WebGL, or a failed load: the card is a still picture.
// Lenis smooths the wheel on desktop.
import gsap from 'gsap';
import { SplitText } from 'gsap/SplitText';
import { runIntro } from './intro.js';

gsap.registerPlugin(SplitText);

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

  let live = null;
  const badge = import('./badge.js').then(async ({ webglOK, createBadge }) => {
    if (!webglOK()) throw new Error('no WebGL');
    live = await createBadge({
      canvas: $('.badge-canvas', hero), area: hero, rtl: root.dir === 'rtl',
    });
  }).catch(err => { console.warn('Badge: showing the picture.', err); still(); });

  runIntro(() => 1).then(async () => {
    root.classList.add('hero-in');
    revealName();
    await badge;
    if (!live) return;
    root.classList.add('badge-live');
    live.start();
    hero.addEventListener('pointerdown', () => {
      if (hero.classList.contains('is-grabbing')) root.classList.add('badge-touched');
    });
  });
}

async function smoothScroll(onLenis) {
  const { default: Lenis } = await import('lenis');
  const lenis = new Lenis({ lerp: .1, smoothWheel: true });
  gsap.ticker.add(t => lenis.raf(t * 1000));
  gsap.ticker.lagSmoothing(0);
  onLenis?.(lenis);
}

function revealName() {
  // Real text from the first paint; the line reveal is only a flourish
  const name = $('.hero-name');
  const split = SplitText.create(name.firstElementChild, { type: 'lines', mask: 'lines' });
  gsap.from(split.lines, {
    yPercent: 110, duration: .9, stagger: .09, ease: 'expo.out',
    onComplete: () => split.revert(),
  });
}
