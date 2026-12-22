# Seguimiento SEO, 21 y 22 de diciembre de 2026

Mediciones en Google con `hl=es&gl=ec&pws=0`, en DuckDuckGo (usa el índice de Bing) y en Search Console. Las posiciones cambian según persona, lugar y hora.

## Posiciones

| Búsqueda | Google Ecuador, 21-12 | Antes |
|---|---|---|
| sim racing ecuador | 1 | posición media 2,6 en 28 días (Search Console) |
| simulador de carreras ecuador | 1 | sin medir («simuladores de carreras ecuador»: 3 el 6-12) |
| simracing quito | 1 | 3 el 6-12 |
| volantes simracing ecuador | 1 | sin medir |
| tienda simracing ecuador | 1 | sin medir |
| moza racing ecuador | 4 | fuera del top 10 el 6-12 |
| cockpit simracing ecuador | 6 | fuera del top 10 el 6-12 |
| cockpit simulador ecuador, volante ps5 ecuador, volante xbox ecuador, logitech g29 ecuador, moza r3 ecuador, simulador f1 ecuador | fuera de la primera página | igual o sin medir |

DuckDuckGo: «sim racing ecuador», 1 y 2; «simulador de carreras ecuador», 1 y 2.

## Indexación (Search Console)

- Indexadas, con último rastreo: portada (21-12, 8:33), `/volante-ps5-ecuador` (16-12), `/volante-xbox-ecuador`, `/volante-pc-ecuador`, `/tienda-simracing-quito` y `/que-es-simracing` (21-12).
- «Descubierta: actualmente sin indexar», sin rastreo todavía: `/simulador-f1-ecuador`, `/volante-por-juego`, `/soporte-volante-logitech-ecuador` y `/logitech-g29-vs-g923`. Son las cuatro del PR #37. La solicitud de indexación del 21-12 (hora del Pacífico) respondió «Cuota superada». Repetida el 22-12 a las 03:05 de Ecuador, ya pasada la medianoche del Pacífico, respondió lo mismo: la cuota no se reinicia a esa hora. Ninguna de las cuatro solicitudes quedó aceptada.
- Sitemap: leído el 21-12, correcto, 23 páginas. IndexNow: HTTP 200 para 23 URL tras el PR #42.

## Nombre del sitio

El HTML que Google guardó en el rastreo del 21-12 («Ver página rastreada») ya contiene `"name": "SimRacing Ecuador"`, el título nuevo y `og:site_name` «SimRacing Ecuador». El título nuevo ya sale en los resultados. La línea del nombre del sitio seguía mostrando `simracingec.com` el 21-12. Estado 4 de `nombre-del-sitio-2026-12-16.md`: hecho. Estado 5: pendiente.

## Cambios (PR #42)

- La portada y el catálogo enlazan desde su contenido a las 13 guías y categorías. Antes el catálogo no enlazaba a ninguna categoría y la portada omitía seis páginas.
- Preguntas nuevas en MOZA R3, MOZA R5, cockpit con silla y trípode; tabla de seis simuladores completos en la guía.
- Fichas visibles desde el primer pintado en móvil, imagen principal de las guías sin `lazy`, copias responsive de 24 imágenes y del logo.

Lighthouse 12 móvil contra producción, una medición por página:

| Página | Rendimiento | LCP |
|---|---|---|
| Portada | 56 → 93 | 4,7 → 2,5 s |
| `/moza-r3` | 77 → 94 | 4,8 → 2,9 s |
| `/volante-ps5-ecuador` | 87 → 97 | 3,8 → 2,3 s |

Parte de la mejora de la portada puede ser variación entre mediciones: el bloqueo del hilo principal bajó de 970 a 200 ms sin cambios dirigidos a eso.

## Pendiente del propietario

- **Dirección y teléfonos distintos según la fuente.** La web y la ficha de Google dicen Av. Eloy Alfaro 40-348. El fragmento de Facebook dice Av. Granados y Colimes, con los teléfonos 023341561 y 0988582928 y la web racinghobbies.net. El resumen con IA de Google cita Av. Eloy Alfaro N40-413 y Granados.
- **Precio del G29.** Publicado a $375. En Google aparecen $290 (NomadaWare, BestCell) y $299 (Tecnobytes).
- **Datos que faltan para los resultados de producto:** disponibilidad, costo de envío y política de devolución. No se declaran porque no están confirmados.
