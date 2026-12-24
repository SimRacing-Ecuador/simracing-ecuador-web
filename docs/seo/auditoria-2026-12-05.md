# Sim Racing Ecuador: auditoría SEO, 5 de diciembre de 2026

Ninguna web puede garantizar el primer puesto en todos los buscadores. Esta revisión deja el sitio sin bloqueos técnicos, con contenido que responde a lo que la gente busca sobre simracing en Ecuador y con datos estructurados que los buscadores y asistentes de IA pueden leer. El resto depende de señales externas: ficha de Google, reseñas y enlaces, detalladas al final.

## Diagnóstico

| Área | Estado previo | Corrección |
|---|---|---|
| Enlaces internos | 96 enlaces a `*.html`, que Cloudflare redirige con 308 a la URL limpia | Todos apuntan a la canónica (`/productos`, `/#setups`…); la prueba lo impide en adelante |
| Contenido | Portada con lemas, sin "simulador de carreras", PS5, Xbox, Guayaquil o Cuenca; R5 con 247 palabras | FAQ visible en portada (6 preguntas), catálogo (3) y cada ficha (3) con datos ya publicados en las fichas |
| Cobertura de búsquedas | Sin página para consultas informativas ("cómo armar un simulador", "cuánto cuesta") | Nueva guía pilar `/guia-simracing-ecuador`, enlazada desde el pie de todas las páginas, la FAQ y el catálogo |
| H1 del catálogo | "Elige tu punto de pista" (sin palabra clave) | "Simracing en Ecuador" |
| Titles y descriptions | Sin precio, plataforma ni envío | Precio, plataforma (PS5/Xbox/PC) y "envíos a todo Ecuador"; 52–69 y 132–149 caracteres |
| Product / Offer | Retirado en la PR #19 porque Product sin oferta no es apto | Product con Offer: precio publicado en USD, vendedor y área. Sin stock, SKU, GTIN ni reseñas, que no están verificados |
| FAQPage | No existía | Generada desde las preguntas visibles (`<section data-faq>`); la prueba exige que coincidan |
| Store | Dirección y teléfono | + coordenadas y enlace de la ficha de Maps, región, rango de precios, contacto comercial, catálogo |
| Catálogo | CollectionPage sin lista | ItemList con las siete fichas |
| Idioma | `lang="es"` | `lang="es-EC"`, señal de país para Bing |
| IA generativa | Sin resumen | `/llms.txt` generado del mismo inventario |
| IndexNow | Sin clave | Clave en la raíz y `tools/indexnow.py` para avisar a Bing, Yandex, Seznam y Naver tras cada despliegue |

Los rich results de FAQ en Google solo se muestran hoy para sitios gubernamentales y de salud. El contenido visible sigue sirviendo para posicionar consultas largas y para que Bing y los asistentes de IA citen respuestas. El marcado Product con Offer hace la página apta para mostrar el precio en el resultado; Google decide si lo muestra. Search Console puede avisar de campos recomendados que faltan (`availability`, envío, devoluciones): no son errores y solo deben añadirse cuando el negocio los confirme.

## Después de publicar

1. En Search Console: reenviar `sitemap.xml`, inspeccionar `/guia-simracing-ecuador` y `/` y solicitar indexación una vez. Revisar Mejoras → Fragmentos de producto en 3–7 días.
2. Ejecutar `python3 tools/indexnow.py` cuando la clave responda en producción.
3. Bing Webmaster Tools: importar la propiedad desde Search Console (sin código nuevo). Bing alimenta DuckDuckGo, Yahoo, Ecosia y la búsqueda de ChatGPT y Copilot.

## Acciones fuera del repositorio, por impacto

1. **Perfil de Empresa de Google** (la mayor palanca para "sim racing Quito" y el mapa): conseguir la administración de la ficha "SimRacing Ecuador", añadir `https://simracingec.com/`, categoría principal "Tienda de videojuegos" o "Tienda de electrónica", horario con cita, fotos reales de la tienda y productos. Separarla definitivamente de "Racing Hobbies".
2. **Reseñas**: pedir reseña en Google a cada cliente tras la entrega. El volumen y la frecuencia de reseñas pesan en el paquete local.
3. **`www` → raíz**: `https://www.simracingec.com/` sigue respondiendo 200. Crear en Cloudflare una regla de redirección 301 (`www.simracingec.com/*` → `https://simracingec.com/${1}`, conservando la consulta).
4. **Enlaces**: la nota de Expreso sobre la comunidad de SIM Racing Ecuador, ANETA, organizadores de torneos (Panam GP Virtual, Torneo Nacional de SIM Racing) y comunidades en Facebook o Discord. Pedir que enlacen a `https://simracingec.com/` o a la guía.
5. **Coherencia NAP**: el mismo nombre, dirección y teléfono (098 901 9836) en Instagram, Facebook, TikTok, Maps y directorios ecuatorianos.
6. **Contenido continuo**: una guía al mes basada en preguntas reales de WhatsApp (por ejemplo, mejor volante para PS5, cómo configurar MOZA Pit House, torneos en Ecuador). Añadir cada una a `seo-pages.json` y regenerar.

## Publicación comprobada (5 de diciembre de 2026)

- La vista previa del PR #32 quedó atascada en Cloudflare y bloqueó la cola. Un push nuevo a `main` (`0dc5615`) disparó el despliegue de producción, que terminó con éxito. El push siguiente (`5b0c497`) también se desplegó solo: la integración GitHub → Cloudflare Pages funciona.
- Las 11 páginas de producción coinciden byte a byte con el repositorio. `sitemap.xml`, `robots.txt`, `llms.txt` y la clave IndexNow responden 200 con su tipo correcto; las rutas desconocidas, 404; las URLs `.html`, 308 a la canónica.
- Prueba de resultados enriquecidos de Google sobre `/moza-r3`: 3 elementos válidos (fragmentos de producto, fichas de comerciante y rutas de exploración). Los avisos no críticos son campos sin verificar (stock, envío, devoluciones).
- Search Console: sitemap reenviado, leído el mismo día, «Correcto», 11 páginas descubiertas. Indexación solicitada para `/guia-simracing-ecuador`; la portada ya estaba indexada y la cuota diaria de solicitudes se agotó.
- IndexNow: HTTP 202 para las 11 URLs.
- Cloudflare (cuenta del proyecto, revisada el mismo día): Pages conectado a `SimRacing-Ecuador/simracing-ecuador-web`, rama de producción `main`, despliegues automáticos de producción y vista previa activos. Los dos despliegues fallidos (`8742ff97`, `81edb0cb`) murieron en «initialize» con «unable to submit build job», un fallo de Cloudflare ajeno al código; no quedó nada atascado.
- Regla de redirección 301 creada: `www.simracingec.com/*` → `https://simracingec.com/*`, conservando ruta y consulta. «Always Use HTTPS» activado. Todas las variantes llegan a la raíz HTTPS con una sola redirección.
- Bots: sin Bot Fight Mode ni bloqueo de rastreadores de IA; `robots.txt` lo sirve el repositorio. Browser Integrity Check rechaza User-Agents genéricos (por eso `tools/indexnow.py` envía uno propio); los rastreadores verificados pasan.
- Crawler Hints sigue desactivado: activarlo exige aceptar términos suplementarios de Cloudflare. Decisión del propietario.

## Línea base de posiciones (Google Ecuador, 5-12-2026, sin personalización)

Medida antes de que Google vuelva a rastrear los cambios: todavía muestra el title anterior.

| Búsqueda | Posiciones de la marca | Competidores por delante |
|---|---|---|
| sim racing ecuador | 1 Instagram · **2 simracingec.com** · 3 Facebook | Ninguno |
| simuladores de carreras ecuador | 1 Instagram · 2 Facebook · **4 simracingec.com** | 3 nomadaware.com.ec (página dedicada "simulador de carreras Ecuador") |

Otros dominios que aparecen: pcgaming.com.ec, andesracing.com (academia), fdrive.com.ec, MercadoLibre. Repetir esta medición en 2–4 semanas: el nuevo title de la portada y la guía apuntan a "simuladores de carreras".

## Búsquedas sin marca (segunda ronda, 5-12-2026)

Search Console (28-10 a 4-12): 9 de 11 páginas indexadas, 177 impresiones y 26 clics. Casi todo viene de "sim racing ecuador" y "simracing ecuador". La indexación funciona; el sitio no tenía páginas que respondieran a búsquedas sin la marca.

Páginas nuevas, una por intención de búsqueda, con contenido propio y solo con datos ya publicados en las fichas:

| URL | Búsquedas objetivo |
|---|---|
| `/volantes-simracing-ecuador` | volante simracing Ecuador, volante con pedales, pedales simracing, volante para simulador |
| `/cockpits-simracing-ecuador` | cockpit simracing Ecuador, soporte para volante, asiento simulador de carreras |
| `/moza-racing-ecuador` | MOZA Ecuador, MOZA Racing Ecuador, volante Direct Drive Ecuador |
| `/volante-ps5-ecuador` | volante PS5 Ecuador, volante PS4, timón para PS5, simulador PS5 |
| `/volante-xbox-ecuador` | volante Xbox Ecuador, volante Direct Drive Xbox |
| `/volante-pc-ecuador` | volante para PC Ecuador, volante iRacing / Assetto Corsa |
| `/tienda-simracing-quito` | tienda simracing Quito, simulador de carreras Quito, envíos a Guayaquil y Cuenca |
| `/que-es-simracing` | qué es simracing, cómo empezar en simracing, simracing Ecuador |

Enlazado interno: pie de todas las páginas con un bloque "Simracing en Ecuador", FAQ de la portada, catálogo, guía y fichas del G29 y el R3 apuntan a estas páginas; cada una termina con "También te puede interesar". Las páginas de categoría y plataforma son `CollectionPage` con `ItemList` de las fichas que enlazan, y su ruta de navegación pasa por Productos. La prueba `verify_seo.py` exige que cada producto listado esté enlazado y que ninguna página quede a más de un clic de la portada o del catálogo.

Después de publicar: reenviar el sitemap, pedir indexación de las páginas nuevas en Search Console (cuota diaria limitada: priorizar volante PS5, volantes, cockpits y tienda en Quito) y ejecutar `python3 tools/indexnow.py`.

## Seguimiento, 6 de diciembre de 2026

- `site:simracingec.com` en Google: 10 páginas, ya con la guía. Las 8 páginas del PR #33 aún no aparecen. La solicitud de indexación de `/volante-ps5-ecuador` volvió a dar «Cuota superada»: la cuota se renueva a medianoche de California, no de Ecuador.
- «simuladores de carreras ecuador»: 1 Instagram · 2 Facebook · **3 simracingec.com** · 4 nomadaware.com.ec. La marca ocupa ahora las tres primeras posiciones (antes la web era 4.ª, detrás de nomadaware).
- «simracing quito»: 1 Facebook · 2 Instagram · **3 simracingec.com**.
- Línea base sin marca, antes de indexar las páginas nuevas: «volante ps5 ecuador», «cockpit simracing ecuador» y «moza racing ecuador» no muestran la web en el top 10. Por delante: MercadoLibre, pcgaming.com.ec, nomadaware.com.ec, idcmayoristas.com. Repetir cuando Search Console muestre las páginas nuevas como indexadas.
- Bing pide un captcha para `site:`; se comprobará desde Bing Webmaster Tools cuando el propietario lo conecte.

## Tercera ronda, 23 de diciembre de 2026

Cuatro páginas para búsquedas que el sitio no respondía. Cada una trata un tema distinto y usa datos de las fichas.

| URL | Búsquedas objetivo |
|---|---|
| `/logitech-g29-vs-moza-r3` | G29 vs MOZA R3, qué volante comprar para empezar |
| `/moza-r3-vs-r5` | MOZA R3 vs R5, MOZA R9 vs R12, cuántos Nm necesito |
| `/volante-con-palanca-y-embrague` | volante con palanca de cambios, volante con embrague, palanca para G29 |
| `/glosario-simracing` | qué es Direct Drive, qué significa Nm, célula de carga, Force Feedback (con `DefinedTermSet`) |

Sinónimos añadidos en páginas existentes: timón, simulador de conducción, butaca, cabina, rig. No se crean páginas repetidas por ciudad ni listas ocultas de palabras: Google las trata como spam.

El dato de los dos pedales del MOZA R3 sale del extracto de la página de MOZA en el buscador y de varias tiendas. Falta comprobarlo con la caja que se vende en Ecuador.

Después de publicar: `python3 tools/indexnow.py` y pedir la indexación de las cuatro URL en Search Console.
