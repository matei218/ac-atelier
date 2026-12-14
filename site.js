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
  const NS = 'http://www.w3.org/2000/svg';
  const make = (tag, attrs, parent) => {
    const el = document.createElementNS(NS, tag);
    Object.entries(attrs).forEach(([key, value]) => el.setAttribute(key, value));
    if (parent) parent.appendChild(el);
    return el;
  };
  // Scrolling down, the scissors leave a real cut in the paper behind them.
  // Scrolling up, a needle stitches that cut closed again.
  const cut = make('g', { class: 'paper-cut' });
  thread.insertBefore(cut, scissors);
  const cutShadow = make('path', { class: 'cut-shadow' }, cut);
  const cutLift = make('path', { class: 'cut-lift' }, cut);
  const cutLine = make('path', { class: 'cut-line' }, cut);
  const seamLine = make('path', { class: 'seam-line' }, cut);
  const stitchMask = make('mask', { id: 'stitch-reach', maskUnits: 'userSpaceOnUse' }, cut);
  const stitchReach = make('path', { class: 'stitch-reach' }, stitchMask);
  const stitches = make('path', { class: 'stitches', mask: 'url(#stitch-reach)' }, cut);
  // Text punches a soft gap in the lines, so they pass behind words, never through them.
  const textGap = make('mask', { id: 'thread-text-gap', maskUnits: 'userSpaceOnUse' }, thread);
  path.setAttribute('mask', 'url(#thread-text-gap)');
  cut.setAttribute('mask', 'url(#thread-text-gap)');
  function drawTextGaps(rect, width, height) {
    textGap.replaceChildren();
    make('rect', { x: 0, y: 0, width, height, fill: '#fff' }, textGap);
    const walker = document.createTreeWalker(paper, NodeFilter.SHOW_TEXT, {
      acceptNode: node => node.nodeValue.trim() && !node.parentElement.closest('svg, script, style') ? NodeFilter.FILTER_ACCEPT : NodeFilter.FILTER_REJECT
    });
    const range = document.createRange();
    const pad = 7;
    const boxes = [...paper.querySelectorAll('.step-illustration svg')].map(el => el.getBoundingClientRect());
    while (walker.nextNode()) {
      range.selectNodeContents(walker.currentNode);
      boxes.push(...range.getClientRects());
    }
    {
      boxes.forEach(box => {
        if (!box.width || !box.height) return;
        make('rect', {
          x: box.left - rect.left - pad, y: box.top - rect.top - pad / 2,
          width: box.width + pad * 2, height: box.height + pad,
          rx: 6, fill: '#000'
        }, textGap);
      });
    }
  }
  const cutPaths = [cutShadow, cutLift, cutLine, seamLine, stitchReach, stitches];
  const needle = make('g', { class: 'scroll-needle' }, thread);
  const needleBody = make('g', { class: 'needle-body' }, needle);
  make('path', { class: 'needle-thread', d: 'M-19 0C-30-9-40 8-56 1' }, needleBody);
  make('path', { class: 'needle-steel', d: 'M23 0-20-1.7Q-25 0-20 1.7Z' }, needleBody);
  make('ellipse', { class: 'needle-eye', cx: '-19', cy: '0', rx: '2.6', ry: '.6' }, needleBody);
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
  // Cut and seam are kept as fractions of the thread, so they survive a resize.
  // The open cut runs from the start to openEnd, the sewn seam from openEnd to cutEnd.
  let openEnd = -1;
  let cutEnd = 0;
  let snip = null;
  function showRange(el, from, to) {
    const length = Math.max(0, to - from);
    el.setAttribute('stroke-dasharray', length < .5 ? `0 ${totalLength + 10}` : `0 ${from} ${length} ${totalLength + 10}`);
  }
  function drawCut() {
    const open = openEnd * totalLength;
    const end = cutEnd * totalLength;
    [cutShadow, cutLift, cutLine].forEach(el => showRange(el, 0, open));
    showRange(seamLine, open, end);
    showRange(stitchReach, open, end);
    if (snip) snip.figure.classList.toggle('tape-snipped', open >= snip.distance);
  }
  function distanceAtY(targetY) {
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
    return first.distance + fraction * (last.distance - first.distance);
  }
  function positionScissors(fromScroll) {
    if (!totalLength || reducedMotion.matches) return;
    const progress = Math.max(0, Math.min(1, window.scrollY / scrollRange));
    const targetY = startY + (endY - startY) * progress;
    thread.classList.toggle('at-endpoint', progress <= .002 || progress >= .998);
    // Path Y is monotonic: find the point at the reader's viewport position.
    const distance = progress === 0 ? 0 : progress === 1 ? totalLength : distanceAtY(targetY);
    const point = path.getPointAtLength(distance);
    const before = path.getPointAtLength(Math.max(0, distance - 2));
    const after = path.getPointAtLength(Math.min(totalLength, distance + 2));
    const angle = Math.atan2(after.y - before.y, after.x - before.x) * 180 / Math.PI + (direction < 0 ? 180 : 0);
    const transform = `translate(${point.x} ${point.y}) rotate(${angle}) scale(${scissorScale})`;
    scissors.setAttribute('transform', transform);
    needle.setAttribute('transform', transform);
    const at = distance / totalLength;
    if (openEnd < 0) {
      // Arriving part way down the page, the paper above is already cut.
      openEnd = cutEnd = at;
    } else if (fromScroll === true) {
      if (direction > 0) {
        openEnd = Math.max(openEnd, at);
        cutEnd = Math.max(cutEnd, at);
      } else {
        openEnd = Math.min(openEnd, at);
      }
    }
    drawCut();
  }
  window.addEventListener('scroll', () => {
    direction = window.scrollY < lastScrollY ? -1 : 1;
    lastScrollY = window.scrollY;
    if (reducedMotion.matches) return;
    thread.classList.add('is-cutting');
    thread.classList.toggle('is-sewing', direction < 0);
    clearTimeout(hideTimer);
    hideTimer = setTimeout(() => thread.classList.remove('is-cutting', 'is-sewing'), 220);
    cancelAnimationFrame(scrollFrame);
    scrollFrame = requestAnimationFrame(() => positionScissors(true));
  }, { passive: true });
  reducedMotion.addEventListener('change', () => {
    thread.classList.remove('is-cutting', 'is-sewing');
    cancelAnimationFrame(scrollFrame);
    clearTimeout(hideTimer);
    if (reducedMotion.matches) {
      [cutShadow, cutLift, cutLine, seamLine, stitchReach].forEach(el => el.setAttribute('stroke-dasharray', `0 ${totalLength + 10}`));
      if (snip) snip.figure.classList.remove('tape-snipped');
    } else positionScissors();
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
    const startX = compact ? Math.max(28, heading.left - rect.left + 26) : Math.max(26, heading.left - rect.left - 24);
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
    drawTextGaps(rect, width, height);
    cutPaths.forEach(el => el.setAttribute('d', d));
    totalLength = path.getTotalLength();
    samples = Array.from({ length: 193 }, (_, i) => {
      const distance = totalLength * i / 192;
      return { distance, y: path.getPointAtLength(distance).y };
    });
    // One pinned card gets its tape snipped when the cut passes it: the one the thread runs closest to.
    if (snip) snip.figure.classList.remove('tape-snipped');
    snip = null;
    paper.querySelectorAll('.gallery figure').forEach(figure => {
      const box = figure.getBoundingClientRect();
      const tapeY = box.top - rect.top + 2;
      const distance = distanceAtY(tapeY);
      const gap = Math.abs(path.getPointAtLength(distance).x - (box.left - rect.left + box.width * .4 + 32));
      if (!snip || gap < snip.gap) snip = { figure, distance, gap };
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
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(scheduleDraw);
  document.querySelectorAll('.language-buttons button').forEach(el => el.addEventListener('click', () => setTimeout(scheduleDraw, 50)));
})();
