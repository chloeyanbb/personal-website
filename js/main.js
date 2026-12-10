// a refresh always starts at the top so the hero intro is seen (unless a #section was asked for)
if ('scrollRestoration' in history) history.scrollRestoration = 'manual';
if (!location.hash) window.scrollTo(0, 0);

(() => {
  const isTouch = window.matchMedia('(max-width:860px)').matches || !window.matchMedia('(pointer:fine)').matches;

  // ---------- Loader ----------
  const loader = document.getElementById('loader');
  const loaderCount = document.getElementById('loaderCount');
  if (loader && loaderCount) {
    // The car drives across at a steady pace (CSS), looping if loading takes a while.
    // The count follows the real image loading; once the page has loaded the screen fades out,
    // wherever the car is on the road.
    const SPEED = 420;                                          // px per second
    const setDrive = () => {
      const carW = loader.querySelector('.ld-car')?.offsetWidth || 100;
      loader.style.setProperty('--drive', Math.max(1.5, (innerWidth + carW) / SPEED) + 's');
    };
    setDrive();
    // put the road on the line under "BIJUN YAN" (the bottom edge of the hero stage), so it lines up as the loader fades
    const placeRoad = () => {
      const stage = document.getElementById('stkStage');
      const path = loader.querySelector('.ld-road path');
      if (!stage || !path || location.hash) return;          // deep links skip the hero; keep the road centered
      loader.style.setProperty('--ld-shift', '0px');
      const target = stage.getBoundingClientRect().bottom;
      const pr = path.getBoundingClientRect();
      const line = pr.top + pr.height / 2;
      const y = Math.min(Math.max(target, innerHeight * 0.35), innerHeight - 70);   // keep it on screen
      loader.style.setProperty('--ld-shift', Math.round(y - line) + 'px');
    };
    placeRoad();
    addEventListener('resize', () => { setDrive(); placeRoad(); });
    const t0 = performance.now();
    const MIN_SHOW = 900;                                       // don't just flash on a fast connection
    let shown = 0, finished = false;
    const imgs = [...document.images];
    const progress = () => {
      if (!imgs.length) return 0.9;
      return imgs.filter(im => im.complete).length / imgs.length;
    };
    const tick = () => {
      if (finished) return;
      const target = Math.min(99, Math.round(progress() * 99));
      if (shown < target) shown += Math.max(1, Math.round((target - shown) / 4));
      loaderCount.textContent = shown + '%';
      setTimeout(tick, 60);
    };
    tick();
    const finish = () => {
      if (finished) return;
      finished = true;
      loaderCount.textContent = '100%';
      const wait = Math.max(0, MIN_SHOW - (performance.now() - t0));
      setTimeout(() => {
        loader.classList.add('done');
        document.documentElement.classList.add('is-loaded');
      }, wait + 120);
    };
    if (document.readyState === 'complete') finish();
    else addEventListener('load', finish, { once: true });
    setTimeout(finish, 8000);                                   // never get stuck on a slow image
  } else {
    document.documentElement.classList.add('is-loaded');
  }

  // ---------- Custom cursor (old dot + ring; replaced by the CSS hand cursor, kept only if the elements exist) ----------
  const dot = document.getElementById('cursorDot');
  const ring = document.getElementById('cursorRing');
  if (!isTouch && dot && ring) {
    let mx = innerWidth / 2, my = innerHeight / 2, rx = mx, ry = my;
    window.addEventListener('mousemove', (e) => {
      mx = e.clientX; my = e.clientY;
      dot.style.left = mx + 'px'; dot.style.top = my + 'px';
    });
    const tick = () => {
      rx += (mx - rx) * 0.15;
      ry += (my - ry) * 0.15;
      ring.style.left = rx + 'px'; ring.style.top = ry + 'px';
      requestAnimationFrame(tick);
    };
    tick();
    document.querySelectorAll('a, button, .magnetic').forEach(el => {
      el.addEventListener('mouseenter', () => ring.classList.add('hover'));
      el.addEventListener('mouseleave', () => ring.classList.remove('hover'));
    });
  }

  // ---------- Nav scroll state + mobile menu ----------
  const nav = document.getElementById('nav');
  if (nav) window.addEventListener('scroll', () => {
    nav.classList.toggle('scrolled', window.scrollY > 40);
  }, { passive: true });

  const burger = document.getElementById('navBurger');
  const mobileMenu = document.getElementById('mobileMenu');
  if (burger) {
    burger.addEventListener('click', () => mobileMenu.classList.toggle('open'));
    mobileMenu.querySelectorAll('a').forEach(a => a.addEventListener('click', () => mobileMenu.classList.remove('open')));
  }

  // ---------- Scroll reveal ----------
  const revealEls = document.querySelectorAll('.reveal-up');
  const io = new IntersectionObserver((entries) => {
    entries.forEach(entry => {
      if (entry.isIntersecting) {
        entry.target.classList.add('in');
        io.unobserve(entry.target);
      }
    });
  }, { threshold: 0.15, rootMargin: '0px 0px -40px 0px' });
  revealEls.forEach((el, i) => {
    el.style.transitionDelay = (i % 6) * 60 + 'ms';
    io.observe(el);
  });

  // ---------- Animated counters ----------
  const counters = document.querySelectorAll('.stat-num');
  const cio = new IntersectionObserver((entries) => {
    entries.forEach(entry => {
      if (!entry.isIntersecting) return;
      const el = entry.target;
      const target = parseInt(el.dataset.count, 10) || 0;
      const duration = 1200;
      const start = performance.now();
      const run = (now) => {
        const p = Math.min(1, (now - start) / duration);
        const eased = 1 - Math.pow(1 - p, 3);
        el.textContent = Math.round(eased * target);
        if (p < 1) requestAnimationFrame(run);
      };
      requestAnimationFrame(run);
      cio.unobserve(el);
    });
  }, { threshold: 0.4 });
  counters.forEach(el => cio.observe(el));

  // ---------- Rotating hero word ----------
  const rotateWord = document.getElementById('rotateWord');
  if (rotateWord) {
    const words = ['Product', 'UX', 'Interaction', 'Visual'];
    let i = 0;
    setInterval(() => {
      i = (i + 1) % words.length;
      rotateWord.style.opacity = 0;
      rotateWord.style.transform = 'translateY(4px)';
      setTimeout(() => {
        rotateWord.textContent = words[i];
        rotateWord.style.transition = 'opacity .4s ease, transform .4s ease';
        rotateWord.style.opacity = 1;
        rotateWord.style.transform = 'translateY(0)';
      }, 250);
    }, 2400);
  }

  // ---------- Magnetic buttons ----------
  if (!isTouch) {
    document.querySelectorAll('.magnetic').forEach(el => {
      el.addEventListener('mousemove', (e) => {
        const r = el.getBoundingClientRect();
        const x = e.clientX - r.left - r.width / 2;
        const y = e.clientY - r.top - r.height / 2;
        el.style.transform = `translate(${x * 0.25}px, ${y * 0.3}px)`;
      });
      el.addEventListener('mouseleave', () => {
        el.style.transition = 'transform .4s cubic-bezier(.16,1,.3,1)';
        el.style.transform = 'translate(0,0)';
        setTimeout(() => { el.style.transition = ''; }, 400);
      });
    });
  }

  // ---------- Bubble pop easter egg ----------
  const popDot = document.getElementById('popDot');
  const bubbleLayer = document.getElementById('bubbles');
  if (popDot && bubbleLayer) {
    popDot.addEventListener('click', () => {
      const origin = popDot.getBoundingClientRect();
      const ox = origin.left + origin.width / 2;
      const oy = origin.top + origin.height / 2;
      const count = 10;
      for (let i = 0; i < count; i++) {
        const el = document.createElement('div');
        el.className = 'bubble';
        const size = 10 + Math.random() * 18;
        el.style.width = size + 'px';
        el.style.height = size + 'px';
        el.style.left = ox + 'px';
        el.style.top = oy + 'px';
        bubbleLayer.appendChild(el);

        const angle = (Math.random() * Math.PI) - Math.PI / 2 - Math.PI / 4;
        let vx = Math.cos(angle) * (4 + Math.random() * 5);
        let vy = Math.sin(angle) * (4 + Math.random() * 5) - 4;
        let x = ox, y = oy;
        const gravity = 0.35;
        const bounce = 0.55;
        const floor = innerHeight + 40;
        let life = 0;
        const maxLife = 220;

        const frame = () => {
          vy += gravity;
          x += vx;
          y += vy;
          if (y > floor - size) { y = floor - size; vy *= -bounce; vx *= 0.7; }
          el.style.transform = `translate(${x - ox}px, ${y - oy}px)`;
          life++;
          if (life < maxLife && (Math.abs(vx) > 0.2 || Math.abs(vy) > 0.2 || y < floor - size - 1)) {
            requestAnimationFrame(frame);
          } else {
            el.style.transition = 'opacity .4s ease';
            el.style.opacity = '0';
            setTimeout(() => el.remove(), 400);
          }
        };
        requestAnimationFrame(frame);
      }
    });
  }

  // ---------- Draggable pixel doodles ----------
  const doodleLayer = document.getElementById('doodles');
  if (doodleLayer) {
    const ring = document.getElementById('cursorRing');
    let topZ = 1;
    doodleLayer.querySelectorAll('.doodle').forEach(el => {
      if (ring) {
        el.addEventListener('mouseenter', () => ring.classList.add('hover'));
        el.addEventListener('mouseleave', () => ring.classList.remove('hover'));
      }
      el.addEventListener('pointerdown', (e) => {
        e.preventDefault();
        el.setPointerCapture(e.pointerId);
        const layer = doodleLayer.getBoundingClientRect();
        const box = el.getBoundingClientRect();
        // pin to pixel coordinates (drops the % / bottom-based starting position)
        el.style.left = (box.left - layer.left) + 'px';
        el.style.top = (box.top - layer.top) + 'px';
        el.style.bottom = 'auto';
        el.style.zIndex = ++topZ;
        el.style.animation = 'none';
        el.style.opacity = 1;
        el.classList.add('dragging');
        const offX = e.clientX - box.left, offY = e.clientY - box.top;

        const move = (ev) => {
          const r = doodleLayer.getBoundingClientRect();
          const maxX = r.width - el.offsetWidth, maxY = r.height - el.offsetHeight;
          el.style.left = Math.max(0, Math.min(maxX, ev.clientX - r.left - offX)) + 'px';
          el.style.top = Math.max(0, Math.min(maxY, ev.clientY - r.top - offY)) + 'px';
        };
        const up = () => {
          el.classList.remove('dragging');
          el.removeEventListener('pointermove', move);
          el.removeEventListener('pointerup', up);
          el.removeEventListener('pointercancel', up);
        };
        el.addEventListener('pointermove', move);
        el.addEventListener('pointerup', up);
        el.addEventListener('pointercancel', up);
      });
    });
  }

  // ---------- Project modal ----------
  const modal = document.getElementById('projectModal');
  const modalVisual = document.getElementById('modalVisual');
  const modalTitle = document.getElementById('modalTitle');
  const modalDesc = document.getElementById('modalDesc');
  const modalYear = document.getElementById('modalYear');
  const modalTags = document.getElementById('modalTags');
  const modalClose = document.getElementById('modalClose');
  const modalBackdrop = document.getElementById('modalBackdrop');

  const openModal = (card) => {
    const visualClass = card.querySelector('.work-visual').className.match(/pg-\d/)[0];
    modalVisual.className = 'modal-visual ' + visualClass;
    modalTitle.textContent = card.dataset.title || '';
    modalDesc.textContent = card.dataset.desc || '';
    modalYear.textContent = card.dataset.year || '';
    modalTags.innerHTML = '';
    (card.dataset.tags || '').split(',').filter(Boolean).forEach(t => {
      const span = document.createElement('span');
      span.textContent = t.trim();
      modalTags.appendChild(span);
    });
    modal.classList.add('open');
    modal.setAttribute('aria-hidden', 'false');
    document.body.style.overflow = 'hidden';
  };
  const closeModal = () => {
    modal.classList.remove('open');
    modal.setAttribute('aria-hidden', 'true');
    document.body.style.overflow = '';
  };

  document.querySelectorAll('button.work-card').forEach(card => {
    card.addEventListener('click', () => openModal(card));
  });
  if (modalClose) modalClose.addEventListener('click', closeModal);
  if (modalBackdrop) modalBackdrop.addEventListener('click', closeModal);
  window.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && modal.classList.contains('open')) closeModal();
  });
})();

/* ---------- About: full-width photo slideshow ---------- */
(() => {
  const show = document.getElementById('abShow'); if (!show) return;
  const setVw = () => document.documentElement.style.setProperty('--vw', document.documentElement.clientWidth + 'px');
  setVw(); addEventListener('resize', setVw);
  const slides = [...show.querySelectorAll('.ab-slide')]; const dotsWrap = show.querySelector('.ab-dots');
  if (slides.length < 2) { show.querySelectorAll('.ab-nav,.ab-dots').forEach(e => e.remove()); return; }
  dotsWrap.innerHTML = slides.map((_, i) => `<button class="ab-dot" aria-label="Photo ${i + 1}"></button>`).join('');
  const dots = [...dotsWrap.children];
  let i = 0, timer = 0, paused = false;
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const go = n => {
    i = (n + slides.length) % slides.length;
    slides.forEach((s, k) => { s.classList.toggle('is-on', k === i); s.setAttribute('aria-hidden', k !== i); });
    dots.forEach((d, k) => { d.classList.toggle('is-on', k === i); d.setAttribute('aria-current', k === i); });
    restart();
  };
  const restart = () => { clearTimeout(timer); if (!reduce && !paused) timer = setTimeout(() => go(i + 1), 5000); };
  show.querySelector('.ab-prev').addEventListener('click', () => go(i - 1));
  show.querySelector('.ab-next').addEventListener('click', () => go(i + 1));
  dots.forEach((d, k) => d.addEventListener('click', () => go(k)));
  show.addEventListener('mouseenter', () => { paused = true; clearTimeout(timer); });
  show.addEventListener('mouseleave', () => { paused = false; restart(); });
  let tx = null;
  show.addEventListener('touchstart', e => { tx = e.touches[0].clientX; }, { passive: true });
  show.addEventListener('touchend', e => { if (tx == null) return; const dx = e.changedTouches[0].clientX - tx; if (Math.abs(dx) > 40) go(i + (dx < 0 ? 1 : -1)); tx = null; });
  document.addEventListener('visibilitychange', () => document.hidden ? clearTimeout(timer) : restart());
  go(0);
})();
