// Line-art hero, animated like the old 3D printer: the gantry rises with every printed layer, the head
// slides back and forth, the spool turns, the current layer glows, and a faint preview shows what's coming.
// Each finished print (a bubble-letter cloud with the job) flies to its stop on the roadmap and the car
// drives there. After the last job the car reaches the finish, then the journey starts again.
(() => {
  const printer = document.getElementById('lhPrinter');
  const print = document.getElementById('lhPrint');
  const track = document.getElementById('rmTrack');
  if (!printer || !print || !track) return;
  const $ = id => document.getElementById(id);
  const gantry = $('rigGantry'), head = $('rigHead'), feed = $('rigFeed'), hub = $('rigHub');
  const car = $('rmCar'), now = $('lhNow'), bar = $('lhBar');
  const stops = [...track.querySelectorAll('.rm-stop')];
  const jobs = [...track.querySelectorAll('.rm-slot')].map(slot => ({ slot, title: slot.dataset.title, role: slot.dataset.job }));
  const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const wait = ms => new Promise(r => setTimeout(r, ms));
  const NS = 'http://www.w3.org/2000/svg';
  const el = (tag, attrs, parent) => {
    const e = document.createElementNS(NS, tag);
    for (const k in attrs) e.setAttribute(k, attrs[k]);
    if (parent) parent.appendChild(e);
    return e;
  };

  // tubes are a wide black stroke with a narrower white one on top
  const feedIn = feed.cloneNode(); feedIn.removeAttribute('id'); feedIn.classList.add('rig-tube-in'); feed.after(feedIn);
  gantry.querySelectorAll('.rig-tube').forEach(t => { const c = t.cloneNode(); c.classList.add('rig-tube-in'); t.after(c); });

  // ------------------------------------------------ bubble-letter cloud: white letters, black outline, white halo,
  // black outer contour that merges with a scalloped cloud holding the role (like the drawing)
  const measurer = el('svg', { width: 10, height: 10, style: 'position:absolute;left:-9999px;top:0;visibility:hidden' });
  document.body.appendChild(measurer);
  function textWidth(str, size, weight) {
    const t = el('text', { 'font-size': size, 'font-weight': weight, style: "font-family:'Fredoka','Satoshi',sans-serif" }, measurer);
    t.textContent = str;
    const w = t.getComputedTextLength(); t.remove(); return w;
  }
  function makeCloud(title, role) {
    const T = 100, R = 58, a = 7, b = 8, c = 10;
    const tw = textWidth(title, T, 700), rw = textWidth(role, R, 600);
    const ch = 118, cw = Math.max(rw + 120, tw * 0.8, 300), x0 = -cw / 2, r = 23;
    // cloud = pill + bumps along its edge
    const bumps = [];
    const n = Math.max(3, Math.round((cw - ch) / (r * 1.7)));
    for (let i = 0; i <= n; i++) {
      const x = x0 + ch / 2 + (cw - ch) * i / n;
      bumps.push([x, 9], [x, ch - 9]);
    }
    for (const s of [-1, 1]) for (const ang of [-55, 0, 55]) {
      const A = ang * Math.PI / 180;
      bumps.push([s * (cw / 2 - ch / 2) + s * Math.cos(A) * (ch / 2 - 9), ch / 2 + Math.sin(A) * (ch / 2 - 9)]);
    }
    const W = Math.max(tw + 2 * (a + b + c), cw + 2 * (r + c)) + 16;
    const top = -T * 0.74 - (a + b + c) - 6, bottom = ch + r + c - 6;
    const svg = el('svg', { viewBox: `${-W / 2} ${top} ${W} ${bottom - top}`, preserveAspectRatio: 'xMidYMax meet', class: 'jcloud' });
    const cloud = (g, grow, fill) => {
      el('rect', { x: x0 - grow, y: 9 - grow, width: cw + 2 * grow, height: ch - 18 + 2 * grow, rx: ch / 2 - 9 + grow, fill }, g);
      bumps.forEach(([x, y]) => el('circle', { cx: x.toFixed(1), cy: y.toFixed(1), r: r + grow, fill }, g));
    };
    const word = (g, attrs) => { const t = el('text', Object.assign({ x: 0, y: 14, 'text-anchor': 'middle', 'font-size': T, 'font-weight': 700, 'stroke-linejoin': 'round' }, attrs), g); t.textContent = title; };
    const g1 = el('g', {}, svg); cloud(g1, c, '#111'); word(g1, { fill: '#111', stroke: '#111', 'stroke-width': 2 * (a + b + c) });
    const g2 = el('g', {}, svg); cloud(g2, 0, '#fff'); word(g2, { fill: '#fff', stroke: '#fff', 'stroke-width': 2 * (a + b) });
    word(svg, { fill: '#fff', stroke: '#111', 'stroke-width': 2 * a, 'paint-order': 'stroke' });
    const rt = el('text', { x: 0, y: ch / 2 + R * 0.36 + 4, 'text-anchor': 'middle', 'font-size': R, 'font-weight': 600, fill: '#111' }, svg);
    rt.textContent = role;
    return svg;
  }

  // ------------------------------------------------ rig pose: dy = gantry drop (image px), s = head travel along the bar
  const SLOPE = 0.227;
  let pose = { dy: 0, s: 150 }, spin = 0;
  function setPose(dy, s) {
    pose = { dy, s };
    gantry.setAttribute('transform', `translate(0 ${dy.toFixed(1)})`);
    const hy = dy + s * SLOPE;
    head.setAttribute('transform', `translate(${s.toFixed(1)} ${hy.toFixed(1)})`);
    const ex = 648 + s, ey = 476 + hy;                       // top of the head
    const d = `M655 428 C655 ${(428 + ey) / 2} ${ex} ${(428 + ey) / 2 - 20} ${ex} ${ey}`;
    feed.setAttribute('d', d); feedIn.setAttribute('d', d);
  }
  (function spinHub() {
    hub.setAttribute('transform', `translate(338 650) scale(.62 1) rotate(${spin.toFixed(1)})`);
    if (!still) { spin += printer.classList.contains('busy') ? 2.2 : 0.25; requestAnimationFrame(spinHub); }
  })();

  // print box in image coordinates: top 55.2%, height 16.4% of 1325, image offset 5
  const BOX_TOP = 0.552 * 1325 + 5, BOX_H = 0.164 * 1325, NOZZLE = 728;
  const setCut = k => print.style.setProperty('--cut', (k * 100).toFixed(2) + '%');   // k: 1 = nothing printed

  let made = null, shapeTop = 0;                              // fraction of the box where the cloud's art starts
  function load(job) {
    print.innerHTML = '';
    const ghost = makeCloud(job.title, job.role); ghost.classList.add('ghost');
    made = makeCloud(job.title, job.role); made.classList.add('made');
    print.append(ghost, made, Object.assign(document.createElement('i'), { className: 'layer' }));
    const vb = made.viewBox.baseVal, box = print.getBoundingClientRect();
    const scale = Math.min(box.width / vb.width, box.height / vb.height);
    shapeTop = 1 - vb.height * scale / box.height;
  }

  // ------------------------------------------------ car + roadmap
  let at = 0;
  function park(i, drive = true) {
    at = i;
    const dot = stops[i].querySelector('.rm-dot').getBoundingClientRect(), box = track.getBoundingClientRect();
    if (!drive) car.style.transition = 'none';
    car.style.left = (dot.left + dot.width / 2 - box.left - 12) + 'px';
    stops.forEach((s, k) => s.classList.toggle('here', k === i));
    if (!drive) { void car.offsetWidth; car.style.transition = ''; return; }
    car.classList.add('driving');
    setTimeout(() => car.classList.remove('driving'), 1100);
  }
  addEventListener('resize', () => park(at, false));

  function fly(job) {
    const from = made.getBoundingClientRect(), to = job.slot.getBoundingClientRect();
    const c = made.cloneNode(true);
    c.classList.remove('made'); c.classList.add('flying');
    Object.assign(c.style, { left: from.left + 'px', top: from.top + 'px', width: from.width + 'px', height: from.height + 'px', transformOrigin: '0 0' });
    document.body.appendChild(c);
    print.innerHTML = '';
    const sx = to.width / from.width, sy = to.height / from.height, dx = to.left - from.left, dy = to.top - from.top;
    return c.animate([
      { transform: 'translate(0,0) scale(1,1)' },
      { transform: `translate(${dx * 0.5}px,${Math.min(dy * 0.35, -40)}px) scale(${(1 + sx) / 2},${(1 + sy) / 2}) rotate(-4deg)`, offset: 0.45 },
      { transform: `translate(${dx}px,${dy}px) scale(${sx},${sy})` },
    ], { duration: 950, easing: 'cubic-bezier(.45,0,.3,1)' }).finished.then(() => { c.remove(); job.slot.classList.add('filled'); });
  }

  // ------------------------------------------------ print one job, like the 3D printer did
  function printJob(ms) {
    return new Promise(done => {
      const t0 = performance.now();
      printer.classList.add('busy');
      print.style.setProperty('--head', 1);
      (function step(t) {
        const k = Math.min(1, (t - t0) / ms);
        const layers = 18, layered = Math.ceil(k * layers) / layers;
        const cut = shapeTop + (1 - shapeTop) * (1 - layered);           // 1 → shapeTop
        setCut(cut);
        bar.style.width = (k * 100).toFixed(1) + '%';
        const layerY = BOX_TOP + cut * BOX_H;                            // nozzle rides on the current layer
        const s = Math.sin((t - t0) / 1000 * 5.2) * 120;
        setPose(layerY - NOZZLE - s * SLOPE, s);
        if (k < 1) requestAnimationFrame(step);
        else { printer.classList.remove('busy'); print.style.setProperty('--head', 0); done(); }
      })(t0);
    });
  }
  function moveTo(dy, s, ms) {                                           // eased move (lower before / park after)
    const a = { ...pose }, t0 = performance.now();
    return new Promise(done => (function step(t) {
      const k = Math.min(1, (t - t0) / ms), e = k < 0.5 ? 2 * k * k : 1 - (-2 * k + 2) ** 2 / 2;
      setPose(a.dy + (dy - a.dy) * e, a.s + (s - a.s) * e);
      k < 1 ? requestAnimationFrame(step) : done();
    })(t0));
  }

  const fill = () => jobs.forEach(j => { j.slot.innerHTML = ''; j.slot.appendChild(makeCloud(j.title, j.role)); });

  (document.fonts ? Promise.all([document.fonts.load("700 100px Fredoka"), document.fonts.load("600 58px Fredoka")]) : Promise.resolve())
    .catch(() => {}).then(async () => {
      fill();
      setPose(0, 150);
      park(0, false);
      if (still) {
        jobs.forEach(j => j.slot.classList.add('filled'));
        load(jobs[0]); setCut(shapeTop);
        park(stops.length - 1, false);
        return;
      }
      await wait(1200);                                                  // let the loader finish
      for (;;) {
        for (let i = 0; i < jobs.length; i++) {
          const j = jobs[i];
          load(j); setCut(1);
          now.textContent = j.title; bar.style.width = '0';
          await moveTo(BOX_TOP + BOX_H - NOZZLE, 0, 700);               // nozzle down to the bed
          await printJob(3600);
          await moveTo(0, 150, 650);                                     // gantry up, head parks at the side
          await wait(350);
          park(i + 1);
          await fly(j);
          await wait(700);
        }
        park(stops.length - 1);                                          // the finish: next stop, UW MHCI+D
        await wait(1100);
        const end = stops[stops.length - 1];
        end.classList.remove('cheer'); void end.offsetWidth; end.classList.add('cheer');
        now.textContent = 'Next: UW MHCI+D';
        await wait(4200);
        end.classList.remove('cheer');
        jobs.forEach(j => j.slot.classList.remove('filled'));
        park(0);
        await wait(1600);
      }
    });
})();
