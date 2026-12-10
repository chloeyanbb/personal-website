// Intro page turn with a paper curl.
// The blank grid sheet (.page-cover) is cut into thin horizontal strips, each hinged to the one above it.
// When the loader finishes (html.is-loaded, set in main.js) the bottom edge lifts and rolls up first,
// then the whole sheet turns over the top edge, revealing the hero underneath.
(() => {
  const cover = document.querySelector('.page-cover');
  if (!cover) return;
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) return; // CSS hides the cover

  const N = 30;            // number of strips
  const DURATION = 1500;   // ms
  const DELAY = 100;       // ms after the loader leaves
  const CURL = 170;        // extra degrees of roll at the bottom edge mid-turn

  let strips = [], shades = [], weights = [];

  const build = () => {
    cover.classList.add('pc-strips');
    cover.innerHTML = '';
    strips = []; shades = [];
    const h = window.innerHeight / N;
    let parent = cover;
    for (let i = 0; i < N; i++) {
      const s = document.createElement('div');
      s.className = 'pc-strip';
      s.style.height = (h + 1) + 'px';                 // 1px overlap hides seams
      s.style.top = i === 0 ? '0' : 'calc(100% - 1px)';
      s.style.backgroundPositionY = (-1 - i * h) + 'px';
      const sh = document.createElement('div');
      sh.className = 'pc-shade';
      s.appendChild(sh);
      parent.appendChild(s);
      strips.push(s); shades.push(sh);
      parent = s;
    }
    // roll is concentrated toward the bottom edge
    weights = strips.map((_, i) => Math.pow((i + 1) / N, 2.2));
    const sum = weights.reduce((a, b) => a + b, 0);
    weights = weights.map(w => w / sum);
  };

  const ease = t => (t < .5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);

  const frame = p => {
    const base = 180 * ease(p);
    const roll = CURL * Math.sin(Math.PI * Math.min(1, p * 1.08));
    let cum = 0;
    for (let i = 0; i < N; i++) {
      const a = base / N + roll * weights[i];
      cum += a;
      strips[i].style.transform = `rotateX(${a}deg)`;
      // light comes from the viewer: darkest where the paper is edge-on (the crease of the roll),
      // the underside that rolls into view is a touch greyer than the front
      const c = Math.cos(cum * Math.PI / 180);
      shades[i].style.opacity = (0.34 * (1 - Math.abs(c)) + (c < 0 ? 0.06 : 0)).toFixed(3);
    }
  };

  const play = () => {
    let t0 = null;
    const tick = now => {
      if (t0 === null) t0 = now;
      const p = Math.min(1, (now - t0 - DELAY) / DURATION);
      if (p > 0) frame(p);
      if (p < 1) requestAnimationFrame(tick);
      else cover.style.visibility = 'hidden';
    };
    requestAnimationFrame(tick);
  };

  build();
  const root = document.documentElement;
  if (root.classList.contains('is-loaded')) { play(); return; }
  const mo = new MutationObserver(() => {
    if (root.classList.contains('is-loaded')) { mo.disconnect(); play(); }
  });
  mo.observe(root, { attributes: true, attributeFilter: ['class'] });
  addEventListener('resize', () => { if (!root.classList.contains('is-loaded')) build(); });
})();
