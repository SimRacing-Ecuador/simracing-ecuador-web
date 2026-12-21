"""Verify every page's local links, assets and accessibility hooks without network or dependencies.

Covers all *.html files (404 included): links, fragments, img/srcset/preload targets, JSON-LD
syntax, image attributes, the skip link, unused image preloads, CSS url() targets, manifest icons
and the content hash of versioned CSS/JS. Exit code 0 means every check passed.
"""
from html.parser import HTMLParser
from pathlib import Path
from urllib.parse import urlsplit, unquote
import hashlib
import json
import re
import sys
import xml.etree.ElementTree as ET

ROOT = Path(__file__).resolve().parents[1]
HOSTS = {'simracingec.com', 'www.simracingec.com'}
errors = []


class Page(HTMLParser):
    def __init__(self):
        super().__init__()
        self.ids, self.refs, self.images, self.preloads, self.json_ld = set(), [], [], [], []
        self.skip_targets, self._in_ld, self._buffer = [], False, ''

    def handle_starttag(self, tag, attrs):
        attrs = dict(attrs)
        if attrs.get('id'): self.ids.add(attrs['id'])
        for key in ('href', 'src', 'poster'):
            if attrs.get(key): self.refs.append((tag, attrs[key]))
        for key in ('srcset', 'imagesrcset'):
            for candidate in (attrs.get(key) or '').split(','):
                if candidate.strip(): self.refs.append((tag, candidate.split()[0]))
        if tag == 'img': self.images.append(attrs)
        if tag == 'link' and attrs.get('rel') == 'preload' and attrs.get('as') == 'image': self.preloads.append(attrs['href'])
        if tag == 'a' and 'skip-link' in (attrs.get('class') or '').split(): self.skip_targets.append(attrs.get('href', ''))
        if tag == 'script' and attrs.get('type') == 'application/ld+json': self._in_ld, self._buffer = True, ''

    def handle_endtag(self, tag):
        if tag == 'script' and self._in_ld:
            self.json_ld.append(self._buffer); self._in_ld = False

    def handle_data(self, data):
        if self._in_ld: self._buffer += data


def resolve(page, path):
    """File that Cloudflare Pages serves for a local path (extensionless routes included)."""
    relative = unquote(path).lstrip('/') if path.startswith('/') else str(Path(page).parent / unquote(path))
    for candidate in (relative or 'index.html', relative + '.html', relative.rstrip('/') + '/index.html'):
        if candidate and (ROOT / candidate).is_file(): return candidate
    return None


pages = {path.name: Page() for path in sorted(ROOT.glob('*.html'))}
for name, parser in pages.items(): parser.feed((ROOT / name).read_text(encoding='utf-8'))

versioned = {}
for name, parser in pages.items():
    text = (ROOT / name).read_text(encoding='utf-8')
    for tag, ref in parser.refs:
        url = urlsplit(ref)
        if url.scheme in ('mailto', 'tel', 'data'): continue
        if url.scheme or url.netloc:
            if url.netloc not in HOSTS: continue
        target = resolve(name, url.path) if url.path else name
        if not target:
            errors.append(f'{name}: <{tag}> points at a missing file: {ref}'); continue
        if url.query.startswith('v=') and not url.netloc:
            versioned.setdefault(target, set()).add(url.query[2:])
        if url.fragment and target.endswith('.html') and unquote(url.fragment) not in pages[target].ids:
            errors.append(f'{name}: missing fragment #{url.fragment} in {target}')
    for index, block in enumerate(parser.json_ld):
        try: json.loads(block)
        except ValueError as error: errors.append(f'{name}: JSON-LD block {index + 1} is not valid JSON ({error})')
    for image in parser.images:
        missing = [key for key in ('alt', 'width', 'height') if key not in image]
        if missing or image.get('decoding') != 'async':
            errors.append(f'{name}: <img src="{image.get("src")}"> needs alt, width, height and decoding="async"')
    if not parser.skip_targets:
        errors.append(f'{name}: missing skip link (class="skip-link") for keyboard users')
    for href in parser.skip_targets:
        if not href.startswith('#') or href[1:] not in parser.ids:
            errors.append(f'{name}: skip link target {href} does not exist')
    used = {ref.split('?')[0].lstrip('/') for tag, ref in parser.refs if tag in ('img', 'source')}
    for href in parser.preloads:
        if href.split('?')[0].lstrip('/') not in used:
            errors.append(f'{name}: preloads {href} but never shows it (wasted download)')

# One content hash per asset, matching the bytes that will be served.
for asset, digests in versioned.items():
    if asset == 'analytics-catalog.js': continue  # Hashed from the generated catalogue (verify_seo.py).
    actual = hashlib.sha256((ROOT / asset).read_bytes()).hexdigest()[:12]
    if digests != {actual}:
        errors.append(f'{asset}: pages use ?v={sorted(digests)} but the file hash is {actual}; run python3 tools/generate_seo.py')

css = (ROOT / 'styles.css').read_text(encoding='utf-8')
for ref in re.findall(r'url\(\s*["\']?([^"\')]+)', css):
    if not ref.startswith(('data:', 'http', '#')) and not (ROOT / unquote(ref.split('?')[0]).lstrip('/')).is_file():
        errors.append(f'styles.css: url({ref}) points at a missing file')

manifest = json.loads((ROOT / 'site.webmanifest').read_text())
for icon in manifest.get('icons', []):
    if not (ROOT / icon['src'].lstrip('/')).is_file(): errors.append(f'site.webmanifest: missing icon {icon["src"]}')

ns = {'s': 'http://www.sitemaps.org/schemas/sitemap/0.9', 'image': 'http://www.google.com/schemas/sitemap-image/1.1'}
tree = ET.parse(ROOT / 'sitemap.xml')
for loc in tree.findall('.//s:loc', ns) + tree.findall('.//image:loc', ns):
    url = urlsplit(loc.text)
    if url.netloc not in HOSTS or not resolve('index.html', url.path or '/'):
        errors.append(f'sitemap.xml: {loc.text} does not match a published file')

if errors:
    print('\n'.join(f'- {error}' for error in errors)); sys.exit(1)
print(f'PASS: links, assets, JSON-LD, images, skip links and versioned CSS/JS ({len(pages)} pages)')
