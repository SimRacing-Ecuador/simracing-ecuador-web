# Sim Racing Ecuador Web

> Sitio web oficial de **Sim Racing Ecuador** ([simracingec.com](https://simracingec.com/)). Experiencia interactiva de simulación de carreras y catálogo de equipamiento local bajo el sistema de diseño **Etapa Ecuador**.

---

## Características principales

- **Arquitectura estática pura (Zero-Build):** HTML5 semántico, CSS3 moderno y JavaScript vanilla. Sin compiladores, sin Node.js en tiempo de ejecución, sin dependencias externas.
- **Recursos 100 % auto-alojados:** Fuentes variables (`fonts/`), librerías (`vendor/`), imágenes WebP (`optimized/`) y secuencias (`sequence/`) residen íntegramente en el repositorio.
- **Scrollytelling cinematográfico:** Subida animada de Guayaquil a Quito, secuencia de 121 fotogramas, montaje del MOZA R3, cordillera de torque y semáforo de salida con GSAP, ScrollTrigger y Lenis.
- **Seguridad estricta (Content Security Policy):** Headers CSP y meta tags sin estilos en línea, sin scripts inseguros y con orígenes restringidos.
- **Accesibilidad y rendimiento:** Soporte nativo de `prefers-reduced-motion`, etiquetas semánticas, navegación accesible por teclado y decodificación asíncrona de imágenes.

---

## Estructura del repositorio

```text
├── index.html                   # Página principal (Home scrollytelling)
├── productos.html               # Catálogo general de equipamiento
├── cockpit-con-silla.html       # Ficha técnica: Cockpit Pro con silla ($350)
├── simulador-tripode.html       # Ficha técnica: Simulador tipo trípode ($185)
├── moza-r3.html                 # Ficha técnica: Bundle MOZA R3 ($580)
├── moza-r5.html                 # Ficha técnica: Base MOZA R5 ($675)
├── moza-r9-kit.html             # Ficha técnica: Kit MOZA R9 ($1.640)
├── moza-r12-kit.html            # Ficha técnica: Kit MOZA R12 ($1.820)
├── styles.css                   # Sistema de diseño "Etapa Ecuador" y estilos globales
├── script.js                    # Motor interactivo y animaciones GSAP / Lenis
├── boot.js                      # Inicialización previa al render (detección de movimiento y FOUC)
├── fonts/                       # Fuentes auto-alojadas (Archivo y JetBrains Mono)
├── vendor/                      # Librerías auto-alojadas (GSAP, ScrollTrigger, Lenis)
├── sequence/                    # Secuencia de 121 cuadros WebP para el hero
├── optimized/                   # Recursos visuales optimizados (.webp)
├── tests/                       # Suite de pruebas automatizadas
│   ├── verify_page.py           # Contrato estático de contenido, productos y estructura
│   ├── security_audit.py        # Auditoría de seguridad estricta y CSP
│   ├── verify_seo.py            # Metadatos, datos estructurados e inventario indexable
│   ├── verify_links.py          # Enlaces, anclas, imágenes y versiones de CSS/JS
│   ├── verify_exposure.py       # Archivos internos que la web no debe servir
│   ├── verify_analytics.js      # Consentimiento y eventos, sin enviar tráfico
│   └── verify_browser.js        # Todas las páginas abiertas en Chrome
├── tools/                       # Generador de SEO, copias de imágenes y vista previa local
├── seo-pages.json               # Datos de cada página para el generador
├── _headers, _redirects         # Cabeceras de seguridad y archivos ocultos en Cloudflare Pages
├── docs/                        # Especificaciones de diseño y planes de ejecución
├── AGENTS.md                    # Estándares obligatorios para agentes de IA
├── CLAUDE.md                    # Guía de referencia rápida para Claude Code
└── CONTRIBUTING.md              # Guía de contribución y control de calidad
```

---

## Ejecución local

Al no requerir compilación, cualquier servidor HTTP estático sirve el proyecto:

```bash
# Con Python 3:
python3 -m http.server 8000

# Luego abre en tu navegador:
# http://localhost:8000
```

---

## Verificación y pruebas

Estas son todas las comprobaciones. GitHub Actions las ejecuta en cada pull request y en `main`:

```bash
# 1. Verificar el contrato estático de páginas (productos, precios, enlaces y hooks)
python3 tests/verify_page.py

# 2. Ejecutar la auditoría estricta de seguridad (CSP, DOM seguro, target=_blank)
python3 tests/security_audit.py

# 3. SEO generado al día, metadatos y datos estructurados
python3 tools/generate_seo.py --check
python3 tests/verify_seo.py

# 4. Consentimiento y eventos de medición, sin enviar tráfico
node tests/verify_analytics.js

# 5. Enlaces, anclas, imágenes y versiones de CSS/JS
python3 tests/verify_links.py

# 6. Archivos internos que la web no debe servir
python3 tests/verify_exposure.py

# 7. Todas las páginas en Chrome, en móvil y escritorio (necesita Chrome y Node 20 o posterior)
node tests/verify_browser.js
```

Todas deben finalizar con código de salida `0` para que cualquier cambio sea admitido.

---

## Estándares de desarrollo para agentes y colaboradores

- Consulta [AGENTS.md](AGENTS.md) para conocer las reglas de diseño, tokens CSS, restricciones de CSP y directrices arquitectónicas para modelos de IA.
- Consulta [CONTRIBUTING.md](CONTRIBUTING.md) para el flujo de trabajo de ramas, convenciones de commit y checklist de revisión.
- Consulta [SECURITY.md](SECURITY.md) para la política de divulgación de vulnerabilidades.

## Search Console, Analytics e indexación

La configuración existente utiliza GA4 con consentimiento, metadatos y sitemap generados desde `seo-pages.json`. Consulta el [estado y las tareas de cierre del 5 de noviembre de 2026](docs/seo/auditoria-2026-11-05.md), que separa publicación, medición y ajustes privados de Google. La atribución desde asistentes de IA conserva únicamente orígenes y campañas aprobados; no conserva conversaciones.

Al modificar contenido, imágenes del inventario o scripts de medición, ejecuta `python3 tools/generate_seo.py` y después todas las comprobaciones de [Verificación y pruebas](#verificación-y-pruebas).

`tests/verify_browser.js` abre cada página en Chrome sin conexión a otros sitios y con las cabeceras de `_headers`. Falla si hay errores de consola o de CSP, archivos que no cargan, desplazamiento lateral, peticiones a terceros antes de aceptar las cookies o si el enlace «Asesoría» del menú no llega a su sección.

`tests/verify_links.py` revisa en todas las páginas (404 incluida) enlaces y anclas internas, `id` repetidos, imágenes, `srcset`, precargas, JSON-LD, el enlace «Saltar al contenido» y que cada `?v=` de CSS y JS coincida con el contenido real del archivo.

`tests/verify_exposure.py` evita que la web sirva archivos internos. Cloudflare Pages publica la raíz completa del repositorio, así que `_redirects` oculta con un 404 `docs/`, `tests/`, `tools/`, `.github/`, los `.md` y los datos del generador. Si añades un archivo o carpeta interna fuera de esas rutas, agrega su regla en `_redirects`; si es un recurso público nuevo, inclúyelo en la lista de la prueba. Esto solo lo quita de la web: el repositorio sigue siendo público en GitHub.

El sitemap incluye las imágenes principales reales sin modificar el inventario de páginas. La inclusión en un buscador y su posición dependen del buscador.

El generador versiona según su contenido las URLs de `styles.css`, `boot.js`, `script.js`, `vendor/*.js` y los tres scripts de medición, para evitar que un navegador o Cloudflare combine HTML nuevo con CSS o JS antiguos. Regenera después de cambiar cualquiera de ellos; conserva el orden de carga y `defer`.
