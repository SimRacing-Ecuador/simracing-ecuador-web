"""Verify SEO relationships against files, indexable inventory and real content."""
from pathlib import Path
import datetime
import sys
from html.parser import HTMLParser
from urllib.parse import urlsplit, unquote
import html
import json
import hashlib
import re
import xml.etree.ElementTree as ET

ROOT = Path(__file__).resolve().parents[1]
BASE = 'https://simracingec.com'
PAGES = json.loads((ROOT/'seo-pages.json').read_text())
sys.path.insert(0, str(ROOT/'tools'))
sys.dont_write_bytecode = True
from generate_seo import DETAILS, MONTHS, STORE_PAGES, content_digest, image_size
# Registro de fechas: la fecha de cada página solo avanza cuando cambia su contenido visible.
LEDGER = json.loads((ROOT/'seo-lastmod.json').read_text())
assert list(LEDGER) == list(PAGES), 'seo-lastmod.json must list exactly the indexable pages'
urls = []
titles = set()

class Page(HTMLParser):
    def __init__(self):
        super().__init__(); self.links = []; self.images = []; self.canonicals = []; self.scripts = []; self.h1 = 0
    def handle_starttag(self, tag, attrs):
        attrs = dict(attrs)
        if tag == 'h1': self.h1 += 1
        if tag == 'a': self.links.append(attrs.get('href', ''))
        if tag == 'img': self.images.append(attrs)
        if tag == 'script' and attrs.get('src'): self.scripts.append(attrs['src'])
        if tag == 'link' and attrs.get('rel') == 'canonical': self.canonicals.append(attrs['href'])

for filename, data in PAGES.items():
    text = (ROOT/filename).read_text(); parser = Page(); parser.feed(text)
    policy = re.search(r'<meta http-equiv="Content-Security-Policy" content="([^"]+)"',text)[1]
    header = next(line.split(': ',1)[1] for line in (ROOT/'_headers').read_text().splitlines() if 'Content-Security-Policy:' in line)
    # Browsers ignore frame-ancestors in <meta> (and log an error), so only the server sends it.
    assert "frame-ancestors 'none'; " in header, 'server CSP must forbid framing'
    assert policy == header.replace("frame-ancestors 'none'; ", ''), (filename, 'CSP differs between document and server')
    assert 'unsafe-inline' not in policy and 'unsafe-eval' not in policy and 'https://*' not in policy
    assert parser.h1 == 1, (filename, 'one main heading')
    assert len(parser.canonicals) == 1, filename
    route = '/' if filename == 'index.html' else '/' + filename[:-5]
    assert parser.canonicals[0] == BASE+route, filename
    urls.append(BASE+route)
    title = re.search(r'<title>(.*?)</title>', text)[1]
    assert title not in titles, filename
    titles.add(title)
    assert 'name="robots" content="index, follow' in text, filename
    # A changed client/config/catalog must get a new browser and CDN cache key.
    for asset in ['measurement-config.js', 'analytics-catalog.js', 'analytics.js']:
        digest = hashlib.sha256((ROOT/asset).read_bytes()).hexdigest()[:12]
        assert asset+'?v='+digest in parser.scripts, (filename, asset, 'measurement URL must track actual file content')
    graph = json.loads(re.search(r'<script type="application/ld\+json">(.*?)</script>', text, re.S)[1])['@graph']
    # Each page is read on its own: a reference must resolve in it or say what and who it is.
    declared = {entry['@id'] for entry in graph}
    def references(node):
        if isinstance(node, list): [references(value) for value in node]
        elif isinstance(node, dict):
            if '@id' in node and node['@id'] not in declared:
                assert node.get('@type') and node.get('name') and node.get('url'), (filename, 'unresolved reference', node)
            [references(value) for value in node.values()]
    references(graph)
    stores = [entry for entry in graph if entry['@type'] == 'Store']
    assert len(stores) == (filename in STORE_PAGES), (filename, 'full Store only where the address is shown')
    if stores:
        shown = re.sub(r'<[^>]+>', ' ', text.split('</head>', 1)[1])
        assert stores[0]['address']['streetAddress'] in shown and '098 901 9836' in shown, (filename, 'shop data must be visible')
        # The long Maps link also names Racing Hobbies, which shares the premises.
        assert re.fullmatch(r'https://www\.google\.com/maps\?cid=\d+', stores[0]['hasMap']), stores[0]['hasMap']
    # Preferred image: a photo of the page, never the logo, with its real size.
    webpage = next(entry for entry in graph if entry['@type'] in ('WebPage', 'CollectionPage', 'ItemPage'))
    if filename not in ('terminos.html', 'privacidad.html'):
        preferred = webpage['primaryImageOfPage']; relative = preferred['url'].removeprefix(BASE+'/')
        assert 'logo' not in relative and any(row.get('src') == relative for row in parser.images), (filename, relative)
        assert (preferred['width'], preferred['height']) == image_size(relative), (filename, preferred)
    shared = re.search(r'<meta property="og:image" content="https://simracingec\.com/([^"]+)"', text)[1]
    assert tuple(int(re.search(rf'<meta property="og:image:{side}" content="(\d+)"', text)[1]) for side in ('width', 'height')) == image_size(shared), filename
    if filename == 'index.html':
        website = next(entry for entry in graph if entry['@type'] == 'WebSite')
        # Nombre del sitio: el mismo en WebSite, Store, <title>, og:site_name, texto visible y
        # manifiesto, igual al de la ficha de Google y las redes. La grafía separada, solo alternativa.
        name = 'SimRacing Ecuador'
        assert website['name'] == name and website['url'] == BASE+'/', website
        # Alternativas por orden de preferencia. Declarar el dominio le diría a Google que lo muestre.
        alternates = website.get('alternateName')
        assert alternates[0] == 'Sim Racing Ecuador' and name not in alternates, alternates
        assert not any('simracingec.com' in value.lower() for value in alternates), alternates
        assert len([entry for entry in graph if entry['@type'] == 'WebSite']) == 1, 'one WebSite node only'
        assert title.startswith(name+' | '), title
        assert f'<meta property="og:site_name" content="{name}" />' in text
        body = re.sub(r'<script\b[\s\S]*?</script>', '', text.split('</head>', 1)[1])
        assert name in re.sub(r'<[^>]+>', ' ', body) and 'Sim Racing Ecuador' not in body, 'visible brand must match the site name'
        assert json.loads((ROOT/'site.webmanifest').read_text())['name'] == name
        store = next(entry for entry in graph if entry['@type'] == 'Store')
        assert store['address']['addressLocality'] == 'Quito' and store['geo']['latitude'] < 0 and store['telephone'] == '+59323341561'
        assert store['name'] == name and store.get('alternateName') == [*alternates, 'Racing Hobbies X SimRacing Ecuador']
        shop_page = (ROOT / 'tienda-simracing-quito.html').read_text(encoding='utf-8')
        for area in store['areaServed']:
            assert area['name'] in shop_page, ('area served that the shop page does not mention', area)
        assert not any('Racing Hobbies' in value for value in alternates), 'the joint name belongs to the shop, not to the site'
        # Los encabezados de la portada son otra fuente del nombre del sitio.
        heading = re.sub(r'<[^>]+>', ' ', re.search(r'<h1\b[\s\S]*?</h1>', text)[0])
        assert name in heading and 'Simuladores de carreras' in heading, heading
        # /simracingecuador no existe en Facebook; la página real es /simracingec.
        assert 'https://www.facebook.com/simracingec' in store['sameAs'], store['sameAs']
    else:
        assert len(re.findall(r'<nav class="seo-breadcrumb',text)) == 1, filename
        crumbs = next(entry for entry in graph if entry['@type'] == 'BreadcrumbList')['itemListElement']
        assert crumbs[-1]['item'] == BASE+route
    assert '<html lang="es-EC"' in text, (filename, 'document language must signal Spanish for Ecuador')
    # Internal links must point at the canonical route, not at a URL that redirects (308).
    assert not re.search(r'href="/?[a-z0-9-]+\.html', text), (filename, 'internal link to a redirecting .html URL')
    title_text = re.search(r'<title>(.*?)</title>', text)[1]; description = re.search(r'<meta name="description" content="([^"]+)"', text)[1]
    assert len(title_text) <= 70 and 70 <= len(description) <= 160, (filename, len(title_text), len(description))
    # Un precio en el título tiene que ser el publicado en la ficha.
    for amount in re.findall(r'\$([\d.]+)', title_text):
        assert 'price' in data and amount.replace('.', '') == str(data['price']), (filename, title_text)
    # La fecha declarada corresponde al contenido actual y no está en el futuro.
    record = LEDGER[filename]
    assert record['content'] == content_digest(text), (filename, 'content changed: run tools/generate_seo.py')
    # Un día de margen: el registro usa la fecha de Ecuador y la CI corre en UTC.
    modified = datetime.date.fromisoformat(record['date'])
    assert modified <= datetime.date.today() + datetime.timedelta(days=1), (filename, 'future date')
    assert webpage['dateModified'] == record['date'], filename
    printed = re.search(r'<p class="guide-updated">Última actualización: (\d+) de ([a-z]+) de (\d{4})', text)
    if printed:
        assert (int(printed[1]), MONTHS.index(printed[2])+1, int(printed[3])) == (modified.day, modified.month, modified.year), (filename, printed[0])
    if 'item_id' in data:
        page = next(entry for entry in graph if entry['@type'] == 'ItemPage')
        product = next(entry for entry in graph if entry['@type'] == 'Product')
        assert page['mainEntity'] == {'@id': product['@id']}
        offer = product['offers']
        # The offer must repeat the price the visitor sees; never invent stock, SKU, GTIN or reviews.
        assert offer['priceCurrency'] == 'USD' and float(offer['price']) == data['price'], (filename, offer)
        assert '$'+f"{data['price']:,}".replace(',', '.') in text, (filename, 'offer price must be visible on the page')
        assert not any(key in product for key in ['aggregateRating', 'review', 'gtin', 'sku']) and 'availability' not in offer
        assert data['name'].split()[0].lower() in text.lower()
        assert offer['seller']['name'] == 'SimRacing Ecuador', (filename, 'the seller must be named')
        assert f'<meta property="product:price:amount" content="{offer["price"]}" />' in text, filename
        for photo in product['image']:
            relative = photo.removeprefix(BASE+'/'); width, height = image_size(relative)
            assert any(row['src'] == relative for row in parser.images) and width*height >= 50_000, (filename, photo)
        assert product['image'][0] == BASE+'/'+data['image'] and len(set(product['image'])) == len(product['image'])
        # Colour, material and part number only repeat what the specification tables show.
        tables = re.sub(r'<[^>]+>', ' ', ' '.join(re.findall(r'<table\b[\s\S]*?</table>', text))).lower()
        for key in ('mpn', 'color', 'material'):
            assert product.get(key) == DETAILS[filename].get(key), (filename, key)
            for part in product.get(key, '').split('/'): assert part.lower() in tables, (filename, key, 'not visible in the specifications')
    else:
        assert not any(entry['@type'] == 'Product' for entry in graph), filename
    # FAQPage only mirrors questions that are visible in a <section data-faq>.
    visible = re.findall(r'<section\b[^>]*data-faq[^>]*>[\s\S]*?</section>', text)
    faq = [entry for entry in graph if entry['@type'] == 'FAQPage']
    if visible:
        questions = [q['name'] for q in faq[0]['mainEntity']]
        shown = [re.sub(r'\s+', ' ', re.sub(r'<[^>]+>', '', q)).strip() for block in visible for q in re.findall(r'<h3\b[^>]*>([\s\S]*?)</h3>', block)]
        assert len(faq) == 1 and questions == shown and len(questions) >= 3, (filename, questions, shown)
    else:
        assert not faq, (filename, 'FAQPage without visible questions')
    if 'collection' in data:
        # A category or intent page lists in ItemList only product pages it really links to.
        page = next(entry for entry in graph if entry['@type'] == 'CollectionPage')
        listed = [row['url'] for row in page['mainEntity']['itemListElement']]
        assert listed == [BASE+'/'+name[:-5] for name in data['collection']], (filename, listed)
        for name in data['collection']:
            assert 'item_id' in PAGES[name] and f'href="/{name[:-5]}"' in text, (filename, name, 'listed product must be linked')
    if data.get('parent'):
        assert crumbs[1]['item'] == BASE+'/'+data['parent'][:-5], (filename, 'breadcrumb must pass through its parent')
    if 'article' in data:
        article = next(entry for entry in graph if entry['@type'] == 'Article')
        assert article['datePublished'] == data['article']['published'] and article['headline'] in text
    for image in parser.images:
        assert image.get('width') and image.get('height'), (filename, image)
        assert (ROOT/unquote(image['src'].split('?')[0].lstrip('/'))).exists(), (filename, image['src'])
    for link in parser.links:
        url = urlsplit(link)
        if url.netloc and url.netloc != 'simracingec.com': continue
        if url.scheme and url.scheme != 'https': continue
        if not url.path: target = ROOT/filename
        else:
            relative = unquote(url.path.lstrip('/'))
            target = ROOT/(relative or 'index.html')
            if not target.suffix and not target.is_dir(): target = target.with_suffix('.html')
        assert target.exists(), (filename, link)
        if url.fragment and target.suffix == '.html':
            assert re.search(r'\bid=["\']'+re.escape(unquote(url.fragment))+r'["\']', target.read_text()), (filename, link, 'missing fragment')

# No orphan pages: every indexable page is one click from the home page or the catalogue.
hubs = (ROOT/'index.html').read_text() + (ROOT/'productos.html').read_text()
for filename in PAGES:
    if filename in ('index.html', 'terminos.html', 'privacidad.html'): continue
    assert f'href="/{filename[:-5]}"' in hubs, (filename, 'not linked from the home page or the catalogue')

# The footer alone is a weak signal: both hubs also link every guide and category page from their content.
main_of = lambda name: re.search(r'<main\b[\s\S]*</main>', (ROOT/name).read_text())[0]
for hub in ('index.html', 'productos.html'):
    for filename, data in PAGES.items():
        if 'price' in data or filename in ('index.html', 'productos.html', 'terminos.html', 'privacidad.html'): continue
        assert f'href="/{filename[:-5]}"' in main_of(hub), (hub, 'does not link in its content to', filename)

# The first image of each page is what Google measures as LCP: it must never wait for lazy loading.
for filename in PAGES:
    first = re.search(r'<img\b[^>]*>', main_of(filename))
    if first: assert 'loading="lazy"' not in first[0], (filename, 'main image must not be lazy')
# No leftover spelling of the old brand in visible text.
for filename in PAGES:
    text = re.sub(r'<[^>]+>', ' ', main_of(filename))
    assert not re.search(r'sim racing ecuador', text, re.I), (filename, 'old brand spelling')

tree = ET.parse(ROOT/'sitemap.xml')
ns = {'s': 'http://www.sitemaps.org/schemas/sitemap/0.9', 'image': 'http://www.google.com/schemas/sitemap-image/1.1'}
entries = tree.findall('s:url', ns)
actual = [node.find('s:loc', ns).text for node in entries]
assert set(actual) == set(urls) and len(actual) == len(urls)
# Missing image entries lose explicit discovery; wrong URLs must not silently ship.
images_by_page = {node.find('s:loc', ns).text: [image.text for image in node.findall('image:image/image:loc', ns)] for node in entries}
assert images_by_page[BASE+'/moza-r3'] == [BASE+'/optimized/r3-bundle-cut.webp'], 'discover the actual MOZA R3 image'
assert images_by_page[BASE+'/'] == [BASE+'/sequence/d/f001.webp'], 'discover the initial canvas poster'
assert images_by_page[BASE+'/privacidad'] == [], 'privacy is not a product image page'
for filename, data in PAGES.items():
    route = '/' if filename == 'index.html' else '/' + filename[:-5]
    found = images_by_page[BASE+route]
    if filename not in ('terminos.html', 'privacidad.html'):
        assert found == [BASE+'/'+data['image']], (filename, 'image inventory mismatch')
    parser = Page(); parser.feed((ROOT/filename).read_text())
    for image in found:
        relative = image.removeprefix(BASE+'/')
        assert (ROOT/relative).is_file(), (filename, 'sitemap image must exist')
        assert any(row.get('src') == relative for row in parser.images), (filename, 'image must appear on the page')
assert {node.find('s:loc', ns).text: node.find('s:lastmod', ns).text for node in entries} == {
    BASE+('/' if filename == 'index.html' else '/'+filename[:-5]): row['date'] for filename, row in LEDGER.items()}, 'sitemap dates must come from the ledger'
# The old long link also carried the listing of another business.
MAPS = json.loads((ROOT/'docs/seo/local-business-verified.json').read_text())['maps_profile_url']
for page in ROOT.glob('*.html'):
    links = set(re.findall(r'href="(https://(?:www\.google\.com/maps|maps\.)[^"]*)"', page.read_text()))
    assert links <= {MAPS}, (page.name, 'map links must open the store profile', links)
# House style: plain sentences. No semicolons, middle dots or long dashes in the visible copy.
for page in ROOT.glob('*.html'):
    copy = re.sub(r'<script[\s\S]*?</script>|<!--[\s\S]*?-->|<[^>]+>', ' ', page.read_text().split('<body', 1)[1])
    found = re.search(r'.{0,40}(?:[;·–—]| - ).{0,40}', html.unescape(copy))
    assert not found, (page.name, 'punctuation outside the house style', found and found[0])
# One address everywhere: N40-413, confirmed by the owner. 40-348 was the wrong number.
for page in [*ROOT.glob('*.html'), ROOT/'llms.txt', ROOT/'seo-pages.json', ROOT/'analytics-catalog.js']:
    text = page.read_text()
    assert '40-348' not in text, (page.name, 'old street number')
    assert text.count('Eloy Alfaro') == text.count('Av. Eloy Alfaro N40-413'), (page.name, 'the address must be the same everywhere')
assert 'Sitemap: '+BASE+'/sitemap.xml' in (ROOT/'robots.txt').read_text()
assert 'noindex' in (ROOT/'404.html').read_text()
keys = [p for p in ROOT.glob('*.txt') if re.fullmatch(r'[0-9a-f]{32}\.txt', p.name)]
assert len(keys) == 1 and keys[0].read_text() == keys[0].stem, 'IndexNow key file must contain its own name'
llms = (ROOT/'llms.txt').read_text()
for filename, data in PAGES.items():
    if 'price' in data: assert BASE+'/'+filename[:-5] in llms, (filename, 'missing from llms.txt')
print(f'PASS: SEO inventory, canonical URLs, structured data, headings, images and links ({len(PAGES)} pages)')
