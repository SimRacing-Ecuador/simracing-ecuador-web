# Nombre del sitio en Google: diagnóstico y corrección (16-12-2026)

## Síntoma

Búsqueda `sim racing ecuador` (Google Ecuador, `hl=es&gl=ec&pws=0`, 16-12-2026): el resultado de la web muestra **simracingec.com** como nombre del sitio. Los demás resultados de la marca muestran «Instagram · simracingecuador», «Facebook · SimRacing Ecuador» y «TikTok · SimRacing Ecuador». El panel de la ficha de Google se llama **SimRacing Ecuador** y su botón «Sitio web» apunta a `http://www.simracingec.com/`, que redirige con 301 a `https://simracingec.com/`.

## Qué se descartó, con evidencia

| Comprobación | Resultado |
|---|---|
| Producción frente al repositorio | La portada servida es idéntica byte a byte a `index.html` del repositorio |
| Variantes de la portada | `http://`, `http://www.`, `https://www.` → 301 a `https://simracingec.com/`; `/index.html` e `/index` → 308; `https://simracingec.com/?ref=x` → 200 con canónica a la raíz. Origen `racinghobbies-web.pages.dev` → `X-Robots-Tag: noindex` |
| Rastreo e indexación | `robots.txt` permite todo; sin `noindex` ni `X-Robots-Tag` en la portada; la portada responde 200 a un User-Agent de Googlebot |
| Search Console, inspección de `https://simracingec.com/` | Indexada; último rastreo **14-12-2026 13:00**, robot de Google para smartphones; canónica declarada y elegida por Google: `https://simracingec.com/` |
| HTML que Google guardó el 14-12 («Ver página rastreada») | Contiene `"@type": "WebSite"`, `"name": "Sim Racing Ecuador"`, `"alternateName": "SimRacing Ecuador"`, `<title>Sim Racing Ecuador | …` y `og:site_name` «Sim Racing Ecuador» |
| Validador de Schema.org sobre la URL publicada | WebSite, Store, WebPage y FAQPage: 0 errores |
| Nodos WebSite | Uno solo, en el `@graph` de la portada, con `url` igual a la canónica |

Google ya había procesado el marcado actual cuando seguía mostrando el dominio. La causa no es el tiempo de rastreo ni un error técnico de acceso.

## Causa raíz

Según la [documentación de Google](https://developers.google.com/search/docs/appearance/site-names), cuando su sistema no confía en el nombre propuesto muestra el dominio. Dos guías no se cumplían:

1. **Nombre genérico.** Google pide evitar nombres genéricos («Best Dentists In Iowa»). «Sim Racing Ecuador» separado es literalmente la búsqueda genérica `sim racing ecuador`: categoría más país.
2. **Inconsistencia entre la web y sus referencias.** Google usa la portada y «las referencias que aparecen en la web». La ficha de Google, Instagram, Facebook y TikTok usan «SimRacing Ecuador». La portada declaraba «Sim Racing Ecuador» en el nombre, el `<title>`, `og:site_name`, el texto visible (8 veces) y el `alt` del logo. «SimRacing Ecuador» solo estaba como `alternateName` en el JSON-LD, sin respaldo visible: 0 apariciones en el texto de la portada.

## Corrección

Nombre oficial elegido por el propietario: **SimRacing Ecuador**, el mismo de su ficha de Google y redes.

- `WebSite.name` y `Store.name`: «SimRacing Ecuador». `alternateName`: «Sim Racing Ecuador».
- `<title>` de las 20 páginas (sufijo «| SimRacing Ecuador»), `og:site_name`, `og:image:alt`, `alt` del logo, textos, pie y marca de agua tipográfica del pie, mensaje prellenado de WhatsApp, `site.webmanifest` (`name`, `short_name`) y `llms.txt`.
- Sin cambios de diseño, URLs, precios ni datos de contacto.
- `tests/verify_seo.py` exige que WebSite, Store, `<title>`, `og:site_name`, el texto visible de la portada y el manifiesto usen el mismo nombre, que haya un solo nodo WebSite y que la grafía separada solo aparezca como alternativa.

## Verificación y estados (16-12-2026)

| Estado | Evidencia | Resultado |
|---|---|---|
| 1. Implementado en el repositorio | PR #34, commit `966fd8f` en `main`; CI `static-security` y vista previa de Cloudflare en verde | Hecho |
| 2. Desplegado en producción | Las 19 páginas, `site.webmanifest`, `llms.txt`, `sitemap.xml` y `analytics-catalog.js` publicados son idénticos byte a byte al repositorio. Con User-Agent de Googlebot, la portada sirve `"name": "SimRacing Ecuador", "alternateName": "Sim Racing Ecuador"` | Hecho |
| 3. Accesible para Googlebot | Search Console → «Probar URL publicada» de `https://simracingec.com/`: «La URL está disponible para Google». El HTML probado contiene WebSite `name` «SimRacing Ecuador», `<title>SimRacing Ecuador | Simuladores de carreras y volantes</title>` y `og:site_name` «SimRacing Ecuador» (19 apariciones del nombre) | Hecho |
| 4. Procesado por Google | Indexación de la portada solicitada: «Se ha añadido la URL a una cola de rastreo prioritaria». Último rastreo registrado al pedirla: 14-12-2026, anterior al cambio | Pendiente de Google: comprobar que «Último rastreo» sea posterior al 16-12 y que «Ver página rastreada» muestre el nombre nuevo |
| 5. Reflejado en resultados | Buscar `sim racing ecuador` y leer el nombre del sitio del resultado de simracingec.com | Pendiente; al 16-12 sigue mostrando `simracingec.com` |

Ese mismo día también se pidió la indexación de `/volante-ps5-ecuador` y `/volantes-simracing-ecuador`. Las de las demás páginas nuevas quedaron sin confirmar porque el navegador se desconectó.

## Pendiente fuera del repositorio

- En la ficha de Google, cambiar el sitio web de `http://www.simracingec.com/` a `https://simracingec.com/` (hoy funciona por redirección 301, pero la URL directa es más clara).
- En Instagram y Facebook, enlazar `https://simracingec.com/`. El fragmento de Facebook en Google menciona `racinghobbies.net`.
- Si tras varios rastreos posteriores Google sigue mostrando el dominio, el siguiente paso documentado por Google es añadir más alternativas en `alternateName`.
