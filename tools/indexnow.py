"""Notify IndexNow (Bing, Yandex, Seznam, Naver...) about the published canonical URLs.

Run only after a deploy is live:  python3 tools/indexnow.py
Use --dry-run to print the payload without sending it. Bing shares IndexNow
submissions with the other participating engines.
"""
from pathlib import Path
import argparse
import json
import re
import sys
import urllib.request
import xml.etree.ElementTree as ET

ROOT = Path(__file__).resolve().parents[1]
HOST = 'simracingec.com'
# Cloudflare rechaza el User-Agent por defecto de urllib (403).
HEADERS = {'User-Agent': 'simracingec-indexnow/1.0'}


def main():
    args = argparse.ArgumentParser()
    args.add_argument('--dry-run', action='store_true')
    dry_run = args.parse_args().dry_run
    keys = [p for p in ROOT.glob('*.txt') if re.fullmatch(r'[0-9a-f]{32}\.txt', p.name)]
    if len(keys) != 1:
        print('Expected exactly one IndexNow key file in the site root'); return 1
    key = keys[0].read_text().strip()
    ns = {'s': 'http://www.sitemaps.org/schemas/sitemap/0.9'}
    urls = [node.text for node in ET.parse(ROOT / 'sitemap.xml').findall('s:url/s:loc', ns)]
    payload = {'host': HOST, 'key': key, 'keyLocation': f'https://{HOST}/{key}.txt', 'urlList': urls}
    if dry_run:
        print(json.dumps(payload, indent=2)); return 0
    live = urllib.request.urlopen(urllib.request.Request(payload['keyLocation'], headers=HEADERS), timeout=20).read().decode().strip()
    if live != key:
        print('The key file is not live yet; deploy first.'); return 1
    request = urllib.request.Request('https://api.indexnow.org/indexnow', data=json.dumps(payload).encode(),
                                     headers={**HEADERS, 'Content-Type': 'application/json; charset=utf-8'})
    with urllib.request.urlopen(request, timeout=30) as response:
        print(f'IndexNow: HTTP {response.status} for {len(urls)} URLs')
    return 0


if __name__ == '__main__':
    sys.exit(main())
