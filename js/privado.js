// Archivos privados del Cerebro (librería, brief): viven en Cloudflare R2 y solo se abren con la sesión del equipo.
// La función academia-media entrega links temporales (6 h). Este archivo no guarda datos del equipo: todo llega con la sesión.
(() => {
  'use strict';
  const C = window.CONFIG || {};
  const sb = window.supabase.createClient(C.url, C.clave);
  let sesion = null;

  // ── aviso a pantalla completa (sin sesión o sin permiso) ──
  const css = document.createElement('style');
  css.textContent = '#privAviso{position:fixed;inset:0;z-index:300;display:grid;place-items:center;padding:24px;background:#F6F7FB;color:#0B1220;text-align:center;font:15px/1.5 system-ui,-apple-system,sans-serif}'
    + '#privAviso .c{max-width:380px}#privAviso h2{margin:0 0 8px;font-size:20px}#privAviso p{margin:0;opacity:.8}'
    + '#privAviso a{display:inline-block;margin-top:16px;padding:10px 18px;border-radius:10px;background:#1E5FE0;color:#fff;text-decoration:none;font-weight:600}'
    + '#privCarga{position:fixed;inset:0;z-index:250;display:grid;place-items:center;background:#F6F7FB;color:#4A5568;font:15px system-ui,-apple-system,sans-serif}';
  document.head.appendChild(css);
  function aviso(titulo, texto, conLink) {
    const pinta = () => {
      const c = document.getElementById('privCarga'); if (c) c.remove();
      let a = document.getElementById('privAviso');
      if (!a) { a = document.createElement('div'); a.id = 'privAviso'; a.setAttribute('role', 'alert'); document.body.appendChild(a); }
      a.innerHTML = '<div class="c"><h2></h2><p></p>' + (conLink ? '<a href="../" target="_top">Ir al Cerebro</a>' : '') + '</div>';
      a.querySelector('h2').textContent = titulo; a.querySelector('p').textContent = texto;
    };
    if (document.body) pinta(); else addEventListener('DOMContentLoaded', pinta);
  }
  function cargando(texto) {
    const pinta = () => { if (document.getElementById('privAviso')) return; let c = document.getElementById('privCarga'); if (!c) { c = document.createElement('div'); c.id = 'privCarga'; document.body.appendChild(c); } c.textContent = texto; };
    if (document.body) pinta(); else addEventListener('DOMContentLoaded', pinta);
  }
  const listoCarga = () => { const c = document.getElementById('privCarga'); if (c) c.remove(); };

  // ── sesión: la misma de la Academy y del Cerebro ──
  const listo = (async () => {
    const { data } = await sb.auth.getSession();
    sesion = data.session;
    if (!sesion) { aviso('Entra con tu cuenta', 'Esta página es parte del Cerebro. Entra con tu usuario de la Academy y vuelve a abrirla.', true); throw new Error('sin sesión'); }
    const { data: p } = await sb.from('academia_perfiles').select('id').eq('id', sesion.user.id).maybeSingle();
    if (!p) { aviso('Tu cuenta no es del equipo', 'Pídele acceso al administrador del Cerebro.', true); throw new Error('no es del equipo'); }
    sb.auth.onAuthStateChange((ev, s) => { if (s) sesion = s; else if (ev === 'SIGNED_OUT') aviso('Saliste de tu cuenta', 'Vuelve a entrar al Cerebro.', true); });
  })();
  listo.catch(() => {});

  // abierta aparte (no dentro del Cerebro): avisa cada minuto dónde está, para la actividad del equipo
  if (window.top === window) {
    const ping = () => { const d = document.body && document.body.dataset.donde; if (sesion && d && !document.hidden) sb.from('equipo_presencia').upsert({ usuario: sesion.user.id, visto: new Date().toISOString(), donde: d }).then(() => {}, () => {}); };
    listo.then(() => { ping(); setInterval(ping, 60000); document.addEventListener('visibilitychange', ping); }, () => {});
  }

  async function funcion(nombre, cuerpo) {
    const { data } = await sb.auth.getSession();
    const r = await fetch(`${C.url}/functions/v1/${nombre}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', apikey: C.clave, Authorization: 'Bearer ' + ((data.session && data.session.access_token) || '') },
      body: JSON.stringify(cuerpo),
    });
    const j = await r.json().catch(() => ({}));
    if (!r.ok) throw new Error(j.error || 'Error ' + r.status);
    return j;
  }

  // ── links temporales: de a 50 rutas por pedido ──
  let firmadoEn = 0;
  async function firmar(rutas) {
    await listo;
    const lista = [...new Set(rutas.filter((r) => typeof r === 'string' && r))], lotes = [], out = {};
    for (let i = 0; i < lista.length; i += 50) lotes.push(lista.slice(i, i + 50));
    const res = await Promise.all(lotes.map((l) => funcion('academia-media', { accion: 'ver', rutas: l })));
    lotes.forEach((l, i) => l.forEach((r, j) => { out[r] = res[i].urls[j]; }));
    firmadoEn = Date.now();
    return out;
  }
  // los links duran 6 h: si la página quedó abierta más de 5 h, al volver se recarga sola
  document.addEventListener('visibilitychange', () => { if (!document.hidden && firmadoEn && Date.now() - firmadoEn > 5 * 3600e3) location.reload(); });

  async function leer(ruta, como) {
    try { await listo; } catch { await new Promise(() => {}); }   // sin sesión: el aviso queda en pantalla
    const u = (await firmar([ruta]))[ruta];
    let r;
    try { r = await fetch(u, { cache: 'no-store' }); } catch (e) {
      aviso('No se pudo abrir', 'El almacenamiento todavía no permite abrir esta página desde aquí. Avísale al administrador del Cerebro.', false);
      throw e;
    }
    if (!r.ok) { aviso('No se pudo abrir', 'Intenta de nuevo en un rato.', false); throw new Error('http ' + r.status); }
    return como === 'texto' ? r.text() : r.json();
  }

  // ── descargar: en el celular abre «Compartir» (guardar en Fotos) si se puede ──
  async function guardar({ filename, data }) {
    const blob = data instanceof Blob ? data : new Blob([data]);
    if (/iPhone|iPad|Android/i.test(navigator.userAgent) && navigator.canShare) {
      const f = new File([blob], filename, { type: blob.type || 'application/octet-stream' });
      if (navigator.canShare({ files: [f] })) {
        try { await navigator.share({ files: [f] }); return; } catch (e) { if (e && e.name === 'AbortError') throw e; }
      }
    }
    const u = URL.createObjectURL(blob), a = document.createElement('a');
    a.href = u; a.download = filename; document.body.appendChild(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(u), 120000);
  }

  window.Privado = { listo, firmar, json: (r) => leer(r, 'json'), texto: (r) => leer(r, 'texto'), guardar, cargando, listoCarga, aviso, enCerebro: window.top !== window };
})();
