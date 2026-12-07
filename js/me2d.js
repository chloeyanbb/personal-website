// 2D hero: my portrait leans a little towards the mouse; tap the bubble to blow it bigger (it never pops).
(() => {
  const me = document.getElementById('me2d');
  if (!me) return;
  const inner = me.querySelector('.me-2d-inner');
  const bubble = me.querySelector('.me-bubble');
  const still = matchMedia('(prefers-reduced-motion: reduce)').matches;

  // the entrance animation owns the transform until it ends
  inner.addEventListener('animationend', () => { inner.style.animation = 'none'; }, { once: true });

  if (!still) {
    addEventListener('pointermove', e => {
      const x = e.clientX / innerWidth * 2 - 1, y = e.clientY / innerHeight * 2 - 1;
      inner.style.setProperty('--mx', (x * 14).toFixed(1) + 'px');
      inner.style.setProperty('--my', (Math.max(0, y) * 6).toFixed(1) + 'px');
      inner.style.setProperty('--mr', (x * 1.6).toFixed(2) + 'deg');
    }, { passive: true });
  }

  bubble.addEventListener('click', () => {
    bubble.classList.remove('blow');
    void bubble.offsetWidth;            // restart the animation
    bubble.classList.add('blow');
    cheer();                            // his characters jump when I blow a big one
  });

  // ---------------------------------------------------------------- my son's characters come alive
  // Each one has its own idle move; hover = wiggle, tap = jump + spin, and they all hop when I blow the bubble.
  // Driven with the individual translate / rotate / scale properties so it stacks on top of the
  // sticker's own tilt and never fights main.js's drag code (they freeze while being dragged).
  const chars = [...document.querySelectorAll('#doodles .doodle')].map((el, i) => {
    const alt = (el.alt || '').toLowerCase();
    const kind = ['giraffe', 'dinosaur', 'robot', 'corn'].find(k => alt.includes(k)) || 'corn';
    return { el, kind, phase: i * 0.83, wiggle: -9, jump: -9, downAt: null };
  });
  function cheer() {
    const t = performance.now() / 1000;
    chars.forEach((c, i) => { c.jump = t + 0.12 + i * 0.09; });
  }
  if (chars.length && !still) {
    setTimeout(() => chars.forEach(c => { c.el.style.animation = 'none'; c.el.style.opacity = 1; }), 2000);  // entrance done
    for (const c of chars) {
      c.el.style.transformOrigin = '50% 100%';
      c.el.addEventListener('pointerenter', () => { c.wiggle = performance.now() / 1000; });
      c.el.addEventListener('pointerdown', e => { c.downAt = [e.clientX, e.clientY]; });
      c.el.addEventListener('pointerup', e => {
        if (c.downAt && Math.hypot(e.clientX - c.downAt[0], e.clientY - c.downAt[1]) < 6) c.jump = performance.now() / 1000;
        c.downAt = null;
      });
    }
    const idle = (c, t) => {            // [x px, y px, rotate deg, scaleX, scaleY, brightness]
      const s = t + c.phase;
      switch (c.kind) {
        case 'giraffe': {               // pecks forward like a little bird
          const p = Math.pow(Math.max(0, Math.sin(s * 2.4)), 5);
          return [0, 0, p * 9, 1, 1, 1];
        }
        case 'dinosaur': {              // stomps: crouch, hop, soft squash on landing — every step eased, no jumps
          const p = (s % 1.9) / 1.9, bell = k => Math.sin(Math.max(0, Math.min(1, k)) * Math.PI);
          let y = 0, sq = 0;            // sq > 0 = squashed, < 0 = stretched
          if (p < 0.14) sq = bell(p / 0.14) * 0.06;                                   // crouch before the hop
          else if (p < 0.44) { const k = (p - 0.14) / 0.3; y = -Math.sin(k * Math.PI) * 12; sq = -bell(k) * 0.05; }
          else if (p < 0.66) sq = bell((p - 0.44) / 0.22) * 0.09;                     // land and spring back
          else sq = Math.sin((p - 0.66) / 0.34 * Math.PI * 2) * 0.008;               // tiny breathing while it waits
          return [0, y, 0, 1 + sq * 0.9, 1 - sq, 1];
        }
        case 'robot': {                 // stiff little side-to-side shuffle, antenna light blinks
          const step = Math.round(Math.sin(s * 2.6) * 2) / 2;
          return [step * 3, 0, step * 3, 1, 1, (s % 2.2) < 0.18 ? 1.25 : 1];
        }
        default: {                      // corn sways in the breeze
          return [0, 0, Math.sin(s * 1.4) * 5 + Math.sin(s * 3.1) * 1.2, 1, 1, 1];
        }
      }
    };
    (function tick() {
      requestAnimationFrame(tick);
      const t = performance.now() / 1000;
      for (const c of chars) {
        const st = c.el.style;
        if (c.el.classList.contains('dragging')) { st.translate = st.rotate = st.scale = st.filter = ''; continue; }
        let [x, y, r, sx, sy, br] = idle(c, t);
        const w = t - c.wiggle;                                   // hover wiggle
        if (w >= 0 && w < 0.55) r += Math.sin(w * 30) * 9 * (1 - w / 0.55);
        const j = t - c.jump;                                     // tap / cheer: jump + spin, squash on landing
        if (j >= 0 && j < 0.75) {
          const k = j / 0.75;
          y += -Math.sin(k * Math.PI) * 46;
          r += (1 - Math.cos(k * Math.PI)) * 180;
          sx *= 1 - Math.sin(k * Math.PI) * 0.06; sy *= 1 + Math.sin(k * Math.PI) * 0.08;
        } else if (j >= 0.75 && j < 1.0) {
          const q = 1 - (j - 0.75) / 0.25;
          sx *= 1 + 0.14 * q; sy *= 1 - 0.16 * q;
        }
        st.translate = `${x.toFixed(1)}px ${y.toFixed(1)}px`;
        st.rotate = `${r.toFixed(2)}deg`;
        st.scale = `${sx.toFixed(3)} ${sy.toFixed(3)}`;
        st.filter = br !== 1 ? `brightness(${br}) drop-shadow(0 10px 14px rgba(0,8,80,.3))` : '';
      }
    })();
  }
  bubble.addEventListener('animationend', e => { if (e.animationName === 'bubbleBlow') bubble.classList.remove('blow'); });

  // laptop: type out where I've worked, one line at a time, then start over
  const lines = [...document.querySelectorAll('.lap-lines li')];
  if (lines.length) {
    if (still) lines.forEach(li => li.classList.add('on'));
    else {
      const texts = lines.map(li => li.querySelector('b').textContent);
      const wait = ms => new Promise(r => setTimeout(r, ms));
      (async function loop() {
        await wait(1400);
        for (;;) {
          for (let i = 0; i < lines.length; i++) {
            const li = lines[i], b = li.querySelector('b');
            b.textContent = ''; li.classList.add('on', 'typing');
            for (const ch of texts[i]) { b.textContent += ch; await wait(55 + Math.random() * 45); }
            await wait(380); li.classList.remove('typing');
          }
          await wait(6000);
          lines.forEach(li => li.classList.remove('on'));
          await wait(700);
        }
      })();
    }
  }
})();
