// Sticker hero: my illustrated little world, cut into separate stickers.
// - stickers are positioned in % of the original collage (assets/stickers/layout.json)
// - hit-testing uses each PNG's alpha, so overlapping bounding boxes don't steal clicks
// - mouse/pen: drag a sticker around; tap anything: it boings and pops a few hearts
// - the whole sheet drifts a little with the mouse (parallax, depth = --z)
(() => {
  const stage = document.getElementById('stkStage');
  if (!stage) return;
  const hero = stage.closest('.hero');
  const resetBtn = document.getElementById('stkReset');
  const ring = document.getElementById('cursorRing');
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const finePointer = matchMedia('(pointer: fine)').matches;

  // ---------- alpha maps for pixel-accurate hit-testing ----------
  const MAP = 0.25; // sample the PNGs at 1/4 size — plenty for hit-testing
  const items = [...stage.querySelectorAll('.stk')].map((el, i) => {
    const img = el.querySelector('img');
    const it = { el, img, inner: el.querySelector('.stk-in'), alpha: null, w: 0, h: 0, dx: 0, dy: 0, order: i };
    const build = () => {
      const w = Math.max(1, Math.round(img.naturalWidth * MAP)), h = Math.max(1, Math.round(img.naturalHeight * MAP));
      const c = document.createElement('canvas'); c.width = w; c.height = h;
      const ctx = c.getContext('2d', { willReadFrequently: true });
      ctx.drawImage(img, 0, 0, w, h);
      try {
        const d = ctx.getImageData(0, 0, w, h).data;
        const a = new Uint8Array(w * h);
        for (let p = 0; p < a.length; p++) a[p] = d[p * 4 + 3];
        it.alpha = a; it.w = w; it.h = h;
      } catch (e) { /* file:// or tainted canvas: fall back to bounding boxes */ }
    };
    if (img.complete && img.naturalWidth) build(); else img.addEventListener('load', build, { once: true });
    return it;
  });

  let topZ = items.length;
  const stack = () => [...items].sort((a, b) => (+b.el.style.zIndex || b.order) - (+a.el.style.zIndex || a.order));

  const hit = (x, y) => {
    for (const it of stack()) {
      const r = it.img.getBoundingClientRect();
      if (x < r.left || x > r.right || y < r.top || y > r.bottom) continue;
      if (!it.alpha) return it;
      const ix = Math.floor((x - r.left) / r.width * it.w), iy = Math.floor((y - r.top) / r.height * it.h);
      if (it.alpha[iy * it.w + ix] > 60) return it;
    }
    return null;
  };

  // ---------- hover + parallax ----------
  let hovered = null;
  const setHover = (it) => {
    if (it === hovered) return;
    hovered?.el.classList.remove('hover');
    hovered = it;
    it?.el.classList.add('hover');
    stage.classList.toggle('hovering', !!it);
    ring?.classList.toggle('hover', !!it);
  };
  if (finePointer) {
    stage.addEventListener('pointermove', (e) => { if (!dragging) setHover(hit(e.clientX, e.clientY)); });
    stage.addEventListener('pointerleave', () => { if (!dragging) setHover(null); });
    if (!reduce && hero && !stage.closest('.hero-hx')) { // no parallax drift on the v2 hero
      let raf = 0, tx = 0, ty = 0;
      hero.addEventListener('pointermove', (e) => {
        const r = hero.getBoundingClientRect();
        tx = ((e.clientX - r.left) / r.width - 0.5) * -22;
        ty = ((e.clientY - r.top) / r.height - 0.5) * -16;
        if (!raf) raf = requestAnimationFrame(() => {
          raf = 0;
          stage.style.setProperty('--px', tx.toFixed(2));
          stage.style.setProperty('--py', ty.toFixed(2));
        });
      });
      hero.addEventListener('pointerleave', () => { stage.style.setProperty('--px', 0); stage.style.setProperty('--py', 0); });
    }
  }

  // ---------- tap: boing + a few hearts ----------
  const POPS = (stage.dataset.pops || ['heart-pink', 'heart-small', 'heart-purple', 'sparkle', 'star']
    .map((n) => `assets/stickers/${n}.png`).join(',')).split(',');
  const boing = (it, x, y) => {
    it.inner.classList.remove('boing'); void it.inner.offsetWidth; it.inner.classList.add('boing');
    it.inner.addEventListener('animationend', () => it.inner.classList.remove('boing'), { once: true });
    if (reduce) return;
    const s = stage.getBoundingClientRect();
    for (let k = 0; k < 5; k++) {
      const p = document.createElement('img');
      p.src = POPS[(Math.random() * POPS.length) | 0];
      p.alt = ''; p.className = 'stk-pop'; p.draggable = false;
      const ang = -Math.PI / 2 + (Math.random() - 0.5) * 2.2, dist = 50 + Math.random() * 60;
      p.style.cssText = `--s:${20 + Math.random() * 18}px;--sx:${x - s.left - 14}px;--sy:${y - s.top - 14}px;` +
        `--tx:${Math.cos(ang) * dist}px;--ty:${Math.sin(ang) * dist}px;--tr:${(Math.random() - 0.5) * 70}deg;animation-delay:${k * 35}ms`;
      stage.appendChild(p);
      p.addEventListener('animationend', () => p.remove(), { once: true });
    }
  };

  // ---------- drag (mouse/pen) / tap (all) ----------
  let dragging = null;
  stage.addEventListener('pointerdown', (e) => {
    if (e.target.closest('a')) return; // links on the monitor screen: let them be clicked
    const it = hit(e.clientX, e.clientY);
    if (!it) return;
    const sx = e.clientX, sy = e.clientY, ox = it.dx, oy = it.dy;
    const canDrag = e.pointerType !== 'touch';
    let moved = false;
    if (canDrag) {
      e.preventDefault();
      stage.setPointerCapture(e.pointerId);
      it.el.style.zIndex = ++topZ;
    }
    const move = (ev) => {
      const mx = ev.clientX - sx, my = ev.clientY - sy;
      if (!moved && Math.hypot(mx, my) < 5) return;
      moved = true;
      if (!canDrag) return;
      if (!dragging) { dragging = it; setHover(it); it.el.classList.add('dragging'); stage.classList.add('grabbing'); }
      it.dx = ox + mx; it.dy = oy + my;
      it.el.style.setProperty('--dx', it.dx + 'px');
      it.el.style.setProperty('--dy', it.dy + 'px');
    };
    const up = (ev) => {
      stage.removeEventListener('pointermove', move);
      stage.removeEventListener('pointerup', up);
      stage.removeEventListener('pointercancel', up);
      if (dragging) {
        dragging.el.classList.remove('dragging'); stage.classList.remove('grabbing');
        dragging = null;
        if (resetBtn) resetBtn.hidden = false;
      } else if (!moved && ev.type === 'pointerup') {
        boing(it, ev.clientX, ev.clientY);
      }
    };
    stage.addEventListener('pointermove', move);
    stage.addEventListener('pointerup', up);
    stage.addEventListener('pointercancel', up);
  });

  resetBtn?.addEventListener('click', () => {
    items.forEach((it) => {
      it.dx = it.dy = 0;
      it.el.style.removeProperty('--dx'); it.el.style.removeProperty('--dy'); it.el.style.zIndex = '';
    });
    topZ = items.length;
    resetBtn.hidden = true;
  });
})();
