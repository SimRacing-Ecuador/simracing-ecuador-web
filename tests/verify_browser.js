// Opens the real pages in headless Chrome, with the security headers from _headers. No dependencies.
//     node tests/verify_browser.js            (set CHROME=/path/to/chrome if it is not found)
// 1. Every page, on mobile and desktop: no console or CSP errors, no failed files, no sideways scroll
//    and no request to another site before the visitor accepts cookies.
// 2. The "Asesoría" menu link reaches its section of the home page, with and without reduced motion.
// Nothing leaves this computer: Chrome cannot resolve any other host.
const { spawn } = require('node:child_process');
const fs = require('node:fs');
const http = require('node:http');
const os = require('node:os');
const path = require('node:path');

const ROOT = path.resolve(__dirname, '..');
const TABS = 3, STEP_MS = 30000;
const TYPES = { html: 'text/html; charset=utf-8', css: 'text/css', js: 'text/javascript', json: 'application/json', webmanifest: 'application/manifest+json', svg: 'image/svg+xml', png: 'image/png', webp: 'image/webp', ico: 'image/x-icon', woff2: 'font/woff2', mp4: 'video/mp4', txt: 'text/plain; charset=utf-8', xml: 'application/xml' };
const MOBILE = { width: 390, height: 844, deviceScaleFactor: 2, mobile: true };
const DESKTOP = { width: 1440, height: 900, deviceScaleFactor: 1, mobile: false };
const sleep = ms => new Promise(resolve => setTimeout(resolve, ms));

async function until(check, what, limit = STEP_MS) {
  for (const end = Date.now() + limit; Date.now() < end; await sleep(50)) {
    const value = await check();
    if (value) return value;
  }
  throw new Error('timed out waiting for ' + what);
}

// Same routes as Cloudflare Pages: /name serves name.html, anything missing is 404.html.
function serve() {
  const rules = fs.readFileSync(path.join(ROOT, '_headers'), 'utf8').split(/\n(?=\S)/).find(block => block.startsWith('/*\n'));
  const headers = rules.split('\n').slice(1).filter(line => line.trim()).map(line => line.trim().split(/:\s(.*)/s).slice(0, 2));
  const server = http.createServer((request, response) => {
    const route = decodeURIComponent(new URL(request.url, 'http://localhost').pathname);
    const base = path.join(ROOT, route === '/' ? 'index.html' : route);
    const file = [base, base + '.html'].find(name => name.startsWith(ROOT + path.sep) && fs.statSync(name, { throwIfNoEntry: false })?.isFile());
    for (const [name, value] of headers) response.setHeader(name, value);
    response.setHeader('Content-Type', TYPES[path.extname(file || '.html').slice(1)] || 'application/octet-stream');
    response.writeHead(file ? 200 : 404).end(fs.readFileSync(file || path.join(ROOT, '404.html')));
  });
  return new Promise(resolve => server.listen(0, '127.0.0.1', () => resolve(server)));
}

function launch(profile, flags) {
  const binary = [process.env.CHROME, '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', '/usr/bin/google-chrome', '/usr/bin/chromium', '/usr/bin/chromium-browser'].find(name => name && fs.existsSync(name));
  if (!binary) throw new Error('Chrome not found; set CHROME to its path');
  const chrome = spawn(binary, ['--headless=new', '--remote-debugging-pipe', '--user-data-dir=' + profile, '--no-first-run', '--mute-audio', '--disable-background-networking', '--disable-renderer-backgrounding', '--disable-backgrounding-occluded-windows', '--host-resolver-rules=MAP * ~NOTFOUND, EXCLUDE 127.0.0.1', ...flags, 'about:blank'], { detached: true, stdio: ['ignore', 'ignore', 'ignore', 'pipe', 'pipe'] });
  const pending = new Map(), listeners = new Map();
  let id = 0, buffer = '';
  chrome.on('exit', () => pending.forEach(({ reject }) => reject(new Error('Chrome closed'))));
  chrome.stdio[4].setEncoding('utf8').on('data', chunk => {
    const messages = (buffer + chunk).split('\0');
    buffer = messages.pop();
    for (const message of messages.map(text => JSON.parse(text))) {
      if (!message.id) { listeners.get(message.sessionId)?.(message.method, message.params); continue; }
      const { resolve, reject } = pending.get(message.id);
      pending.delete(message.id);
      if (message.error) reject(new Error(message.error.message)); else resolve(message.result);
    }
  });
  const send = (method, params = {}, sessionId) => new Promise((resolve, reject) => {
    pending.set(++id, { resolve, reject });
    chrome.stdio[3].write(JSON.stringify({ id, method, params, sessionId }) + '\0');
  });
  return { chrome, send, listeners };
}

// Runs one case in a clean profile (no cookies or cache) and returns the problems the browser reported.
async function inTab({ send, listeners }, origin, view, run) {
  const { browserContextId } = await send('Target.createBrowserContext');
  const { targetId } = await send('Target.createTarget', { url: 'about:blank', browserContextId });
  const { sessionId } = await send('Target.attachToTarget', { targetId, flatten: true });
  const problems = new Set(), urls = new Map();
  listeners.set(sessionId, (method, params) => {
    if (method === 'Runtime.exceptionThrown') problems.add('exception: ' + (params.exceptionDetails.exception?.description || params.exceptionDetails.text));
    if (method === 'Runtime.consoleAPICalled' && params.type === 'error') problems.add('console.error: ' + params.args.map(arg => arg.value).join(' '));
    if (method === 'Log.entryAdded' && params.entry.level === 'error' && params.entry.source !== 'network') problems.add(params.entry.text);
    if (method === 'Network.requestWillBeSent') {
      urls.set(params.requestId, params.request.url);
      if (/^(http|ws)/.test(params.request.url) && !params.request.url.startsWith(origin)) problems.add('request to another site before consent: ' + params.request.url);
    }
    if (method === 'Network.responseReceived' && params.type !== 'Document' && params.response.status >= 400) problems.add(params.response.status + ' ' + params.response.url);
    if (method === 'Network.loadingFailed' && !params.canceled) problems.add('failed: ' + urls.get(params.requestId) + ' ' + params.errorText);
  });
  const tab = {
    problems,
    evaluate: async expression => {
      const { result, exceptionDetails } = await send('Runtime.evaluate', { expression, awaitPromise: true, returnByValue: true }, sessionId);
      if (exceptionDetails) throw new Error(exceptionDetails.exception?.description || exceptionDetails.text);
      return result.value;
    },
    open: async route => {
      await send('Page.navigate', { url: origin + route }, sessionId);
      await until(() => tab.evaluate(`location.href === ${JSON.stringify(origin + route)} && document.readyState === 'complete'`).catch(() => false), route + ' to load');
    },
    click: async (find, what) => {
      let last;
      const point = await until(async () => {
        const now = await tab.evaluate(`(() => {
          const element = ${find}; if (!element) return null;
          const box = element.getBoundingClientRect(), x = box.x + box.width / 2, y = box.y + box.height / 2;
          return element.contains(document.elementFromPoint(x, y)) ? { x, y } : null;
        })()`);
        const still = now && last && now.x === last.x && now.y === last.y;
        last = now;
        return still && now;
      }, what + ' to be visible and still');
      for (const type of ['mousePressed', 'mouseReleased']) await send('Input.dispatchMouseEvent', { type, ...point, button: 'left', clickCount: 1 }, sessionId);
    }
  };
  try {
    for (const domain of ['Page', 'Network', 'Runtime', 'Log']) await send(domain + '.enable', {}, sessionId);
    await send('Emulation.setDeviceMetricsOverride', view, sessionId);
    await run(tab);
  } catch (error) { problems.add(error.message); }
  listeners.delete(sessionId);
  await send('Target.disposeBrowserContext', { browserContextId });
  return [...problems];
}

async function checkPage(tab, route) {
  await tab.open(route);
  await tab.evaluate('document.fonts.ready.then(() => new Promise(resolve => setTimeout(resolve, 300)))');
  // Not innerWidth: on mobile Chrome widens it to fit whatever overflows, which would hide the problem.
  const extra = await tab.evaluate('document.documentElement.scrollWidth - document.documentElement.clientWidth');
  if (extra > 0) tab.problems.add(`the page scrolls sideways by ${extra}px`);
}

async function checkAdvice(tab, route, view) {
  await tab.open(route);
  if (view.mobile) await tab.click(`document.querySelector('#menu-toggle')`, 'the menu button');
  await tab.click(`[...document.querySelectorAll('#site-nav a')].find(link => link.textContent.includes('Asesoría'))`, 'the Asesoría link');
  await until(() => tab.evaluate(`location.pathname === '/' && location.hash === '#comunidad' && document.readyState === 'complete'`).catch(() => false), 'the home page');
  let state;
  const arrived = async () => {
    state = await tab.evaluate(`(() => {
      const section = document.querySelector('#comunidad').getBoundingClientRect(), heading = document.querySelector('#community-title');
      const title = heading.getBoundingClientRect(), style = getComputedStyle(heading);
      return { sectionTop: section.top, titleTop: title.top, titleBottom: title.bottom, titleVisible: style.visibility === 'visible' && Number(style.opacity) > .9,
        header: document.querySelector('[data-header]').offsetHeight, menuOpen: document.querySelector('#site-nav').classList.contains('is-open'), height: innerHeight };
    })()`);
    return state.sectionTop >= -2 && state.sectionTop <= state.header + 2 && state.titleTop >= 0 && state.titleBottom <= state.height && state.titleVisible && !state.menuOpen;
  };
  // It has to get there and stay: late layout changes must not push the section away.
  try { await until(arrived, 'the advice section', 10000); await sleep(1000); if (!await arrived()) throw new Error('moved away'); }
  catch (error) { throw new Error(`the Asesoría link misses its section (${error.message}): ${JSON.stringify(state)}`); }
}

async function main() {
  const server = await serve(), origin = `http://127.0.0.1:${server.address().port}`;
  const routes = fs.readdirSync(ROOT).filter(name => name.endsWith('.html')).sort().map(name => name === 'index.html' ? '/' : '/' + name.slice(0, -5));
  let failures = 0, journeys = 0;
  // Reduced motion is a Chrome flag, as real as the system setting. Emulating it per tab flickers when the
  // page changes, and the site reloads on that change, which cancels the navigation being tested.
  for (const flags of [[], ['--force-prefers-reduced-motion']]) {
    const cases = [];
    for (const view of [MOBILE, DESKTOP]) {
      if (!flags.length) for (const route of routes) cases.push([route, view, tab => checkPage(tab, route)]);
      for (const route of ['/productos', '/moza-r9-kit']) { journeys++; cases.push([route + ' → Asesoría' + (flags.length ? ' (reduced motion)' : ''), view, tab => checkAdvice(tab, route, view)]); }
    }
    const profile = fs.mkdtempSync(path.join(os.tmpdir(), 'verify-browser-'));
    let browser;
    try {
      browser = launch(profile, flags);
      await Promise.all(Array.from({ length: TABS }, async () => {
        for (let next; (next = cases.shift());) {
          const [name, view, run] = next;
          for (const problem of await inTab(browser, origin, view, run)) { failures++; console.log(`- ${name} at ${view.width}px: ${problem}`); }
        }
      }));
    } finally {
      // Chrome leads its own process group: ending only the parent leaves helpers writing to the profile.
      if (browser) { const closed = new Promise(resolve => browser.chrome.on('exit', resolve)); process.kill(-browser.chrome.pid, 'SIGKILL'); await closed; }
      fs.rmSync(profile, { recursive: true, force: true, maxRetries: 10, retryDelay: 200 });
    }
  }
  server.close(); server.closeAllConnections();
  if (!failures) console.log(`PASS: ${routes.length} pages on mobile and desktop and ${journeys} menu journeys in Chrome, without errors`);
  process.exitCode = failures ? 1 : 0;
}

main().catch(error => { console.error('- ' + error.message); process.exit(1); });
