// Archivos del Taller en Cloudflare R2, siempre dentro de taller/<id de la ficha>/.
// 'subir':  quien creó la ficha (o el administrador) recibe enlaces para subir, con tope de espacio.
// 'ver':    cualquier integrante que pueda ver la ficha recibe enlaces temporales.
// 'limpiar': borra lo que la ficha ya no usa (la versión anterior). 'borrar': borra todo. Las dos, solo quien la creó o el administrador.
// Los permisos salen de la base: se lee la ficha con la sesión de quien pide, así mandan las reglas de equipo_taller.
import { createClient } from 'npm:@supabase/supabase-js@2.45.4';
import { AwsClient } from 'npm:aws4fetch@1.0.20';

const TOPE = 8 * 1024 ** 3, TOPE_TALLER = 2 * 1024 ** 3, MAX_ARCHIVO = 300 * 1024 ** 2;
const CORS = { 'Access-Control-Allow-Origin': 'https://gianstuardo24.github.io', 'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type', 'Access-Control-Allow-Methods': 'POST, OPTIONS', Vary: 'Origin' };
const resp = (c: unknown, estado = 200) => new Response(JSON.stringify(c), { status: estado, headers: { ...CORS, 'Content-Type': 'application/json' } });
const ID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/, NOMBRE = /^[a-z0-9]+-?[0-9]{3}\.[a-z0-9]{1,5}$|^[0-9]{3}\.[a-z0-9]{1,5}$/;

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: CORS });
  if (req.method !== 'POST') return resp({ error: 'Método no permitido' }, 405);
  try {
    const auth = req.headers.get('Authorization') || '', url = Deno.env.get('SUPABASE_URL')!;
    const sb = createClient(url, Deno.env.get('SUPABASE_ANON_KEY')!, { global: { headers: { Authorization: auth } }, auth: { persistSession: false } });
    const { data: quien } = await sb.auth.getUser(auth.replace(/^Bearer\s+/i, ''));
    if (!quien?.user) return resp({ error: 'Tu sesión venció. Vuelve a entrar.' }, 401);
    const b = await req.json(), id = String(b.id || '');
    if (!ID.test(id)) return resp({ error: 'Falta la ficha.' }, 400);
    const { data: ficha } = await sb.from('equipo_taller').select('id,autor,archivos').eq('id', id).maybeSingle();
    if (!ficha) return resp({ error: 'No tienes acceso a este trabajo.' }, 403);
    const { data: perfil } = await sb.from('academia_perfiles').select('rol').eq('id', quien.user.id).maybeSingle();
    const puede = ficha.autor === quien.user.id || perfil?.rol === 'admin';

    const bucket = (Deno.env.get('R2_BUCKET') || 'repers-academy').trim(); let fin = (Deno.env.get('R2_ENDPOINT') || '').trim().replace(/\/+$/, ''); if (fin.endsWith('/' + bucket)) fin = fin.slice(0, -(bucket.length + 1));
    const k = Deno.env.get('R2_ACCESS_KEY_ID'), s = Deno.env.get('R2_SECRET_ACCESS_KEY'); if (!fin || !k || !s) return resp({ error: 'El almacenamiento todavía no está configurado.' }, 503);
    const r2 = new AwsClient({ accessKeyId: k, secretAccessKey: s, service: 's3', region: 'auto' }), pre = `taller/${id}/`, obj = (r: string) => `${fin}/${bucket}/${r}`;
    const valida = (r: string) => r.startsWith(pre) && NOMBRE.test(r.slice(pre.length));
    const firma = async (r: string, method: string, seg: number) => { const u = new URL(obj(r)); u.searchParams.set('X-Amz-Expires', String(seg)); return (await r2.sign(new Request(u, { method }), { aws: { signQuery: true } })).url; };
    const guardado = async (prefijo = '') => { const m = new Map<string, number>(); let c = ''; do { const u = new URL(`${fin}/${bucket}`); u.searchParams.set('list-type', '2'); if (prefijo) u.searchParams.set('prefix', prefijo); if (c) u.searchParams.set('continuation-token', c); const r = await r2.fetch(u.toString()), x = await r.text(); if (!r.ok) throw new Error('lista'); for (const g of x.matchAll(/<Contents>[\s\S]*?<Key>([\s\S]*?)<\/Key>[\s\S]*?<Size>(\d+)<\/Size>[\s\S]*?<\/Contents>/g)) m.set(g[1], +g[2]); c = /<IsTruncated>true/.test(x) ? ((/<NextContinuationToken>([\s\S]*?)</.exec(x) || [])[1] || '') : ''; } while (c); return m; };

    if (b.accion === 'ver') { const rs = (Array.isArray(b.rutas) ? b.rutas : []).map(String).slice(0, 200); if (!rs.length || rs.some((r: string) => !valida(r))) return resp({ error: 'Archivos no válidos.' }, 400); return resp({ urls: await Promise.all(rs.map((r: string) => firma(r, 'GET', 6 * 3600))) }); }
    if (!puede) return resp({ error: 'Solo quien lo subió puede cambiarlo.' }, 403);
    if (b.accion === 'subir') {
      const xs: { ruta: string; bytes: number }[] = (Array.isArray(b.archivos) ? b.archivos : []).slice(0, 201).map((a: { ruta: unknown; bytes: unknown }) => ({ ruta: String(a.ruta), bytes: Math.floor(Number(a.bytes)) }));
      if (!xs.length || xs.length > 200 || xs.some((a) => !valida(a.ruta) || !(a.bytes >= 0))) return resp({ error: 'Archivos no válidos.' }, 400);
      const enUso = new Set((ficha.archivos || []).map((a: { r: string }) => a.r)); if (xs.some((a) => enUso.has(a.ruta))) return resp({ error: 'Ese archivo ya está en uso. Sube una versión nueva.' }, 409);
      if (xs.some((a) => a.bytes > MAX_ARCHIVO)) return resp({ error: 'Un archivo pesa más de 300 MB.' }, 400);
      let total = 0, taller = 0; (await guardado()).forEach((v, r) => { total += v; if (r.startsWith('taller/')) taller += v; }); const suma = xs.reduce((n, a) => n + a.bytes, 0);
      if (total + suma > TOPE || taller + suma > TOPE_TALLER) return resp({ error: 'El Taller está lleno. Hay que borrar algo antes de subir más.' }, 413);
      return resp({ urls: await Promise.all(xs.map((a) => firma(a.ruta, 'PUT', 3600))) });
    }
    if (b.accion === 'borrar') { for (const r of (await guardado(pre)).keys()) if (r.startsWith(pre)) await r2.fetch(obj(r), { method: 'DELETE' }); return resp({ ok: true }); }
    if (b.accion === 'limpiar') { const usa = new Set((ficha.archivos || []).map((a: { r: string }) => a.r)); if (!usa.size) return resp({ ok: true }); for (const r of (await guardado(pre)).keys()) if (r.startsWith(pre) && !usa.has(r)) await r2.fetch(obj(r), { method: 'DELETE' }); return resp({ ok: true }); }
    return resp({ error: 'Acción no válida.' }, 400);
  } catch (e) { console.error(e); return resp({ error: 'Error del servidor.' }, 500); }
});
