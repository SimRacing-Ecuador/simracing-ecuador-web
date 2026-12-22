"""Copias responsive de las imágenes principales (above the fold) de las fichas MOZA.

Las fichas MOZA R5, R9 Kit y R12 Kit cargan de inmediato un recorte con transparencia de
1254 x 1254 px (270-370 KB). En un teléfono se muestra a unos 315 px de ancho, así que se
descargaba casi cuatro veces más imagen de la necesaria. Este script:

1. Crea copias WebP de 480, 640, 768 y 960 px en optimized/responsive/ conservando el canal alfa.
   La calidad sube hasta que la copia, puesta sobre el fondo oscuro del hero, queda a
   >= 36,5 dB de PSNR frente a una reducción sin pérdidas del original. Comparadas a tamaño real
   no se distinguen de las de 40 dB y pesan casi la mitad: es la foto que más tarda en la ficha.
2. Añade srcset, sizes, width y height a las <img> de esas imágenes en las fichas.
3. Registra las copias en docs/seo/responsive-images.json sin tocar las entradas existentes.

Los originales no se modifican y siguen siendo el candidato más grande del srcset, así que
og:image, los datos estructurados y el sitemap no cambian (generate_seo.py solo usa una copia
para redes cuando existe una variante de 1280 px, y aquí no se crea ninguna).

Uso (solo en desarrollo, requiere Pillow con soporte WebP):
    python3 tools/responsive_heroes.py           # genera, actualiza HTML y registro
    python3 tools/responsive_heroes.py --check   # verifica sin escribir nada
"""
from pathlib import Path
import argparse
import io
import json
import math
import re
import sys

from PIL import Image, ImageChops, ImageStat

ROOT = Path(__file__).resolve().parents[1]
TARGET = ROOT / 'optimized/responsive'
REGISTRY = ROOT / 'docs/seo/responsive-images.json'
WIDTHS = (480, 640, 768, 960)
MIN_PSNR = 36.5
# Fondo del hero MOZA (.r3-bundle-visual): el recorte se compara ya compuesto sobre él.
BACKGROUND = (13, 39, 65)
# Ancho mostrado: en <= 960 px la figura ocupa la columna (100vw - márgenes) y la imagen el 88 %,
# limitada por la altura de la figura (560 px * 82 % = 460 px); en escritorio media columna,
# también limitada por la altura (700 px * 82 % = 575 px).
SIZES = '(max-width: 960px) min(calc(88vw - 28px), 460px), min(40vw, 575px)'
HEROES = {
    'optimized/moza-r5-hero-cutout-ai.webp': ['moza-r5.html'],
    'optimized/moza-r9-kit-hero-cutout-ai.webp': ['moza-r9-kit.html'],
    'optimized/moza-r12-kit-hero-cutout-ai.webp': ['moza-r12-kit.html'],
}


def composite(image):
    base = Image.new('RGBA', image.size, BACKGROUND + (255,))
    return Image.alpha_composite(base, image.convert('RGBA')).convert('RGB')


def psnr(a, b):
    mse = sum(value ** 2 for value in ImageStat.Stat(ImageChops.difference(a, b)).rms) / 3
    return math.inf if mse == 0 else 20 * math.log10(255 / math.sqrt(mse))


def encode(original, width):
    """WebP más ligero cuya calidad visual sobre el fondo del hero alcanza MIN_PSNR."""
    height = round(original.height * width / original.width)
    reference = original.resize((width, height), Image.LANCZOS)
    for quality in range(75, 101, 2):
        buffer = io.BytesIO()
        reference.save(buffer, 'WEBP', quality=quality, method=6, alpha_quality=90)
        decoded = Image.open(io.BytesIO(buffer.getvalue()))
        score = psnr(composite(reference), composite(decoded))
        if score >= MIN_PSNR:
            return buffer.getvalue(), height, quality, score
    raise SystemExit(f'No se alcanzó {MIN_PSNR} dB para {width} px')


def tag_with_srcset(tag, srcset):
    tag = re.sub(r'\s+(?:srcset|sizes)="[^"]*"', '', tag)
    return tag.replace(' />', f' srcset="{srcset}" sizes="{SIZES}" />')


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument('--check', action='store_true', help='verificar sin escribir')
    check = parser.parse_args().check
    registry = json.loads(REGISTRY.read_text())
    by_original = {row['original']: row for row in registry}
    problems = []
    for relative, pages in HEROES.items():
        original = Image.open(ROOT / relative)
        original.load()
        variants = []
        for width in WIDTHS:
            target = TARGET / f'{Path(relative).stem}-{width}.webp'
            if check:
                if not target.is_file():
                    problems.append(f'falta {target.relative_to(ROOT)}'); continue
                data = target.read_bytes()
            else:
                data, height, quality, score = encode(original, width)
                target.write_bytes(data)
                print(f'{target.relative_to(ROOT)}: {len(data) // 1024} KB, q={quality}, {score:.1f} dB')
            variants.append({'width': width, 'file': str(target.relative_to(ROOT)), 'bytes': len(data)})
        srcset = ', '.join(f'{entry["file"]} {entry["width"]}w' for entry in variants) + f', {relative} {original.width}w'
        for page in pages:
            path = ROOT / page
            source = path.read_text(encoding='utf-8')
            pattern = r'<img\b[^>]*\bsrc="' + re.escape(relative) + r'"[^>]*>'
            if not re.search(pattern, source):
                problems.append(f'{page}: no muestra {relative}'); continue
            updated = re.sub(pattern, lambda match: tag_with_srcset(match[0], srcset), source)
            if updated != source:
                if check: problems.append(f'{page}: srcset desactualizado para {relative}')
                else: path.write_text(updated, encoding='utf-8')
        row = {'original': relative, 'original_bytes': (ROOT / relative).stat().st_size, 'variants': variants}
        if by_original.get(relative) != row:
            if check: problems.append(f'{REGISTRY.relative_to(ROOT)}: entrada desactualizada para {relative}')
            elif relative in by_original: registry[registry.index(by_original[relative])] = row
            else: registry.append(row)
    if check:
        if problems:
            print('\n'.join(f'- {problem}' for problem in problems)); sys.exit(1)
        print(f'Copias responsive verificadas para {len(HEROES)} imágenes principales')
        return
    REGISTRY.write_text(json.dumps(registry, indent=2) + '\n')
    print('Originales intactos; registro y HTML actualizados.')


if __name__ == '__main__':
    main()
