// Abre el recorrido de las propuestas dentro del Cerebro. Aquí no hay nada de las propuestas:
// los archivos están en el depósito privado «recorrido» y solo bajan con la sesión de un integrante.
// Lo que baja queda guardado en este equipo (para no gastar datos cada vez) y se borra al salir de la cuenta.
(() => {
  const VERSION = 'a1-dce4eb0c5ee313585018b437', CAJA = 'recorrido-' + VERSION, TABLA = 'equipo_opiniones', RECORRIDO = 'app-1';
  const AQUI = new URL('.', location.href).href, SOLO_MIRAR = new URLSearchParams(location.search).has('mirar');
  const $ = (q) => document.querySelector(q), nativo = window.fetch.bind(window);
  const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const avance = (n) => { const b = $('#abre b'); if (b) b.style.width = Math.round(n * 100) + '%'; };
  const avisa = (t, p, botones) => { let d = $('#abre'); if (!d) { d = document.createElement('div'); d.id = 'abre'; d.style.zIndex = 99; document.body.append(d); } d.innerHTML = `<h1>${esc(t)}</h1><p>${esc(p)}</p><div>${botones}</div>`; };
  const VOLVER = '<a class="q" href="../#prop">Volver al Cerebro</a>', OTRA = '<button onclick="location.reload()">Probar otra vez</button>';

  const borraCajas = async (menos) => { try { for (const k of await caches.keys()) if (k.startsWith('recorrido-') && k !== menos) await caches.delete(k); } catch {} };

  async function abrir() {
    if (!window.supabase || !window.CONFIG) return avisa('No se pudo conectar', 'Revisa tu internet y prueba otra vez.', OTRA + VOLVER);
    if (typeof DecompressionStream === 'undefined') return avisa('Tu navegador es muy antiguo', 'Actualízalo, o abre el recorrido en otro teléfono o en un computador.', VOLVER);
    const sb = window.supabase.createClient(CONFIG.url, CONFIG.clave, { auth: { persistSession: true, autoRefreshToken: true } });
    const { data: { session } } = await sb.auth.getSession();
    if (!session) { await borraCajas(); return avisa('Primero entra al Cerebro', 'El recorrido se abre con tu cuenta del equipo.', '<a href="../#prop">Entrar</a>'); }
    sb.auth.onAuthStateChange((ev) => { if (ev === 'SIGNED_OUT') { borraCajas(); avisa('Se cerró tu sesión', 'Vuelve a entrar para seguir.', '<a href="../#prop">Entrar</a>'); } });
    borraCajas(CAJA);
    const caja = await caches.open(CAJA).catch(() => null);

    // un archivo privado: primero lo guardado en este equipo; si no está, se pide con la sesión
    const pide = async (ruta, segunda) => {
      const t = (await sb.auth.getSession()).data.session?.access_token;
      const r = await nativo(`${CONFIG.url}/storage/v1/object/authenticated/recorrido/${VERSION}/${ruta}.gz`, { headers: { apikey: CONFIG.clave, Authorization: `Bearer ${t}` } });
      if (r.ok) return r;
      if (!segunda && [400, 401, 403].includes(r.status)) { await sb.auth.refreshSession(); return pide(ruta, true); }
      throw new Error(`${r.status} al pedir ${ruta}`);
    };
    const privado = async (ruta) => {
      const llave = `${AQUI}guardado/${VERSION}/${ruta}`;
      let r = caja && await caja.match(llave);
      if (!r) { r = await pide(ruta); if (caja) try { await caja.put(llave, r.clone()); } catch {} }
      const b = new Uint8Array(await r.arrayBuffer()), comprimido = b[0] === 0x1f && b[1] === 0x8b;
      return new Response(comprimido ? new Blob([b]).stream().pipeThrough(new DecompressionStream('gzip')) : b, { headers: { 'Content-Type': 'application/json' } });
    };
    // el recorrido pide sus archivos por nombre, como si estuvieran al lado: aquí se cambian por los privados
    window.fetch = (q, o) => {
      const u = new URL(typeof q === 'string' ? q : q.url ?? q, location.href);
      return u.href.startsWith(AQUI) && u.pathname.endsWith('.json') ? privado(decodeURI(u.href.slice(AQUI.length).split('?')[0])) : nativo(q, o);
    };

    avance(.12);
    const [base, perfiles] = await Promise.all([privado('base.json').then((r) => r.json()), sb.from('academia_perfiles').select('id,nombre')]);
    if (perfiles.error) throw perfiles.error;
    avance(.7);
    const TIPO = { webp: 'image/webp', png: 'image/png', woff2: 'font/woff2' }, fotos = {};
    for (const k in base.fotos) {
      const b = atob(base.fotos[k]), u = new Uint8Array(b.length); for (let i = 0; i < u.length; i++) u[i] = b.charCodeAt(i);
      fotos[k] = URL.createObjectURL(new Blob([u], { type: TIPO[k.split('.').pop()] || 'application/octet-stream' }));
    }
    window.RUTA = (u) => fotos[String(u).replace(AQUI, '')];
    window.VUELVE = { u: '../#prop', t: 'Volver al Cerebro' };
    window.OPINA_CEREBRO = () => opiniones(sb, session.user.id, perfiles.data);

    const css = document.createElement('style');
    css.textContent = base.css.replace(/url\(\.\.\/([^)]+)\)/g, (t, k) => fotos[k] ? `url(${fotos[k]})` : t);
    document.head.append(css);
    document.documentElement.dataset.paq = '1';
    const caja2 = document.createElement('div');
    caja2.innerHTML = base.html.replace(/src="([^"]+)"/g, (t, k) => fotos[k] ? `src="${fotos[k]}"` : t);
    avance(1);
    document.body.replaceChildren(...caja2.childNodes);
    await import(URL.createObjectURL(new Blob([base.js], { type: 'text/javascript' })));
  }

  // comentarios y votos del equipo, en vivo
  async function opiniones(sb, yo, perfiles) {
    const nombre = (id) => perfiles.find((p) => p.id === id)?.nombre || 'Alguien', de = () => sb.from(TABLA);
    let filas = [], cambio = () => {}, espera = 0;
    const trae = async () => { const { data, error } = await de().select('*').eq('recorrido', RECORRIDO).order('creado'); if (error) throw error; filas = data || []; cambio(); };
    const pronto = () => { clearTimeout(espera); espera = setTimeout(() => trae().catch(console.error), 200); };
    await trae();
    sb.channel('recorrido-opiniones').on('postgres_changes', { event: '*', schema: 'public', table: TABLA }, pronto).subscribe();
    document.addEventListener('visibilitychange', () => { if (!document.hidden) pronto(); });
    setInterval(() => { if (!document.hidden) pronto(); }, 60000);
    const guarda = async (pedido) => {
      if (SOLO_MIRAR) throw Object.assign(new Error('solo mirar'), { aviso: 'Estás mirando como otra persona: es solo para mirar.' });
      const { data, error } = await pedido(); if (error) throw error; return data;
    };
    return {
      modo: 'cerebro', yo: nombre(yo),
      lee: () => ({
        c: filas.filter((f) => f.tipo === 'comentario').map((f) => ({ id: f.id, paso: f.paso, tema: f.tema || '', texto: f.texto, quien: nombre(f.usuario), ts: Date.parse(f.creado), mio: f.usuario === yo })),
        v: filas.filter((f) => f.tipo === 'voto').map((f) => ({ paso: f.paso, r: f.valor, quien: nombre(f.usuario), mio: f.usuario === yo })),
      }),
      oye(f) { cambio = f; f(); },
      async comenta(o) { await guarda(() => de().insert({ recorrido: RECORRIDO, paso: o.paso, tipo: 'comentario', tema: o.tema || null, texto: o.texto })); await trae(); },
      async vota(o) {
        const mio = { recorrido: RECORRIDO, paso: o.paso, tipo: 'voto', usuario: yo };
        if (!o.r) await guarda(() => de().delete().match(mio));
        else if (!(await guarda(() => de().update({ valor: o.r }).match(mio).select('id'))).length) await guarda(() => de().insert({ ...mio, valor: o.r }));
        await trae();
      },
      async borra(id) { await guarda(() => de().delete().eq('id', id)); await trae(); },
    };
  }

  abrir().catch((e) => { console.error(e); avisa('No se pudo abrir el recorrido', navigator.onLine ? 'Prueba otra vez en un momento.' : 'No tienes internet. Conéctate y prueba otra vez.', OTRA + VOLVER); });
})();
