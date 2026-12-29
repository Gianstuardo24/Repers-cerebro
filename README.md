# Cerebro Repers

El espacio de trabajo del equipo Repers: las tareas de cada uno, el calendario, el equipo, las herramientas, la lista para cotizar del evento y el editor de reels.

## Cómo se entra

Con **el mismo usuario y contraseña de [Repers Academy](https://gianstuardo24.github.io/Repers-academy/)**. Quien ya inició sesión en la Academy entra directo, porque las dos páginas están en el mismo sitio y comparten la sesión. Si alguien tiene una contraseña temporal, primero la cambia en la Academy.

## Cómo está armada

| Parte | Dónde vive |
|---|---|
| Esta web (HTML, CSS y JS, sin compilar) | GitHub Pages, desde este repo |
| Cuentas | Supabase, proyecto «Cerebro Repers»: las mismas de la Academy (`academia_perfiles`) |
| Tareas, fechas, ajustes del equipo y lista para cotizar | Supabase, tablas `equipo_*` (ver `supabase/migraciones/`) |
| Editor de reels: catálogo de tomas, videos, miniaturas y música | Cloudflare R2, carpeta `editor/`, igual que los videos de la Academy (función `academia-media`) |
| Editor de reels: reels y hooks guardados | Supabase, tabla `editor_docs` |
| Editor de reels: IA | Supabase, función `editor-ia` (código en `supabase/funciones/`), con tope |
| Propuestas: lista, votos, estado y nota | Supabase, tabla `equipo_propuestas` (`supabase/migraciones/005_propuestas.sql`) |
| Propuestas: imágenes | Supabase Storage, depósito privado `propuestas` (links temporales de 6 h, solo con sesión) |
| Propuestas: recorrido de la app | Supabase Storage, depósito privado `recorrido`; aquí solo está el código que lo abre (`recorrido/`) |
| Propuestas: comentarios y votos del recorrido | Supabase, tabla `equipo_opiniones` (`supabase/migraciones/008_opiniones_recorrido.sql`) |
| Taller: fichas de lo que importa cada integrante | Supabase, tabla `equipo_taller` (`supabase/migraciones/009_taller_reportes.sql`) |
| Taller: archivos | Cloudflare R2, carpeta `taller/<ficha>/` (función `taller-media`, código en `supabase/funciones/`) |
| Reportes del día y notas | Supabase, tablas `equipo_reportes` y `equipo_bitacora` (migración 009) |
| Lista para cotizar: fotos | Mismo depósito privado, carpeta `cotizar/` (columna `imagen` de `equipo_cotizar`) |
| Lista para cotizar: entrega, contacto, próximo paso, pago, responsable y link | Tabla `equipo_cotizar` (`supabase/migraciones/007_cotizar_ficha.sql`) |

- **Nada del equipo está escrito en el código**: nombres, cargos, herramientas, pasos de accesos y el catálogo de tomas salen de la base o de R2, y solo se ven con sesión iniciada.
- **Seguridad por filas**: solo los integrantes de la Academy ven y editan; borrar tareas, fechas o ítems es solo del administrador; los ajustes del equipo los cambia solo el administrador. En el editor, cada reel o hook lo borra quien lo hizo o el administrador.
- La clave pública (anon) de `js/config.js` puede ir en el código: sin sesión no se lee nada.
- Los cambios se ven en vivo para todo el equipo (Supabase Realtime) y la página se actualiza al volver a ella.
- La librería de videos y el brief todavía se abren en Claude.

## Lista para cotizar (Herramientas)

- Dos vistas: **Tabla y ficha** (la de siempre) y **Fotos**. Cada uno ve la última que eligió en su navegador.
- En la tabla, cada ítem trae foto, total, estado y pago, entrega y próximo paso; al tocar uno se abre su ficha al lado (en el celular, arriba) con proveedor, contacto, responsable y link de la tienda.
- El total no suma lo que no tiene precio, las opciones, lo pendiente ni lo que ya tenemos. «Copiar lo que falta cotizar» junta lo que está en Falta precio, Por confirmar o Por agregar.
- Las fotos de lo impreso son los borradores del diseño; el resto, fotos de la tienda o de referencia.

## Propuestas (sección del menú)

Desde el 27-dic-2026 muestra **el recorrido de la app**: la portada, un botón para recorrerla y lo que opina el equipo, parada por parada.

- **El recorrido** (`recorrido/`) se abre a pantalla completa, en el mismo Cerebro y con la misma cuenta. `recorrido/abre.js` revisa la sesión, baja los archivos privados y los guarda en ese equipo para no volver a bajarlos; se borran al salir de la cuenta. En este repositorio no hay ningún texto, imagen ni modelo de las propuestas.
- **Comentarios y votos:** tabla `equipo_opiniones`. Un voto por persona en cada pregunta y los comentarios que quiera. Los ve todo el equipo en vivo; cada uno borra lo suyo y el administrador, cualquiera.
- **«Ver como»** abre el recorrido solo para mirar: no deja votar ni comentar.
- En **Hoy** y en el menú aparece un aviso a quien todavía no opina.
- **Para cambiar el recorrido:** subir los archivos a una carpeta nueva del depósito `recorrido` y poner su nombre en `VERSION` (`recorrido/abre.js`) y en `REC.v` (`index.html`). Las opiniones siguen, porque van con `REC.id`.

Las listas para votar (tarjetas con imagen, precio, 👍 y 👎) siguen funcionando para lo que venga: tabla `equipo_propuestas` y función `equipo_propuesta_votar`. La lista «Productos con Reper» (15 propuestas) ya se cerró: está guardada en la base y no se muestra (`CERRADA` en `index.html`).

## Taller (`js/taller.js`, `taller/marco.html`)

Cada integrante importa algo que armó (página HTML con sus archivos, carpeta, ZIP, videos, imágenes o PDF), lo prueba aquí y lo muestra al equipo.

- **Estados:** borrador (solo lo ve quien lo hizo), para opinar, con cambios por hacer y aprobada. Aprobar y dejar una página en el menú es solo del administrador; una versión nueva de algo aprobado vuelve a «Para opinar».
- **Aislado:** lo importado se abre en un marco `sandbox` sin `allow-same-origin`, así que no ve la sesión, los datos ni las cookies del Cerebro. `taller/marco.html` recibe los archivos por mensaje y arregla sus enlaces internos.
- **Votos y comentarios:** tabla `equipo_opiniones`, con `recorrido = 'taller'` y `paso = <ficha>`.
- **Topes:** 300 MB por archivo, 200 archivos por ficha y 2 GB para todo el Taller. Para subir desde el navegador, la regla CORS del bucket debe permitir `PUT` a esta página.

## Reportes (`js/reportes.js`)

Qué se hizo cada día y qué quedó pendiente, por persona. Los escribe una tarea programada cada noche; el día en curso se arma solo con lo que ya está en el Cerebro.

- Los ve solo el administrador, salvo los días que comparta.
- `equipo_reportes.datos`: `{hecho:[{t,a,q,u}], decidido:[{t}], pend:[{t,q,d,u}]}` (texto, área, persona, link y desde cuándo espera). `q = 'claude'` se muestra a nombre del administrador.

Las dos secciones viven en su propio archivo: agregan una función a `window.MODULOS` y `index.html` les pasa lo que necesitan (`CTX`).

## Editor de reels (`editor/`)

Es el editor v3 que estaba en Claude, con un puente (`editor/puente.js`) que reemplaza lo que daba Claude:

- **Videos privados**: cada video se pide con un link temporal (6 horas) a `academia-media`; la página los renueva sola.
- **El video se arma en el navegador** de cada uno (WebCodecs, `lib/`); no pasa por ningún servidor.
- **Descargar**: en el celular abre «Compartir» para guardarlo en Fotos; en el computador baja el MP4.
- **IA**: el botón «Con IA» llama a `editor-ia`, que usa la llave de Claude guardada como secreto `ANTHROPIC_API_KEY` (créditos mensuales de la API del plan Max). La llave nunca llega a la página. Tope en `equipo_ajustes`, clave `ia`: gasto estimado del mes (`topeMensualUSD`, US$20) y usos por persona en 24 horas (`topeDiarioPersona`, 40). Cada uso queda en `editor_ia_uso`. Si la llave no está, el botón no aparece.
- Dentro del Cerebro se abre en un marco que se carga una vez y queda abierto al cambiar de sección; también se puede abrir aparte en `editor/`.

## Pregúntale al Cerebro (`js/pregunta.js`)

- Un Reper flota abajo a la derecha (solo con sesión; dentro de una herramienta pasa a la barra de arriba): el equipo pregunta y la IA responde con el brief, la librería, las tareas, el calendario, el equipo y las herramientas. También escribe el texto de un post en español e inglés, listo para copiar.
- Usa la misma función `editor-ia` (llave en el servidor, tope mensual y por persona, registro de uso). Nunca envía datos de jugadores.
- Lee lo que el Cerebro ya cargó con `window.cerebro.datos()` (solo lectura) y el brief y la librería desde R2.

## Editor nuevo, en prueba (`editor2/`)

- Link aparte: el editor de hoy (`editor/`) no cambia hasta que se apruebe este.
- Suma los videos de la librería (agrupados: grabados por personas · dentro de la app · material Repers), una vista previa que corre y los textos en una línea de tiempo: cada texto tiene su tramo y su lugar sobre el video (se arrastra).
- «✍️ Texto del post»: con la IA activa, escribe el texto para publicar el reel en español e inglés, con la voz del brief.
- Usa las mismas bibliotecas, fuentes y emojis de `editor/`; guarda su borrador aparte en el navegador.

## Guiones de anuncios (`guiones/`)

- Se abren dentro del Cerebro (Herramientas) o aparte, con la misma cuenta. Ventana **Edición** (elegir, editar, crear y ordenar frases) y ventana **Escenas** (qué se ve, qué se dice y cómo se dice).
- Contenido base en `guiones_videos` (lo cambia el administrador) y lo elegido en `guiones_versiones` (ver `supabase/migraciones/004_guiones.sql`). En el código no hay ninguna frase.
- **Versión oficial**: la edita el administrador y el equipo la ve en vivo. **Versión propia**: cada integrante hace la suya; es privada hasta que la presenta. Las frases de las versiones presentadas aparecen como «Idea de…», y el administrador puede usar una versión completa como oficial y volver a la anterior.
- «Traer desde Claude» (solo administrador) pega lo que copia el botón «Copiar todo para el Cerebro» de la página de guiones en Claude.

## Librería y brief (`libreria/`, `brief/`)

- Se abren dentro del Cerebro (Herramientas) o aparte, con la misma cuenta.
- El contenido es privado: los datos (`libreria/datos.json`), la página del brief (`brief/pagina.html`) y todos los videos e imágenes viven en Cloudflare R2. En este repositorio solo está el código que los carga.
- `js/privado.js` revisa la sesión y pide links temporales (6 h) a la función `academia-media`. Sin sesión, la página muestra un aviso y no carga nada.

## Probar en el computador

```bash
python3 -m http.server 8000
```

Luego abre `http://localhost:8000`.

`js/vendor/supabase.js` es supabase-js 2.45.4 (licencia MIT, ver `js/vendor/LICENSE-supabase-js.txt`), la misma versión que usa la Academy. Las librerías del editor (`editor/lib/`) son mediabunny (MPL 2.0), su codificador AAC basado en FFmpeg (LGPL 2.1 o posterior) y mp4box.js (BSD 3), con sus licencias en `editor/lib/licencias/`; los emojis son Twemoji (CC BY 4.0, `editor/emoji/licencia.txt`).
