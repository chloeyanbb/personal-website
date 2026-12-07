// One navigation. Desktop: the switch + doodles stay pinned at the top (a white bar fades in once you scroll).
// Phones: the switch folds from the hero into a slim top bar; the doodles are a bottom tab bar.
// (Older notes below describe the original fold.)
// At the top of the page the switch, my name and the four doodles sit in the hero exactly
// where the layout puts them; scrolling the first ~third of a screen slides and shrinks each
// of them into a slim fixed bar. Every piece is a fixed element rendered at a large "natural"
// size and positioned with translate()+scale(), so text stays crisp at both ends.
// Phones: the switch + name still fold into the bar; the doodles live in a bottom tab bar (CSS).
(() => {
  const tn = document.getElementById('tn');
  const stage = document.getElementById('stkStage');
  if (!tn || !stage) return;

  const logo = tn.querySelector('.tn-logo');
    const note = tn.querySelector('.tn-note');
  const items = [...tn.querySelectorAll('.tn-item')];
  const bg = tn.querySelector('.tn-bg');
  const mq = matchMedia('(max-width:860px)');
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;

  const U = 24;        // natural px per cqw of the hero (matches the CSS natural sizes)

  // hero spots, % of the stage (desktop 2000×1185 canvas / phone 1000×1420 canvas)
  const HOME = {
    desk: { logo: [3.1, 1.71, 7.0], nav: [95.47, 3.0] },
    mob: { logo: [2, 15.14, 37] },
  };

  let L = null;
  const measure = () => {
    // untransformed stage box (the hero flips in with a 3D transform, so don't trust getBoundingClientRect)
    const hxEl = stage.parentElement, heroEl = stage.closest('.hero');
    let ox = 0, oy = 0;
    for (let e = heroEl; e; e = e.offsetParent) { ox += e.offsetLeft; oy += e.offsetTop; }
    const r = { left: ox + hxEl.offsetLeft + stage.offsetLeft - scrollX, top: oy + hxEl.offsetTop + stage.offsetTop - scrollY,
      width: stage.offsetWidth, height: stage.offsetHeight };
    if (!r.width) return;
    const mobile = mq.matches;
    const H = mobile ? HOME.mob : HOME.desk;
    const sx = r.left + scrollX, sy = r.top + scrollY, W = r.width, Ht = r.height, cq = W / 100;
    const vw = document.documentElement.clientWidth;
    const at = (x, y) => [sx + W * x / 100, sy + Ht * y / 100];
    const BH = mobile ? 56 : 68; // bar height
    const lay = new Map();

    const hero = stage.closest('.hero');
    if (mobile) {
      hero.style.paddingTop = ''; hero.style.removeProperty('--hx-pad');
      bg.style.height = '';
      // switch: big in the hero → small in the bar
      const [x, y] = at(H.logo[0], H.logo[1]);
      const hs = W * H.logo[2] / 100 / logo.offsetWidth;
      const bs = 30 / logo.offsetHeight;
      lay.set(logo, { hx: x, hy: y, hs, bx: 14, by: (BH - logo.offsetHeight * bs) / 2, bs });
    } else {
      // everything is pinned to the top of the window (never to the hero, which can sit lower)
      // logo sized by height so the pinned bar stays slim (~20% shorter than before)
      const ls = Math.max(W * 0.0521, 67) / logo.offsetHeight;
      const logoH = logo.offsetHeight * ls, logoY = 6;
      lay.set(logo, { hx: Math.max(sx + W * H.logo[0] / 100, 16), hy: logoY, hs: ls, pin: true });

      // doodles: a row on the right, vertically centred on the logo; never smaller than at ~1440px
      const hs = Math.max(cq / 36, 0.39);
      const itemH = Math.max(...items.map((it) => it.offsetHeight)) * hs;
      const y = logoY + (logoH - itemH) / 2;
      let hx = Math.min(sx + W * H.nav[0] / 100, vw - 24);
      const home = [];
      for (let i = items.length - 1; i >= 0; i--) {
        hx -= items[i].offsetWidth * hs; home[i] = hx; hx -= Math.max(1.2 * cq, 14);
      }
      items.forEach((it, i) => { lay.set(it, { hx: home[i], hy: y, hs, pin: true }); });
      // caption to the left of the dino, near the top of the row, arrow curling toward it
      const noteY = Math.max(4, y - 0.25 * itemH);
      lay.set(note, { hx: home[0] - note.offsetWidth * hs - Math.max(0.8 * cq, 10) + 3, hy: noteY, hs, pin: true });

      const barH = Math.round(logoY + logoH + 6);
      bg.style.height = `${barH}px`;
      // keep the hero art clear of the pinned nav when the window is narrow
      const navBottom = barH;
      // the stage shrinks by the same amount (--hx-pad, see .hx in style.css) so the whole hero,
      // name included, always fits in the first screen
      const pad = `${Math.max(0, Math.round(navBottom - Ht * 0.14))}px`;
      if (hero.style.paddingTop !== pad) { hero.style.paddingTop = pad; hero.style.setProperty('--hx-pad', pad); }
    }
    L = { lay, mobile, D: mobile ? 150 : Math.min(320, innerHeight * 0.4) };
    tn.classList.add('ready');
    update();
  };

  const ease = (t) => t * t * (3 - 2 * t);
  const lerp = (a, b, t) => a + (b - a) * t;
  let raf = 0;
  const update = () => {
    raf = 0;
    if (!L) return;
    const y = scrollY;
    const p = reduce ? (y > 40 ? 1 : 0) : Math.min(1, Math.max(0, y / L.D));
    const e = ease(p);
    for (const [el, v] of L.lay) {
      if (v.pin) {
        el.style.transform = `translate(${v.hx - scrollX}px,${v.hy}px) scale(${v.hs})`;
        el.style.opacity = v.hideOnScroll && y > 8 ? '0' : '';
        continue;
      }
      if (v.fade) {
        el.style.transform = `translate(${v.hx}px,${v.hy - y}px) scale(${v.hs})`;
        el.style.opacity = Math.max(0, 1 - e * 3);
        continue;
      }
      // never let a piece scroll above its bar spot on the way up
      const tx = lerp(v.hx - scrollX, v.bx, e), ty = lerp(Math.max(v.hy - y, v.by), v.by, e), s = lerp(v.hs, v.bs, e);
      el.style.transform = `translate(${tx}px,${ty}px) scale(${s})`;
    }
    if (L.mobile) items.forEach((it) => { it.style.transform = ''; });
    bg.style.opacity = L.mobile ? e : (y > 8 ? 1 : 0);
    // keep the bar's grid lined up with the page grid underneath (which scrolls)
    const g = L.mobile ? 14 : 16;
    bg.style.backgroundPosition = `${-1 - scrollX}px ${-1 - (y % g)}px`;
    if (L.mobile) bg.style.height = '';
    tn.classList.toggle('docked', e > 0.98);
  };
  const queue = () => { if (!raf) raf = requestAnimationFrame(update); };

  addEventListener('scroll', queue, { passive: true });
  addEventListener('resize', measure);
  mq.addEventListener('change', measure);
  new ResizeObserver(measure).observe(stage);
  document.fonts?.ready.then(measure);
  tn.querySelectorAll('img').forEach((img) => { if (!img.complete) img.addEventListener('load', measure, { once: true }); });
  measure();
})();
