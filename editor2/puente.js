// Puente entre el editor de reels NUEVO (en prueba) y el Cerebro web. Igual al del editor de hoy, más los videos de la librería.
// El editor nació dentro de Claude y usa claude.use('db' | 'user' | 'downloads' | 'sample').
// Aquí esas mismas funciones se hacen con la cuenta de la Academy (Supabase), sin Claude:
//  · catálogo de tomas y videos: Cloudflare R2, carpeta editor/, con links temporales de la función academia-media
//  · reels y hooks guardados: tabla editor_docs (solo el equipo con sesión)
//  · IA: función editor-ia (la llave queda en el servidor, con tope mensual y diario)
// Este archivo no guarda datos del equipo: todo llega con la sesión.
(() => {
  'use strict';
  const C = window.CONFIG || {};
  const sb = window.supabase.createClient(C.url, C.clave);
  let sesion = null;

  // ── aviso a pantalla completa (sin sesión o sin catálogo) ──
  const css = document.createElement('style');
  css.textContent = '#puenteAviso{position:fixed;inset:0;z-index:200;display:grid;place-items:center;padding:24px;background:var(--bg,#0B0D12);color:var(--ink,#E7EAF0);text-align:center;font:15px/1.5 system-ui,-apple-system,sans-serif}'
    + '#puenteAviso .c{max-width:380px}#puenteAviso h2{margin:0 0 8px;font-size:20px}#puenteAviso p{margin:0;opacity:.85}'
    + '#puenteAviso a{display:inline-block;margin-top:16px;padding:10px 18px;border-radius:10px;background:#1E5FE0;color:#fff;text-decoration:none;font-weight:600}';
  document.head.appendChild(css);
  function aviso(titulo, texto, conLink) {
    const pinta = () => {
      let a = document.getElementById('puenteAviso');
      if (!a) { a = document.createElement('div'); a.id = 'puenteAviso'; a.setAttribute('role', 'alert'); document.body.appendChild(a); }
      a.innerHTML = '<div class="c"><h2></h2><p></p>' + (conLink ? '<a href="../" target="_top">Ir al Cerebro</a>' : '') + '</div>';
      a.querySelector('h2').textContent = titulo; a.querySelector('p').textContent = texto;
    };
    if (document.body) pinta(); else addEventListener('DOMContentLoaded', pinta);
  }

  // ── sesión: la misma de la Academy y del Cerebro ──
  const listo = (async () => {
    const { data } = await sb.auth.getSession();
    sesion = data.session;
    if (!sesion) { aviso('Entra con tu cuenta', 'El editor de reels es parte del Cerebro. Entra con tu usuario de la Academy y vuelve a abrirlo.', true); throw new Error('sin sesión'); }
    const { data: p } = await sb.from('academia_perfiles').select('id').eq('id', sesion.user.id).maybeSingle();
    if (!p) { aviso('Tu cuenta no es del equipo', 'Pídele acceso al administrador del Cerebro.', true); throw new Error('no es del equipo'); }
    sb.auth.onAuthStateChange((ev, s) => {
      if (s) sesion = s;
      else if (ev === 'SIGNED_OUT') aviso('Saliste de tu cuenta', 'Vuelve a entrar al Cerebro para seguir editando.', true);
    });
  })();
  listo.catch(() => {});
  // abierto aparte (no dentro del Cerebro): avisa cada minuto que está en el editor, para la actividad del equipo
  if (window.top === window) {
    const ping = () => { if (sesion && !document.hidden) sb.from('equipo_presencia').upsert({ usuario: sesion.user.id, visto: new Date().toISOString(), donde: 'editor2' }).then(() => {}, () => {}); };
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
    if (!r.ok) { const e = new Error(j.error || 'Error ' + r.status); e.code = j.code || (r.status === 429 ? 'rate_limited' : ''); throw e; }
    return j;
  }

  // ── videos privados: links temporales (duran 6 h; se renuevan solos a las 5 h) ──
  const USOS = new Map();
  let firmadoEn = 0, firmando = null;
  function marcar(o, k) {
    const r = o && o[k];
    if (typeof r !== 'string' || !/^(editor|libreria)\//.test(r)) return;
    if (!USOS.has(r)) USOS.set(r, []);
    USOS.get(r).push([o, k]);
  }
  function firmar() {
    if (firmando) return firmando;
    firmando = (async () => {
      const rutas = [...USOS.keys()], lotes = [];
      for (let i = 0; i < rutas.length; i += 50) lotes.push(rutas.slice(i, i + 50));
      const res = await Promise.all(lotes.map((l) => funcion('academia-media', { accion: 'ver', rutas: l })));
      lotes.forEach((l, i) => l.forEach((r, j) => { const u = res[i].urls[j]; for (const [o, k] of USOS.get(r)) o[k] = u; }));
      firmadoEn = Date.now();
    })().finally(() => { firmando = null; });
    return firmando;
  }

  // ── videos de la librería como clips: cada sección va a un grupo (personas, dentro de la app, material Repers) ──
  function sumarLibreria(D, L) {
    const SECN = Object.fromEntries((L.secciones || []).map((s) => [s[0], s[1]])), SUBN = L.sub || {};
    const PARTES = [   // [clave, sección, sub (null = cualquiera), grupo, nombre]
      ['lib-grabados', 'grabados', null, 'personas', SECN.grabados || 'Videos'],
      ['lib-juego', 'base', 'clips', 'app', SUBN.clips || 'Clips del juego'],
      ['lib-capturas', 'base', 'capturas', 'app', SUBN.capturas || 'Capturas del juego'],
      ['lib-tourapp', 'historias', 'tour', 'app', SUBN.tour || 'Tour de la app'],
      ['lib-tour', 'tour', null, 'app', 'Tour de la app en video'],
      ['lib-reels', 'reels', null, 'material', SECN.reels || 'Reels terminados'],
      ['lib-bases', 'bases', null, 'material', SECN.bases || 'Bases sin texto'],
      ['lib-avatares', 'avatares', null, 'material', SECN.avatares || 'Avatares animados'],
      ['lib-entradas', 'entradas', null, 'material', SECN.entradas || 'Entradas'],
      ['lib-salidas', 'salidas', null, 'material', SECN.salidas || 'Salidas'],
      ['lib-historias', 'historias', '', 'material', SECN.historias || 'Historias'],
    ];
    const COL = { personas: '#7048E8', app: '#0C8599', material: '#1E5FE0' }, FMT = ['9x16', 'reel', '', 'alto', 'tiktok'];
    const nota = (v, l) => (v.l === l ? 0 : !v.l ? 1 : 2) * 20 + (FMT.indexOf(v.f) < 0 ? 9 : FMT.indexOf(v.f)) + (v.k === 'video' ? 0 : 10);
    const mejor = (vs, l) => vs.slice().sort((a, b) => nota(a, l) - nota(b, l))[0];
    const src = (v) => (v.k === 'video' ? { url: v.u } : { img: v.u });
    D.grupos = D.grupos || {}; D.creadores = D.creadores || []; D.colCre = D.colCre || {};
    D.ordenCreadores = D.ordenCreadores || []; D.sinEjercicio = D.sinEjercicio || [];
    const ya = new Set(D.clips.map((c) => c.id));
    for (const [clave, sec, sub, grupo, nombre] of PARTES) {
      let num = 0;
      for (const p of (L.piezas || []).filter((x) => x.sec === sec && (sub === null || (x.sub || '') === sub) && x.est !== 'referencia')) {
        const vs = (p.v || []).filter((v) => v.u && (v.k === 'video' || v.k === 'imagen'));
        if (!vs.length) continue;
        const v = mejor(vs, 'es'), ve = mejor(vs.filter((x) => x.k === v.k), 'en'), id = 'lib/' + v.n;
        if (ya.has(id)) continue; ya.add(id);
        const c = { id, creador: clave, video: clave, num: ++num, archivo: v.n, rol: '', tipo: 'libreria', desc: p.d || '', ejercicio: '', tapa: null, corte: null,
          dur: v.k === 'video' ? Math.max(0.5, +v.dur || 3) : 3, foto: v.k !== 'video', mov: [], src: src(v), mini: p.th || '',
          nombre: p.t + (p.est === 'borrador' ? ' · borrador' : ''), cat: 'lib', cod: '' };
        if (ve && ve !== v) c.srcIdi = { es: src(v), en: src(ve) };
        D.clips.push(c);
      }
      if (num) { D.creadores.push({ id: clave, nombre, biblioteca: true }); D.ordenCreadores.push(clave); D.sinEjercicio.push(clave); D.colCre[clave] = COL[grupo]; D.grupos[clave] = grupo; }
    }
    if (!(D.cats || []).some((c) => c.id === 'lib')) (D.cats = D.cats || []).push({ id: 'lib', nombre: 'Material Repers' });
  }
  const MUS = {};
  async function catalogo() {
    try { await listo; } catch { await new Promise(() => {}); }   // sin sesión: el aviso queda en pantalla
    const { urls } = await funcion('academia-media', { accion: 'ver', rutas: ['editor/catalogo.json'] });
    let r;
    try { r = await fetch(urls[0], { cache: 'no-store' }); } catch (e) {
      // sin regla CORS en R2 para este sitio, el navegador no deja leer los archivos
      aviso('No se pudieron cargar las tomas', 'El almacenamiento de videos todavía no permite abrirlos desde esta página. Avísale al administrador del Cerebro.', false);
      throw e;
    }
    if (!r.ok) throw new Error('No se pudo leer el catálogo de tomas');
    const D = await r.json();
    try {   // la librería suma sus videos; si no carga, el editor sigue con las tomas
      const { urls: lu } = await funcion('academia-media', { accion: 'ver', rutas: ['libreria/datos.json'] });
      const rl = await fetch(lu[0], { cache: 'no-store' });
      if (rl.ok) sumarLibreria(D, await rl.json());
    } catch (e) { console.warn('librería no disponible en el editor', e); }
    for (const k of Object.keys(D.emojis || {})) if (!/^(https?:|\.\.\/)/.test(D.emojis[k])) D.emojis[k] = '../editor/' + D.emojis[k];
    for (const c of D.clips || []) {
      if (c.src) { marcar(c.src, 'url'); marcar(c.src, 'img'); for (const p of c.src.partes || []) marcar(p, 'url'); }
      for (const s of Object.values(c.srcIdi || {})) { marcar(s, 'url'); marcar(s, 'img'); }
      marcar(c, 'mini');
    }
    for (const k of Object.keys(D.salidas || {})) marcar(D.salidas, k);
    for (const m of D.musica || []) { MUS[m.f] = { u: 'editor/musica/' + m.f }; marcar(MUS[m.f], 'u'); }
    await firmar();
    const renovar = () => { if (Date.now() - firmadoEn > 5 * 3600e3) firmar().catch(() => {}); };
    document.addEventListener('visibilitychange', () => { if (!document.hidden) renovar(); });
    setInterval(renovar, 10 * 60e3);
    return D;
  }
  const musica = (f) => (MUS[f] && MUS[f].u) || '';

  // ── base: reels y hooks guardados (tabla editor_docs), con cambios en vivo ──
  const OYENTES = { reels: new Set(), hooks: new Set() };
  async function traer(col) {
    const { data, error } = await sb.from('editor_docs').select('id, datos').eq('coleccion', col);
    if (error) throw new Error(error.message);
    const filas = data || [];
    const foto = { docs: filas.map((f) => ({ id: f.id, data: () => JSON.parse(JSON.stringify(f.datos)) })) };
    for (const cb of OYENTES[col]) { try { cb(foto); } catch (e) { console.error(e); } }
  }
  const esperas = {};
  const programar = (col) => { clearTimeout(esperas[col]); esperas[col] = setTimeout(() => traer(col).catch(() => {}), 300); };
  let canal = null;
  function escuchar() {
    if (canal) return;
    canal = sb.channel('editor-docs')
      .on('postgres_changes', { event: '*', schema: 'public', table: 'editor_docs' }, (p) => {
        const col = (p.new && p.new.coleccion) || (p.old && p.old.coleccion);
        if (col && OYENTES[col]) programar(col); else { programar('reels'); programar('hooks'); }
      })
      .subscribe();
    document.addEventListener('visibilitychange', () => { if (!document.hidden) { programar('reels'); programar('hooks'); } });
  }
  function ruta(p) {
    const [col, id] = String(p).split('/');
    if (!OYENTES[col] || !id) throw new Error('Ruta no válida: ' + p);
    return [col, id];
  }
  const DB = {
    collection(col) {
      if (!OYENTES[col]) throw new Error('Colección no válida: ' + col);
      return {
        onSnapshot(cb) { OYENTES[col].add(cb); escuchar(); traer(col).catch(() => {}); return () => OYENTES[col].delete(cb); },
      };
    },
    doc(p) {
      const [col, id] = ruta(p);
      return {
        async set(datos) {
          const { error } = await sb.from('editor_docs').upsert({ coleccion: col, id, datos }, { onConflict: 'coleccion,id' });
          if (error) throw new Error(error.message);
          await traer(col);
        },
        async delete() {
          const { error } = await sb.from('editor_docs').delete().eq('coleccion', col).eq('id', id);
          if (error) throw new Error(error.message);
          await traer(col);
        },
      };
    },
  };

  // ── quién usa el editor ──
  const USER = {
    async id() { await listo; return sesion.user.id; },
    async profiles(ids) {
      const { data } = await sb.from('academia_perfiles').select('id, nombre').in('id', ids || []);
      const o = {};
      for (const p of data || []) o[p.id] = { name: p.nombre };
      return o;
    },
  };

  // ── descargar el MP4: en el celular abre «Compartir» (guardar en Fotos) si se puede ──
  const DESCARGAS = {
    async save({ filename, data }) {
      const blob = data instanceof Blob ? data : new Blob([data]);
      if (/iPhone|iPad|Android/i.test(navigator.userAgent) && navigator.canShare) {
        const f = new File([blob], filename, { type: blob.type || 'video/mp4' });
        if (navigator.canShare({ files: [f] })) {
          try { await navigator.share({ files: [f] }); return; } catch (e) { if (e && e.name === 'AbortError') return; }
        }
      }
      const u = URL.createObjectURL(blob), a = document.createElement('a');
      a.href = u; a.download = filename; document.body.appendChild(a); a.click(); a.remove();
      setTimeout(() => URL.revokeObjectURL(u), 120000);
    },
  };

  // ── IA en la nube (función editor-ia): solo aparece si está conectada ──
  let IA = null;
  function leerJSON(t) {
    const limpio = String(t || '').replace(/```(?:json)?/gi, '').trim();
    for (const [a, b] of [['{', '}'], ['[', ']']]) {
      const i = limpio.indexOf(a), j = limpio.lastIndexOf(b);
      if (i >= 0 && j > i) { try { return JSON.parse(limpio.slice(i, j + 1)); } catch { /* sigue */ } }
    }
    const e = new Error('La IA no devolvió un plan válido. Prueba de nuevo.'); e.code = 'formato'; throw e;
  }
  async function ia() {
    try { IA = await funcion('editor-ia', { accion: 'estado' }); } catch { IA = null; return null; }
    if (!IA.activa) return null;
    const s = async (input) => {
      const texto = typeof input === 'string' ? input : (input || []).map((m) => m.content).join('\n\n');
      const r = await funcion('editor-ia', { prompt: texto });
      return { text: r.text || '', truncated: !!r.truncated };
    };
    s.json = async (input, opts) => leerJSON((await s(input, opts)).text);
    s.limits = async () => ({ images: false, webSearch: false });
    return s;
  }


  // ── texto del brief (privado, en R2), para que la IA escriba con la voz de la marca ──
  let BRIEF = null;
  async function textoBrief() {
    if (BRIEF !== null) return BRIEF;
    try {
      try { await listo; } catch { return ''; }
      const { urls } = await funcion('academia-media', { accion: 'ver', rutas: ['brief/pagina.html'] });
      const r = await fetch(urls[0], { cache: 'no-store' }); if (!r.ok) throw new Error('brief');
      const doc = new DOMParser().parseFromString(await r.text(), 'text/html');
      doc.querySelectorAll('style,script,video,img,svg').forEach((x) => x.remove());
      const out = [], BL = 'h1,h2,h3,h4,p,li,td,th,pre,figcaption,blockquote,dt,dd,summary';
      doc.querySelectorAll(BL).forEach((el) => {
        if (el.parentElement && el.parentElement.closest(BL)) return;
        const t = (el.textContent || '').replace(/\s+/g, ' ').trim(); if (t) out.push((/^h[12]$/i.test(el.tagName) ? '## ' : /^h[34]$/i.test(el.tagName) ? '### ' : el.tagName === 'LI' ? '- ' : '') + t);
      });
      BRIEF = out.join('\n');
    } catch { BRIEF = ''; }
    return BRIEF;
  }

  window.claude = {
    async use(nombre) {
      try { await listo; } catch { return null; }
      if (nombre === 'db') return DB;
      if (nombre === 'user') return USER;
      if (nombre === 'downloads') return DESCARGAS;
      if (nombre === 'sample') return ia();
      return null;
    },
    catalogo,
    musica,
    iaEstado: () => IA,
    textoBrief,
  };
})();
