import './styles/tokens.css';
import './styles/chrome.css';
import './styles/hero.css';
import './styles/work.css';
import { rememberLanguage } from './common.js';
import { initHero } from './hero/index.js';
import { initSections, setLenis } from './legacy/sections.js';
import { initCarousel } from './work/carousel.js';

rememberLanguage();
// The hero first: it starts the badge download at once. The rest of the page
// sets itself up in idle moments, one piece per task, so the first seconds
// never hold the main thread in one long block (the opening screen covers it).
initHero({ onLenis: setLenis });
const idle = fn => new Promise(done => {
  const run = () => { fn(); done(); };
  if ('requestIdleCallback' in window) requestIdleCallback(run, { timeout: 800 });
  else setTimeout(run, 1);
});
idle(initSections).then(() => idle(initCarousel));
