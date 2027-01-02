"""Copias responsive de las demás imágenes de contenido y del logo.

Complementa a responsive_heroes.py (recortes MOZA) con las imágenes que todavía se servían en un
solo tamaño: fotos de las guías, tarjetas de la portada, piezas de las fichas y logo. Los anchos
mostrados se midieron en Chrome a 390, 820 y 1440 px. Los originales no se modifican.

Calidad WebP de 82 a 90: la primera que llega a 40 dB de PSNR frente a una reducción sin pérdidas.
Las fotos con mucho grano no llegan a 40 dB ni a calidad máxima, así que se quedan en 90.

Uso (solo en desarrollo, requiere Pillow con soporte WebP):
    python3 tools/responsive_images.py
"""
from pathlib import Path
import io
import json
import re

from PIL import Image

from responsive_heroes import REGISTRY, ROOT, TARGET, composite, psnr

GUIDE = '(min-width: 1024px) 42vw, calc(100vw - 32px)'
STAGE = '36vw'
PART = '(max-width: 960px) calc(100vw - 32px), 32vw'
PANEL = '(max-width: 960px) 116vw, 58vw'
HERO = '(max-width: 960px) 77vw, 37vw'
FULL = '100vw'
COCKPIT = '(max-width: 680px) calc(100vw - 32px), (max-width: 960px) 80vw, 50vw'
WIDTHS = (480, 768, 960)
# Los originales del cockpit miden 3000 px sin pérdidas (hasta 5,4 MB). Sin la copia de 2560 px, una
# pantalla 5K salta de la de 1920 px al original y descarga unos 15 MB en la ficha.
COCKPIT_WIDTHS = (640, 1280, 1920, 2560)
COCKPIT_QUALITY = 90  # La de sus otras copias: con menos se pierde el grano de los fondos oscuros.
# imagen: (anchos de las copias, {página: ancho mostrado})
IMAGES = {
    'optimized/logo.webp': ((480,), {'*': '150px'}),
    'optimized/kit-components-bg.webp': ((*WIDTHS, 1280), {'index.html': PANEL, 'guia-simracing-ecuador.html': GUIDE}),
    'optimized/setup-garage-bg.webp': ((*WIDTHS, 1280), {'index.html': PANEL, 'tienda-simracing-quito.html': GUIDE}),
    'optimized/accessories-track-bg.webp': ((*WIDTHS, 1280), {'index.html': PANEL}),
    'optimized/telemetry-tech-bg.webp': (WIDTHS, {'index.html': FULL, 'simulador-f1-ecuador.html': GUIDE}),
    'optimized/pitlane-community-bg.webp': (WIDTHS, {'index.html': FULL, 'que-es-simracing.html': GUIDE}),
    'optimized/tripode-cockpit-ai.webp': (WIDTHS, {
        'index.html': '(max-width: 960px) 58vw, 24vw', 'productos.html': '(max-width: 680px) 72vw, 36vw',
        'simulador-tripode.html': '(max-width: 960px) 78vw, 38vw'}),
    'optimized/r3-bundle-cut.webp': (WIDTHS, {
        'index.html': '(max-width: 960px) 87vw, 50vw', 'moza-r3.html': '(max-width: 960px) 82vw, 40vw',
        'volante-xbox-ecuador.html': GUIDE, 'logitech-g29-vs-moza-r3.html': GUIDE}),
    'optimized/r3-base-cut.webp': (WIDTHS, {'moza-r3.html': STAGE, 'index.html': '(max-width: 960px) 39vw, 26vw'}),
    'optimized/r3-wheel-cut.webp': (WIDTHS, {'moza-r3.html': STAGE, 'index.html': '(max-width: 960px) 39vw, 26vw'}),
    'optimized/r3-pedals-cut.webp': (WIDTHS, {'moza-r3.html': STAGE, 'index.html': '(max-width: 960px) 39vw, 26vw'}),
    'optimized/cockpit-silla-hero.webp': ((640, 960, 1280, 1920, 2560), {
        'cockpit-con-silla.html': HERO, 'productos.html': HERO}),
    'optimized/cockpit-silla-scene.webp': ((640, 768, 960, *COCKPIT_WIDTHS[1:]), {
        'cockpit-con-silla.html': COCKPIT, 'cockpits-simracing-ecuador.html': GUIDE}),
    'optimized/cockpit-silla-rear.webp': ((640, 768, 960, *COCKPIT_WIDTHS[1:]), {
        'cockpit-con-silla.html': COCKPIT, 'soporte-volante-logitech-ecuador.html': GUIDE}),
    'optimized/cockpit-silla-cover.webp': (COCKPIT_WIDTHS, {'cockpit-con-silla.html': COCKPIT}),
    'optimized/cockpit-silla-folded.webp': (COCKPIT_WIDTHS, {'cockpit-con-silla.html': COCKPIT}),
    'optimized/cockpit-silla-wheel-plate.webp': (COCKPIT_WIDTHS, {'cockpit-con-silla.html': COCKPIT}),
    'optimized/cockpit-silla-pedal-plate.webp': (COCKPIT_WIDTHS, {'cockpit-con-silla.html': COCKPIT}),
    'optimized/moza-r12-kit-hero-cutout-ai.webp': ((480, 640, 768, 960), {'moza-racing-ecuador.html': GUIDE, 'glosario-simracing.html': GUIDE}),
    'optimized/moza-r5-base-ai.webp': ((*WIDTHS, 1120), {'volante-pc-ecuador.html': GUIDE, 'moza-r3-vs-r5.html': GUIDE, 'moza-r5.html': PART}),
    'optimized/logitech-g29-ai.webp': ((480, 768, 960, 1120), {'logitech-g29-vs-g923.html': GUIDE}),
    'optimized/logitech-g29-hero-cutout-ai.webp': (WIDTHS, {
        'productos.html': '(max-width: 680px) 104px, 170px', 'logitech-g29.html': '(max-width: 680px) 60vw, 640px'}),
    'optimized/r3-base-ai.webp': ((*WIDTHS, 1120), {'moza-r3.html': PART}),
    'optimized/r3-wheel-ai.webp': ((*WIDTHS, 1120), {'moza-r3.html': PART}),
    'optimized/r3-pedals-ai.webp': ((*WIDTHS, 1120), {'moza-r3.html': PART}),
    'optimized/moza-r9-hero-cutout-ai.webp': (WIDTHS, {'moza-r9-kit.html': STAGE}),
    'optimized/moza-r12-hero-cutout-ai.webp': (WIDTHS, {'moza-r12-kit.html': STAGE}),
    'optimized/moza-r9-base-ai.webp': ((*WIDTHS, 1120), {'moza-r9-kit.html': PART}),
    'optimized/moza-r12-base-ai.webp': ((*WIDTHS, 1120), {'moza-r12-kit.html': PART}),
    'optimized/moza-cs-v2p-wheel-ai.webp': ((*WIDTHS, 1120), {'moza-r9-kit.html': PART, 'moza-r12-kit.html': PART}),
    'optimized/moza-crp2-pedals-ai.webp': ((*WIDTHS, 1120), {'moza-r9-kit.html': PART, 'moza-r12-kit.html': PART}),
    'optimized/tripode-ajuste-ai.webp': ((480, 768), {'simulador-tripode.html': '(max-width: 680px) calc(100vw - 32px), 300px'}),
    'optimized/tripode-pies-ai.webp': ((480, 768), {'simulador-tripode.html': '(max-width: 680px) calc(100vw - 32px), 300px'}),
    'optimized/tripode-plegado-ai.webp': ((480, 768), {'simulador-tripode.html': '(max-width: 680px) calc(100vw - 32px), 300px'}),
}


def encode(original, width, quality_from=82):
    height = round(original.height * width / original.width)
    reference = original.resize((width, height), Image.LANCZOS)
    for quality in range(quality_from, 91, 2):
        buffer = io.BytesIO()
        reference.save(buffer, 'WEBP', quality=quality, method=6, alpha_quality=100)
        score = psnr(composite(reference), composite(Image.open(io.BytesIO(buffer.getvalue()))))
        if score >= 40:
            break
    return buffer.getvalue(), quality, score


def main():
    registry = json.loads(REGISTRY.read_text())
    rows = {row['original']: row for row in registry}
    for relative, (widths, pages) in IMAGES.items():
        original = Image.open(ROOT / relative)
        original.load()
        size = (ROOT / relative).stat().st_size
        variants = []
        for width in widths:
            target = TARGET / f'{Path(relative).stem}-{width}.webp'
            if target.is_file():
                data = target.read_bytes()
            else:
                data, quality, score = encode(original, width, COCKPIT_QUALITY if 'cockpit-silla' in relative else 82)
                # Una copia que apenas ahorra no compensa otro archivo.
                if len(data) > size * .8:
                    continue
                target.write_bytes(data)
                print(f'{target.name}: {size // 1024} -> {len(data) // 1024} KB, q={quality}, {score:.1f} dB')
            variants.append({'width': width, 'file': str(target.relative_to(ROOT)), 'bytes': len(data)})
        if not variants:
            print(f'{relative}: sin copias útiles')
            continue
        srcset = ', '.join(f'{entry["file"]} {entry["width"]}w' for entry in variants) + f', {relative} {original.width}w'
        targets = {path.name: pages['*'] for path in ROOT.glob('*.html')} if '*' in pages else pages
        for page, sizes in targets.items():
            path = ROOT / page
            source = path.read_text(encoding='utf-8')

            def update(match):
                # The width already written on the page was adjusted by hand to its layout: it wins over the list.
                shown = re.search(r'\ssizes="([^"]*)"', match[0])
                tag = re.sub(r'\s+(?:srcset|sizes)="[^"]*"', '', match[0])
                # 404.html usa rutas desde la raíz porque responde en cualquier URL.
                candidates = re.sub(r'(^|, )', r'\1/', srcset) if match[1] else srcset
                return tag.replace(' />', f' srcset="{candidates}" sizes="{shown[1] if shown else sizes}" />')

            updated, count = re.subn(r'<img\b[^>]*\bsrc="(/?)' + re.escape(relative) + r'"[^>]*>', update, source)
            if not count:
                raise SystemExit(f'{page}: no muestra {relative}')
            path.write_text(updated, encoding='utf-8')
        row = {'original': relative, 'original_bytes': size, 'variants': variants}
        if relative in rows: registry[registry.index(rows[relative])] = row
        else: registry.append(row)
    REGISTRY.write_text(json.dumps(registry, indent=2) + '\n')


if __name__ == '__main__':
    main()
