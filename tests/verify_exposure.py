"""Verify that Cloudflare Pages does not serve the repository's internal files. No network needed.

Pages publishes the whole repository root, so every file needs a decision: it is on the PUBLIC list
below, or a rule in _redirects hides it. A hiding rule rewrites (status 200) to a path that does not
exist, and Pages answers a missing path with 404.html and status 404. Exit code 0 means every file is
public on purpose or hidden, and no public file, page or sitemap URL is caught by a hiding rule.
"""
from fnmatch import fnmatchcase
from pathlib import Path
from urllib.parse import unquote, urlsplit
import os
import re
import sys
import xml.etree.ElementTree as ET

ROOT = Path(__file__).resolve().parents[1]
# Root files are matched by name; the four asset folders are public at any depth.
PUBLIC_ROOT = ('*.html', '*.js', '*.css', '*.png', '*.svg', '*.ico', '*.mp4', 'site.webmanifest',
               'robots.txt', 'sitemap.xml', 'llms.txt')
PUBLIC_FOLDERS = ('optimized', 'sequence', 'fonts', 'vendor')
INDEXNOW_KEY = re.compile(r'[0-9a-f]{32}\.txt')
# Pages reads these two and never serves them. The rest is not in the repository (.gitignore).
NOT_SERVED = {'_headers', '_redirects'}
NOT_DEPLOYED = {'.git', '.wrangler', '.superpowers', 'dist', 'node_modules', '__pycache__', '.DS_Store'}
# Pages limits for _redirects.
MAX_STATIC, MAX_DYNAMIC = 2000, 100
errors = []


def is_public(name):
    if '/' in name: return name.split('/')[0] in PUBLIC_FOLDERS
    return bool(INDEXNOW_KEY.fullmatch(name)) or any(fnmatchcase(name, pattern) for pattern in PUBLIC_ROOT)


def routes(name):
    """Every path that serves a file: Pages also serves HTML without its extension."""
    found = ['/' + name]
    if name.endswith('.html'): found.append('/' + name[:-len('.html')])
    if name.split('/')[-1] == 'index.html': found.append('/' + name[:-len('index.html')])
    return found


def read_rules():
    path = ROOT / '_redirects'
    rules = []
    for line in path.read_text(encoding='utf-8').splitlines() if path.is_file() else []:
        if not line.strip() or line.lstrip().startswith('#'): continue
        source, target, *code = line.split()
        if source.count('*') > 1: errors.append(f'_redirects: only one * is allowed per rule: {line}')
        pattern = '.*'.join(re.sub(r':[A-Za-z]\w*', '[^/]+', re.escape(part)) for part in source.split('*'))
        rules.append((re.compile(pattern), source, target, int(code[0]) if code else 302))
    return rules


def rule_for(route):
    """First rule that matches, as Pages applies them, even when a file exists at that path."""
    return next((rule for rule in rules if rule[0].fullmatch(route)), None)


files = []
for folder, folders, names in os.walk(ROOT):
    folders[:] = sorted(set(folders) - NOT_DEPLOYED)
    files += [(Path(folder) / name).relative_to(ROOT).as_posix() for name in sorted(names) if name not in NOT_DEPLOYED]
served = {route for name in files if name not in NOT_SERVED for route in routes(name)}

rules = read_rules()
dynamic = sum('*' in source or ':' in source for _, source, _, _ in rules)
if dynamic > MAX_DYNAMIC or len(rules) - dynamic > MAX_STATIC:
    errors.append(f'_redirects: over the Pages limits ({len(rules) - dynamic} static and {dynamic} dynamic rules)')
for _, source, target, code in rules:
    if code == 200 and target in served:
        errors.append(f'_redirects: {source} rewrites to {target}, which exists, so it would answer 200 instead of 404')

hidden = 0
for name in files:
    if name in NOT_SERVED: continue
    for route in routes(name):
        rule = rule_for(route)
        if is_public(name):
            if rule: errors.append(f'{name}: public file caught by the _redirects rule {rule[1]}')
        elif not rule or rule[3] != 200:
            errors.append(f'{name}: internal file exposed at {route}; add a rule to _redirects (or list it as public here)')
        else: hidden += 1

ns = {'s': 'http://www.sitemaps.org/schemas/sitemap/0.9', 'image': 'http://www.google.com/schemas/sitemap-image/1.1'}
tree = ET.parse(ROOT / 'sitemap.xml')
for loc in tree.findall('.//s:loc', ns) + tree.findall('.//image:loc', ns):
    rule = rule_for(unquote(urlsplit(loc.text).path) or '/')
    if rule: errors.append(f'sitemap.xml: {loc.text} is caught by the _redirects rule {rule[1]}')

if errors:
    print('\n'.join(f'- {error}' for error in errors)); sys.exit(1)
print(f'PASS: {hidden} internal files hidden, {sum(is_public(name) for name in files)} public files untouched')
