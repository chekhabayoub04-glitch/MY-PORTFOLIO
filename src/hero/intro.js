// Opening screen: the bat and the name over black while the portrait loads,
// a gold bar filling underneath, then the screen lifts and the poster plays
// its entrance. At least MIN ms (so it reads as an intro, not a flash), at
// most MAX ms (a slow network never holds the site). Skipped when arriving
// from a project page (the door transition plays instead), on back/forward
// and for reduced motion.
const MIN = 1100;
const MAX = 3200;

export function runIntro(getProgress) {
  const root = document.documentElement;
  const el = document.getElementById('intro');
  if (!el) return Promise.resolve();
  const skip = root.classList.contains('is-arriving') || matchMedia('(prefers-reduced-motion: reduce)').matches
    || performance.getEntriesByType('navigation')[0]?.type === 'back_forward';
  if (skip) { el.remove(); return Promise.resolve(); }

  root.classList.add('is-intro');
  const bar = el.querySelector('.intro-bar i');
  const t0 = performance.now();

  return new Promise(resolve => {
    let shown = 0;
    const frame = now => {
      const t = now - t0;
      const ready = getProgress() >= 1;
      // time alone fills to 80%, the portrait carries it the rest of the way
      const target = (t >= MIN && ready) || t >= MAX ? 1 : Math.min(.8, t / MAX * 1.6);
      shown += (target - shown) * .14;
      bar.style.setProperty('--p', shown.toFixed(3));
      if (target === 1 && shown > .985) {
        bar.style.setProperty('--p', 1);
        setTimeout(() => {
          el.classList.add('is-done');
          root.classList.remove('is-intro');
          resolve();
          setTimeout(() => el.remove(), 900);
        }, 120);
        return;
      }
      requestAnimationFrame(frame);
    };
    requestAnimationFrame(frame);
  });
}
