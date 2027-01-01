"""Generate consistent static metadata and a sitemap from the actual HTML pages.

Run after changing seo-pages.json or the visible text of a page. Dates are never fabricated:
seo-lastmod.json keeps a hash of each page's visible content and its date only advances when that
content changes. --check is safe in CI.
"""
from pathlib import Path
import argparse
import datetime
import html
import hashlib
import json
import re
import struct
import sys

ROOT = Path(__file__).resolve().parents[1]
BASE = "https://simracingec.com/"
# Nombre oficial: así, junto, se llama la marca en su Perfil de Empresa de Google, Instagram,
# Facebook y TikTok. "Sim Racing Ecuador" (separado) coincide palabra por palabra con la búsqueda
# genérica "sim racing ecuador": Google descarta nombres genéricos y, con la portada rastreada el
# 14-12-2026 con ese nombre, mostraba el dominio. Ver docs/seo/nombre-del-sitio-2026-12-16.md.
NAME = "SimRacing Ecuador"
# Alternativas por orden de preferencia, como pide Google cuando su sistema no confía en el nombre
# principal: la grafía separada y la forma corta del dominio y de los usuarios @simracingec.
# El dominio no se declara: Google lo tomaría como preferencia y es justo lo que se quiere evitar.
ALT_NAME = "Sim Racing Ecuador"
ALT_NAMES = [ALT_NAME, "SimRacing EC"]
# Nombre conjunto del local que comparte con Racing Hobbies. Solo describe la tienda física: el sitio
# conserva su propio nombre.
SHOP_NAME = "Racing Hobbies X SimRacing Ecuador"
# Las mismas ciudades que nombra "Envíos a todo el Ecuador" en tienda-simracing-quito.html.
CITIES = ["Quito", "Guayaquil", "Cuenca", "Ambato", "Manta", "Loja", "Ibarra", "Riobamba", "Santo Domingo"]
VERIFY = "Gu_d4Ptti0s6A-qwPAxk8G0DzkrN6_cwcLYZ2DY35jA"
START, END = "<!-- SEO: generated -->", "<!-- /SEO -->"
# Coordenadas y enlace de la ficha "SimRacing Ecuador" en Google Maps (docs/seo/local-business-verified.json).
GEO = {'@type': 'GeoCoordinates', 'latitude': -0.1675966, 'longitude': -78.4691482}
# El enlace por CID apunta solo a esa ficha; el largo que copia el navegador nombra también la de
# Racing Hobbies, que comparte local, y mezclaría dos negocios en los datos estructurados.
MAPS = json.loads((ROOT / 'docs/seo/local-business-verified.json').read_text())['maps_profile_url']
# Quien lee una sola página no ve los nodos de la portada: cada referencia lleva tipo, nombre y URL.
# Organization y no Store, porque un Store sin dirección da avisos de campos que faltan.
ORGANIZATION = {'@type': 'Organization', '@id': BASE+'#organization', 'name': NAME, 'url': BASE}
WEBSITE = {'@type': 'WebSite', '@id': BASE+'#website', 'name': NAME, 'url': BASE}
# Páginas que muestran dirección, teléfono y mapa en su contenido: ahí va el Store completo.
STORE_PAGES = ('index.html', 'tienda-simracing-quito.html')
# Google pide una foto representativa, no el logo ni un texto. La portada comparte el logo en redes
# (og:image, decisión de marca), pero su imagen principal es una foto que está en la página.
HOME_IMAGE = 'optimized/kit-components-bg.webp'
# Láminas con texto o planos: informan en la ficha, pero no son fotos del producto.
INFOGRAPHICS = {f'optimized/{name}.webp' for name in (
    'cockpit-silla-wheel-plate', 'cockpit-silla-pedal-plate', 'cockpit-silla-mounting', 'cockpit-silla-cover',
    'cockpit-silla-dimensions', 'tripode-volante')}
# Categorías de la taxonomía de productos de Google (los mismos ID en todos los idiomas).
TAXONOMY = 'https://www.google.com/basepages/producttype/taxonomy-with-ids.es-ES.txt'
RACING_WHEELS, CONTROLLER_ACCESSORIES, GAMING_CHAIRS = '543591', '8008', '6800'
# Solo datos que la tabla de la ficha ya muestra; verify_seo.py lo comprueba.
DETAILS = {
    'logitech-g29.html': {'google': RACING_WHEELS, 'mpn': '941-000111'},
    'moza-r3.html': {'google': RACING_WHEELS, 'color': 'Negro'},
    'moza-r5.html': {'google': RACING_WHEELS},
    'moza-r9-kit.html': {'google': RACING_WHEELS},
    'moza-r12-kit.html': {'google': RACING_WHEELS},
    'cockpit-con-silla.html': {'google': GAMING_CHAIRS, 'color': 'Negro', 'material': 'Acero/Plástico'},
    'simulador-tripode.html': {'google': CONTROLLER_ACCESSORIES, 'material': 'Acero'},
}
# Las vistas previas de WhatsApp y otras redes suelen omitir imágenes de varios MB. Cuando la imagen
# principal tiene una copia web de 1280 px (tools/optimize_images.py), og:image y twitter:image usan
# esa copia; los datos estructurados y el sitemap conservan el original.
SOCIAL = {row['original']: variant['file'] for row in json.loads((ROOT / 'docs/seo/responsive-images.json').read_text())
          for variant in row['variants'] if variant['width'] == 1280}


def plain(fragment):
    """Visible text of an HTML fragment, whitespace collapsed."""
    text = re.sub(r'<[^>]+>', '', re.sub(r'<br\s*/?>', ' ', fragment))
    return re.sub(r'\s+', ' ', html.unescape(text)).strip()


def image_size(relative):
    """Width and height from the file header, so CI needs no imaging library."""
    with open(ROOT / relative, 'rb') as handle: head = handle.read(32)
    if head.startswith(b'\x89PNG'): return struct.unpack('>II', head[16:24])
    if head[12:16] == b'VP8X': return tuple(int.from_bytes(head[i:i+3], 'little')+1 for i in (24, 27))
    if head[12:16] == b'VP8L':
        bits = int.from_bytes(head[21:25], 'little')
        return (bits & 0x3FFF)+1, (bits >> 14 & 0x3FFF)+1
    if head[12:16] == b'VP8 ': return tuple(side & 0x3FFF for side in struct.unpack('<HH', head[26:30]))
    raise ValueError(f'{relative}: unsupported image format')


def image_object(relative):
    width, height = image_size(relative)
    return {'@type': 'ImageObject', 'url': BASE+relative, 'width': width, 'height': height}


def product_images(source, main_image):
    """The product photos shown on its page, main one first. Google asks for at least 50K pixels
    and for photos of the product, so diagrams and pictures with captions are left out."""
    main = re.search(r'<main\b[\s\S]*</main>', source)[0]
    photos = [main_image]
    for tag in re.findall(r'<img\b[^>]*>', main):
        attrs = dict(re.findall(r'([\w-]+)="([^"]*)"', tag))
        if attrs['src'] in photos or attrs['src'] in INFOGRAPHICS: continue
        width, height = image_size(attrs['src'])
        if width*height >= 50_000: photos.append(attrs['src'])
    return [BASE+photo for photo in photos]


def store(pages):
    """The physical shop, with the same data its Google profile and the pages show."""
    prices = [page['price'] for page in pages.values() if 'price' in page]
    return {'@type':'Store','@id':BASE+'#organization','name':NAME,'alternateName':[*ALT_NAMES, SHOP_NAME],'url':BASE,'logo':BASE+'brand-logo.png',
            'image':BASE+'social-logo.png','description':'Equipos y asesoría para simulación de carreras en Ecuador.',
            'telephone':'+59323341561','areaServed':[{'@type':'Country','name':'Ecuador'}, *({'@type':'City','name':city} for city in CITIES)],
            'address':{'@type':'PostalAddress','streetAddress':'Av. Eloy Alfaro N40-413 y Granados','addressLocality':'Quito','addressRegion':'Pichincha','postalCode':'170513','addressCountry':'EC'},
            'geo':GEO,'hasMap':MAPS,'currenciesAccepted':'USD',
            'priceRange':'USD '+f"{min(prices)}–{max(prices):,}".replace(',', '.'),
            'contactPoint':{'@type':'ContactPoint','telephone':'+593989019836','contactType':'sales','areaServed':'EC','availableLanguage':'es'},
            'knowsAbout':['Simracing','Simuladores de carreras','Volantes Direct Drive','Cockpits para simulación','Force Feedback','Simulación de vuelo'],
            'hasOfferCatalog':{'@type':'OfferCatalog','name':'Catálogo de simracing en Ecuador','url':BASE+'productos'},
            'sameAs':['https://www.instagram.com/SimRacingEcuador/','https://www.facebook.com/simracingec','https://www.tiktok.com/@simracingec']}


def visible_faq(source):
    """FAQPage entries taken from the questions actually shown in <section data-faq>."""
    entries = []
    for section in re.findall(r'<section\b[^>]*\bdata-faq\b[^>]*>([\s\S]*?)</section>', source):
        for article in re.findall(r'<article\b[^>]*>([\s\S]*?)</article>', section):
            question = re.search(r'<h3\b[^>]*>([\s\S]*?)</h3>', article)
            answer = ' '.join(plain(p) for p in re.findall(r'<p\b[^>]*>([\s\S]*?)</p>', article))
            if question and answer:
                entries.append({'@type': 'Question', 'name': plain(question[1]),
                                'acceptedAnswer': {'@type': 'Answer', 'text': answer}})
    return entries


def visible_terms(source, url):
    """DefinedTerm entries taken from the words actually explained in <ul data-glossary>."""
    return [{'@type': 'DefinedTerm', '@id': f'{url}#{term}', 'name': plain(name).rstrip(':'), 'description': plain(text), 'url': f'{url}#{term}'}
            for block in re.findall(r'<ul data-glossary>([\s\S]*?)</ul>', source)
            for term, name, text in re.findall(r'<li id="([^"]+)"><strong>([\s\S]*?)</strong>([\s\S]*?)</li>', block)]


LASTMOD = ROOT / 'seo-lastmod.json'
MONTHS = 'enero febrero marzo abril mayo junio julio agosto septiembre octubre noviembre diciembre'.split()
# Solo las guías: la fecha de la política de privacidad la decide el propietario.
UPDATED = re.compile(r'(<p class="guide-updated">Última actualización: )\d{1,2} de [a-z]+ de \d{4}')


def content_digest(source):
    """Hash of the visible text of <main>, ignoring the breadcrumb and the printed update date."""
    main = re.search(r'<main\b[\s\S]*</main>', source)[0]
    main = re.sub(r'<nav class="seo-breadcrumb\b[\s\S]*?</nav>', '', main)
    main = re.sub(r'Última actualización: [^.<]*\.', '', main)
    return hashlib.sha256(plain(main).encode()).hexdigest()[:12]


def last_modified(filename, source, ledger):
    """Keep the recorded date while the visible content is the same; otherwise it changed today."""
    digest = content_digest(source)
    if ledger.get(filename, {}).get('content') != digest:
        ledger[filename] = {'content': digest, 'date': datetime.date.today().isoformat()}
    return ledger[filename]['date']


# Hojas de estilo y scripts propios: su URL lleva un hash del contenido para que, tras un despliegue,
# ningún navegador ni la caché de Cloudflare combine HTML nuevo con CSS o JS antiguos.
VERSIONED_ASSETS = ['styles.css', 'boot.js', 'script.js', 'vendor/gsap.min.js', 'vendor/ScrollTrigger.min.js',
                    'vendor/lenis.min.js', 'measurement-config.js', 'analytics-catalog.js', 'analytics.js']


def version_assets(source, versions):
    """Point every <script src> and stylesheet <link href> of a known asset at ?v=<content hash>."""
    for asset, digest in versions.items():
        source = re.sub(r'(<(?:script\b[^>]*\bsrc|link\b[^>]*\brel="stylesheet"[^>]*\bhref)="/?)'+re.escape(asset)+r'(?:\?[^"]*)?(")',
                        lambda match: match[1]+asset+'?v='+digest+match[2], source)
    return source


def hero_preload(source):
    """Preload the first photo in <main> when it is marked fetchpriority="high".

    It goes before the stylesheet: boot.js waits for the CSS, and with the CSP <meta> the browser
    does not look ahead, so anything placed later would start downloading too late.
    """
    source = re.sub(r'<link rel="preload" as="image" [^>]*fetchpriority="high" />\n', '', source)
    found = re.search(r'<main\b[\s\S]*?(<img\b[^>]*>)', source)
    if not found or 'fetchpriority="high"' not in found.group(1): return source
    attrs = dict(re.findall(r'([\w-]+)="([^"]*)"', found.group(1)))
    if f'<link rel="preload" href="{attrs["src"]}"' in source: return source
    responsive = f' imagesrcset="{attrs["srcset"]}" imagesizes="{attrs["sizes"]}"' if 'srcset' in attrs else ''
    link = f'<link rel="preload" as="image" href="{attrs["src"]}"{responsive} fetchpriority="high" />\n'
    return re.sub(r'(?=<link rel="stylesheet")', lambda _: link, source, count=1)


def render_pages(script_versions, ledger):
    pages = json.loads((ROOT / "seo-pages.json").read_text())
    output = {}
    for filename, data in pages.items():
        source = version_assets((ROOT / filename).read_text(), script_versions)
        url = BASE + ("" if filename == "index.html" else filename[:-5])
        # Cloudflare Pages permanently redirects .html to its extensionless route.
        source = re.sub(r"<!-- SEO: generated -->[\s\S]*?<!-- /SEO -->\s*", "", source)
        source = re.sub(r'<title>[\s\S]*?</title>\s*', '', source)
        source = re.sub(r'<meta (?:name="(?:description|twitter:[^"]+|google-site-verification)"|property="(?:og|product):[^"]+")[^>]*>\s*', '', source)
        source = re.sub(r'<meta name="robots"[^>]*>\s*', '', source)
        source = re.sub(r'<link rel="canonical"[^>]*>\s*', '', source)
        source = re.sub(r'<script type="application/ld\+json">[\s\S]*?</script>\s*', '', source)
        # Bing y otros buscadores usan el idioma del documento como señal de país.
        source = re.sub(r'<html lang="[^"]*"', '<html lang="es-EC"', source, count=1)
        source = hero_preload(source)
        modified = last_modified(filename, source, ledger)
        year, month, day = map(int, modified.split('-'))
        source = UPDATED.sub(rf'\g<1>{day} de {MONTHS[month-1]} de {year}', source)
        photo = HOME_IMAGE if filename == 'index.html' else data['image']
        image = BASE + photo
        shared = 'social-logo.png' if filename == 'index.html' else SOCIAL.get(data['image'], data['image'])
        social, (social_width, social_height) = BASE+shared, image_size(shared)
        esc = lambda value: html.escape(value, quote=True)
        tags = [START, f'<title>{esc(data["title"])}</title>', f'<meta name="description" content="{esc(data["description"])}" />',
                f'<link rel="canonical" href="{url}" />', '<meta name="robots" content="index, follow, max-image-preview:large" />',
                '<meta property="og:locale" content="es_EC" />', f'<meta property="og:type" content="{"product" if "item_id" in data else "article" if "article" in data else "website"}" />',
                f'<meta property="og:site_name" content="{NAME}" />', f'<meta property="og:title" content="{esc(data["title"])}" />',
                f'<meta property="og:description" content="{esc(data["description"])}" />', f'<meta property="og:url" content="{url}" />',
                f'<meta property="og:image" content="{esc(social)}" />', f'<meta property="og:image:width" content="{social_width}" />',
                f'<meta property="og:image:height" content="{social_height}" />', f'<meta property="og:image:alt" content="{esc(NAME if filename == "index.html" else data["name"])}" />',
                '<meta name="twitter:card" content="summary_large_image" />', f'<meta name="twitter:title" content="{esc(data["title"])}" />',
                f'<meta name="twitter:description" content="{esc(data["description"])}" />', f'<meta name="twitter:image" content="{esc(social)}" />']
        if 'price' in data:
            tags += [f'<meta property="product:price:amount" content="{data["price"]:.2f}" />', '<meta property="product:price:currency" content="USD" />']
        graph = []
        has_store = filename in STORE_PAGES
        organization = {'@id': ORGANIZATION['@id']} if has_store else ORGANIZATION
        if filename == "index.html":
            tags.append(f'<meta name="google-site-verification" content="{VERIFY}" />')
            graph.append({**WEBSITE, 'alternateName': ALT_NAMES, 'inLanguage': 'es-EC', 'publisher': organization})
        if has_store: graph.append(store(pages))
        crumbs = [{'@type':'ListItem','position':1,'name':'Inicio','item':BASE}]
        if 'item_id' in data:
            crumbs.append({'@type':'ListItem','position':2,'name':'Productos','item':BASE+'productos'})
            # The published USD price is a real offer. Stock, SKU, GTIN and reviews are not
            # verified, so they are left out instead of invented.
            details = DETAILS[filename]
            product = {'@type':'Product','@id':url+'#product','name':data['name'],'url':url,'description':data['description'],
                       'image':product_images(source, photo),
                       'category':[{'@type':'CategoryCode','inCodeSet':TAXONOMY,'codeValue':details['google']},data['category']],
                       'mainEntityOfPage':{'@id':url+'#page'},
                       'offers':{'@type':'Offer','url':url,'price':f"{data['price']:.2f}",'priceCurrency':'USD',
                                 'seller':organization,'areaServed':{'@type':'Country','name':'Ecuador'}}}
            if data.get('brand'): product['brand'] = {'@type':'Brand','name':data['brand']}
            product.update({key: details[key] for key in ('mpn', 'color', 'material') if key in details})
            graph.append(product)
        if data.get('parent'):
            parent = data['parent']
            crumbs.append({'@type':'ListItem','position':2,'name':pages[parent]['name'],'item':BASE+parent[:-5]})
        if filename != 'index.html':
            crumbs.append({'@type':'ListItem','position':len(crumbs)+1,'name':data['name'],'item':url})
            graph.append({'@type':'BreadcrumbList','@id':url+'#breadcrumbs','itemListElement':crumbs})
            source = re.sub(r'<nav class="seo-breadcrumb\b[^\"]*"[\s\S]*?</nav>\s*', '', source)
            links = ' <span aria-hidden="true">/</span> '.join(f'<a href="{c["item"].replace(BASE, "/")}">{esc(c["name"])}</a>' if c != crumbs[-1] else f'<span aria-current="page">{esc(c["name"])}</span>' for c in crumbs)
            source = re.sub(r'(<main\b[^>]*>)\s*', r'\1\n<nav class="seo-breadcrumb shell" aria-label="Ruta de navegación">'+links+'</nav>\n', source, count=1)
        page = {'@type':'CollectionPage' if 'collection' in data else 'ItemPage' if 'item_id' in data else 'WebPage','@id':url+'#page','url':url,'name':data['title'],'description':data['description'],
                'image':image,'primaryImageOfPage':image_object(photo),'inLanguage':'es-EC','dateModified':modified,
                'isPartOf':{'@id':WEBSITE['@id']} if filename == 'index.html' else WEBSITE,'publisher':organization}
        if has_store: page['about'] = organization
        if filename != 'index.html': page['breadcrumb'] = {'@id':url+'#breadcrumbs'}
        if 'item_id' in data: page['mainEntity'] = {'@id':url+'#product'}
        if 'collection' in data:
            # Category and intent pages list only the product pages they actually show.
            items = [(name, pages[name]) for name in data['collection']]
            page['mainEntity'] = {'@type':'ItemList','numberOfItems':len(items),'itemListElement':[
                {'@type':'ListItem','position':i+1,'url':BASE+name[:-5],'name':details['name']} for i, (name, details) in enumerate(items)]}
        graph.append(page)
        if 'article' in data:
            article = data['article']
            graph.append({'@type':'Article','@id':url+'#article','headline':article['headline'],'description':data['description'],'image':image,
                          'datePublished':article['published'],'dateModified':modified,'inLanguage':'es-EC',
                          'author':organization,'publisher':organization,'mainEntityOfPage':{'@id':url+'#page'}})
        terms = visible_terms(source, url)
        if terms: graph.append({'@type':'DefinedTermSet','@id':url+'#glossary','name':data['name'],'url':url,'inLanguage':'es-EC','hasDefinedTerm':terms})
        faq = visible_faq(source)
        if faq: graph.append({'@type':'FAQPage','@id':url+'#faq','url':url,'inLanguage':'es-EC','mainEntity':faq})
        tags += ['<script type="application/ld+json">'+json.dumps({'@context':'https://schema.org','@graph':graph},ensure_ascii=False).replace('<','\\u003c')+'</script>', END]
        source = re.sub(r'\s*</head>', '\n'+'\n'.join(tags)+'\n</head>', source, count=1)
        output[filename] = source
    return output


def main():
    args = argparse.ArgumentParser()
    args.add_argument('--check', action='store_true')
    check = args.parse_args().check
    catalog = {}
    data = json.loads((ROOT / 'seo-pages.json').read_text())
    for filename, details in data.items():
        route = '/' if filename == 'index.html' else '/' + filename[:-5]
        catalog[route] = {**details, 'url': BASE.rstrip('/')+route}
    catalog_source = '/* Generated by tools/generate_seo.py from the published catalogue. */\nwindow.SRE_PAGES = Object.freeze('+json.dumps(catalog, ensure_ascii=False, separators=(',', ':')).replace('<', '\\u003c')+');\n'
    # Hash the catalogue we are about to write, so one generation is sufficient.
    versions = {asset: hashlib.sha256(catalog_source.encode('utf-8') if asset == 'analytics-catalog.js' else (ROOT/asset).read_bytes()).hexdigest()[:12]
                for asset in VERSIONED_ASSETS}
    ledger = json.loads(LASTMOD.read_text()) if LASTMOD.exists() else {}
    ledger = {name: ledger[name] for name in data if name in ledger}
    output = render_pages(versions, ledger)
    output['seo-lastmod.json'] = json.dumps({name: ledger[name] for name in data}, indent=2)+'\n'
    output['analytics-catalog.js'] = catalog_source
    locations = []
    sitemap_entries = []
    for filename, source in output.items():
        if not filename.endswith('.html'): continue
        canonical = re.search(r'<link rel="canonical" href="([^"]+)"', source)[1]
        if re.search(r'content="noindex', source): continue
        locations.append(canonical)
        entry = f'  <url>\n    <loc>{html.escape(canonical)}</loc>\n    <lastmod>{ledger[filename]["date"]}</lastmod>\n'
        image = data[filename]['image']
        if image.startswith(('optimized/', 'sequence/')):
            if not (ROOT/image).is_file() or not re.search(r'<img\b[^>]*\bsrc="'+re.escape(image)+r'"', source):
                raise ValueError(f'{filename}: sitemap image must exist and appear on the page: {image}')
            entry += f'    <image:image><image:loc>{html.escape(BASE+image)}</image:loc></image:image>\n'
        sitemap_entries.append(entry+'  </url>\n')
    output['sitemap.xml'] = '<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:image="http://www.google.com/schemas/sitemap-image/1.1">\n'+''.join(sitemap_entries)+'</urlset>\n'
    # La página 404 no es indexable, pero usa los mismos estilos y scripts versionados.
    output['404.html'] = version_assets((ROOT/'404.html').read_text(), versions)
    output['robots.txt'] = 'User-agent: *\nAllow: /\n\nSitemap: '+BASE+'sitemap.xml\n'
    # Resumen para asistentes de IA (llmstxt.org), generado del mismo inventario publicado.
    lines = [f'# {NAME}', '', f'> Tienda y asesoría de simracing en Ecuador ({ALT_NAME}): volantes, pedales, cockpits y simuladores de carreras. '
             'Tienda física en Quito (Av. Eloy Alfaro N40-413 y Granados, atención con cita previa) y envíos a todo el Ecuador. '
             'Precios publicados en USD. Contacto: teléfono +593 2 334 1561, WhatsApp y celular +593 98 901 9836.', '', '## Productos', '']
    for filename, details in data.items():
        if 'price' in details:
            lines.append(f"- [{details['name']}]({BASE}{filename[:-5]}): ${details['price']:,}".replace(',', '.')+f" USD. {details['description']}")
    lines += ['', '## Guías y catálogo', '']
    for filename, details in data.items():
        if 'price' not in details and filename not in ('index.html', 'terminos.html', 'privacidad.html'):
            lines.append(f"- [{details['name']}]({BASE}{filename[:-5]}): {details['description']}")
    lines += ['', '## Optional', '', f"- [Términos de compra, garantía y devoluciones]({BASE}terminos)", f"- [Privacidad y cookies]({BASE}privacidad)", f'- [Instagram](https://www.instagram.com/SimRacingEcuador/)',
              '- [Facebook](https://www.facebook.com/simracingec)', '- [TikTok](https://www.tiktok.com/@simracingec)', '']
    output['llms.txt'] = '\n'.join(lines)
    stale = []
    for name, content in output.items():
        path = ROOT/name
        if path.exists() and path.read_text() == content: continue
        if check: stale.append(name)
        else: path.write_text(content)
    if stale:
        print('Regenerate SEO files: '+', '.join(stale)); return 1
    print(f'SEO {"verified" if check else "generated"}: {len(locations)} canonical pages')
    return 0


if __name__ == '__main__': sys.exit(main())
