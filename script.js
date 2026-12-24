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
  const finePointer = window.matchMedia('(hover: hover) and (pointer: fine)');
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
     Panel tilt + magnetic buttons (fine pointers)
  ------------------------------------------------------------------------ */
  function initPointer() {
    if (!finePointer.matches) return;

    $$('.setup-panel').forEach((panel) => {
      gsap.set(panel, { transformPerspective: 1200 });
      const rx = gsap.quickTo(panel, 'rotationX', { duration: 0.9, ease: 'power3.out' });
      const ry = gsap.quickTo(panel, 'rotationY', { duration: 0.9, ease: 'power3.out' });
      panel.addEventListener('pointermove', (event) => {
        const rect = panel.getBoundingClientRect();
        ry(((event.clientX - rect.left) / rect.width - 0.5) * 7);
        rx((0.5 - (event.clientY - rect.top) / rect.height) * 7);
      });
      panel.addEventListener('pointerleave', () => { rx(0); ry(0); });
    });

    $$('.button').forEach((button) => {
      const bx = gsap.quickTo(button, 'x', { duration: 0.8, ease: 'elastic.out(1, 0.45)' });
      const by = gsap.quickTo(button, 'y', { duration: 0.8, ease: 'elastic.out(1, 0.45)' });
      button.addEventListener('pointermove', (event) => {
        const rect = button.getBoundingClientRect();
        bx(clamp((event.clientX - rect.left - rect.width / 2) * 0.22, -12, 12));
        by(clamp((event.clientY - rect.top - rect.height / 2) * 0.3, -8, 8));
      });
      button.addEventListener('pointerleave', () => { bx(0); by(0); });
    });
  }

  /* ------------------------------------------------------------------------
     Home · intro (race start lights, once per session)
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

    const lights = $$('.intro-light', intro);
    const status = $('.intro-status-text', intro);

    return new Promise((resolve) => {
      let finished = false;
      const finish = () => {
        if (finished) return;
        finished = true;
        intro.remove();
        root.classList.remove('intro-pending');
        lenis?.start();
      };
      const tl = gsap.timeline({ onComplete: finish });
      tl.from('.intro-rig', { y: -36, autoAlpha: 0, duration: 0.8 })
        .from('.intro-kicker, .intro-status', { y: 12, autoAlpha: 0, duration: 0.8, stagger: 0.08 }, 0.1)
        .to('.intro-flag', { scaleX: 1, duration: 2.2, ease: 'power2.inOut' }, 0);
      lights.forEach((light, index) => tl.call(() => light.classList.add('is-on'), null, 0.5 + index * 0.32));
      const out = 0.5 + lights.length * 0.32 + 0.35;
      tl.call(() => {
        lights.forEach((light) => light.classList.remove('is-on'));
        if (status) status.textContent = '¡Luces fuera!';
      }, null, out);
      tl.to(intro, { yPercent: -100, duration: 1.1, ease: 'expo.inOut' }, out + 0.3);
      tl.call(resolve, null, out + 0.65);
      const skip = () => {
        tl.timeScale(4);
        window.removeEventListener('keydown', skip);
      };
      intro.addEventListener('click', skip, { once: true });
      window.addEventListener('keydown', skip);
    });
  }

  /* ------------------------------------------------------------------------
     Home · hero entrance
  ------------------------------------------------------------------------ */
  function heroEntrance() {
    const tl = gsap.timeline();
    tl.fromTo('.hero-title .line-inner', { yPercent: 112 }, { yPercent: 0, duration: 1.5, stagger: 0.11 }, 0)
      .fromTo('.hero-eyebrow', { autoAlpha: 0, y: 18 }, { autoAlpha: 1, y: 0, duration: 1.1 }, 0.1)
      .fromTo('.hero-lede, .hero-actions', { autoAlpha: 0, y: 28 }, { autoAlpha: 1, y: 0, duration: 1.2, stagger: 0.1 }, 0.55)
      .fromTo('.hero-cue', { autoAlpha: 0 }, { autoAlpha: 1, duration: 1 }, 1.1)
      .fromTo('.screen-dash', { autoAlpha: 0, y: 14 }, { autoAlpha: 1, y: 0, duration: 1, stagger: 0.1 }, 0.9);
    if (!mobileNav.matches) {
      tl.fromTo('.hero-screen', { autoAlpha: 0, clipPath: 'inset(100% 0% 0% 0%)' }, { autoAlpha: 1, clipPath: 'inset(0% 0% 0% 0%)', duration: 1.7, ease: 'expo.inOut', clearProps: 'clipPath' }, 0);
    }
    root.classList.remove('motion-pending');
    return tl;
  }

  /* ------------------------------------------------------------------------
     Home · scroll-scrubbed frame sequence + HUD
  ------------------------------------------------------------------------ */
  const sequence = (() => {
    const hero = $('.hero');
    const canvas = $('.hero-canvas');
    if (!hero || !canvas) return null;
    const context = canvas.getContext('2d');
    // The same frame, tiny and blurred by CSS, lights the room around the screen.
    const ambient = $('.hero-ambient');
    const light = ambient?.getContext('2d');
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
      light?.drawImage(image, 0, 0, ambient.width, ambient.height);
      drawn = index;
      if (!ready) {
        ready = true;
        hero.classList.add('canvas-ready');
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

    // On phones only every eighth frame loads up front (about 300 KB); the rest wait for the first gesture.
    const lean = mobileNav.matches;
    const coarse = order.findIndex((index, position) => position > 1 && index % 8 !== 0);
    let limit = lean && coarse > 0 ? coarse : order.length;
    let cursor = 0;
    function loadNext() {
      if (cursor >= limit) return;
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
        const load = () => { for (let lane = 0; lane < 6; lane += 1) loadNext(); };
        load();
        if (limit === order.length) return;
        const gestures = ['scroll', 'touchstart', 'pointerdown', 'keydown'];
        const loadAll = () => {
          gestures.forEach((name) => window.removeEventListener(name, loadAll));
          limit = order.length;
          load();
        };
        gestures.forEach((name) => window.addEventListener(name, loadAll, { passive: true }));
      },
      resize,
      seek(progress) {
        target = clamp(Math.round(progress * (total - 1)), 0, total - 1);
        draw();
      },
    };
  })();

  function heroScroll(isDesktop) {
    const hero = $('.hero');
    if (!hero) return;
    const steps = $$('.hero-step');
    const speed = $('[data-speed]');
    const gear = $('[data-gear]');
    const revBar = $('.rev-lights');
    const leds = $$('.rev-lights i');
    const hud = { speed: '', gear: '', lit: -1, shift: null };

    function updateHud(progress) {
      const kmh = pad(312 * Math.pow(progress, 0.85), 3);
      const gears = 7;
      const geared = progress * gears;
      const currentGear = progress < 0.015 ? 'N' : String(Math.min(gears, Math.floor(geared) + 1));
      const within = progress < 0.015 ? 0 : (progress >= 0.999 ? 1 : geared - Math.floor(geared));
      const lit = Math.round(within * 10);
      const shift = within > 0.92;
      hero.style.setProperty('--speed', progress.toFixed(3));
      if (kmh !== hud.speed) { speed.textContent = kmh; hud.speed = kmh; }
      if (currentGear !== hud.gear) { gear.textContent = currentGear; hud.gear = currentGear; }
      if (lit !== hud.lit) {
        leds.forEach((led, index) => led.classList.toggle('is-on', index < lit));
        hud.lit = lit;
      }
      if (shift !== hud.shift) { revBar.classList.toggle('is-shift', shift); hud.shift = shift; }
    }

    const tl = gsap.timeline({
      defaults: { ease: 'none' },
      scrollTrigger: {
        trigger: hero,
        start: 'top top',
        end: () => `+=${Math.round(window.innerHeight * (isDesktop ? 2.6 : 2.1))}`,
        pin: true,
        scrub: 0.6,
        anticipatePin: 1,
        invalidateOnRefresh: true,
        onRefresh: () => sequence?.resize(),
      },
      // Driven by the smoothed timeline (not raw scroll) so frames and HUD glide with the scrub.
      onUpdate() {
        const progress = this.progress();
        sequence?.seek(progress);
        updateHud(progress);
        hero.classList.toggle('is-redline', progress > 0.965);
      },
    });

    tl.to('.hero-cue', { autoAlpha: 0, duration: 0.04 }, 0)
      .to('.hero-intro', { autoAlpha: 0, y: -26, duration: 0.07 }, 0.03)
      .to('.hero-title .line:nth-child(1)', { x: () => -window.innerWidth * 0.02, duration: 1 }, 0)
      .to('.hero-title .line:nth-child(3)', { x: () => window.innerWidth * 0.03, duration: 1 }, 0)
      .to('.hero-glow', { scale: 1.25, opacity: 0.7, duration: 1 }, 0);

    const windows = [[0.1, 0.36], [0.42, 0.66], [0.72, 1.2]];

    if (isDesktop) {
      tl.fromTo('.hero-screen', { rotateY: -11, rotateX: 4, transformPerspective: 1400 }, { rotateY: 7, rotateX: -2, transformPerspective: 1400, duration: 0.55, ease: 'sine.inOut' }, 0)
        .to('.hero-screen', { rotateY: 0, rotateX: 0, duration: 0.3, ease: 'sine.inOut' }, 0.5)
        // The car arrives and the screen grows past its frame.
        .fromTo('.hero-screen', { scale: 1, xPercent: 0, yPercent: 0 }, { scale: 1.22, xPercent: 9, yPercent: -4, duration: 0.42, ease: 'power2.inOut' }, 0.54)
        .to('.screen-dash', { scale: 0.86, duration: 0.42, ease: 'power2.inOut' }, 0.54);
    } else {
      tl.fromTo('.hero-screen', { scale: 1 }, { scale: 1.06, duration: 0.45 }, 0.5);
    }
    steps.forEach((step, index) => {
      const [enter, leave] = windows[index];
      tl.fromTo(step, { autoAlpha: 0, y: 28 }, { autoAlpha: 1, y: 0, duration: 0.06, ease: 'power2.out' }, enter);
      if (leave < 1) tl.to(step, { autoAlpha: 0, y: -24, duration: 0.05, ease: 'power2.in' }, leave);
    });
    tl.to({}, { duration: 0.001 }, 1);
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
     Home · setups (horizontal pin on desktop, stacked reveals on mobile)
  ------------------------------------------------------------------------ */
  function setupsScroll(isDesktop) {
    const section = $('.setups');
    if (!section) return;
    const track = $('.setups-track', section);
    const panels = $$('.setup-panel', section);

    if (!isDesktop) {
      // Cards stack: each one slides over the last, which steps back.
      panels.forEach((panel, index) => {
        gsap.fromTo($('.setup-media img', panel), { yPercent: -6 }, { yPercent: 6, ease: 'none', scrollTrigger: { trigger: panel, start: 'top bottom', end: 'bottom top', scrub: true } });
        const next = panels[index + 1];
        if (!next) return;
        // The panel itself stays opaque, so no text shows through the card on top.
        gsap.timeline({ defaults: { ease: 'none' }, scrollTrigger: { trigger: next, start: 'top 85%', end: 'top 14%', scrub: true } })
          .fromTo(panel, { scale: 1 }, { scale: 0.92 }, 0)
          .fromTo($$('.setup-media, .setup-product, .setup-body', panel), { opacity: 1 }, { opacity: 0.25 }, 0);
      });
      return;
    }

    const count = $('[data-setups-count]', section);
    const bar = $('.setups-bar span', section);
    const distance = () => Math.max(0, track.scrollWidth - window.innerWidth);
    let current = '';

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
        onUpdate: (self) => {
          bar.style.transform = `scaleX(${self.progress.toFixed(4)})`;
          const centre = window.innerWidth / 2;
          let best = 0;
          let bestDistance = Infinity;
          panels.forEach((panel, index) => {
            const rect = panel.getBoundingClientRect();
            const gap = Math.abs(rect.left + rect.width / 2 - centre);
            if (gap < bestDistance) { bestDistance = gap; best = index; }
          });
          const label = pad(best + 1, 2);
          if (label !== current) { count.textContent = label; current = label; }
        },
      },
    });

    panels.forEach((panel) => {
      const along = { trigger: panel, containerAnimation: tween, start: 'left right', end: 'right left', scrub: true };
      gsap.fromTo($('.setup-media img', panel), { xPercent: -9 }, { xPercent: 9, ease: 'none', scrollTrigger: along });
      const product = $('.setup-product', panel);
      if (product) gsap.fromTo(product, { xPercent: 22, rotate: 4 }, { xPercent: -16, rotate: -3, ease: 'none', scrollTrigger: { ...along } });
      // Opacity only: with visibility hidden the link would have no name for screen readers.
      gsap.from($$('.setup-body > *', panel), {
        y: 46,
        opacity: 0,
        duration: 1.1,
        stagger: 0.07,
        scrollTrigger: { trigger: panel, containerAnimation: tween, start: 'left 78%', toggleActions: 'play none none reverse' },
      });
    });
  }

  /* ------------------------------------------------------------------------
     Home · manifesto (word-by-word reading scrub)
  ------------------------------------------------------------------------ */
  function manifestoScroll() {
    const text = $('[data-words]');
    if (!text) return;
    // Every word rises out of its own mask as the page moves.
    const words = splitWords(text).map((word) => {
      const inner = createElement('span', 'word-inner', word.textContent);
      word.replaceChildren(inner);
      return inner;
    });
    gsap.fromTo(words, { yPercent: 115, rotate: 7 }, {
      yPercent: 0,
      rotate: 0,
      duration: 1,
      ease: 'power3.out',
      stagger: 0.28,
      scrollTrigger: { trigger: text, start: 'top 88%', end: 'top 26%', scrub: 0.8 },
    });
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
    const bundle = $('.part-bundle', stage);
    const figures = $$('.stage-figure', stage);
    const steps = $$('.assembly-step', section);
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
        end: () => `+=${Math.round(window.innerHeight * (isDesktop ? 3.4 : 2.9))}`,
        pin: true,
        scrub: 0.8,
        anticipatePin: 1,
        invalidateOnRefresh: true,
      },
      onUpdate() {
        const time = this.time();
        const { wheel, pedals, assemble } = this.labels;
        if (assemble === undefined) return;
        setStep(time < wheel + 0.3 ? 0 : time < pedals + 0.3 ? 1 : time < assemble ? 2 : 3);
      },
    });

    // Each part arrives close to the camera, in front of its key figure; then all three take their place.
    const close = (element, scale, from = {}) => ({
      x: () => stage.offsetWidth / 2 - (element.offsetLeft + element.offsetWidth / 2) + (from.x || 0) * stage.offsetWidth,
      y: () => stage.offsetHeight / 2 - (element.offsetTop + element.offsetHeight / 2) + ((from.y || 0) + 0.12) * stage.offsetHeight,
      scale,
    });
    const figure = (index, at, leave) => {
      tl.fromTo(figures[index], { autoAlpha: 0, xPercent: 12 }, { autoAlpha: 1, xPercent: 0, duration: 0.9 }, at);
      if (leave) tl.to(figures[index], { autoAlpha: 0, xPercent: -12, duration: 0.45, ease: 'power2.in' }, leave);
    };
    const dock = { x: 0, y: 0, scale: 1, duration: 0.9, ease: 'power3.inOut' };

    tl.addLabel('base', 0)
      .fromTo(base, { autoAlpha: 0 }, { autoAlpha: 1, duration: 0.14, ease: 'none' }, 'base')
      .fromTo(base, { rotate: 22, ...close(base, 2.5, { x: 0.3 }) }, { rotate: 0, ...close(base, 1.6) }, 'base')
      .addLabel('wheel', '+=0.35')
      .to(base, { autoAlpha: 0, x: () => stage.offsetWidth * 0.5, duration: 0.45, ease: 'power2.in' }, 'wheel')
      .fromTo(wheel, { autoAlpha: 0 }, { autoAlpha: 1, duration: 0.14, ease: 'none' }, 'wheel+=0.35')
      .fromTo(wheel, { rotate: -120, ...close(wheel, 2.6, { y: -0.2 }) }, { rotate: 0, ...close(wheel, 1.6), duration: 1.2 }, 'wheel+=0.35')
      .addLabel('pedals', '+=0.35')
      .to(wheel, { autoAlpha: 0, y: () => -stage.offsetHeight * 0.5, duration: 0.45, ease: 'power2.in' }, 'pedals')
      .fromTo(pedals, { autoAlpha: 0 }, { autoAlpha: 1, duration: 0.14, ease: 'none' }, 'pedals+=0.35')
      .fromTo(pedals, { rotate: -14, ...close(pedals, 2.3, { x: -0.3, y: 0.2 }) }, { rotate: 0, ...close(pedals, 1.45) }, 'pedals+=0.35')
      .addLabel('settle', '+=0.35')
      .to(pedals, dock, 'settle')
      .to([base, wheel], { autoAlpha: 1, duration: 0.3, ease: 'none' }, 'settle+=0.1')
      .to([base, wheel], dock, 'settle')
      .addLabel('assemble', '+=0.1')
      .to(base, { ...converge(base, fit.base), duration: 0.9, ease: 'power3.inOut' }, 'assemble')
      .to(wheel, { ...converge(wheel, fit.wheel), duration: 0.9, ease: 'power3.inOut' }, 'assemble')
      .to(pedals, { ...converge(pedals, fit.pedals), duration: 0.9, ease: 'power3.inOut' }, 'assemble')
      .fromTo(bundle, { autoAlpha: 0 }, { autoAlpha: 1, duration: 0.35, ease: 'none' }, 'assemble+=0.75')
      .to([base, wheel, pedals], { autoAlpha: 0, duration: 0.25, ease: 'none' }, 'assemble+=0.85')
      .fromTo('.assembly-price', { autoAlpha: 0, y: 24 }, { autoAlpha: 1, y: 0, duration: 0.5 }, 'assemble+=0.1')
      .to({}, { duration: 0.6 });
    figure(0, 'base', 'wheel');
    figure(1, 'wheel+=0.3', 'pedals');
    figure(2, 'pedals+=0.3', 'settle');
    figure(3, 'assemble+=0.4');

    setStep(0);
  }

  /* ------------------------------------------------------------------------
     Home · the climb from Guayaquil to Quito.
     One kilometre of road laid out in metres and seen from the right-hand lane:
     scrolling moves the car, the bends come from the ground and the wheel only
     answers to the bend under the car. Three bends, with straights between them.
  ------------------------------------------------------------------------ */
  const ROAD = {
    length: 1000, step: 2, sight: 340,
    half: 3.6, lane: 1.8, eye: 1.5, focal: 1100, horizon: 480,
    // from, ease in/out, hold (metres) and radius: positive bends right.
    bends: [[130, 50, 60, 180], [395, 60, 100, -190], [730, 60, 40, 280]],
    signs: [95, 350, 925],
    altitude: [[0, 4], [115, 4], [320, 554], [375, 554], [905, 2850], [1000, 2850]],
  };

  const smooth = (from, to, value) => {
    const t = clamp((value - from) / (to - from), 0, 1);
    return t * t * (3 - 2 * t);
  };
  const mix = (from, to, amount) => `rgb(${from.map((channel, index) => Math.round(channel + (to[index] - channel) * amount)).join(',')})`;
  const chance = (seed) => { const value = Math.sin(seed * 127.1 + 11.7) * 43758.5453; return value - Math.floor(value); };

  const curvature = (s) => ROAD.bends.reduce((sum, [from, ease, hold, radius]) => (
    sum + (smooth(from, from + ease, s) - smooth(from + ease + hold, from + ease * 2 + hold, s)) / radius), 0);

  // Centre line: position, heading and height every ROAD.step metres.
  function surveyRoad() {
    const track = [];
    let x = 0; let z = 0; let heading = 0; let height = 0;
    for (let s = 0; s <= ROAD.length + ROAD.sight + 20; s += ROAD.step) {
      track.push({ s, x, z, heading, height, bend: curvature(s) });
      heading += curvature(s + ROAD.step / 2) * ROAD.step;
      x += Math.sin(heading) * ROAD.step;
      z += Math.cos(heading) * ROAD.step;
      const grade = 0.05 * smooth(90, 260, s) * (1 - smooth(880, 980, s)) + 0.014 * Math.sin(s / 62) * smooth(60, 160, s);
      height += grade * ROAD.step;
    }
    return track;
  }

  function createRoad(canvas) {
    const context = canvas.getContext('2d');
    const track = surveyRoad();
    const size = { width: 0, height: 0, scale: 1 };
    const glow = document.createElement('canvas');
    glow.width = 64;
    glow.height = 64;
    const light = glow.getContext('2d');
    const halo = light.createRadialGradient(32, 32, 0, 32, 32, 32);
    halo.addColorStop(0, 'rgba(255,248,224,1)');
    halo.addColorStop(0.14, 'rgba(255,238,184,.7)');
    halo.addColorStop(0.4, 'rgba(255,220,120,.2)');
    halo.addColorStop(1, 'rgba(255,212,0,0)');
    light.fillStyle = halo;
    light.fillRect(0, 0, 64, 64);

    const at = (s) => {
      const place = clamp(s / ROAD.step, 0, track.length - 1.001);
      const index = Math.floor(place);
      const part = place - index;
      const a = track[index];
      const b = track[index + 1];
      const between = (key) => a[key] + (b[key] - a[key]) * part;
      return { s, x: between('x'), z: between('z'), heading: between('heading'), height: between('height'), bend: between('bend') };
    };

    // Camera for a position on the road; project() turns (point, metres right, metres up) into pixels.
    const view = { sin: 0, cos: 1, x: 0, z: 0, height: 0, pitch: 0, focal: ROAD.focal };
    const place = (s, rush) => {
      const here = at(s);
      view.sin = Math.sin(here.heading);
      view.cos = Math.cos(here.heading);
      view.x = here.x + ROAD.lane * view.cos;
      view.z = here.z - ROAD.lane * view.sin;
      view.height = here.height + ROAD.eye;
      view.pitch = (at(s + 26).height - here.height) / 26;
      view.focal = ROAD.focal * (1 - rush * 0.07);
      return here;
    };
    const project = (point, right, up) => {
      const x = point.x + right * Math.cos(point.heading) - view.x;
      const z = point.z - right * Math.sin(point.heading) - view.z;
      const depth = Math.max(0.6, x * view.sin + z * view.cos);
      const side = x * view.cos - z * view.sin;
      const ratio = (view.focal * size.scale) / depth;
      return {
        x: size.width / 2 + side * ratio,
        y: ROAD.horizon * size.scale - (point.height + up - view.height - view.pitch * depth) * ratio,
        depth,
        ratio,
      };
    };

    const shape = (colour, points) => {
      context.fillStyle = colour;
      context.beginPath();
      points.forEach((point, index) => (index ? context.lineTo(point.x, point.y) : context.moveTo(point.x, point.y)));
      context.closePath();
      context.fill();
    };
    const band = (colour, near, far, from, to, up = 0, top = up) => {
      const back = [project(far, to, top), project(far, from, up)];
      back.forEach((point) => { point.y -= 1; }); // overlap the strip behind: no seams on the asphalt
      shape(colour, [project(near, from, up), project(near, to, top), ...back]);
    };
    const shine = (point, radius, alpha) => {
      const reach = radius * point.ratio;
      if (reach < 0.4) return;
      context.globalAlpha = alpha;
      context.drawImage(glow, point.x - reach, point.y - reach, reach * 2, reach * 2);
      context.globalAlpha = 1;
    };

    // The hillside cut on the left rises as the road leaves the coast.
    const bank = (s) => 4.6 * smooth(180, 420, s) * (1 - smooth(850, 950, s)) * (0.72 + 0.28 * Math.sin(s / 17) * Math.sin(s / 41 + 1));

    const tree = (point, right, seed, lit) => {
      const foot = project(point, right, -0.2);
      const tall = (5 + 4 * chance(seed + 3)) * foot.ratio;
      if (tall < 3 || foot.depth < 6) return;
      context.fillStyle = mix([6, 14, 24], [22, 44, 58], lit);
      context.strokeStyle = context.fillStyle;
      context.lineWidth = Math.max(1, tall * 0.03);
      if (point.s < 300) { // palms on the coast
        const lean = (chance(seed + 5) - 0.5) * tall * 0.2;
        const crown = { x: foot.x + lean, y: foot.y - tall };
        context.beginPath();
        context.moveTo(foot.x, foot.y);
        context.quadraticCurveTo(foot.x, foot.y - tall * 0.6, crown.x, crown.y);
        context.stroke();
        for (let leaf = 0; leaf < 9; leaf += 1) {
          const angle = Math.PI * (leaf / 8);
          const tip = { x: crown.x + Math.cos(angle) * tall * 0.36, y: crown.y - Math.sin(angle) * tall * 0.24 + tall * 0.12 };
          context.beginPath();
          context.moveTo(crown.x, crown.y);
          context.quadraticCurveTo(crown.x + Math.cos(angle) * tall * 0.2, crown.y - tall * (0.06 + 0.14 * Math.sin(angle)), tip.x, tip.y);
          context.quadraticCurveTo(crown.x + Math.cos(angle) * tall * 0.16, crown.y - tall * 0.02, crown.x, crown.y);
          context.fill();
        }
        return;
      }
      context.beginPath(); // pines on the way up
      context.moveTo(foot.x - tall * 0.02, foot.y);
      for (let tier = 0; tier < 4; tier += 1) {
        const y = foot.y - tall * (0.14 + tier * 0.2);
        const reach = tall * (0.2 - tier * 0.042);
        context.lineTo(foot.x - reach, y);
        context.lineTo(foot.x - reach * 0.42, y - tall * 0.16);
      }
      context.lineTo(foot.x, foot.y - tall);
      for (let tier = 3; tier >= 0; tier -= 1) {
        const y = foot.y - tall * (0.14 + tier * 0.2);
        const reach = tall * (0.2 - tier * 0.042);
        context.lineTo(foot.x + reach * 0.42, y - tall * 0.16);
        context.lineTo(foot.x + reach, y);
      }
      context.lineTo(foot.x + tall * 0.02, foot.y);
      context.fill();
    };

    const roadside = (point, lit) => {
      const s = point.s;
      const outside = -Math.sign(point.bend);
      const bent = Math.abs(point.bend) > 0.0035;
      const railed = s > 290 && s < 900;
      const post = (right, height, width, colour) => {
        const foot = project(point, right, 0);
        const head = project(point, right, height);
        const thick = Math.max(1, width * foot.ratio);
        context.fillStyle = colour;
        context.fillRect(foot.x - thick / 2, head.y, thick, foot.y - head.y);
        return head;
      };
      if (s % 10 === 0) {
        if (chance(s) > 0.35) tree(point, 14 + chance(s + 1) * 22, s, lit * 0.6);
        if (bank(s) < 0.6 && chance(s + 9) > 0.4) tree(point, -14 - chance(s + 2) * 20, s + 9, lit * 0.6);
      }
      if (railed && s % 4 === 0) post(4.7, 0.62, 0.12, mix([24, 36, 52], [120, 138, 156], lit));
      if (s % 20 === 0) {
        [-4.25, 4.25].forEach((right) => {
          if (right > 0 && railed) return;
          const head = post(right, 0.95, 0.12, mix([40, 54, 72], [226, 232, 240], lit));
          context.fillStyle = right > 0 ? '#ffd400' : '#ed1c24';
          const dot = Math.max(1, 0.12 * head.ratio);
          context.fillRect(head.x - dot / 2, head.y + dot, dot, dot * 1.6);
        });
      }
      if (bent && s % 14 === 0) { // chevron boards outside each bend
        const right = outside * 5.3;
        const foot = post(right, 0.9, 0.1, mix([24, 36, 52], [110, 126, 144], lit));
        const half = 0.42 * foot.ratio;
        if (half > 0.8) {
          const turn = -outside;
          context.fillStyle = mix([96, 82, 14], [255, 212, 0], 0.35 + lit * 0.65);
          context.fillRect(foot.x - half, foot.y - half * 2.3, half * 2, half * 2.3);
          context.strokeStyle = '#05080d';
          context.lineWidth = half * 0.5;
          context.beginPath();
          context.moveTo(foot.x - turn * half * 0.45, foot.y - half * 2);
          context.lineTo(foot.x + turn * half * 0.4, foot.y - half * 1.15);
          context.lineTo(foot.x - turn * half * 0.45, foot.y - half * 0.3);
          context.stroke();
        }
      }
      if (s % 32 === 0 && (s < 70 || s > 880)) { // street lamps in the cities
        post(6, 7, 0.12, mix([20, 32, 48], [70, 88, 108], lit));
        shine(project(point, 5.2, 7), 1.3, 0.85);
      }
    };

    const car = (s, lit) => {
      const point = at(s);
      const middle = project(point, -ROAD.lane, 0.6);
      if (middle.depth < 5) return;
      const width = 0.88 * middle.ratio;
      const { x, y } = middle;
      const body = mix([5, 8, 13], [30, 42, 58], lit);
      shape(body, [ // cabin, then bonnet and bumper
        { x: x - width * 0.82, y: y - width * 0.25 }, { x: x - width * 0.6, y: y - width }, { x: x + width * 0.6, y: y - width }, { x: x + width * 0.82, y: y - width * 0.25 },
      ]);
      context.fillStyle = body;
      context.fillRect(x - width, y - width * 0.3, width * 2, width * 0.85);
      shape(mix([8, 14, 22], [58, 82, 104], lit), [
        { x: x - width * 0.68, y: y - width * 0.32 }, { x: x - width * 0.52, y: y - width * 0.88 }, { x: x + width * 0.52, y: y - width * 0.88 }, { x: x + width * 0.68, y: y - width * 0.32 },
      ]);
      [-0.66, 0.66].forEach((offset) => shine(project(point, -ROAD.lane + offset, 0.66), 0.5 + middle.depth * 0.013, 0.95));
    };

    return {
      at,
      resize() {
        size.width = canvas.clientWidth;
        size.height = canvas.clientHeight;
        size.scale = size.height / 900;
        const density = Math.min(window.devicePixelRatio || 1, 1.75);
        canvas.width = Math.round(size.width * density);
        canvas.height = Math.round(size.height * density);
        context.setTransform(density, 0, 0, density, 0, 0);
      },
      // Where a sign stands on screen, or null when it is behind the car or too far to read.
      sign(s) {
        const foot = project(at(s), 5.9, 0);
        return foot.depth > 3.4 && foot.depth < 120 ? foot : null;
      },
      draw(s, rush = 0) {
        const here = place(s, rush);
        context.clearRect(0, 0, size.width, size.height);
        const first = Math.ceil((s + 3.2) / ROAD.step);
        const points = [at(s + 3)];
        for (let index = first; index * ROAD.step < s + ROAD.sight && index < track.length; index += 1) points.push(track[index]);
        const traffic = [225, 660].map((meet) => meet + (meet - s) * 0.9);

        for (let index = points.length - 2; index >= 0; index -= 1) {
          const near = points[index];
          const far = points[index + 1];
          const ahead = near.s - s;
          const lit = Math.max(0, 1 - ahead / 95) ** 1.6; // reach of the headlights
          const haze = smooth(150, ROAD.sight, ahead);
          const low = project(near, 0, 0);
          const high = project(far, 0, 0);
          const stripe = Math.floor(near.s / 6) % 2;
          context.fillStyle = mix(stripe ? [8, 15, 24] : [7, 12, 20], stripe ? [17, 32, 42] : [13, 25, 34], lit);
          // In a bend one side of the strip is nearer than the other: start below its lowest edge
          // so the ground never covers asphalt that is already painted.
          const top = Math.max(high.y, project(far, ROAD.half + 0.4, 0).y, project(far, -ROAD.half - 0.4, 0).y) + 0.5;
          context.fillRect(0, top, size.width, Math.max(1, low.y - top + (top - high.y) * 2 + 3));
          band(mix(stripe ? [21, 31, 46] : [19, 28, 42], stripe ? [55, 69, 87] : [51, 64, 81], lit), near, far, -ROAD.half - 0.35, ROAD.half + 0.35);
          if (ahead < 230) {
            const paint = mix([62, 78, 98], [242, 244, 247], 0.25 + lit * 0.75);
            const yellow = mix([98, 84, 16], [255, 212, 0], 0.35 + lit * 0.65);
            band(paint, near, far, -ROAD.half + 0.1, -ROAD.half + 0.27);
            band(paint, near, far, ROAD.half - 0.27, ROAD.half - 0.1);
            // Overtaking line on the straights, double line through the bends.
            if (Math.abs(at(near.s + 25).bend) + Math.abs(near.bend) > 0.0004) {
              band(yellow, near, far, -0.2, -0.07);
              band(yellow, near, far, 0.07, 0.2);
            } else if (Math.floor(near.s / 4) % 3 === 0) band(yellow, near, far, -0.08, 0.08);
          }
          const rise = bank(near.s);
          if (rise > 0.05) {
            band(mix([8, 22, 36], [30, 56, 74], lit * (stripe ? 0.9 : 0.75)), near, far, -5, -6.6, 0, rise * 0.62);
            shape(mix([7, 18, 30], [20, 42, 58], lit), [
              project(near, -6.6, rise * 0.62), project(near, -13, rise), project(far, -13, bank(far.s)), project(far, -6.6, bank(far.s) * 0.62),
            ]);
          }
          if (near.s > 290 && near.s < 900) band(mix([30, 46, 66], [168, 184, 200], lit), near, far, 4.6, 4.6, 0.5, 0.78);
          if (index) roadside(near, lit * (1 - haze));
          traffic.forEach((position) => { if (position - s >= 60 && position >= near.s && position < far.s) car(position, lit); });
        }
        // Close by, the glare goes over the asphalt in front of the car.
        traffic.forEach((position) => { if (position > s && position - s < 60) car(position, (1 - (position - s) / 95) ** 1.6); });

        // Headlights on the asphalt.
        const beam = context.createRadialGradient(0, 0, 0, 0, 0, 1);
        beam.addColorStop(0, 'rgba(214,234,255,.2)');
        beam.addColorStop(1, 'rgba(214,234,255,0)');
        context.save();
        context.globalCompositeOperation = 'lighter';
        context.beginPath();
        context.rect(0, ROAD.horizon * size.scale, size.width, size.height);
        context.clip();
        context.translate(size.width / 2, size.height * 0.75);
        context.scale(size.scale * 620, size.scale * 170);
        context.fillStyle = beam;
        context.fillRect(-1, -1, 2, 2);
        context.restore();
        return { here, pitch: view.pitch, focal: view.focal, scale: size.scale };
      },
    };
  }

  function routeScroll(isDesktop) {
    const section = $('.route');
    if (!section) return undefined;
    const pin = $('.route-pin', section);
    const scene = $('.route-view', section);
    const wheel = $('.route-wheel', section);
    const altitude = $('[data-altitude]', section);
    const city = $('[data-city]', section);
    const ranges = $$('[data-pan]', section).map((group) => ({ group, share: Number(group.dataset.pan) }));
    const signs = $$('.route-sign', section).map((element, index) => ({ element, s: ROAD.signs[index], height: 1 }));
    const road = createRoad($('.route-canvas', section));
    const figure = { prefix: '', suffix: '', decimals: 0, thousandsDot: true };

    const altitudeAt = (s) => {
      const next = Math.max(1, ROAD.altitude.findIndex(([metres]) => metres >= s));
      const [from, low] = ROAD.altitude[next - 1];
      const [to, high] = ROAD.altitude[next];
      return low + (high - low) * smooth(from, to, s);
    };

    const state = { s: 0, drawn: -1, turn: 0, rush: 0 };
    let dirty = true;

    const paint = () => {
      const { here, pitch, focal, scale } = road.draw(state.s, state.rush);
      // The whole horizon swings the other way as the car turns.
      ranges.forEach(({ group, share }) => {
        group.setAttribute('transform', `translate(${(-here.heading * focal * share).toFixed(1)} ${(pitch * focal * 0.45).toFixed(1)})`);
      });
      gsap.set(wheel, { rotation: state.turn });
      gsap.set(scene, { rotation: state.turn * -0.022 });
      altitude.textContent = formatFigure(figure, altitudeAt(state.s));
      const name = state.s < 215 ? 'Guayaquil' : state.s < 620 ? 'Santo Domingo' : 'Quito';
      if (city.textContent !== name) city.textContent = name;
      signs.forEach((sign) => {
        const foot = road.sign(sign.s);
        sign.element.classList.toggle('is-on', Boolean(foot));
        if (!foot) return;
        const size = (1.5 * foot.ratio) / sign.height;
        sign.element.style.transform = `translate(${foot.x.toFixed(1)}px, ${(foot.y - 1.5 * foot.ratio).toFixed(1)}px) translate(-50%, -100%) scale(${size.toFixed(4)})`;
      });
      return scale;
    };

    // The wheel has weight: it follows the bend with its own inertia, however fast the page moves.
    const drive = (time, delta) => {
      const elapsed = Math.min(delta, 60) / 1000;
      const moved = state.drawn < 0 ? 0 : state.s - state.drawn;
      const wanted = curvature(state.s + 7) * 8200;
      const follow = (wanted - state.turn) * (1 - Math.exp(-elapsed * 4.5));
      state.turn += clamp(follow, -150 * elapsed, 150 * elapsed);
      const pace = clamp(Math.abs(moved) / Math.max(elapsed, 0.008) / 260, 0, 1);
      state.rush += (pace - state.rush) * (1 - Math.exp(-elapsed * 3));
      const settled = Math.abs(wanted - state.turn) < 0.05 && state.rush < 0.004;
      if (!dirty && !moved && settled) return;
      dirty = false;
      state.drawn = state.s;
      paint();
    };
    const measure = () => {
      road.resize();
      signs.forEach((sign) => { sign.height = sign.element.offsetHeight || 1; });
      dirty = true;
    };

    let driving = false;
    const engine = (on) => {
      if (on === driving) return;
      driving = on;
      if (on) gsap.ticker.add(drive);
      else gsap.ticker.remove(drive);
    };
    ScrollTrigger.create({
      trigger: section,
      start: 'top bottom',
      end: () => `+=${Math.round(window.innerHeight * (isDesktop ? 6.6 : 5.6))}`,
      onToggle: (self) => engine(self.isActive),
    });

    const tl = gsap.timeline({
      defaults: { ease: 'none' },
      scrollTrigger: {
        trigger: section,
        start: 'top top',
        end: () => `+=${Math.round(window.innerHeight * (isDesktop ? 4.6 : 3.6))}`,
        pin,
        scrub: 1.1,
        anticipatePin: 1,
        invalidateOnRefresh: true,
        onRefresh: measure,
      },
    });
    // You take the wheel: it rises into place as the road arrives.
    gsap.fromTo(wheel, { yPercent: 70, scale: 0.72 }, {
      yPercent: 0, scale: 1, ease: 'none', scrollTrigger: { trigger: section, start: 'top 70%', end: 'top top', scrub: 0.6 },
    });
    // Dusk on the coast, night over Quito.
    tl.to(state, { s: ROAD.length, duration: 1 }, 0)
      .to('.route-range-far', { scale: 1.16, svgOrigin: '800 600', duration: 1 }, 0)
      .to('.route-range-mid', { scale: 1.24, svgOrigin: '800 600', duration: 1 }, 0)
      .fromTo('.route-glow-dusk', { opacity: 1 }, { opacity: 0, duration: 0.6 }, 0.15)
      .fromTo('.route-glow-night', { opacity: 0.3 }, { opacity: 1, duration: 0.6 }, 0.25)
      .fromTo('.route-lights', { opacity: 0 }, { opacity: 1, duration: 0.15 }, 0.74)
      .fromTo('.route-stars', { opacity: 0 }, { opacity: 1, duration: 0.4 }, 0.3)
      .fromTo('.route-mist', { opacity: 0, xPercent: -12 }, { opacity: 1, xPercent: 0, duration: 0.12 }, 0.3)
      .to('.route-mist', { opacity: 0, xPercent: 14, duration: 0.16 }, 0.46)
      .fromTo('.route-progress i', { scaleX: 0 }, { scaleX: 1, duration: 1 }, 0)
      .fromTo('.route-copy:not(.route-arrival)', { autoAlpha: 1, y: 0 }, { autoAlpha: 0, y: -50, duration: 0.07, ease: 'power2.in' }, 0.07)
      .fromTo('.route-arrival', { autoAlpha: 0, y: 50 }, { autoAlpha: 1, y: 0, duration: 0.06, ease: 'power2.out' }, 0.9);
    // On an upright phone the peak is wider than the name, so the name stands higher.
    const lift = window.innerWidth < window.innerHeight ? -96 : 0;
    // The names stand behind the mountains and climb out as each place gets near.
    [[0.12, 0.23], [0.29, 0.47], [0.6, 0.82]].forEach(([enter, leave], index) => {
      const place = $$('.route-place', section)[index];
      tl.fromTo(place, { opacity: 0, y: lift + 150 }, { opacity: 1, y: lift, duration: 0.08, ease: 'power2.out' }, enter)
        .to(place, { opacity: 0, y: lift - 40, duration: 0.05, ease: 'power2.in' }, leave);
    });
    measure();
    paint();
    return () => engine(false);
  }

  /* ------------------------------------------------------------------------
     Home · telemetry trace
  ------------------------------------------------------------------------ */
  function telemetryScroll(isDesktop) {
    const section = $('.telemetry');
    if (!section) return;
    const chart = $('.telemetry-chart', section);
    const svg = $('.chart-svg', chart);
    const reveal = $('#chart-reveal rect', svg);
    const path = $('.chart-speed', svg);
    const car = $('.chart-car', chart);
    const speedOut = $('[data-tele-speed]', section);
    const items = $$('.tech-item', section);
    const length = path.getTotalLength();
    // Measuring the curve is slow, and the chart sits far down the page: a few points per task.
    const samples = [path.getPointAtLength(0)];
    let sampling = 0;
    const sample = () => {
      for (let count = 0; count < 12 && samples.length <= 300; count += 1) {
        samples.push(path.getPointAtLength((length * samples.length) / 300));
      }
      if (samples.length <= 300) sampling = window.setTimeout(sample, 16);
    };
    sampling = window.setTimeout(sample, 300);
    const pointAt = (x) => {
      let best = samples[0];
      for (const point of samples) {
        if (Math.abs(point.x - x) < Math.abs(best.x - x)) best = point;
      }
      return best;
    };

    gsap.set(car, { xPercent: -50, yPercent: -50 });
    reveal.setAttribute('width', '0');

    const update = (progress) => {
      const point = pointAt(progress * 1200);
      const box = chart.getBoundingClientRect();
      const plot = svg.getBoundingClientRect();
      gsap.set(car, {
        x: plot.left - box.left + (point.x / 1200) * plot.width,
        y: plot.top - box.top + (point.y / 260) * plot.height,
        autoAlpha: progress > 0.002 ? 1 : 0,
      });
      speedOut.textContent = pad(clamp(48 + (1 - (point.y - 30) / 180) * 262, 0, 330), 3);
      items.forEach((item, index) => item.classList.toggle('is-active', progress >= 0.08 + index * 0.24));
    };

    if (isDesktop) {
      section.classList.add('telemetry-pinned');
      gsap.timeline({
        defaults: { ease: 'none' },
        scrollTrigger: {
          trigger: section,
          start: 'top top',
          end: () => `+=${Math.round(window.innerHeight * 1.5)}`,
          pin: true,
          scrub: 0.6,
          anticipatePin: 1,
          invalidateOnRefresh: true,
        },
        onUpdate() { update(this.progress()); },
      })
        .to(reveal, { attr: { width: 1220 }, duration: 1 }, 0)
        .fromTo('.telemetry-bg img', { yPercent: -4, scale: 1.08 }, { yPercent: 4, scale: 1, duration: 1 }, 0);
      update(0);
      return () => {
        window.clearTimeout(sampling);
        section.classList.remove('telemetry-pinned');
      };
    }

    gsap.to(reveal, {
      attr: { width: 1220 },
      ease: 'none',
      scrollTrigger: { trigger: chart, start: 'top 85%', end: 'bottom 35%', scrub: 0.6 },
      onUpdate() { update(this.progress()); },
    });
    update(0);
    return () => window.clearTimeout(sampling);
  }

  /* ------------------------------------------------------------------------
     Home · community (expanding frame + start lights)
  ------------------------------------------------------------------------ */
  function communityScroll(isDesktop) {
    const section = $('.community');
    if (!section) return;
    const frame = $('.community-frame', section);
    const lights = $$('.start-lights span', section);

    gsap.fromTo(frame,
      { clipPath: isDesktop ? 'inset(10% 3% 10% 3% round 28px)' : 'inset(5% 3% 5% 3% round 18px)' },
      { clipPath: 'inset(0% 0% 0% 0% round 0px)', ease: 'none', scrollTrigger: { trigger: section, start: 'top bottom', end: 'top top', scrub: true } });
    gsap.fromTo($('.community-media img', section), { scale: 1.3, yPercent: -5 }, { scale: 1.12, yPercent: 5, ease: 'none', scrollTrigger: { trigger: section, start: 'top bottom', end: 'bottom top', scrub: true } });

    gsap.from($$('.community-content > .eyebrow, .community-content > .lead, .community-actions', section), {
      y: 44,
      autoAlpha: 0,
      duration: 1.3,
      stagger: 0.08,
      scrollTrigger: { trigger: section, start: 'top 40%', once: true },
    });

    // Five red lights, one by one; when they go out, the track lights up.
    let lit = -1;
    ScrollTrigger.create({
      trigger: section,
      start: 'top top',
      end: () => `+=${Math.round(window.innerHeight * (isDesktop ? 1.4 : 1.1))}`,
      pin: true,
      anticipatePin: 1,
    });
    ScrollTrigger.create({
      trigger: section,
      start: 'top 30%',
      end: () => `+=${Math.round(window.innerHeight * (isDesktop ? 1.45 : 1.2))}`,
      onUpdate: (self) => {
        const go = self.progress >= 0.86;
        const count = go ? 0 : Math.min(lights.length, Math.floor((self.progress / 0.72) * lights.length));
        if (count !== lit) {
          lights.forEach((light, index) => light.classList.toggle('is-on', index < count));
          lit = count;
        }
        section.classList.toggle('is-go', go);
      },
    });
  }

  /* ------------------------------------------------------------------------
     Home · flight + footer
  ------------------------------------------------------------------------ */
  function flightScroll() {
    const section = $('.flight');
    if (!section) return;
    const art = $('.flight-art', section);
    // The cockpit banks and levels off, like a plane coming out of a turn.
    gsap.fromTo($('img', art), { rotate: -9, scale: 1.42 }, { rotate: 4, scale: 1.16, ease: 'none', scrollTrigger: { trigger: section, start: 'top bottom', end: 'bottom top', scrub: 0.6 } });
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
  }

  /* ------------------------------------------------------------------------
     Home · manifesto circuit
  ------------------------------------------------------------------------ */
  function initCircuit() {
    const head = $('.manifesto-head');
    if (!head) return;
    const ns = 'http://www.w3.org/2000/svg';
    const make = (name, attributes) => {
      const node = document.createElementNS(ns, name);
      Object.entries(attributes).forEach(([key, value]) => node.setAttribute(key, value));
      return node;
    };
    const route = 'M60 250 L60 120 C60 70 100 50 140 60 L250 90 C290 100 300 60 340 40 C400 12 520 20 545 80 C565 130 520 150 470 150 C420 150 400 180 440 210 C490 245 470 285 410 285 L140 285 C90 285 60 275 60 250 Z';
    const svg = make('svg', { class: 'circuit', viewBox: '0 0 600 320', 'aria-hidden': 'true', focusable: 'false' });
    const line = make('path', { class: 'circuit-line', d: route });
    const car = make('circle', { class: 'circuit-car', r: '11', cx: '60', cy: '250' });
    svg.append(make('path', { class: 'circuit-base', d: route }), line, make('path', { class: 'circuit-flag', d: 'M44 214 H76' }), car);
    head.append(svg);

    const length = line.getTotalLength();
    line.style.strokeDasharray = String(length);
    const state = { progress: 0 };
    const paint = () => {
      line.style.strokeDashoffset = String(length * (1 - state.progress));
      const point = line.getPointAtLength(length * state.progress);
      car.setAttribute('cx', point.x.toFixed(1));
      car.setAttribute('cy', point.y.toFixed(1));
    };
    paint();
    gsap.to(state, { progress: 1, ease: 'none', onUpdate: paint, scrollTrigger: { trigger: '.manifesto', start: 'top 80%', end: 'bottom 55%', scrub: 0.6 } });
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
      if (heading.closest('.hero') || heading.matches('[data-words]') || paintedHero(heading)) return;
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
      '.chair-close .button', '.moza-close .product-code', '.moza-close .button', '.manifesto-link', '.flight-copy .text-link',
      '.setups-hint',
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
    }
    if (copy) gsap.to(copy, { yPercent: -8, autoAlpha: 0.2, ease: 'none', scrollTrigger: { trigger: hero, start: 'center top', end: 'bottom top', scrub: true } });
  }

  /* ------------------------------------------------------------------------
     Boot
  ------------------------------------------------------------------------ */
  initPointer();

  function bootHome() {
    if (document.readyState === 'complete') sequence?.start();
    else window.addEventListener('load', () => sequence?.start(), { once: true });
    const mm = gsap.matchMedia();
    mm.add({ isDesktop: '(min-width: 961px)', isMobile: '(max-width: 960px)' }, (context) => {
      const { isDesktop } = context.conditions;
      heroScroll(isDesktop);
      setupsScroll(isDesktop);
      assemblyScroll(isDesktop);
      const cleanupRoute = routeScroll(isDesktop);
      const cleanupTelemetry = telemetryScroll(isDesktop);
      communityScroll(isDesktop);
      ScrollTrigger.sort();
      return () => { cleanupTelemetry?.(); cleanupRoute?.(); };
    });
    // Hold the hero hidden until the intro releases it.
    gsap.set('.hero-title .line-inner', { y: 0, yPercent: 112 });
    // On phones the photo is already painted: it stays visible and only its overlays wait.
    gsap.set(mobileNav.matches ? '[data-hero-in]:not(.hero-screen), .screen-dash' : '[data-hero-in]', { autoAlpha: 0 });
    root.classList.remove('motion-pending');
    playIntro().then(heroEntrance);
  }

  function bootHomeScenes() {
    initMarquee();
    manifestoScroll();
    initCircuit();
    flightScroll();
  }

  function bootHomeReveals() {
    sharedReveals();
    footerScroll();
    ScrollTrigger.sort();
  }

  // On phones the photo paints first; then each group of scenes is built in its own task, so taps keep responding.
  async function bootHomeInSteps() {
    const pause = (ms = 0) => new Promise((resolve) => window.setTimeout(resolve, ms));
    const poster = $('.hero-poster');
    await Promise.race([poster ? poster.decode().catch(() => undefined) : undefined, pause(1500)]);
    await new Promise((resolve) => window.requestAnimationFrame(() => window.requestAnimationFrame(resolve)));
    await pause(80);
    for (const step of [bootHome, bootHomeScenes, bootHomeReveals]) {
      await pause();
      step();
    }
    if (document.readyState === 'complete') refresh();
  }

  // A link to a section needs every scene measured before the page jumps to it.
  if (isHome && mobileNav.matches && !window.location.hash) {
    bootHomeInSteps();
  } else if (isHome) {
    bootHome();
    bootHomeScenes();
    bootHomeReveals();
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
  // Before the load event its own refresh measures everything, fonts included: one pass instead of two.
  document.fonts?.ready.then(() => { if (document.readyState === 'complete') refresh(); });
  // An opened dropdown moves everything below it: measure again once it has finished growing.
  let foldTimer = 0;
  $$('main details').forEach((fold) => fold.addEventListener('toggle', () => {
    window.clearTimeout(foldTimer);
    foldTimer = window.setTimeout(refresh, 480);
  }));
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
