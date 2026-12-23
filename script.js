/* Sim Racing Ecuador — interaction layer + GSAP ScrollTrigger scrollytelling.
   Progressive: navigation works without GSAP; all choreography is skipped under
   prefers-reduced-motion, leaving a calm, fully visible page. */
(() => {
  const root = document.documentElement;
  const $ = (selector, scope = document) => scope.querySelector(selector);
  const $$ = (selector, scope = document) => [...scope.querySelectorAll(selector)];
  const clamp = (value, min, max) => Math.min(max, Math.max(min, value));
  const pad = (value, length) => String(Math.round(value)).padStart(length, '0');

  const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
  const mobileNav = window.matchMedia('(max-width: 960px)');
  const hasGsap = typeof window.gsap !== 'undefined' && typeof window.ScrollTrigger !== 'undefined';
  const motion = hasGsap && !reduceMotion.matches;
  const isHome = root.dataset.page === 'home';

  const header = $('[data-header]');
  const menuToggle = $('#menu-toggle');
  const nav = $('#site-nav');
  const progressFill = $('.scroll-progress span');
  let lenis = null;
  let menuOpen = false;

  function createElement(tag, className = '', text = '') {
    const element = document.createElement(tag);
    if (className) element.className = className;
    if (text) element.textContent = text;
    return element;
  }

  /* ------------------------------------------------------------------------
     Navigation
  ------------------------------------------------------------------------ */
  function setMenu(open, { restoreFocus = false } = {}) {
    if (!menuToggle || !nav) return;
    menuOpen = open;
    menuToggle.setAttribute('aria-expanded', String(open));
    menuToggle.querySelector('.menu-toggle-label').textContent = open ? 'Cerrar' : 'Menú';
    nav.classList.toggle('is-open', open);
    header?.classList.toggle('menu-open', open);
    root.classList.toggle('menu-locked', open);
    if (open) {
      header?.classList.remove('is-hidden');
      lenis?.stop();
      window.setTimeout(() => nav.querySelector('a')?.focus({ preventScroll: true }), 120);
    } else {
      lenis?.start();
      if (restoreFocus) menuToggle.focus({ preventScroll: true });
    }
  }

  menuToggle?.addEventListener('click', () => setMenu(!menuOpen));
  nav?.addEventListener('click', (event) => {
    if (event.target.closest('a')) setMenu(false);
  });
  document.addEventListener('keydown', (event) => {
    if (event.key === 'Escape' && menuOpen) setMenu(false, { restoreFocus: true });
  });
  mobileNav.addEventListener?.('change', () => setMenu(false));

  /* ------------------------------------------------------------------------
     Header chrome: solid / hidden / light-on-light + reading progress
  ------------------------------------------------------------------------ */
  const surfaces = $$('main > section, .site-footer');
  surfaces.forEach((surface) => {
    const match = getComputedStyle(surface).backgroundColor.match(/[\d.]+/g);
    if (!match) return;
    const [r, g, b] = match.map(Number);
    const luminance = (0.2126 * r + 0.7152 * g + 0.0722 * b) / 255;
    surface.dataset.surface = luminance > 0.55 ? 'light' : 'dark';
  });

  let lastY = window.scrollY;
  let chromeFrame = 0;

  function updateChrome() {
    chromeFrame = 0;
    const y = window.scrollY;
    const max = Math.max(1, root.scrollHeight - window.innerHeight);
    if (progressFill) progressFill.style.transform = `scaleX(${clamp(y / max, 0, 1).toFixed(4)})`;
    if (!header) return;

    header.classList.toggle('is-solid', y > 24);
    if (Math.abs(y - lastY) > 4) {
      header.classList.toggle('is-hidden', y > lastY && y > 320 && !menuOpen);
      lastY = y;
    }

    const probe = (header.offsetHeight || 70) / 2;
    let light = false;
    for (const surface of surfaces) {
      const rect = surface.getBoundingClientRect();
      if (rect.top <= probe && rect.bottom > probe) {
        light = surface.dataset.surface === 'light';
        break;
      }
    }
    header.classList.toggle('is-light', light && !menuOpen);
  }

  const requestChrome = () => {
    if (!chromeFrame) chromeFrame = window.requestAnimationFrame(updateChrome);
  };
  window.addEventListener('scroll', requestChrome, { passive: true });
  window.addEventListener('resize', requestChrome);
  updateChrome();

  /* ------------------------------------------------------------------------
     Deferred card artwork (inner pages)
  ------------------------------------------------------------------------ */
  const deferredBackgrounds = [
    ['.moza-kit-parts article', 'optimized/kit-components-bg.webp'],
    ['.accessories-card-mods', 'optimized/accessories-mods-bg.webp'],
    ['.accessories-card-track', 'optimized/accessories-track-bg.webp'],
    ['.accessories-card-next', 'optimized/accessories-next-bg.webp'],
  ];
  const deferredTargets = [];
  deferredBackgrounds.forEach(([selector, source]) => {
    $$(selector).forEach((element) => {
      element.dataset.deferredBackground = source;
      deferredTargets.push(element);
    });
  });
  const applyBackground = (element) => {
    const source = element.dataset.deferredBackground;
    const image = new Image();
    image.decoding = 'async';
    image.src = source;
    image.decode().catch(() => undefined).then(() => {
      element.style.setProperty('--deferred-bg-image', `url("${source}")`);
    });
  };
  if (deferredTargets.length) {
    if ('IntersectionObserver' in window) {
      const observer = new IntersectionObserver((entries) => {
        entries.forEach((entry) => {
          if (!entry.isIntersecting) return;
          applyBackground(entry.target);
          observer.unobserve(entry.target);
        });
      }, { rootMargin: '600px 0px' });
      deferredTargets.forEach((element) => observer.observe(element));
    } else {
      deferredTargets.forEach(applyBackground);
    }
  }

  /* ------------------------------------------------------------------------
     Static fallback: no GSAP or reduced motion
  ------------------------------------------------------------------------ */
  // Layout, not motion: has to run for reduced-motion visitors too.
  initStackedTables();

  if (!motion) {
    root.classList.remove('motion-pending', 'intro-pending');
    $('.intro')?.remove();
    reduceMotion.addEventListener?.('change', () => window.location.reload());
    return;
  }

  /* ========================================================================
     Motion engine
  ======================================================================== */
  const { gsap, ScrollTrigger } = window;
  gsap.registerPlugin(ScrollTrigger);
  ScrollTrigger.config({ ignoreMobileResize: true });
  gsap.defaults({ ease: 'expo.out', duration: 1.2 });
  root.classList.add('motion-ready');
  reduceMotion.addEventListener?.('change', () => window.location.reload());

  if (typeof window.Lenis === 'function') {
    lenis = new window.Lenis({ lerp: 0.09, smoothWheel: true, wheelMultiplier: 1, syncTouch: false });
    lenis.on('scroll', ScrollTrigger.update);
    gsap.ticker.add((time) => lenis.raf(time * 1000));
    gsap.ticker.lagSmoothing(0);
  }

  // Smooth in-page anchors (also for index.html#... links while on the home page).
  document.addEventListener('click', (event) => {
    const link = event.target.closest('a[href*="#"]');
    if (!link || event.defaultPrevented || event.metaKey || event.ctrlKey || event.shiftKey) return;
    const url = new URL(link.href, window.location.href);
    const samePage = (path) => path.replace(/index\.html$/, '');
    if (samePage(url.pathname) !== samePage(window.location.pathname) || !url.hash) return;
    const target = document.getElementById(decodeURIComponent(url.hash.slice(1)));
    if (!target) return;
    event.preventDefault();
    if (lenis) lenis.scrollTo(target, { duration: 1.6, easing: (t) => 1 - Math.pow(1 - t, 4) });
    else target.scrollIntoView({ behavior: 'smooth' });
    if (link.classList.contains('skip-link') || target.id === 'contenido') {
      target.setAttribute('tabindex', '-1');
      target.focus({ preventScroll: true });
    }
    history.replaceState(null, '', url.hash);
  });

  /* ------------------------------------------------------------------------
     Text splitting (DOM-only, keeps accessible text intact)
  ------------------------------------------------------------------------ */
  function splitLines(element) {
    if (element.dataset.split) return $$('.split-line-inner', element);
    element.dataset.split = 'lines';
    const groups = [[]];
    [...element.childNodes].forEach((node) => {
      if (node.nodeName === 'BR') {
        groups.push([]);
        node.remove();
      } else {
        groups[groups.length - 1].push(node);
      }
    });
    const inners = [];
    groups.filter((group) => group.some((node) => node.textContent.trim())).forEach((group, index, all) => {
      const line = createElement('span', 'split-line');
      const inner = createElement('span', 'split-line-inner');
      group.forEach((node) => inner.append(node));
      if (index < all.length - 1) inner.append(document.createTextNode(' '));
      line.append(inner);
      element.append(line);
      inners.push(inner);
    });
    return inners;
  }

  function splitWords(element) {
    const words = [];
    const walk = (node) => {
      [...node.childNodes].forEach((child) => {
        if (child.nodeType === Node.TEXT_NODE) {
          const fragment = document.createDocumentFragment();
          child.textContent.split(/(\s+)/).forEach((part) => {
            if (!part) return;
            if (!part.trim()) {
              fragment.append(document.createTextNode(part));
              return;
            }
            const word = createElement('span', 'word', part);
            words.push(word);
            fragment.append(word);
          });
          child.replaceWith(fragment);
        } else if (child.nodeType === Node.ELEMENT_NODE) {
          walk(child);
        }
      });
    };
    walk(element);
    return words;
  }

  function splitChars(element) {
    const chars = [];
    const text = element.textContent;
    element.textContent = '';
    element.setAttribute('aria-label', text);
    [...text].forEach((character) => {
      if (character === ' ') {
        element.append(document.createTextNode(' '));
        return;
      }
      const char = createElement('span', 'char', character);
      char.setAttribute('aria-hidden', 'true');
      chars.push(char);
      element.append(char);
    });
    return chars;
  }

  /* ------------------------------------------------------------------------
     Number helpers: count-ups that land exactly on the original text
  ------------------------------------------------------------------------ */
  function parseFigure(text) {
    const match = text.match(/(\d[\d.,]*)/);
    if (!match) return null;
    const raw = match[1];
    const decimalComma = /,\d{1,2}$/.test(raw);
    const thousandsDot = /\.\d{3}(?!\d)/.test(raw) && !decimalComma;
    const value = Number(raw.replace(thousandsDot ? /\./g : /(?!)/g, '').replace(',', '.'));
    const decimals = decimalComma ? raw.split(',')[1].length : 0;
    return { prefix: text.slice(0, match.index), suffix: text.slice(match.index + raw.length), value, decimals, thousandsDot };
  }

  function formatFigure(figure, value) {
    let body = value.toFixed(figure.decimals);
    if (figure.decimals) body = body.replace('.', ',');
    if (figure.thousandsDot) body = body.replace(/\B(?=(\d{3})+(?!\d))/g, '.');
    return `${figure.prefix}${body}${figure.suffix}`;
  }

  function countUp(element, { scrollTrigger, delay = 0, duration = 1.8 } = {}) {
    const figure = parseFigure(element.textContent);
    if (!figure || !figure.value) return;
    const original = element.textContent;
    const state = { value: 0 };
    element.textContent = formatFigure(figure, 0);
    gsap.to(state, {
      value: figure.value,
      duration,
      delay,
      ease: 'power3.out',
      scrollTrigger,
      onUpdate: () => { element.textContent = formatFigure(figure, state.value); },
      onComplete: () => { element.textContent = original; },
    });
  }

  /* ------------------------------------------------------------------------
     Guide tables: on phones each row of a 3+ column table becomes a card.
     Labels come from the table head; without JavaScript the table stays as is.
  ------------------------------------------------------------------------ */
  function initStackedTables() {
    $$('.guide-table table').forEach((table) => {
      const labels = $$('thead th', table).map((cell) => cell.textContent.trim());
      if (labels.length < 3) return;
      // Roles keep the table semantics even though CSS changes the display.
      table.setAttribute('role', 'table');
      $$('thead, tbody', table).forEach((group) => group.setAttribute('role', 'rowgroup'));
      $$('tr', table).forEach((row) => {
        const inHead = Boolean(row.closest('thead'));
        row.setAttribute('role', 'row');
        [...row.cells].forEach((cell, index) => {
          const header = cell.tagName === 'TH';
          cell.setAttribute('role', header ? (inHead ? 'columnheader' : 'rowheader') : 'cell');
          if (inHead || index === 0) return;
          cell.setAttribute('data-label', labels[index] || '');
          // One wrapper, so mixed text and links stay together in the value column.
          const value = createElement('span');
          value.append(...cell.childNodes);
          cell.append(value);
        });
      });
      table.classList.add('is-stackable');
    });
  }

  /* ------------------------------------------------------------------------
     Home · intro (the flag lifts off the page, once per session)
  ------------------------------------------------------------------------ */
  function playIntro() {
    const intro = $('.intro');
    if (!intro || !root.classList.contains('intro-pending')) {
      intro?.remove();
      root.classList.remove('intro-pending');
      return Promise.resolve();
    }
    try { window.sessionStorage.setItem('sre-intro', '1'); } catch (error) { /* ignore */ }
    lenis?.stop();
    return new Promise((resolve) => {
      gsap.timeline({
        onComplete: () => {
          intro.remove();
          root.classList.remove('intro-pending');
          lenis?.start();
        },
      })
        .to($$('i', intro), { yPercent: -101, duration: 0.95, stagger: { each: 0.1, from: 'end' }, ease: 'expo.inOut' }, 0.15)
        .call(resolve, null, 0.55);
    });
  }

  /* ------------------------------------------------------------------------
     Home · hero entrance
  ------------------------------------------------------------------------ */
  function heroEntrance() {
    root.classList.remove('motion-pending');
    return gsap.timeline()
      .fromTo('.hero-title .line-inner', { yPercent: 112 }, { yPercent: 0, duration: 1.3, stagger: 0.09 }, 0)
      .fromTo('[data-hero-in]', { autoAlpha: 0, y: 24 }, { autoAlpha: 1, y: 0, duration: 1.1, stagger: 0.08 }, 0.35);
  }

  /* ------------------------------------------------------------------------
     Home · scroll-scrubbed frame sequence (cockpit to track)
  ------------------------------------------------------------------------ */
  const sequence = (() => {
    const frame = $('.ride-frame');
    const canvas = $('.hero-canvas');
    if (!frame || !canvas) return null;
    const context = canvas.getContext('2d');
    const total = 121;
    const frames = new Array(total);
    const loaded = new Array(total).fill(false);
    let target = 0;
    let drawn = -1;
    let ready = false;

    const saveData = Boolean(navigator.connection && navigator.connection.saveData);
    const order = [];
    const seen = new Set();
    const queue = (index) => {
      if (index < total && !seen.has(index)) {
        seen.add(index);
        order.push(index);
      }
    };
    queue(0);
    queue(total - 1);
    for (let step = 64; step >= (saveData ? 4 : 1); step /= 2) {
      for (let index = 0; index < total; index += step) queue(index);
    }

    function nearest(index) {
      if (loaded[index]) return index;
      for (let distance = 1; distance < total; distance += 1) {
        if (index - distance >= 0 && loaded[index - distance]) return index - distance;
        if (index + distance < total && loaded[index + distance]) return index + distance;
      }
      return -1;
    }

    function draw(force = false) {
      const index = nearest(target);
      if (index < 0 || (index === drawn && !force)) return;
      const image = frames[index];
      const width = canvas.width;
      const height = canvas.height;
      const scale = Math.max(width / image.naturalWidth, height / image.naturalHeight);
      const w = image.naturalWidth * scale;
      const h = image.naturalHeight * scale;
      context.drawImage(image, (width - w) / 2, (height - h) / 2, w, h);
      drawn = index;
      if (!ready) {
        ready = true;
        frame.classList.add('canvas-ready');
      }
    }

    function resize() {
      const rect = canvas.getBoundingClientRect();
      if (!rect.width) return;
      const ratio = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = Math.round(rect.width * ratio);
      canvas.height = Math.round(rect.height * ratio);
      context.imageSmoothingQuality = 'high';
      draw(true);
    }

    let cursor = 0;
    function loadNext() {
      if (cursor >= order.length) return;
      const index = order[cursor];
      cursor += 1;
      const image = new Image();
      image.decoding = 'async';
      image.src = `sequence/f${pad(index + 1, 3)}.webp`;
      image.decode().then(() => {
        frames[index] = image;
        loaded[index] = true;
        draw();
      }).catch(() => undefined).then(loadNext);
    }

    return {
      start() {
        resize();
        for (let lane = 0; lane < 6; lane += 1) loadNext();
      },
      resize,
      seek(progress) {
        target = clamp(Math.round(progress * (total - 1)), 0, total - 1);
        draw();
      },
    };
  })();

  /* The climb: a perspective road from sea level to Quito, drawn into the hero SVG.
     Depth t runs from the horizon (0) to the windscreen (1). */
  const ROAD = { x: 800, horizon: 600, bottom: 900, far: 8, near: 360, curb: 40 };

  function drawRoad(paths, bend, travel) {
    const y = (t) => ROAD.horizon + (ROAD.bottom - ROAD.horizon) * t;
    const centre = (t) => ROAD.x + bend * 430 * (1 - t) * (1 - t);
    const half = (t) => ROAD.far + (ROAD.near - ROAD.far) * t;
    const point = (x, t) => `${x.toFixed(1)} ${y(t).toFixed(1)}`;
    const steps = Array.from({ length: 25 }, (_, index) => (index / 24) ** 1.6);
    const ribbon = (extra) => {
      const left = steps.map((t) => point(centre(t) - half(t) - extra * t, t));
      const right = steps.map((t) => point(centre(t) + half(t) + extra * t, t)).reverse();
      return `M${left.concat(right).join(' L')} Z`;
    };
    // Stripes sit at even distances on the ground, so they bunch up towards the horizon.
    const stripes = (gap, length, quad) => {
      let d = '';
      for (let z = 1 - (travel % gap) - gap; z < 26; z += gap) {
        const near = Math.max(z, 1);
        const far = z + length;
        if (far > near) d += quad(1 / near, 1 / far);
      }
      return d;
    };
    const quad = (a, b, from, to) => `M${point(from(a), a)} L${point(to(a), a)} L${point(to(b), b)} L${point(from(b), b)} Z `;
    paths.curb.setAttribute('d', ribbon(ROAD.curb));
    paths.top.setAttribute('d', ribbon(0));
    paths['curb-b'].setAttribute('d', stripes(1.2, 0.6, (a, b) => (
      quad(a, b, (t) => centre(t) - half(t) - ROAD.curb * t, (t) => centre(t) - half(t))
      + quad(a, b, (t) => centre(t) + half(t), (t) => centre(t) + half(t) + ROAD.curb * t))));
    paths.dash.setAttribute('d', stripes(1.6, 0.7, (a, b) => quad(a, b, (t) => centre(t) - 13 * t, (t) => centre(t) + 13 * t)));
    return { centre, half, y };
  }

  function heroScroll(isDesktop) {
    const hero = $('.hero');
    if (!hero) return;
    const pin = $('.hero-pin', hero);
    const altitude = $('[data-alt]', hero);
    const signs = $$('.road-sign', hero);
    const wheel = $('.hero-wheel', hero);
    const paths = {};
    $$('[data-road]', hero).forEach((path) => { paths[path.dataset.road] = path; });
    const stops = [0.2, 0.46, 0.74];
    // Altitude by progress: each sign goes by at the height it announces.
    const climb = [[0, 0], [0.24, 4], [0.36, 4], [0.57, 554], [0.66, 554], [0.88, 2850], [1, 2850]];
    const altitudeAt = (progress) => {
      const next = Math.max(1, climb.findIndex(([at]) => at >= progress));
      const [from, low] = climb[next - 1];
      const [to, high] = climb[next];
      return low + (high - low) * ((progress - from) / (to - from));
    };
    const box = { width: 0, height: 0, scale: 1 };
    const measure = () => {
      box.width = pin.clientWidth;
      box.height = pin.clientHeight;
      box.scale = box.height / 900; // the SVG always spans the full height
    };

    const update = (progress) => {
      // Ease the bends in and out so the car leaves and arrives on a straight.
      const bend = Math.sin(progress * Math.PI * 5) * Math.min(1, progress * 6, (1 - progress) * 6);
      const road = drawRoad(paths, bend, progress * 34);
      gsap.set(wheel, { rotation: bend * 62 });
      altitude.textContent = formatFigure({ prefix: '', suffix: '', decimals: 0, thousandsDot: true }, altitudeAt(progress));
      signs.forEach((sign, index) => {
        const local = (progress - stops[index]) / 0.2;
        const visible = local > 0 && local < 1;
        sign.classList.toggle('is-on', visible);
        if (!visible) return;
        const t = 0.06 + 1.2 * local ** 2.6;
        const side = Number(sign.dataset.side);
        const x = road.centre(t) + side * (road.half(t) + 90 * t + 14 + (isDesktop ? 260 * local : 0));
        sign.style.transform = `translate(${(box.width / 2 + (x - ROAD.x) * box.scale).toFixed(1)}px, ${(box.height - (ROAD.bottom - road.y(t)) * box.scale).toFixed(1)}px) translate(-50%, -100%) scale(${(t * (isDesktop ? 1.5 : 0.9)).toFixed(3)})`;
      });
    };

    const css = getComputedStyle(root);
    const colour = (name) => css.getPropertyValue(name).trim();
    const tl = gsap.timeline({
      defaults: { ease: 'none' },
      scrollTrigger: {
        trigger: hero,
        start: 'top top',
        end: () => `+=${Math.round(window.innerHeight * (isDesktop ? 3 : 2.4))}`,
        pin: true,
        scrub: 0.6,
        anticipatePin: 1,
        invalidateOnRefresh: true,
        onRefresh: measure,
      },
      onUpdate() { update(this.progress()); },
    });
    // Dawn on the coast, dusk on the way up, night over Quito.
    tl.to('.hero-intro', { autoAlpha: 0, y: 30, duration: 0.08 }, 0.02)
      .to('.hero-brand', { autoAlpha: 0, duration: 0.05 }, 0.02)
      .to('.hero-title', { y: () => box.height * 0.62, duration: 0.26, ease: 'power1.in' }, 0.02)
      .set('.hero-title', { autoAlpha: 0 }, 0.3)
      .to('.land-far', { scale: 1.16, svgOrigin: '800 600', duration: 1 }, 0)
      .to('.land-mid', { scale: 1.34, svgOrigin: '800 600', duration: 1 }, 0)
      .fromTo('.hero-alt', { autoAlpha: 0, y: 60 }, { autoAlpha: 1, y: 0, duration: 0.12, ease: 'power2.out' }, 0.2)
      .to('.hero-sun', { y: () => box.height * 0.5, duration: 0.62, ease: 'power1.in' }, 0.12)
      .to('.hero-sun', { backgroundColor: colour('--yellow'), duration: 0.2 }, 0.34)
      .to(pin, { backgroundColor: colour('--red'), duration: 0.22 }, 0.32)
      .to(pin, { backgroundColor: colour('--ink'), duration: 0.22 }, 0.66)
      // Ink reads on yellow and orange, paper on red: swap at once, never through grey.
      .to('.hero-alt', { color: colour('--paper'), duration: 0.012 }, 0.49)
      .to('.land-lights', { opacity: 1, duration: 0.1 }, 0.8)
      .to({}, { duration: 0.001 }, 1);
    measure();
    update(0);
  }

  /* ------------------------------------------------------------------------
     Home · velocity marquee
  ------------------------------------------------------------------------ */
  function initMarquee() {
    const band = $('.marquee-band');
    if (!band) return;
    const rows = $$('[data-marquee]', band).map((element) => {
      const track = $('.marquee-track', element);
      const originals = [...track.children];
      return { element, track, originals, direction: Number(element.dataset.direction) || 1, x: 0, half: 1 };
    });

    function build() {
      rows.forEach((row) => {
        row.track.replaceChildren(...row.originals);
        let guard = 0;
        while (row.track.scrollWidth < window.innerWidth * 1.4 && guard < 12) {
          row.originals.forEach((node) => {
            const clone = node.cloneNode(true);
            clone.setAttribute('aria-hidden', 'true');
            row.track.append(clone);
          });
          guard += 1;
        }
        [...row.track.children].forEach((node) => {
          const clone = node.cloneNode(true);
          clone.setAttribute('aria-hidden', 'true');
          row.track.append(clone);
        });
        row.half = row.track.scrollWidth / 2;
      });
    }
    build();

    let active = false;
    let direction = 1;
    let velocity = 0;
    let measured = 0;
    ScrollTrigger.create({
      trigger: band,
      start: 'top bottom',
      end: 'bottom top',
      onToggle: (self) => { active = self.isActive; },
      onUpdate: (self) => {
        direction = self.direction;
        measured = self.getVelocity() / 60;
      },
    });

    gsap.ticker.add((time, delta) => {
      if (!active) return;
      const raw = lenis ? lenis.velocity : measured;
      measured *= 0.9;
      velocity += (raw - velocity) * 0.12;
      const boost = 1 + Math.min(Math.abs(velocity) * 0.09, 7);
      const skew = clamp(velocity * -0.25, -9, 9);
      rows.forEach((row) => {
        row.x -= row.direction * direction * boost * delta * 0.055;
        if (row.x <= -row.half) row.x += row.half;
        if (row.x > 0) row.x -= row.half;
        row.track.style.transform = `translate3d(${row.x.toFixed(2)}px, 0, 0) skewX(${skew.toFixed(2)}deg)`;
      });
    });

    let resizeTimer = 0;
    window.addEventListener('resize', () => {
      window.clearTimeout(resizeTimer);
      resizeTimer = window.setTimeout(build, 200);
    });
  }

  /* ------------------------------------------------------------------------
     Home · setups (the flag scrolls sideways on desktop, stacks on phones)
  ------------------------------------------------------------------------ */
  function setupsScroll(isDesktop) {
    const section = $('.setups');
    if (!section) return;
    const track = $('.setups-track', section);
    const panels = $$('.setup-panel', section);

    if (!isDesktop) {
      panels.forEach((panel) => {
        gsap.fromTo($('.setup-media', panel), { xPercent: 28, rotate: 8 }, { xPercent: 0, rotate: 0, ease: 'none', scrollTrigger: { trigger: panel, start: 'top bottom', end: 'top 25%', scrub: 0.6 } });
      });
      return;
    }

    const car = $('.setups-car', section);
    const dashes = $('.setups-dashes', section);
    const distance = () => Math.max(0, track.scrollWidth - window.innerWidth);
    const steer = gsap.quickTo(car, 'rotation', { duration: 0.5, ease: 'power3.out' });

    const tween = gsap.to(track, {
      x: () => -distance(),
      ease: 'none',
      scrollTrigger: {
        trigger: section,
        start: 'top top',
        end: () => `+=${distance()}`,
        pin: true,
        scrub: 0.8,
        anticipatePin: 1,
        invalidateOnRefresh: true,
        onUpdate: (self) => steer(clamp(self.getVelocity() / -260, -7, 7)),
      },
    });
    gsap.to(dashes, { x: () => -distance() % 96 - 96 * 12, ease: 'none', scrollTrigger: { trigger: section, start: 'top top', end: () => `+=${distance()}`, scrub: 0.8, invalidateOnRefresh: true } });
    gsap.fromTo(car, { left: '12%' }, { left: '80%', ease: 'none', scrollTrigger: { trigger: section, start: 'top top', end: () => `+=${distance()}`, scrub: 1.2, invalidateOnRefresh: true } });

    panels.forEach((panel) => {
      gsap.fromTo($('.setup-media', panel), { xPercent: 34, rotate: 14 }, { xPercent: -10, rotate: -6, ease: 'none', scrollTrigger: { trigger: panel, containerAnimation: tween, start: 'left right', end: 'right left', scrub: true } });
      // Opacity only: with visibility hidden the link would have no name for screen readers.
      gsap.from($$('.setup-body > *', panel), {
        x: 90,
        opacity: 0,
        duration: 0.9,
        stagger: 0.06,
        scrollTrigger: { trigger: panel, containerAnimation: tween, start: 'left 72%', toggleActions: 'play none none reverse' },
      });
    });
  }

  /* ------------------------------------------------------------------------
     Home · from watching to driving (reading scrub + cockpit turning into a race car)
  ------------------------------------------------------------------------ */
  function manifestoScroll() {
    const text = $('[data-words]');
    if (!text) return;
    gsap.fromTo(splitWords(text), { opacity: 0.5 }, {
      opacity: 1,
      ease: 'none',
      stagger: 0.04,
      scrollTrigger: { trigger: text, start: 'top 82%', end: 'bottom 50%', scrub: 0.6 },
    });
    const steps = $$('.ride-step');
    const lights = $('.rev-lights');
    const leds = $$('i', lights);
    const state = { progress: 0 };
    gsap.to(state, {
      progress: 1,
      ease: 'none',
      scrollTrigger: { trigger: '.ride', start: 'top 35%', end: 'bottom 85%', scrub: 0.6, onRefresh: () => sequence?.resize() },
      onUpdate() {
        sequence?.seek(state.progress);
        const lit = Math.round(state.progress * leds.length);
        leds.forEach((led, index) => led.classList.toggle('is-on', index < lit));
        lights.classList.toggle('is-shift', state.progress > 0.97);
      },
    });
    steps.forEach((step) => ScrollTrigger.create({ trigger: step, start: 'top 62%', end: 'bottom 38%', toggleClass: 'is-active' }));
  }

  /* ------------------------------------------------------------------------
     Home · MOZA R3 assembly
  ------------------------------------------------------------------------ */
  function assemblyScroll(isDesktop) {
    const section = $('.assembly');
    if (!section) return;
    const stage = $('.assembly-stage', section);
    const base = $('.part-base', stage);
    const wheel = $('.part-wheel', stage);
    const pedals = $('.part-pedals', stage);
    const bundle = $('.part-bundle:not(.part-ghost)', stage);
    const tags = [$('.stage-tag-base', stage), $('.stage-tag-wheel', stage), $('.stage-tag-pedals', stage)];
    const steps = $$('.assembly-step', section);
    const sun = $('.stage-sun', stage);

    // Silhouette of the finished bundle that the real parts land on.
    let ghost = $('.part-ghost', stage);
    if (!ghost) {
      ghost = bundle.cloneNode(false);
      ghost.classList.add('part-ghost');
      stage.insertBefore(ghost, base);
    }

    // Where each part sits inside the real bundle photo (fractions of its box).
    const fit = {
      base: { cx: 0.87, cy: 0.45, w: 0.3 },
      wheel: { cx: 0.615, cy: 0.36, w: 0.37 },
      pedals: { cx: 0.285, cy: 0.49, w: 0.56 },
    };
    const converge = (element, box) => ({
      x: () => bundle.offsetLeft + box.cx * bundle.offsetWidth - (element.offsetLeft + element.offsetWidth / 2),
      y: () => bundle.offsetTop + box.cy * bundle.offsetHeight - (element.offsetTop + element.offsetHeight / 2),
      scale: () => (box.w * bundle.offsetWidth) / element.offsetWidth,
    });

    let currentStep = -1;
    const setStep = (step) => {
      if (step === currentStep) return;
      currentStep = step;
      steps.forEach((item, index) => {
        item.classList.toggle('is-active', index === step || (step === 3 && index === 2));
        item.classList.toggle('is-done', index < step);
      });
    };

    const tl = gsap.timeline({
      defaults: { ease: 'power3.out', duration: 1 },
      scrollTrigger: {
        trigger: section,
        start: 'top top',
        end: () => `+=${Math.round(window.innerHeight * (isDesktop ? 2.8 : 2.2))}`,
        pin: true,
        scrub: 0.8,
        anticipatePin: 1,
        invalidateOnRefresh: true,
      },
      onUpdate() {
        const time = this.time();
        const { wheel, pedals, assemble } = this.labels;
        if (assemble === undefined) return;
        setStep(time < wheel ? 0 : time < pedals ? 1 : time < assemble ? 2 : 3);
      },
    });

    tl.addLabel('base', 0)
      .fromTo(base, { autoAlpha: 0, xPercent: 70, yPercent: -10, rotate: 16, scale: 0.8 }, { autoAlpha: 1, xPercent: 0, yPercent: 0, rotate: 0, scale: 1 }, 'base')
      .fromTo(tags[0], { autoAlpha: 0, y: 14 }, { autoAlpha: 1, y: 0, duration: 0.4 }, 'base+=0.6')
      .addLabel('wheel', '+=0.3')
      .fromTo(wheel, { autoAlpha: 0, yPercent: -80, rotate: -50, scale: 0.7 }, { autoAlpha: 1, yPercent: 0, rotate: 0, scale: 1 }, 'wheel')
      .fromTo(tags[1], { autoAlpha: 0, y: 14 }, { autoAlpha: 1, y: 0, duration: 0.4 }, 'wheel+=0.6')
      .addLabel('pedals', '+=0.3')
      .fromTo(pedals, { autoAlpha: 0, xPercent: -70, yPercent: 30, rotate: -10, scale: 0.85 }, { autoAlpha: 1, xPercent: 0, yPercent: 0, rotate: 0, scale: 1 }, 'pedals')
      .fromTo(tags[2], { autoAlpha: 0, y: 14 }, { autoAlpha: 1, y: 0, duration: 0.4 }, 'pedals+=0.6')
      .addLabel('assemble', '+=0.45')
      .to(tags, { autoAlpha: 0, y: -10, duration: 0.3, ease: 'power2.in' }, 'assemble')
      .to(base, { ...converge(base, fit.base), duration: 0.9, ease: 'power3.inOut' }, 'assemble')
      .to(wheel, { ...converge(wheel, fit.wheel), duration: 0.9, ease: 'power3.inOut' }, 'assemble')
      .to(pedals, { ...converge(pedals, fit.pedals), duration: 0.9, ease: 'power3.inOut' }, 'assemble')
      .fromTo(bundle, { autoAlpha: 0 }, { autoAlpha: 1, duration: 0.35, ease: 'none' }, 'assemble+=0.75')
      .to([base, wheel, pedals], { autoAlpha: 0, duration: 0.25, ease: 'none' }, 'assemble+=0.85')
      .fromTo(sun, { scale: 0.5 }, { scale: 1, duration: 0.6, ease: 'back.out(1.8)' }, 'assemble+=0.7')
      .to(ghost, { autoAlpha: 0, duration: 0.3, ease: 'none' }, 'assemble+=0.4')
      .to({}, { duration: 0.5 });

    setStep(0);
  }

  /* ------------------------------------------------------------------------
     Home · torque range (each peak is a MOZA base, as tall as its Nm)
  ------------------------------------------------------------------------ */
  function telemetryScroll(isDesktop) {
    const section = $('.telemetry');
    if (!section) return;
    const chart = $('.telemetry-chart', section);
    const svg = $('.chart-svg', chart);
    const reveal = $('#chart-reveal rect', svg);
    const path = $('.chart-speed', svg);
    const car = $('.chart-car', chart);
    const tags = $$('.peak-tag', chart);
    const items = $$('.tech-item', section);
    const length = path.getTotalLength();
    const samples = Array.from({ length: 301 }, (_, index) => path.getPointAtLength((length * index) / 300));
    const pointAt = (x) => samples.reduce((best, sample) => (Math.abs(sample.x - x) < Math.abs(best.x - x) ? sample : best));

    reveal.setAttribute('width', '0');
    gsap.set(car, { xPercent: -50, yPercent: -50 });
    const update = (progress) => {
      const point = pointAt(progress * 1200);
      car.style.left = `${(point.x / 12).toFixed(2)}%`;
      car.style.top = `${(point.y / 4).toFixed(2)}%`;
      tags.forEach((tag, index) => {
        const on = progress * 1200 >= Number(tag.dataset.x) - 6;
        tag.classList.toggle('is-on', on);
        items[index].classList.toggle('is-active', on);
      });
    };
    const peaks = $$('.peak', svg);
    const tl = gsap.timeline({
      defaults: { ease: 'none' },
      scrollTrigger: isDesktop
        ? { trigger: section, start: 'top top', end: () => `+=${Math.round(window.innerHeight * 1.7)}`, pin: true, scrub: 0.6, anticipatePin: 1, invalidateOnRefresh: true }
        : { trigger: chart, start: 'top 80%', end: 'bottom 45%', scrub: 0.6 },
      onUpdate() { update(this.progress()); },
    });
    tl.to(reveal, { attr: { width: 1220 }, duration: 1 }, 0);
    // Peaks rise from the ground while the section is still arriving.
    gsap.fromTo(peaks, { scaleY: 0, transformOrigin: '50% 100%' }, { scaleY: 1, duration: 1.1, stagger: { each: 0.09, from: 'end' }, scrollTrigger: { trigger: chart, start: 'top 85%', once: true } });
    update(0);
  }

  /* ------------------------------------------------------------------------
     Home · start lights: five on, all out, and the flag floods the section
  ------------------------------------------------------------------------ */
  function communityScroll() {
    const section = $('.community');
    if (!section) return;
    const lights = $$('.start-lights span', section);
    let lit = -1;
    ScrollTrigger.create({
      trigger: section,
      start: 'top 70%',
      end: 'top 4%',
      onUpdate: (self) => {
        const go = self.progress >= 0.97;
        const count = go ? 0 : Math.min(lights.length, Math.floor(self.progress * (lights.length + 1.4)));
        if (count !== lit) {
          lights.forEach((light, index) => light.classList.toggle('is-on', index < count));
          lit = count;
        }
        section.classList.toggle('is-go', go);
        section.dataset.surface = go ? 'light' : 'dark';
      },
    });
  }

  /* ------------------------------------------------------------------------
     Home · flight + footer wordmark
  ------------------------------------------------------------------------ */
  function flightScroll() {
    const section = $('.flight');
    if (!section) return;
    const along = { trigger: section, start: 'top bottom', end: 'bottom top', scrub: true };
    $$('.flight-clouds i', section).forEach((cloud, index) => {
      gsap.fromTo(cloud, { x: () => window.innerWidth * (0.1 + index * 0.12) }, { x: () => window.innerWidth * (-0.18 - index * 0.16), ease: 'none', scrollTrigger: { ...along } });
    });
    gsap.fromTo('.flight-art', { yPercent: 14, rotate: 5 }, { yPercent: -8, rotate: -3, ease: 'none', scrollTrigger: { ...along } });
  }

  function footerScroll() {
    const footer = $('.site-footer');
    if (footer) {
      gsap.from($$('.footer-top .eyebrow, .footer-grid > *, .footer-bottom > *', footer), {
        y: 30,
        autoAlpha: 0,
        duration: 1.2,
        stagger: 0.06,
        scrollTrigger: { trigger: footer, start: 'top 70%', once: true },
      });
    }
    const wordmark = $('.footer-wordmark');
    if (wordmark) {
      const chars = $$('.footer-wordmark > span').flatMap((part) => splitChars(part));
      gsap.fromTo(chars, { yPercent: 105 }, {
        yPercent: 0,
        ease: 'none',
        stagger: 0.04,
        scrollTrigger: { trigger: wordmark, start: 'top bottom', end: 'bottom 92%', scrub: 0.8 },
      });
    }
  }

  /* ------------------------------------------------------------------------
     Home · chapter rail
  ------------------------------------------------------------------------ */
  function initChapters() {
    const list = [
      ['.hero', 'Inicio'], ['.setups', 'Setups'], ['.manifesto', 'Experiencia'], ['.assembly', 'MOZA R3'],
      ['.telemetry', 'Fuerza'], ['.community', 'Asesoría'], ['.flight', 'Vuelo'], ['.setup-guidance', 'Preguntas'],
    ].map(([selector, label]) => ({ section: $(selector), label })).filter((entry) => entry.section);
    const nav = createElement('nav', 'chapters');
    nav.setAttribute('aria-label', 'Capítulos de la portada');
    const ol = createElement('ol');
    // A pinned section scrolls inside its spacer, so the spacer marks where the chapter really lives.
    const boxOf = (section) => (section.parentElement.classList.contains('pin-spacer') ? section.parentElement : section);
    list.forEach((entry) => {
      const item = createElement('li');
      const button = createElement('button');
      button.type = 'button';
      button.append(createElement('span', '', entry.label));
      button.addEventListener('click', () => {
        const y = boxOf(entry.section).getBoundingClientRect().top + window.scrollY;
        if (lenis) lenis.scrollTo(y, { duration: 1.4 });
        else window.scrollTo({ top: y, behavior: 'smooth' });
      });
      entry.button = button;
      item.append(button);
      ol.append(item);
    });
    nav.append(ol);
    document.body.append(nav);

    let frame = 0;
    let current = null;
    const update = () => {
      frame = 0;
      const probe = window.innerHeight / 2;
      let active = list[0];
      list.forEach((entry) => { if (boxOf(entry.section).getBoundingClientRect().top <= probe) active = entry; });
      if (active !== current) {
        current?.button.removeAttribute('aria-current');
        active.button.setAttribute('aria-current', 'true');
        current = active;
      }
      nav.classList.toggle('is-light', active.section.dataset.surface === 'light');
    };
    const request = () => { if (!frame) frame = window.requestAnimationFrame(update); };
    window.addEventListener('scroll', request, { passive: true });
    window.addEventListener('resize', request);
    ScrollTrigger.addEventListener('refresh', request);
    update();
  }

  /* ------------------------------------------------------------------------
     Shared reveals (every page)
  ------------------------------------------------------------------------ */
  function sharedReveals() {
    const productHero = $('.catalog-hero, .tripod-hero, .chair-hero, .r3-product-hero, .moza-hero');
    // On phones the product hero is already painted: animating it in would hide it again.
    const paintedHero = (element) => mobileNav.matches && productHero?.contains(element);

    // Headlines: masked line rise.
    $$('main h2, main h1, .footer-cta > span:first-child').forEach((heading) => {
      if (heading.closest('.hero') || paintedHero(heading)) return;
      const inners = splitLines(heading);
      if (!inners.length) return;
      const inHero = productHero && productHero.contains(heading);
      gsap.fromTo(inners, { yPercent: 112 }, {
        yPercent: 0,
        duration: 1.4,
        stagger: 0.1,
        delay: inHero ? 0.15 : 0,
        scrollTrigger: inHero ? undefined : { trigger: heading, start: 'top 90%', once: true },
      });
    });

    // Soft rise for supporting copy.
    const fadeSelector = [
      'main .eyebrow', 'main .lead', '.catalog-route', '.r3-platform', '.product-price-line', '.moza-buy-line', '.catalog-jump',
      '.catalog-hero-copy > p', '.tripod-hero-copy > p', '.chair-hero-copy > p', '.r3-hero-copy > p', '.moza-hero h1 + p',
      '.catalog-heading p', '.kit-intro p', '.moza-kit-heading p', '.moza-kit-heading .product-code',
      '.tripod-intro-grid > p', '.chair-intro-grid > p', '.r3-intro-grid > div', '.r3-intro-grid > .product-code',
      '.product-section-heading .product-code', '.tripod-specs-title > p', '.chair-specs-title > p', '.r3-spec-heading > p',
      '.moza-spec-grid > div > p', '.r3-compatibility-grid > div > p', '.r3-compatibility-grid .button',
      '.catalog-close p', '.catalog-close a', '.tripod-close .product-code', '.tripod-close .button', '.chair-close .product-code',
      '.chair-close .button', '.moza-close .product-code', '.moza-close .button', '.flight-copy .button',
      '.catalog-hero-index span',
    ].join(', ');
    const fades = $$(fadeSelector).filter((element) => !element.closest('.hero, .community') && !paintedHero(element));
    if (fades.length) gsap.set(fades, { autoAlpha: 0, y: 34 });
    ScrollTrigger.batch(fades, {
      start: 'top 92%',
      once: true,
      onEnter: (batch) => gsap.to(batch, { autoAlpha: 1, y: 0, duration: 1.2, stagger: 0.07, overwrite: true, delay: productHero && batch.some((el) => productHero.contains(el)) ? 0.35 : 0 }),
    });

    // Cards and rows.
    const cards = $$([
      '.cockpit-feature', '.control-row', '.accessories-card', '.tripod-feature-card', '.chair-feature-card', '.r3-component-card',
      '.moza-kit-parts article', '.r3-spec-block', '.tripod-compatibility', '.chair-compatibility', '.r3-game-list', '.tripod-video-frame',
      '.chair-gallery-grid figure', '.chair-dimensions', '.spec-table-wrap', '.chair-spec-table-wrap',
    ].join(', '));
    if (cards.length) gsap.set(cards, { autoAlpha: 0, y: 70 });
    ScrollTrigger.batch(cards, {
      start: 'top 90%',
      once: true,
      onEnter: (batch) => gsap.to(batch, { autoAlpha: 1, y: 0, duration: 1.3, stagger: 0.1, overwrite: true }),
    });

    const rows = $$('main tbody tr');
    if (rows.length) gsap.set(rows, { autoAlpha: 0, x: -24 });
    ScrollTrigger.batch(rows, {
      start: 'top 94%',
      once: true,
      onEnter: (batch) => gsap.to(batch, { autoAlpha: 1, x: 0, duration: 0.9, stagger: 0.04, overwrite: true }),
    });

    $$('.r3-game-columns li').forEach((item, index) => {
      gsap.from(item, { autoAlpha: 0, x: -16, duration: 0.8, delay: (index % 10) * 0.03, scrollTrigger: { trigger: item, start: 'top 95%', once: true } });
    });

    // Imagery parallax inside framed media.
    $$('.cockpit-visual img, .chair-gallery-scene img, .tripod-feature-card figure img').forEach((image) => {
      gsap.fromTo(image, { yPercent: -5 }, { yPercent: 5, ease: 'none', scrollTrigger: { trigger: image.parentElement, start: 'top bottom', end: 'bottom top', scrub: true } });
    });

    // Count-ups for prices and torque.
    $$('.moza-power-value').forEach((element) => countUp(element, { delay: 0.35, duration: 2.2 }));
    $$('[data-torque]').forEach((gauge) => gsap.fromTo(gauge, { '--torque': 0 }, { '--torque': Number(gauge.dataset.torque), duration: 2.2, delay: 0.35, ease: 'power3.out' }));
  }

  /* ------------------------------------------------------------------------
     Inner page heroes
  ------------------------------------------------------------------------ */
  function productHero() {
    const hero = $('.catalog-hero, .tripod-hero, .chair-hero, .r3-product-hero, .moza-hero');
    if (!hero) return;
    const stage = $('.catalog-hero-art, .tripod-hero-product, .chair-hero-product, .r3-bundle-visual, .moza-power', hero);
    const image = stage && $('img', stage);
    const copy = $('.catalog-hero-copy, .tripod-hero-copy, .chair-hero-copy, .r3-hero-copy, .moza-hero-grid > div:first-child', hero);

    if (stage) {
      const entrance = !mobileNav.matches;
      if (entrance) gsap.fromTo(stage, { clipPath: 'inset(0% 0% 0% 100% round 20px)' }, { clipPath: 'inset(0% 0% 0% 0% round 20px)', duration: 1.8, ease: 'expo.inOut', delay: 0.1 });
      if (image) {
        if (entrance) gsap.fromTo(image, { scale: 1.25, autoAlpha: 0, rotate: -4 }, { scale: 1, autoAlpha: 1, rotate: 0, duration: 2, delay: 0.5 });
        // Starts once the stage is centred, so stacked mobile layouts don't lift the product before it is in view.
        gsap.to(image, { yPercent: -8, ease: 'none', scrollTrigger: { trigger: stage, start: 'center center', end: 'bottom top', scrub: true } });
      }
      const value = $('.moza-power-inner', stage);
      if (value) gsap.to(value, { yPercent: 14, ease: 'none', scrollTrigger: { trigger: hero, start: 'top top', end: 'bottom top', scrub: true } });
      gsap.fromTo(stage, { '--spin': 0 }, { '--spin': 1, ease: 'none', scrollTrigger: { trigger: hero, start: 'top top', end: 'bottom top', scrub: true } });
    }
    if (copy) gsap.to(copy, { yPercent: -8, autoAlpha: 0.2, ease: 'none', scrollTrigger: { trigger: hero, start: 'center top', end: 'bottom top', scrub: true } });
  }

  /* ------------------------------------------------------------------------
     Boot
  ------------------------------------------------------------------------ */
  if (isHome) {
    if (document.readyState === 'complete') sequence?.start();
    else window.addEventListener('load', () => sequence?.start(), { once: true });
    const mm = gsap.matchMedia();
    mm.add({ isDesktop: '(min-width: 961px)', isMobile: '(max-width: 960px)' }, (context) => {
      const { isDesktop } = context.conditions;
      heroScroll(isDesktop);
      setupsScroll(isDesktop);
      assemblyScroll(isDesktop);
      telemetryScroll(isDesktop);
      communityScroll();
      ScrollTrigger.sort();
    });
    initMarquee();
    manifestoScroll();
    initChapters();
    flightScroll();
    sharedReveals();
    footerScroll();
    ScrollTrigger.sort();

    // Hold the hero hidden until the intro releases it.
    gsap.set('.hero-title .line-inner', { y: 0, yPercent: 112 });
    gsap.set('[data-hero-in]', { autoAlpha: 0 });
    root.classList.remove('motion-pending');
    playIntro().then(heroEntrance);
  } else {
    productHero();
    sharedReveals();
    footerScroll();
    root.classList.remove('motion-pending');
  }

  const refresh = () => {
    ScrollTrigger.refresh();
    lenis?.resize();
  };
  document.fonts?.ready.then(refresh);
  window.addEventListener('load', () => {
    refresh();
    if (window.location.hash) {
      const target = document.getElementById(decodeURIComponent(window.location.hash.slice(1)));
      if (target) {
        window.setTimeout(() => {
          if (lenis) lenis.scrollTo(target, { immediate: true, force: true });
          else target.scrollIntoView();
          window.setTimeout(() => {
            lastY = window.scrollY;
            header?.classList.remove('is-hidden');
          }, 120);
        }, 60);
      }
    }
  });
})();
