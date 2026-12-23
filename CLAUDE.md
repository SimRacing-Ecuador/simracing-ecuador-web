# CLAUDE.md — SimRacing Ecuador Guidelines

High-performance, dependency-free static website for **SimRacing Ecuador** (`simracingec.com`).

## Commands to Run

```bash
# Verify static page contract (products, prices, specs, footer links, structural hooks)
python3 tests/verify_page.py

# Verify static security audit (CSP, inline style absence, unsafe DOM patterns)
python3 tests/security_audit.py

# Verify links, assets, JSON-LD, skip links and content-hashed CSS/JS on every page
python3 tests/verify_links.py

# Verify that Cloudflare Pages does not serve internal files (the whole repo root is published;
# _redirects hides docs/, tests/, tools/, .github/, *.md and the SEO data with a 404)
python3 tests/verify_exposure.py

# Verify generated SEO, consent and event payloads
python3 tools/generate_seo.py --check && python3 tests/verify_seo.py
node tests/verify_analytics.js

# Open every page in headless Chrome, mobile and desktop: console/CSP errors, failed files, sideways
# scroll, third-party requests before consent and the "Asesoría" menu link (needs Chrome and Node 20+)
node tests/verify_browser.js

# After editing styles.css, script.js, boot.js, vendor/, any SEO data or the visible text of a page,
# regenerate versioned URLs, metadata and the real change dates in seo-lastmod.json (never edit it by hand)
python3 tools/generate_seo.py

# After replacing a MOZA hero cutout, rebuild its 480/768/960 px srcset copies (dev only, needs Pillow)
python3 tools/responsive_heroes.py

# Same for the logo and the other content images. It reuses existing copies: when you replace an
# original, delete its files in optimized/responsive/ first (dev only, needs Pillow)
python3 tools/responsive_images.py

# Local development (any static file server, e.g. python)
python3 -m http.server 8000
```

Every verification above must exit with code 0 before any commit or pull request.

## Critical Guardrails & Architecture

1. **Zero-Build Static Stack:** Plain HTML5, CSS3, vanilla JS. No npm, no node modules, no bundler needed.
2. **Self-Hosted Assets Only:** All fonts (`fonts/`), libraries (`vendor/gsap.min.js`, `vendor/ScrollTrigger.min.js`, `vendor/lenis.min.js`), and images (`optimized/`) are local. **Never add external CDNs**.
3. **STRICT CSP & Zero Inline Styles:**
   - **Never** add `style="..."` attributes in HTML (blocked by CSP and `security_audit.py`).
   - **Never** use inline scripts (only `<script src="...">` or JSON-LD).
   - **Never** use `innerHTML`, `outerHTML`, `document.write`, or `eval`.
4. **Image Formats:** All content images in HTML must be `.webp` from `optimized/` or `sequence/`. Every `<img>` must have `alt` and `decoding="async"`.
5. **"Etapa Ecuador" Aesthetic** (daytime rally poster, see `AGENTS.md` §2): flat flag colours, 3px ink outlines, square corners, road signs. No glows, gradients or neon-on-black.
   - Ink for outlines and text: `--ink: #05080d`
   - Accents: Electric Blue `--cyan: #00b8f2`, Yellow `--yellow: #ffd400`, Deep Blue `--blue: #075a9e`, Red `--red: #ed1c24`
   - Headings: Archivo font, 72% condensed uppercase, italic highlights
   - Data & Telemetry: JetBrains Mono
6. **Data Integrity:** Never alter prices or specs ($350 chair cockpit, $185 tripod, $580 MOZA R3, $675 R5, $1.640 R9 kit, $1.820 R12 kit) or contact info (`098 901 9836`, WhatsApp, `@SimRacingEcuador`).
7. **Accessibility:** Preserve `prefers-reduced-motion` fallbacks and responsive breakpoints (380px, 680px, 960px).
