// Hero v2 extras:
//  1. the retro monitor types out my work history, glitches, clears, and loops.
//     The text is real HTML mapped onto the (slightly tilted) screen of computer.webp
//     with a matrix3d homography, so it follows the sticker when it's dragged / boinged.
//  2. the hello box's ✕ "closes" it for a moment, then it pops back.
(() => {
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;

  // ---------- hello box ----------
  const box = document.getElementById('hxBox');
  const boxX = document.getElementById('hxBoxX');
  if (box && boxX) {
    boxX.addEventListener('click', () => {
      box.style.animation = 'none';
      box.classList.add('bye');
      setTimeout(() => box.classList.remove('bye'), 2200);
    });
    // the About doodle brings the hello box into view (re-opening it if it was closed) and waves it
    document.querySelectorAll('a[data-hello]').forEach((a) => a.addEventListener('click', (e) => {
      e.preventDefault();
      if (a.closest('.tn-item')?.querySelector('.hx-ico.dragging')) return;
      const r = box.getBoundingClientRect();
      const fits = r.top >= 0 && r.bottom <= innerHeight - 80;
      if (!fits) {
        const mobile = matchMedia('(max-width:860px)').matches;
        scrollTo({ top: mobile ? r.top + scrollY - 70 : 0, behavior: reduce ? 'auto' : 'smooth' });
      }
      box.style.animation = 'none';
      box.classList.remove('bye', 'hi');
      setTimeout(() => {
        void box.offsetWidth; box.classList.add('hi');
        box.addEventListener('animationend', () => box.classList.remove('hi'), { once: true });
        boxX.focus({ preventScroll: true });
      }, fits ? 0 : 450);
    }));
  }

  // ---------- nav doodles: drag them around (a plain click still follows the link) ----------
  document.querySelectorAll('.tn-links .hx-ico').forEach((ico) => {
    let dx = 0, dy = 0, dragged = false;
    ico.addEventListener('pointerdown', (e) => {
      if (e.button) return;
      e.preventDefault();
      ico.setPointerCapture(e.pointerId);
      const sx = e.clientX, sy = e.clientY, ox = dx, oy = dy;
      // the doodles live in a scaled wrapper (js/topnav.js): convert screen px to local px
      const it = ico.closest('.tn-el') || ico;
      const k = (it.getBoundingClientRect().width / (it.offsetWidth || 1)) || 1;
      dragged = false;
      const move = (ev) => {
        const mx = ev.clientX - sx, my = ev.clientY - sy;
        if (!dragged && Math.hypot(mx, my) < 5) return;
        dragged = true; ico.classList.add('dragging');
        dx = ox + mx / k; dy = oy + my / k;
        ico.style.setProperty('--dx', dx + 'px'); ico.style.setProperty('--dy', dy + 'px');
      };
      const up = () => {
        ico.removeEventListener('pointermove', move);
        ico.removeEventListener('pointerup', up);
        ico.removeEventListener('pointercancel', up);
        ico.classList.remove('dragging');
      };
      ico.addEventListener('pointermove', move);
      ico.addEventListener('pointerup', up);
      ico.addEventListener('pointercancel', up);
    });
    // once the page scrolls, the doodles head into the top bar: drop any drag offset
    addEventListener('scroll', () => {
      if ((dx || dy) && scrollY > 8) { dx = dy = 0; ico.style.removeProperty('--dx'); ico.style.removeProperty('--dy'); }
    }, { passive: true });
    // swallow the click that ends a drag so the link doesn't fire
    ico.closest('a').addEventListener('click', (e) => { if (dragged && ico.contains(e.target)) { e.preventDefault(); dragged = false; } });
  });

  // ---------- typing monitor ----------
  const host = document.querySelector('.stk[data-screen] .stk-in');
  if (!host) return;

  // [company, role, experience page]
  const JOBS = [
    ['Amazon / IMDb', 'UX / Visual Designer', 'experience/amazon-imdb.html'],
    ['bbyan.com', 'Founder', 'experience/bbyan.html'],
    ['Microsoft Bing', 'UX Designer', 'experience/microsoft-bing.html'],
    ['Marketo', 'UX Designer', 'experience/marketo.html'],
  ];
  // inner screen corners in % of computer.webp (TL, TR, BR, BL)
  const CORNERS = [[21.0, 40.0], [70.0, 42.5], [67.6, 72.8], [19.9, 70.6]];
  const W = 560, H = 330;

  const scr = document.createElement('div');
  scr.className = 'hx-screen';
  scr.setAttribute('aria-hidden', 'true');
  scr.innerHTML = '<div class="scr-txt"></div><div class="g-bar"></div>';
  host.appendChild(scr);
  const txt = scr.querySelector('.scr-txt');

  // keyboard / screen-reader copy of the same links (the typed screen is aria-hidden);
  // it stays visually hidden until one of its links gets keyboard focus
  const sr = document.createElement('ul');
  sr.className = 'scr-sr';
  sr.setAttribute('aria-label', 'Work history');
  sr.innerHTML = JOBS.map(([c, r, h]) => `<li><a href="${h}">${c} — ${r}</a></li>`).join('');
  host.appendChild(sr);

  // --- homography: map the W×H div onto the four screen corners ---
  const solve = (A, b) => { // gaussian elimination, 8×8
    const n = b.length;
    for (let i = 0; i < n; i++) {
      let p = i;
      for (let r = i + 1; r < n; r++) if (Math.abs(A[r][i]) > Math.abs(A[p][i])) p = r;
      [A[i], A[p]] = [A[p], A[i]]; [b[i], b[p]] = [b[p], b[i]];
      for (let r = i + 1; r < n; r++) {
        const f = A[r][i] / A[i][i];
        for (let c = i; c < n; c++) A[r][c] -= f * A[i][c];
        b[r] -= f * b[i];
      }
    }
    const x = new Array(n);
    for (let i = n - 1; i >= 0; i--) {
      let s = b[i];
      for (let c = i + 1; c < n; c++) s -= A[i][c] * x[c];
      x[i] = s / A[i][i];
    }
    return x;
  };
  const fit = () => {
    const bw = host.offsetWidth, bh = host.offsetHeight;
    if (!bw) return;
    const src = [[0, 0], [W, 0], [W, H], [0, H]];
    const dst = CORNERS.map(([x, y]) => [x / 100 * bw, y / 100 * bh]);
    const A = [], b = [];
    for (let i = 0; i < 4; i++) {
      const [x, y] = src[i], [u, v] = dst[i];
      A.push([x, y, 1, 0, 0, 0, -u * x, -u * y]); b.push(u);
      A.push([0, 0, 0, x, y, 1, -v * x, -v * y]); b.push(v);
    }
    const [a, b2, c, d, e, f, g, h] = solve(A, b);
    scr.style.transform = `matrix3d(${a},${d},0,${g},${b2},${e},0,${h},0,0,1,0,${c},${f},0,1)`;
  };
  fit();
  new ResizeObserver(fit).observe(host);

  // --- typing loop ---
  const caret = document.createElement('span');
  caret.className = 'scr-caret';
  const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
  let visible = true;
  const waitVisible = async () => { while (!visible || document.hidden) await sleep(250); };
  new IntersectionObserver(([e]) => { visible = e.isIntersecting; }).observe(host);

  const build = () => {
    txt.innerHTML = '';
    return JOBS.map(([c, r, h]) => {
      const a = document.createElement('a'); a.className = 'scr-job'; a.href = h; a.tabIndex = -1;
      const co = document.createElement('p'); co.className = 'scr-co';
      const ro = document.createElement('p'); ro.className = 'scr-role';
      a.append(co, ro);
      txt.append(a);
      return [[co, '> ' + c], [ro, r]];
    }).flat();
  };

  if (reduce) {
    build().forEach(([el, s]) => { el.textContent = s; });
    return;
  }

  // screen-only glitch: the text stays readable, the picture tears (RGB slices, jitter, scan bar)
  const glitch = async () => {
    const layers = ['g-r', 'g-c'].map((cls) => {
      const l = txt.cloneNode(true); l.className = 'g-layer ' + cls; scr.insertBefore(l, scr.lastChild); return l;
    });
    scr.classList.add('glitch');
    await sleep(850);
    scr.classList.remove('glitch');
    layers.forEach((l) => l.remove());
  };

  const run = async () => {
    await sleep(1600); // let the stickers land first
    for (;;) {
      const segs = build();
      for (const [el, s] of segs) {
        el.appendChild(caret);
        for (const ch of s) {
          await waitVisible();
          caret.before(ch);
          await sleep(ch === ' ' ? 30 : 38 + Math.random() * 55);
        }
        await sleep(el.className === 'scr-co' ? 140 : 320);
      }
      await sleep(2600);
      await waitVisible();
      await glitch();
      txt.innerHTML = '';
      txt.appendChild(caret);
      await sleep(700);
    }
  };
  run();
})();
