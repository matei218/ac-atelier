/* Interactions only; content, artwork and responsive layout live in HTML/CSS. */
(() => {
  const paper = document.getElementById('paper');
  const languageButtons = document.querySelectorAll('.language-buttons button');
  const translatable = document.querySelectorAll('[data-ro]');
  function copy(element, ro, en) {
    element.dataset.ro = ro;
    element.dataset.en = en;
    element.textContent = document.documentElement.lang === 'en' ? en : ro;
  }
  languageButtons.forEach(button => button.addEventListener('click', () => {
    const lang = button.lang;
    document.documentElement.lang = lang;
    translatable.forEach(element => { element.textContent = element.dataset[lang]; });
    const status = document.querySelector('.form-status');
    if (status.dataset[lang]) status.textContent = status.dataset[lang];
    languageButtons.forEach(item => item.setAttribute('aria-pressed', String(item === button)));
    scheduleDraw();
  }));

  // Opens the visitor's email app with the message ready to send to Ana.
  const form = document.querySelector('.contact-form');
  const inbox = 'ana.cornea10@gmail.com';
  form.addEventListener('submit', event => {
    event.preventDefault();
    const name = form.elements.namedItem('name');
    const email = form.elements.namedItem('email');
    const message = form.elements.namedItem('message');
    for (const field of [name, email, message]) {
      field.value = field.value.trim();
    }
    if (!form.reportValidity()) return;
    const ro = document.documentElement.lang === 'ro';
    const subject = ro ? `Mesaj de la ${name.value}` : `Message from ${name.value}`;
    const body = `${message.value}\n\n${name.value}\n${email.value}`;
    window.location.href = `mailto:${inbox}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;
    copy(form.querySelector('.form-status'),
      `Dacă aplicația de email nu s-a deschis, scrie-mi la ${inbox}.`,
      `If your email app didn't open, write to me at ${inbox}.`);
  });
  form.addEventListener('input', () => {
    copy(form.querySelector('.form-status'), '', '');
  });

  // Drawings are drawn in, line by line, when they scroll into view.
  const motionOK = () => !window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const drawings = paper.querySelectorAll('.step-illustration svg, .drawn-pattern svg, .drawn-tool svg');
  drawings.forEach(svg => {
    let i = 0;
    svg.querySelectorAll('path, ellipse, circle, rect').forEach(shape => {
      if (shape.matches('.paper-fill, .cloth-fill, .seam-stroke, .pin-fill, .accent-stroke, .fine-stroke')) return;
      shape.setAttribute('pathLength', '1');
      shape.classList.add('draw-line');
      shape.style.setProperty('--i', String(i++));
    });
  });
  const drawTargets = [...paper.querySelectorAll('.process article, .hero-pattern, .hero .drawn-tool')];
  if ('IntersectionObserver' in window && motionOK()) {
    drawTargets.forEach(el => el.classList.add('will-draw'));
    const drawObserver = new IntersectionObserver(entries => entries.forEach(entry => {
      if (!entry.isIntersecting) return;
      entry.target.classList.add('is-drawn');
      drawObserver.unobserve(entry.target);
    }), { rootMargin: '0px 0px -12% 0px' });
    drawTargets.forEach(el => drawObserver.observe(el));
  }

  // Pinned cards sway with scroll speed and settle back like hanging paper.
  const cards = [...paper.querySelectorAll('.gallery figure, .story .about-snapshot')];
  const swing = cards.map((card, index) => ({ card, angle: 0, speed: 0, side: index % 2 ? -1 : 1, weight: 1 + (index % 3) * .25 }));
  let swayFrame = 0;
  let swayLastY = window.scrollY;
  function sway() {
    const delta = window.scrollY - swayLastY;
    swayLastY = window.scrollY;
    const push = Math.max(-40, Math.min(40, delta)) * .012;
    let moving = Math.abs(delta) > .5;
    swing.forEach(item => {
      item.speed += push * item.side * item.weight - item.angle * .06;
      item.speed *= .88;
      item.angle = Math.max(-3.5, Math.min(3.5, item.angle + item.speed));
      if (Math.abs(item.angle) > .01 || Math.abs(item.speed) > .01) moving = true;
      item.card.style.setProperty('--sway', `${item.angle.toFixed(3)}deg`);
    });
    swayFrame = moving ? requestAnimationFrame(sway) : 0;
  }
  window.addEventListener('scroll', () => {
    if (!swayFrame && motionOK()) swayFrame = requestAnimationFrame(sway);
  }, { passive: true });

  // A responsive SVG path needs measured endpoints to meet the title and signature.
  const thread = paper.querySelector('.cutting-thread');
  const path = thread.querySelector('path');
  const scissors = thread.querySelector('.scroll-scissors');
  // The scissors travel in a fixed layer above the page, so they can start
  // from the scissors "r" in the header logo and then follow the thread.
  const overlay = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  overlay.setAttribute('class', 'scissors-overlay');
  overlay.setAttribute('aria-hidden', 'true');
  overlay.setAttribute('focusable', 'false');
  overlay.appendChild(scissors);
  document.body.appendChild(overlay);
  const logo = document.querySelector('.site-menu .logo');
  const logoR = logo && logo.querySelector('.scissor-r');
  const setState = (name, on) => { thread.classList.toggle(name, on); overlay.classList.toggle(name, on); };
  // The first stretch of thread runs from the logo's r down to where the page's thread begins.
  // It sits in its own fixed layer so it can be seen over the header at the top of the page.
  const NS = 'http://www.w3.org/2000/svg';
  const leadLayer = document.createElementNS(NS, 'svg');
  leadLayer.setAttribute('class', 'thread-lead');
  leadLayer.setAttribute('aria-hidden', 'true');
  leadLayer.setAttribute('focusable', 'false');
  const leadClip = document.createElementNS(NS, 'clipPath');
  leadClip.id = 'thread-lead-clip';
  const leadClipRect = document.createElementNS(NS, 'rect');
  leadClip.appendChild(leadClipRect);
  const leadPath = document.createElementNS(NS, 'path');
  leadPath.setAttribute('clip-path', 'url(#thread-lead-clip)');
  leadLayer.append(leadClip, leadPath);
  if (logoR) document.body.appendChild(leadLayer);
  const menu = document.querySelector('.site-menu');
  let pathStartX = 0;
  let leadLength = 0;
  let reachPx = 160;
  // The scissors finish the lead before its end tucks under the header bar.
  function leadReach() { return reachPx; }
  function drawLead() {
    if (!logoR || !totalLength) return;
    const box = paper.getBoundingClientRect();
    // The r sits in the sticky header, so it stays put while the page thread scrolls up to meet it.
    const r = logoR.getBoundingClientRect();
    const rx = r.left + r.width * .38;
    const ry = r.top + r.height * .55;
    const sx = box.left + pathStartX;
    const sy = box.top + startY;
    const k = Math.max(20, (sy - ry) * .55);
    leadPath.setAttribute('d', `M ${rx} ${ry} C ${rx} ${ry + k}, ${sx} ${sy - k}, ${sx} ${sy}`);
    leadLength = leadPath.getTotalLength();
    // Once you scroll, the part of the lead that sits behind the header bar slides away under it.
    const bar = menu ? menu.getBoundingClientRect().bottom : 0;
    reachPx = Math.max(50, sy + window.scrollY - bar - 14);
    const hide = Math.min(1, window.scrollY / 24) * bar;
    leadClipRect.setAttribute('x', '0');
    leadClipRect.setAttribute('y', String(hide));
    leadClipRect.setAttribute('width', String(window.innerWidth));
    leadClipRect.setAttribute('height', String(Math.max(0, window.innerHeight - hide)));
  }
  const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
  let totalLength = 0;
  let startY = 0;
  let endY = 0;
  let samples = [];
  let scrollRange = 1;
  let scissorScale = .85;
  let lastScrollY = window.scrollY;
  let direction = 1;
  let scrollFrame;
  let hideTimer;
  function positionScissors() {
    if (!totalLength || reducedMotion.matches) return;
    drawLead();
    const reach = logoR ? leadReach() : 0;
    const progress = Math.max(0, Math.min(1, (window.scrollY - reach) / Math.max(1, scrollRange - reach)));
    const targetY = startY + (endY - startY) * progress;
    setState('at-endpoint', progress >= .998);
    setState('at-start', window.scrollY <= 1 && !!logoR);
    // Path Y is monotonic: find the point at the reader's viewport position.
    let low = 0;
    let high = samples.length - 1;
    while (high - low > 1) {
      const middle = (low + high) >> 1;
      if (samples[middle].y < targetY) low = middle;
      else high = middle;
    }
    const first = samples[low];
    const last = samples[high];
    const fraction = Math.max(0, Math.min(1, (targetY - first.y) / Math.max(.001, last.y - first.y)));
    const distance = progress === 0 ? 0 : progress === 1 ? totalLength : first.distance + fraction * (last.distance - first.distance);
    const point = path.getPointAtLength(distance);
    const before = path.getPointAtLength(Math.max(0, distance - 2));
    const after = path.getPointAtLength(Math.min(totalLength, distance + 2));
    let angle = Math.atan2(after.y - before.y, after.x - before.x) * 180 / Math.PI + (direction < 0 ? 180 : 0);
    const box = paper.getBoundingClientRect();
    let x = box.left + point.x;
    let y = box.top + point.y;
    let scale = scissorScale;
    // Over the first stretch of scrolling, the scissors leave the logo's "r",
    // follow the lead thread down, and then carry on along the page's thread.
    if (logoR && window.scrollY < reach && leadLength) {
      const t = Math.min(1, window.scrollY / reach);
      const lift = t * t * (3 - 2 * t);
      const at = leadLength * lift;
      const p = leadPath.getPointAtLength(at);
      const p0 = leadPath.getPointAtLength(Math.max(0, at - 2));
      const p1 = leadPath.getPointAtLength(Math.min(leadLength, at + 2));
      x = p.x;
      y = p.y;
      angle = Math.atan2(p1.y - p0.y, p1.x - p0.x) * 180 / Math.PI + (direction < 0 ? 180 : 0);
      const rScale = logoR.getBoundingClientRect().height / 50;
      scale = rScale + (scissorScale - rScale) * lift;
      // The r fades out as the scissors lift off, then eases back in as they move away.
      const away = lift <= 0 ? 0 : lift < .12 ? lift / .12 : Math.max(0, 1 - (lift - .12) / .6);
      logoR.style.opacity = overlay.classList.contains('is-cutting') ? String(1 - away * away * (3 - 2 * away)) : '';
    } else if (logoR) {
      logoR.style.opacity = '';
    }
    // Above the header while on the lead, then back behind the page content like the thread.
    overlay.classList.toggle('leaving-logo', !!logoR && window.scrollY < reach);
    scissors.setAttribute('transform', `translate(${x} ${y}) rotate(${angle}) scale(${scale})`);
  }
  window.addEventListener('scroll', () => {
    direction = window.scrollY < lastScrollY ? -1 : 1;
    lastScrollY = window.scrollY;
    if (reducedMotion.matches) return;
    setState('is-cutting', true);
    clearTimeout(hideTimer);
    hideTimer = setTimeout(() => {
      setState('is-cutting', false);
      if (logoR) logoR.style.opacity = '';
    }, 220);
    cancelAnimationFrame(scrollFrame);
    scrollFrame = requestAnimationFrame(positionScissors);
  }, { passive: true });
  reducedMotion.addEventListener('change', () => {
    setState('is-cutting', false);
    cancelAnimationFrame(scrollFrame);
    clearTimeout(hideTimer);
    if (!reducedMotion.matches) positionScissors();
  });
  function drawThread() {
    const rect = paper.getBoundingClientRect();
    const width = rect.width;
    const height = paper.offsetHeight;
    thread.setAttribute('viewBox', `0 0 ${width} ${height}`);
    thread.setAttribute('width', String(width));
    thread.setAttribute('height', String(height));
    // Broad free curves remain visible through text and pass behind images.
    const heading = paper.querySelector('.hero h1').getBoundingClientRect();
    const signature = paper.querySelector('.signature-footer span').getBoundingClientRect();
    const compact = width < 720;
    // Park mobile scissors in the open space above the headline, not across
    // the page edge or underneath the headline's opaque text surface.
    startY = compact ? Math.max(26, heading.top - rect.top - 30) : heading.top - rect.top + 30;
    endY = Math.min(height - 20, signature.bottom - rect.top + 20);
    const startX = pathStartX = compact ? Math.max(28, heading.left - rect.left + 26) : Math.max(26, heading.left - rect.left - 24);
    const endX = signature.left - rect.left + signature.width / 2;
    const swings = [0.84, 0.24, 0.77, 0.15, 0.82, 0.3, endX / width];
    let x = startX;
    let y = startY;
    let d = `M ${x} ${y}`;
    swings.forEach((fraction, index) => {
      const nextX = width * fraction;
      const nextY = startY + (endY - startY) * (index + 1) / swings.length;
      const span = nextY - y;
      d += ` C ${x} ${y + span * .55}, ${nextX} ${nextY - span * .55}, ${nextX} ${nextY}`;
      x = nextX;
      y = nextY;
    });
    path.setAttribute('d', d);
    totalLength = path.getTotalLength();
    samples = Array.from({ length: 193 }, (_, i) => {
      const distance = totalLength * i / 192;
      return { distance, y: path.getPointAtLength(distance).y };
    });
    scissorScale = width < 650 ? .7 : .85;
    scrollRange = Math.max(1, document.documentElement.scrollHeight - window.innerHeight);
    positionScissors();
  }
  let frame;
  function scheduleDraw() {
    cancelAnimationFrame(frame);
    frame = requestAnimationFrame(drawThread);
  }
  if ('ResizeObserver' in window) new ResizeObserver(scheduleDraw).observe(paper);
  window.addEventListener('resize', scheduleDraw);
  paper.querySelectorAll('img').forEach(img => img.addEventListener('load', scheduleDraw));
  drawThread();
})();
