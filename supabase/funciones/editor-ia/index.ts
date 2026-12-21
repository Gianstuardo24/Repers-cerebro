// IA del editor de reels (Cerebro web).
// Solo integrantes con sesión. Llama a Claude con la llave guardada como secreto ANTHROPIC_API_KEY
// (créditos mensuales de la API del plan Max del administrador). La llave nunca sale del servidor.
// Tope: gasto estimado del mes (todo el equipo) y usos por persona en 24 horas, según equipo_ajustes 'ia'.
// Cada uso queda en editor_ia_uso (tokens y costo estimado con los precios de lista).
import { createClient } from 'npm:@supabase/supabase-js@2.45.4';

const CORS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
};
const resp = (cuerpo: unknown, estado = 200) =>
  new Response(JSON.stringify(cuerpo), { status: estado, headers: { ...CORS, 'Content-Type': 'application/json' } });
const BASE = {
  topeMensualUSD: 20, topeDiarioPersona: 40, modelo: 'claude-sonnet-5-5',
  precioEntradaPorMillon: 2, precioSalidaPorMillon: 10, maxTokens: 1500,
};
const MAX_PEDIDO = 60000; // caracteres

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: CORS });
  if (req.method !== 'POST') return resp({ error: 'Método no permitido' }, 405);
  try {
    const admin = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!, { auth: { persistSession: false } });
    const token = (req.headers.get('Authorization') || '').replace(/^Bearer\s+/i, '');
    const { data: quien } = await admin.auth.getUser(token);
    if (!quien?.user) return resp({ code: 'sesion', error: 'Tu sesión venció. Vuelve a entrar.' }, 401);
    const { data: perfil } = await admin.from('academia_perfiles').select('rol').eq('id', quien.user.id).maybeSingle();
    if (!perfil) return resp({ code: 'no_miembro', error: 'No eres parte del equipo.' }, 403);

    const { data: aj } = await admin.from('equipo_ajustes').select('valor').eq('clave', 'ia').maybeSingle();
    const cfg = { ...BASE, ...((aj?.valor as Record<string, unknown>) || {}) } as typeof BASE;
    const ahora = new Date();
    const inicioMes = new Date(Date.UTC(ahora.getUTCFullYear(), ahora.getUTCMonth(), 1)).toISOString();
    const hace24h = new Date(ahora.getTime() - 24 * 3600 * 1000).toISOString();
    const { data: mes } = await admin.from('editor_ia_uso').select('costo_usd').gte('creado', inicioMes);
    const gastado = (mes || []).reduce((a, r) => a + Number(r.costo_usd || 0), 0);
    const { count: usos } = await admin.from('editor_ia_uso').select('id', { count: 'exact', head: true })
      .eq('usuario', quien.user.id).gte('creado', hace24h);
    const llave = (Deno.env.get('ANTHROPIC_API_KEY') || '').trim();
    const estado = {
      activa: !!llave, gastadoMesUSD: Math.round(gastado * 100) / 100, topeMensualUSD: cfg.topeMensualUSD,
      usosHoy: usos || 0, topeDiarioPersona: cfg.topeDiarioPersona,
    };

    const b = await req.json().catch(() => ({}));
    if (b.accion === 'estado') return resp(estado);
    if (!llave) return resp({ code: 'sin_llave', error: 'La IA todavía no está conectada.', ...estado }, 503);
    if (gastado >= cfg.topeMensualUSD)
      return resp({ code: 'tope', error: `Se llegó al tope de IA de este mes (US$${cfg.topeMensualUSD}). Vuelve a estar disponible el día 1.`, ...estado }, 429);
    if ((usos || 0) >= cfg.topeDiarioPersona)
      return resp({ code: 'tope', error: `Llegaste a ${cfg.topeDiarioPersona} usos de IA en 24 horas. Prueba más tarde.`, ...estado }, 429);
    const pedido = typeof b.prompt === 'string' ? b.prompt : '';
    if (!pedido.trim()) return resp({ error: 'Falta el pedido.' }, 400);
    if (pedido.length > MAX_PEDIDO) return resp({ error: 'El pedido es demasiado largo.' }, 413);

    const r = await fetch('https://api.anthropic.com/v1/messages', {
      method: 'POST',
      headers: { 'x-api-key': llave, 'anthropic-version': '2023-06-01', 'content-type': 'application/json' },
      body: JSON.stringify({
        model: cfg.modelo,
        max_tokens: Math.min(Number(cfg.maxTokens) || 1500, 4000),
        messages: [{ role: 'user', content: pedido }],
      }),
    });
    const j = await r.json().catch(() => ({}));
    const uso = j.usage || {};
    const ent = Number(uso.input_tokens || 0) + Number(uso.cache_creation_input_tokens || 0) + Number(uso.cache_read_input_tokens || 0);
    const sal = Number(uso.output_tokens || 0);
    const costo = (ent * cfg.precioEntradaPorMillon + sal * cfg.precioSalidaPorMillon) / 1e6;
    const msg = String(j?.error?.message || '');
    await admin.from('editor_ia_uso').insert({
      usuario: quien.user.id, modelo: cfg.modelo, tokens_entrada: ent, tokens_salida: sal,
      costo_usd: costo, ok: r.ok, error: r.ok ? null : (msg || String(r.status)).slice(0, 300),
    });
    if (!r.ok) {
      if (/credit balance|billing|credits/i.test(msg)) return resp({ code: 'sin_credito', error: 'Se acabaron los créditos de IA de este mes.' }, 402);
      if (r.status === 401 || r.status === 403) return resp({ code: 'sin_llave', error: 'La llave de la IA no es válida.' }, 503);
      if (r.status === 429 || r.status === 529) return resp({ code: 'rate_limited', error: 'La IA está ocupada. Prueba de nuevo en un momento.' }, 429);
      return resp({ error: 'La IA no respondió.' }, 502);
    }
    const texto = (j.content || []).filter((x: { type: string }) => x.type === 'text').map((x: { text: string }) => x.text).join('');
    return resp({ text: texto, truncated: j.stop_reason === 'max_tokens', costoUSD: Math.round(costo * 10000) / 10000 });
  } catch (_e) {
    return resp({ error: 'Error del servidor.' }, 500);
  }
});
