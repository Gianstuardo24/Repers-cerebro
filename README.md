# Cerebro Repers

El espacio de trabajo del equipo Repers: las tareas de cada uno, el calendario, el equipo, las herramientas y la lista para cotizar del evento.

## Cómo se entra

Con **el mismo usuario y contraseña de [Repers Academy](https://gianstuardo24.github.io/Repers-academy/)**. Quien ya inició sesión en la Academy entra directo, porque las dos páginas están en el mismo sitio y comparten la sesión. Si alguien tiene una contraseña temporal, primero la cambia en la Academy.

## Cómo está armada

| Parte | Dónde vive |
|---|---|
| Esta web (HTML, CSS y JS, sin compilar) | GitHub Pages, desde este repo |
| Cuentas | Supabase, proyecto «Cerebro Repers»: las mismas de la Academy (`academia_perfiles`) |
| Tareas, fechas, ajustes del equipo y lista para cotizar | Supabase, tablas `equipo_*` (ver `supabase/migraciones/`) |

- **Nada del equipo está escrito en el código**: nombres, cargos, herramientas y pasos de accesos salen de la base (`equipo_ajustes`) y solo se ven con sesión iniciada.
- **Seguridad por filas**: solo los integrantes de la Academy ven y editan; borrar tareas, fechas o ítems es solo del administrador; los ajustes del equipo los cambia solo el administrador.
- La clave pública (anon) de `js/config.js` puede ir en el código: sin sesión no se lee nada.
- Los cambios se ven en vivo para todo el equipo (Supabase Realtime) y la página se actualiza al volver a ella.
- El editor de reels, la librería de videos y el brief todavía se abren en Claude.

## Probar en el computador

```bash
python3 -m http.server 8000
```

Luego abre `http://localhost:8000`.

`js/vendor/supabase.js` es supabase-js 2.45.4 (licencia MIT, ver `js/vendor/LICENSE-supabase-js.txt`), la misma versión que usa la Academy.
