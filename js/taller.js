// Taller: cada integrante sube lo que armó (páginas HTML, videos, imágenes, PDF, carpetas o ZIP), lo prueba y se lo muestra al equipo.
// Las fichas viven en la tabla equipo_taller; los archivos, en Cloudflare R2 (función taller-media). Aquí no hay nada del equipo.
(window.MODULOS ??= []).push((C) => {
  const { $, esc, ic, toast, avatar, haceT, vacio, persId } = C;
  let TAL = [], OPT = [], listo = false, tab = 'equipo', sel = null, nuevo = null, disp = 'pc', subiendo = null, confirma = false;
  const EST = { borrador: ['Borrador', ''], propuesta: ['Para opinar', 'nw'], cambios: ['Con cambios por hacer', 'v'], aprobada: ['Aprobada', 'o'] };
  const DONDE = { seccion: 'Una sección nueva', herramienta: 'Una herramienta', cambio: 'Un cambio a algo que ya existe', mostrar: 'Solo para mostrar' };
  const VOTOS = [['si', 'Me gusta', 'o'], ['falta', 'Le falta', 'nw'], ['no', 'No va', 'v']];
  const MAX = 300 * 1024 ** 2, PERMITE = /\.(html?|css|m?js|json|txt|md|csv|svg|png|jpe?g|webp|gif|avif|mp4|webm|mov|m4v|mp3|m4a|wav|ogg|pdf|woff2?|ttf|otf|glb|gltf)$/i;
  const claseDe = (n) => /\.html?$/i.test(n) ? 'html' : /\.(mp4|webm|mov|m4v)$/i.test(n) ? 'video' : /\.(png|jpe?g|webp|gif|avif|svg)$/i.test(n) ? 'imagen' : /\.pdf$/i.test(n) ? 'pdf' : /\.(mp3|m4a|wav|ogg)$/i.test(n) ? 'audio' : 'otro';
  const NOM = { html: 'Página', video: 'Video', imagen: 'Imagen', pdf: 'PDF', audio: 'Audio', otro: 'Archivo' };
  const ICO = { html: 'pagina', video: 'video', imagen: 'foto', pdf: 'pagina', audio: 'video', otro: 'pagina' };
  const TIPO = { html: 'text/html', htm: 'text/html', css: 'text/css', js: 'text/javascript', mjs: 'text/javascript', json: 'application/json', svg: 'image/svg+xml', png: 'image/png', jpg: 'image/jpeg', jpeg: 'image/jpeg', webp: 'image/webp', gif: 'image/gif', avif: 'image/avif', mp4: 'video/mp4', m4v: 'video/mp4', webm: 'video/webm', mov: 'video/quicktime', mp3: 'audio/mpeg', m4a: 'audio/mp4', wav: 'audio/wav', ogg: 'audio/ogg', pdf: 'application/pdf', woff2: 'font/woff2', woff: 'font/woff', ttf: 'font/ttf', otf: 'font/otf', txt: 'text/plain', md: 'text/markdown', csv: 'text/csv', glb: 'model/gltf-binary', gltf: 'model/gltf+json' };
  const tipoDe = (n) => TIPO[n.split('.').pop().toLowerCase()] || 'application/octet-stream';
  const peso = (b) => b > 1048576 ? (b / 1048576).toLocaleString('es-CL', { maximumFractionDigits: 1 }) + ' MB' : Math.max(1, Math.round(b / 1024)) + ' KB';
  Object.assign(C.IC, { tal: 'M9 3h6M10 3v6l-5.4 9.3A1.8 1.8 0 0 0 6.2 21h11.6a1.8 1.8 0 0 0 1.6-2.7L14 9V3M7.6 14.5h8.8', pagina: 'M6 2.5h8L19 8v13.5H6zM14 2.5V8h5M9 13h7M9 17h5', video: 'M3 6h12v12H3zM15 10l6-3v10l-6-3z', foto: 'M3 5h18v14H3zM3 16l5-5 4 4 3-3 6 6M15.5 9.5h.01', subir: 'M12 16V4M7.5 8.5 12 4l4.5 4.5M4 16v3a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-3', tel: 'M7 2h10v20H7zM11 18.5h2', pc: 'M3 4h18v12H3zM9 20h6M12 16v4', grande: 'M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5', atras: 'M15 5l-7 7 7 7' });

  // ── archivos guardados ──
  const real = {
    async pide(cuerpo) { const t = (await C.sb.auth.getSession()).data.session?.access_token; const r = await fetch(`${CONFIG.url}/functions/v1/taller-media`, { method: 'POST', headers: { apikey: CONFIG.clave, Authorization: `Bearer ${t}`, 'Content-Type': 'application/json' }, body: JSON.stringify(cuerpo) }); const j = await r.json().catch(() => ({})); if (!r.ok) throw Object.assign(new Error(j.error || 'No se pudo conectar'), { aviso: j.error }); return j; },
    async sube(id, xs, avanza) {
      const { urls } = await real.pide({ accion: 'subir', id, archivos: xs.map((a) => ({ ruta: a.r, bytes: a.b })) }); const va = xs.map(() => 0), tot = xs.reduce((s, a) => s + a.b, 0) || 1; let i = 0;
      const uno = async () => { while (i < xs.length) { const k = i++; await new Promise((ok, mal) => { const x = new XMLHttpRequest(); x.open('PUT', urls[k]); x.upload.onprogress = (e) => { va[k] = e.loaded; avanza(va.reduce((a, b) => a + b, 0) / tot); }; x.onload = () => x.status < 300 ? ok() : mal(new Error('subida ' + x.status)); x.onerror = () => mal(new Error('subida')); x.send(xs[k].f); }); } };
      await Promise.all([uno(), uno(), uno()]);
    },
    async ver(id, rs) { return (await real.pide({ accion: 'ver', id, rutas: rs })).urls; },
    borra: (id) => real.pide({ accion: 'borrar', id }),
    limpia: (id) => real.pide({ accion: 'limpiar', id }),   // saca los archivos de la versión anterior
  };
  const alm = window.ALMACEN_PRUEBA || real, URLS = {};
  async function enlaces(x) { const c = URLS[x.id]; if (c && c.v === x.actualizado && Date.now() - c.t < 5 * 3600e3) return c.m; const u = await alm.ver(x.id, x.archivos.map((a) => a.r)); const m = Object.fromEntries(x.archivos.map((a, i) => [a.r, u[i]])); URLS[x.id] = { v: x.actualizado, t: Date.now(), m }; return m; }

  // ── leer lo que sueltan: archivos, carpetas y ZIP ──
  async function deZip(f) {
    const b = await f.arrayBuffer(), v = new DataView(b), out = []; let e = b.byteLength - 22; while (e >= 0 && v.getUint32(e, true) !== 0x06054b50) e--; if (e < 0) throw new Error('zip');
    let p = v.getUint32(e + 16, true); const n = v.getUint16(e + 10, true);
    for (let i = 0; i < n; i++) {
      const met = v.getUint16(p + 10, true), com = v.getUint32(p + 20, true), ln = v.getUint16(p + 28, true), lx = v.getUint16(p + 30, true), lc = v.getUint16(p + 32, true), en = v.getUint32(p + 42, true), nom = new TextDecoder().decode(new Uint8Array(b, p + 46, ln)); p += 46 + ln + lx + lc;
      if (nom.endsWith('/') || /(^|\/)(__MACOSX|\.)/.test(nom)) continue; const d0 = en + 30 + v.getUint16(en + 26, true) + v.getUint16(en + 28, true), z = new Blob([new Uint8Array(b, d0, com)]);
      if (met !== 0 && met !== 8) throw new Error('zip');
      const bl = met === 0 ? z : await new Response(z.stream().pipeThrough(new DecompressionStream('deflate-raw'))).blob(); out.push({ n: nom, f: new Blob([bl], { type: tipoDe(nom) }) });
    } return out;
  }
  const deCarpeta = (en, base = '') => en.isFile ? new Promise((ok) => en.file((f) => ok([{ n: base + f.name, f }]), () => ok([]))) : new Promise((ok) => { const r = en.createReader(), t = []; const mas = () => r.readEntries(async (xs) => { if (!xs.length) return ok((await Promise.all(t.map((x) => deCarpeta(x, base + en.name + '/')))).flat()); t.push(...xs); mas(); }, () => ok([])); mas(); });
  async function recibe(lista) {
    let xs = []; const malos = [];
    for (const x of lista) { if (/\.zip$/i.test(x.n)) { try { xs.push(...await deZip(x.f)); } catch { malos.push(x.n + ' (no se pudo abrir el ZIP)'); } } else xs.push(x); }
    xs = xs.filter((x) => { const n = x.n.split('/').pop(); if (n[0] === '.' || n === 'Thumbs.db') return false; if (!PERMITE.test(n)) { malos.push(n + ' (tipo de archivo no permitido)'); return false; } if (x.f.size > MAX) { malos.push(n + ' (pesa más de 300 MB)'); return false; } return true; });
    if (xs.length > 200) { malos.push(`${xs.length - 200} archivos de más: el tope es 200`); xs = xs.slice(0, 200); }
    const p0 = xs[0]?.n.split('/')[0]; if (xs.length > 1 && xs[0].n.includes('/') && xs.every((x) => x.n.startsWith(p0 + '/'))) xs = xs.map((x) => ({ ...x, n: x.n.slice(p0.length + 1) }));
    if (!xs.length) { toast(malos[0] ? 'No se pudo usar: ' + malos[0] : 'No encontré archivos para importar.'); return; }
    const viejos = nuevo?.xs || []; xs = [...viejos.filter((v) => !xs.some((x) => x.n === v.n)), ...xs];
    const html = xs.filter((x) => claseDe(x.n) === 'html'), pri = (html.find((x) => /(^|\/)index\.html?$/i.test(x.n)) || html.sort((a, b) => a.n.split('/').length - b.n.split('/').length)[0] || xs.find((x) => claseDe(x.n) === 'video') || xs.find((x) => claseDe(x.n) === 'imagen') || xs[0]).n;
    const faltan = []; let tit = nuevo?.tit || '';
    for (const h of html) { const t = await h.f.text(); if (h.n === pri && !tit) tit = new DOMParser().parseFromString(t, 'text/html').title.trim();
      const base = h.n.includes('/') ? h.n.slice(0, h.n.lastIndexOf('/') + 1) : ''; for (const m of t.matchAll(/(?:src|href|poster)\s*=\s*["']([^"'#?{}$<>]+)/gi)) { const r = m[1].trim(); if (!r || /^(?:[a-z][a-z0-9+.-]*:|\/\/)/i.test(r) || !PERMITE.test(r)) continue; const n = r.split('/').pop().toLowerCase(); if (!xs.some((x) => x.n.split('/').pop().toLowerCase() === n) && !faltan.includes(r)) faltan.push(r); void base; } }
    nuevo = { ...(nuevo || {}), xs, pri, malos, faltan, tit: tit || pri.split('/').pop().replace(/\.[^.]+$/, '').replace(/[-_]+/g, ' '), nota: nuevo?.nota || '', donde: nuevo?.donde || (html.length ? 'seccion' : 'mostrar') };
    pinta();
  }

  // ── ver ──
  function marco(caja, archivos, pagina, chico) {
    const f = document.createElement('iframe'); f.setAttribute('sandbox', 'allow-scripts allow-forms allow-modals allow-popups allow-popups-to-escape-sandbox allow-downloads'); f.allow = 'autoplay; fullscreen'; f.title = 'Vista previa'; f.src = 'taller/marco.html'; if (chico) { f.tabIndex = -1; f.setAttribute('aria-hidden', 'true'); }
    const oye = (e) => { if (e.source !== f.contentWindow) return; if (!f.isConnected) { removeEventListener('message', oye); return; } if (e.data?.taller === 'pide') f.contentWindow.postMessage({ archivos, pagina }, '*'); if (e.data?.taller === 'listo') caja.classList.add('ya'); };
    addEventListener('message', oye); caja.replaceChildren(f);
    // si el navegador no deja abrir el archivo del marco, se carga su contenido directo (igual de aislado)
    let llego = false; const ve = (e) => { if (e.source === f.contentWindow) llego = true; }; addEventListener('message', ve); setTimeout(async () => { removeEventListener('message', ve); if (!llego && f.isConnected) try { f.srcdoc = await (await fetch('taller/marco.html')).text(); } catch {} }, 3000);
  }
  async function muestra(caja, x, chico) {   // x: {xs:[{n,f}],pri} local, o una ficha guardada
    if (!caja) return; const local = !!x.xs, pri = local ? x.pri : x.principal, c = claseDe(pri); let m = {};
    try { if (!local) m = await enlaces(x); } catch (e) { console.error(e); caja.innerHTML = '<p class="tnv">No se pudo abrir. Revisa tu internet y vuelve a intentar.</p>'; return; }
    if (!caja.isConnected) return;
    const arch = local ? x.xs.map((a) => ({ n: a.n, blob: a.f })) : x.archivos.map((a) => ({ n: a.n, url: m[a.r] })), u = local ? URL.createObjectURL(x.xs.find((a) => a.n === pri).f) : m[x.archivos.find((a) => a.n === pri)?.r];
    if (c === 'html') { if (!local && window.ALMACEN_PRUEBA) for (const a of arch) { a.blob = window.ALMACEN_PRUEBA.blob(x.id, x.archivos.find((b) => b.n === a.n).r); delete a.url; } return marco(caja, arch, pri, chico); }
    caja.classList.add('ya');
    if (c === 'video') caja.innerHTML = `<video src="${esc(u)}#t=0.1" ${chico ? 'muted preload="metadata"' : 'controls'} playsinline></video>`;
    else if (c === 'imagen') caja.innerHTML = `<img src="${esc(u)}" alt="">`;
    else if (c === 'audio' && !chico) caja.innerHTML = `<audio src="${esc(u)}" controls></audio>`;
    else if (c === 'pdf' && !chico) caja.innerHTML = `<iframe src="${esc(u)}" title="PDF"></iframe>`;
    else caja.innerHTML = `<span class="tnv">${ic(ICO[c])}${NOM[c]}</span>`;
  }
  const mio = (x) => x.autor === C.perfil?.id, quienEs = (id) => { const k = persId(id); return k ? C.P[k].nom : 'Alguien'; }, av = (id) => { const k = persId(id); return k ? avatar(k, 's') : ''; };
  const opis = (x) => OPT.filter((o) => o.paso === x.id), visible = (x) => x.estado !== 'borrador' || x.autor === (C.mirando() ? null : C.perfil?.id);
  const porOpinar = () => C.perfil ? TAL.filter((x) => x.estado === 'propuesta' && !mio(x) && !opis(x).some((o) => o.usuario === C.perfil.id)).length : 0;
  const chip = (x) => `<span class="chip ${EST[x.estado][1]}">${EST[x.estado][0]}</span>`;
  function carta(x) { const o = opis(x), nc = o.filter((a) => a.tipo === 'comentario').length, c = claseDe(x.principal); return `<button class="box tca" data-tver="${x.id}"><span class="tcp" data-mini="${x.id}"><span class="tnv">${ic(ICO[c])}${NOM[c]}</span></span><span class="tci"><b>${esc(x.titulo)}</b><span class="tcm">${av(x.autor)}${esc(quienEs(x.autor))}, ${haceT(Date.parse(x.actualizado))}</span><span class="tcm">${chip(x)}${VOTOS.map(([k, t, cl]) => { const n = o.filter((a) => a.tipo === 'voto' && a.valor === k).length; return n ? `<span class="chip ${cl === 'o' ? 'o' : ''}">${n} ${t.toLowerCase()}</span>` : ''; }).join('')}${nc ? `<span>${nc} ${nc === 1 ? 'comentario' : 'comentarios'}</span>` : ''}</span></span></button>`; }
  const zona = () => C.puedeEscribir() ? `<section class="tzo" id="tzo"><div class="tzi">${ic('subir')}</div><div><h2>Importa lo que armaste</h2><p>${matchMedia('(pointer:coarse)').matches ? 'Sube' : 'Suelta aquí'} una página HTML con sus archivos, videos, imágenes o un PDF. También sirve ${matchMedia('(pointer:coarse)').matches ? '' : 'una carpeta o '}un ZIP.</p></div><div class="tzb"><button class="btn p" data-telige="a">Elegir archivos</button><button class="btn tzc" data-telige="c">Elegir carpeta</button></div></section>` : '';
  function lista() {
    if (C.mirando() && tab === 'mio') tab = 'equipo';
    const eq = TAL.filter((x) => ['propuesta', 'cambios'].includes(x.estado)), ap = TAL.filter((x) => x.estado === 'aprobada'), mi = TAL.filter(mio), L = { equipo: eq, mio: C.mirando() ? [] : mi, aprobadas: ap }, xs = L[tab];
    return `<div class="ph"><div><h1>Taller</h1><p>Sube algo que armaste, pruébalo aquí mismo y muéstraselo al equipo. Nada cambia en el Cerebro hasta que ${esc(C.ADM())} lo apruebe.</p></div></div>${zona()}
    <div class="seg tta" role="group" aria-label="Qué ver">${[['equipo', 'Para opinar'], ...(C.mirando() ? [] : [['mio', 'Lo mío']]), ['aprobadas', 'Aprobadas']].map(([k, t]) => `<button data-ttab="${k}" class="${tab === k ? 'on' : ''}" aria-pressed="${tab === k}">${t}${L[k].length ? ' · ' + L[k].length : ''}</button>`).join('')}</div>
    ${xs.length ? `<div class="tgr2">${xs.map(carta).join('')}</div>` : vacio(!listo ? 'Cargando el Taller…' : tab === 'mio' ? 'Todavía no subes nada. Lo que guardes como borrador solo lo ves tú.' : tab === 'aprobadas' ? 'Todavía no hay nada aprobado.' : 'No hay propuestas para opinar.')}`;
  }
  const equipos = () => `<div class="seg tde" role="group" aria-label="Tamaño de la vista"><button data-tdisp="tel" class="${disp === 'tel' ? 'on' : ''}" aria-pressed="${disp === 'tel'}">${ic('tel')}Teléfono</button><button data-tdisp="pc" class="${disp === 'pc' ? 'on' : ''}" aria-pressed="${disp === 'pc'}">${ic('pc')}Computador</button></div>`;
  const filas = (xs, pri, id) => `<ul class="tfi">${xs.slice(0, 40).map((a) => `<li>${ic(ICO[claseDe(a.n)])}<span>${esc(a.n)}${a.n === pri ? ' <b>se abre primero</b>' : ''}</span><small>${peso(a.f ? a.f.size : a.b)}</small>${id ? `<button class="lnk" data-tbaja="${esc(a.n)}">Bajar</button>` : ''}</li>`).join('')}${xs.length > 40 ? `<li>y ${xs.length - 40} más</li>` : ''}</ul>`;
  function formulario() { const n = nuevo, html = claseDe(n.pri) === 'html'; return `<button class="lnk tvo" data-tvolver="1">${ic('atras')}Volver al Taller</button><div class="ph"><div><h1>${n.id ? 'Subir una versión nueva' : 'Así se va a ver'}</h1><p>Todavía no se sube nada. Pruébalo y completa los datos.</p></div></div>
    <div class="tdt"><div class="tvi">${html ? equipos() : ''}<div class="tve ${disp}" id="tve"></div></div>
    <form class="box tfo" id="tfo">${n.faltan.length ? `<div class="aviso w tav"><div><b>${n.faltan.length === 1 ? 'Falta un archivo' : 'Faltan ' + n.faltan.length + ' archivos'} que la página usa:</b> ${n.faltan.slice(0, 5).map(esc).join(', ')}${n.faltan.length > 5 ? ' y más' : ''}.<br><button type="button" class="lnk" data-telige="a">Agregar archivos</button></div></div>` : ''}${n.malos.length ? `<div class="aviso w tav"><div><b>No se incluyó:</b> ${n.malos.slice(0, 4).map(esc).join(', ')}.</div></div>` : ''}
    <label>Nombre<input id="tTi" maxlength="90" required value="${esc(n.tit)}"></label><label>Qué es y qué quieres que opinen<textarea id="tNo" rows="3" maxlength="600" placeholder="Por ejemplo: una sección para ver los gastos del evento. ¿Se entiende el total?">${esc(n.nota)}</textarea></label>
    <label>Qué sería en el Cerebro<select id="tDo">${Object.entries(DONDE).map(([k, t]) => `<option value="${k}" ${n.donde === k ? 'selected' : ''}>${t}</option>`).join('')}</select></label>
    <div><b class="tlb">${n.xs.length === 1 ? '1 archivo' : n.xs.length + ' archivos'}, ${peso(n.xs.reduce((s, a) => s + a.f.size, 0))}</b>${filas(n.xs, n.pri)}</div>
    ${subiendo != null ? `<div class="tpr"><i style="width:${Math.round(subiendo * 100)}%"></i></div><p class="pcc">Subiendo, ${Math.round(subiendo * 100)} %. No cierres esta página.</p>` : `<div class="tac"><button type="submit" class="btn p" data-como="propuesta">Mostrar al equipo</button><button type="submit" class="btn" data-como="borrador">Guardar solo para mí</button></div>`}</form></div>`; }
  function lado(x) { const o = opis(x), v = o.filter((a) => a.tipo === 'voto'), c = o.filter((a) => a.tipo === 'comentario'), yo = v.find((a) => a.usuario === C.perfil?.id)?.valor, w = C.puedeEscribir(), m = mio(x), d = C.dueno && !C.mirando();
    return `<section class="box tla"><div class="tcm">${av(x.autor)}<b>${esc(quienEs(x.autor))}</b><span>${haceT(Date.parse(x.actualizado))}</span></div><div class="tcm">${chip(x)}<span>${DONDE[x.donde] || ''}</span></div>${x.nota ? `<p class="tno">${esc(x.nota)}</p>` : ''}
    ${x.estado !== 'borrador' ? `<div class="tvt" role="group" aria-label="Tu voto">${VOTOS.map(([k, t]) => { const us = v.filter((a) => a.valor === k); return `<button data-tvoto="${k}" class="${yo === k ? 'on' : ''}" aria-pressed="${yo === k}" ${w ? '' : 'disabled'}>${t}<span>${us.map((a) => av(a.usuario)).join('') || '&nbsp;'}</span></button>`; }).join('')}</div>
    <div class="tco">${c.map((a) => `<div class="rcc">${av(a.usuario)}<div><b>${esc(quienEs(a.usuario))}</b> <small>${haceT(Date.parse(a.creado))}</small>${a.usuario === C.perfil?.id && w ? ` <button class="lnk" data-tborrac="${a.id}">Borrar</button>` : ''}<p>${esc(a.texto)}</p></div></div>`).join('') || '<p class="pcc">Nadie ha comentado todavía.</p>'}</div>${w ? `<form id="tCom" class="tcf"><textarea id="tComT" rows="2" maxlength="1200" placeholder="Escribe un comentario" aria-label="Comentario"></textarea><button class="btn p">Comentar</button></form>` : ''}` : `<p class="pcc">Es un borrador: solo lo ves tú.</p>`}
    ${w && (d || m) ? `<div class="tac">${m && ['borrador', 'cambios'].includes(x.estado) ? '<button class="btn p" data-test="propuesta">Mostrar al equipo</button>' : ''}${d && ['propuesta', 'cambios'].includes(x.estado) ? '<button class="btn p" data-test="aprobada">Aprobar</button>' : ''}${d && x.estado === 'propuesta' && !m ? '<button class="btn" data-test="cambios">Pedir cambios</button>' : ''}${m ? '<button class="btn" data-tversion="1">Subir versión nueva</button>' : ''}${m && x.estado === 'propuesta' ? '<button class="btn" data-test="borrador">Volver a borrador</button>' : ''}</div>` : ''}
    ${d && x.estado === 'aprobada' ? `<label class="tsw"><input type="checkbox" id="tMenu" ${x.en_menu ? 'checked' : ''}><span><b>Dejarla en el menú del equipo</b>Aparece en «Páginas del equipo» para todos.</span></label>` : ''}
    <details class="tdf"><summary>${x.archivos.length === 1 ? '1 archivo' : x.archivos.length + ' archivos'}, ${peso(x.archivos.reduce((s, a) => s + a.b, 0))}</summary>${filas(x.archivos, x.principal, x.id)}</details>${w && (d || m) ? `<button class="lnk tbo" data-tborra="1">${confirma ? 'Toca otra vez para borrar todo' : 'Borrar del Taller'}</button>` : ''}</section>`; }
  function detalle(x) { const html = claseDe(x.principal) === 'html'; return `<button class="lnk tvo" data-tvolver="1">${ic('atras')}Volver al Taller</button><div class="ph"><div><h1>${esc(x.titulo)}</h1></div><span class="sp"></span>${html ? equipos() : ''}<button class="btn" data-tfull="1">${ic('grande')}Pantalla completa</button></div><div class="tdt"><div class="tvi"><div class="tve ${disp}" id="tve"></div></div><div id="tla">${ladoH = lado(x)}</div></div>`; }

  const ficha = () => TAL.find((x) => x.id === sel && visible(x));
  const pinta = () => { delete $('#vista').dataset.ya; C.pintar(); };
  let firma = '', ladoH = '';
  function vista() { return nuevo ? formulario() : sel && ficha() ? detalle(ficha()) : lista(); }
  function despues() {   // cuando ya está en pantalla
    if (nuevo) { muestra($('#tve'), nuevo); return; } const x = ficha(); if (x) { muestra($('#tve'), x); return; }
    const io = new IntersectionObserver((es) => es.forEach((e) => { if (e.isIntersecting) { io.unobserve(e.target); const y = TAL.find((t) => t.id === e.target.dataset.mini); if (y) muestra(e.target, y, true); } }), { rootMargin: '200px' }); document.querySelectorAll('[data-mini]').forEach((e) => io.observe(e));
    firma = JSON.stringify([TAL, OPT, tab, C.ver]);
  }
  function refresca() {   // llegaron datos: no se toca la vista previa ni lo que alguien está escribiendo
    if (nuevo) return; const x = ficha(); if (x) { const a = document.activeElement?.id === 'tComT', t = $('#tComT')?.value || ''; const h = lado(x); if ($('#tla') && h !== ladoH) { $('#tla').innerHTML = ladoH = h; if ($('#tComT')) { $('#tComT').value = t; if (a) $('#tComT').focus(); } } return; }
    if (firma !== JSON.stringify([TAL, OPT, tab, C.ver])) pinta();
  }
  function abre(id) { sel = id; confirma = false; disp = innerWidth <= 860 ? 'tel' : 'pc'; if (C.pg !== 'tal') C.ir('tal'); try { history.pushState({ tal: id }, '', '#tal'); } catch {} pinta(); scrollTo({ top: 0 }); }
  addEventListener('popstate', (e) => { const id = e.state?.tal || null; if (C.pg === 'tal' && (sel || nuevo) && sel !== id && subiendo == null) { sel = id; nuevo = null; pinta(); } });
  const volver = () => { if (subiendo != null) { toast('Espera a que termine de subir.'); return; } nuevo = null; sel = null; pinta(); };

  async function guarda(estado) {
    const n = nuevo, id = n.id || crypto.randomUUID(), xs = n.xs.map((a, i) => ({ n: a.n, f: a.f, b: a.f.size, r: `taller/${id}/${n.id ? Date.now().toString(36) + '-' : ''}${String(i + 1).padStart(3, '0')}.${a.n.split('.').pop().toLowerCase()}` })), ficha0 = { titulo: n.tit, nota: n.nota || null, donde: n.donde, principal: n.pri, archivos: xs.map(({ n, b, r }) => ({ n, b, r })), estado };
    subiendo = 0; pinta();
    try {
      if (!n.id) { const r = await C.sb.from('equipo_taller').insert({ id, titulo: n.tit, donde: n.donde, principal: n.pri, archivos: [], estado: 'borrador' }); if (r.error) throw r.error; }
      await alm.sube(id, xs, (p) => { subiendo = p; const b = $('.tpr i'); if (b) { b.style.width = Math.round(p * 100) + '%'; b.parentNode.nextElementSibling.textContent = `Subiendo, ${Math.round(p * 100)} %. No cierres esta página.`; } });
      const r = await C.sb.from('equipo_taller').update(ficha0).eq('id', id); if (r.error) throw r.error; if (n.id) alm.limpia?.(id).catch(() => {});
      subiendo = null; nuevo = null; tab = estado === 'borrador' ? 'mio' : 'equipo'; await cargar(); abre(id); toast(estado === 'borrador' ? 'Guardado. Solo lo ves tú.' : 'Listo: el equipo ya lo puede ver.');
    } catch (e) { console.error(e); subiendo = null; if (!n.id) { try { await alm.borra(id); } catch {} try { await C.sb.from('equipo_taller').delete().eq('id', id); } catch {} } pinta(); toast(e.aviso || 'No se pudo subir. Revisa tu internet y prueba otra vez.'); }
  }
  async function cargar() { const [a, b] = await Promise.all([C.sb.from('equipo_taller').select('*').order('actualizado', { ascending: false }), C.sb.from('equipo_opiniones').select('*').eq('recorrido', 'taller').order('creado')]); if (a.error) throw a.error; TAL = (a.data || []).filter((x) => x.archivos?.length); OPT = b.data || []; listo = true; }

  // ── eventos ──
  document.addEventListener('click', async (e) => {
    const b = e.target.closest('button'); if (!b) return; const d = b.dataset, x = ficha();
    if (d.pg) { if (subiendo == null) sel = nuevo = null; return; }
    if (d.telige) { const i = document.createElement('input'); i.type = 'file'; i.multiple = true; if (d.telige === 'c') i.webkitdirectory = true; i.onchange = () => recibe([...i.files].map((f) => ({ n: f.webkitRelativePath || f.name, f }))); i.click(); return; }
    if (d.ttab) { tab = d.ttab; pinta(); return; } if (d.tver) { abre(d.tver); return; } if (d.tvolver) { volver(); return; }
    if (d.tdisp) { disp = d.tdisp; const v = $('#tve'); v.classList.toggle('tel', disp === 'tel'); v.classList.toggle('pc', disp === 'pc'); document.querySelectorAll('[data-tdisp]').forEach((q) => { q.classList.toggle('on', q.dataset.tdisp === disp); q.setAttribute('aria-pressed', q.dataset.tdisp === disp); }); return; }
    if (!x) return;
    if (d.tfull) { const v = $('#tve'); if (v.requestFullscreen) v.requestFullscreen().catch(() => v.classList.add('todo')); else v.classList.add('todo'); if (v.classList.contains('todo') && !$('#tce')) { const c = document.createElement('button'); c.id = 'tce'; c.className = 'btn p'; c.textContent = 'Cerrar'; c.onclick = () => { v.classList.remove('todo'); c.remove(); }; document.body.append(c); } return; }
    if (d.tvoto) { const y = opis(x).find((o) => o.tipo === 'voto' && o.usuario === C.perfil.id), de = () => C.sb.from('equipo_opiniones'); await C.escribir(() => y ? (y.valor === d.tvoto ? de().delete().eq('id', y.id) : de().update({ valor: d.tvoto }).eq('id', y.id)) : de().insert({ recorrido: 'taller', paso: x.id, tipo: 'voto', valor: d.tvoto })); await cargar(); refresca(); return; }
    if (d.tborrac) { await C.escribir(() => C.sb.from('equipo_opiniones').delete().eq('id', d.tborrac), 'Comentario borrado'); await cargar(); refresca(); return; }
    if (d.test) { const T = { propuesta: 'Listo: el equipo ya lo puede ver.', aprobada: 'Aprobada', cambios: 'Quedó con cambios por hacer', borrador: 'Volvió a borrador: solo lo ves tú' }; await C.escribir(() => C.sb.from('equipo_taller').update({ estado: d.test }).eq('id', x.id), T[d.test]); await cargar(); refresca(); return; }
    if (d.tversion) { nuevo = { id: x.id, xs: [], tit: x.titulo, nota: x.nota || '', donde: x.donde, malos: [], faltan: [] }; const i = document.createElement('input'); i.type = 'file'; i.multiple = true; i.onchange = () => recibe([...i.files].map((f) => ({ n: f.name, f }))); i.oncancel = () => { nuevo = null; }; i.click(); return; }
    if (d.tbaja) { const m = await enlaces(x), a = document.createElement('a'); a.href = m[x.archivos.find((q) => q.n === d.tbaja).r]; a.download = d.tbaja.split('/').pop(); a.target = '_blank'; a.click(); return; }
    if (d.tborra) { if (!confirma) { confirma = true; b.textContent = 'Toca otra vez para borrar todo'; return; } if (await C.escribir(async () => { await alm.borra(x.id); return C.sb.from('equipo_taller').delete().eq('id', x.id); }, 'Borrado del Taller')) { await cargar(); volver(); } }
  });
  document.addEventListener('submit', async (e) => {
    if (e.target.id === 'tfo') { e.preventDefault(); if (subiendo != null) return; nuevo.tit = $('#tTi').value.trim() || nuevo.tit; nuevo.nota = $('#tNo').value.trim(); nuevo.donde = $('#tDo').value; guarda(e.submitter?.dataset.como || 'borrador'); }
    if (e.target.id === 'tCom') { e.preventDefault(); const t = $('#tComT').value.trim(); if (!t) return; if (await C.escribir(() => C.sb.from('equipo_opiniones').insert({ recorrido: 'taller', paso: sel, tipo: 'comentario', texto: t }), 'Comentario guardado')) { $('#tComT').value = ''; await cargar(); refresca(); } }
  });
  document.addEventListener('input', (e) => { if (!nuevo) return; if (e.target.id === 'tTi') nuevo.tit = e.target.value; if (e.target.id === 'tNo') nuevo.nota = e.target.value; });
  document.addEventListener('change', async (e) => { if (e.target.id === 'tDo' && nuevo) nuevo.donde = e.target.value; if (e.target.id === 'tMenu') { await C.escribir(() => C.sb.from('equipo_taller').update({ en_menu: e.target.checked }).eq('id', sel), e.target.checked ? 'Ya está en el menú de todos' : 'Salió del menú'); await cargar(); C.nav(); } });
  let dentro = 0; const conArch = (e) => C.pg === 'tal' && !sel && C.puedeEscribir() && [...(e.dataTransfer?.types || [])].includes('Files');
  addEventListener('dragenter', (e) => { if (conArch(e)) { dentro++; $('#tzo')?.classList.add('ahi'); } }); addEventListener('dragleave', (e) => { if (conArch(e) && --dentro <= 0) { dentro = 0; $('#tzo')?.classList.remove('ahi'); } });
  addEventListener('dragover', (e) => { if (conArch(e)) e.preventDefault(); });
  addEventListener('drop', async (e) => { if (!conArch(e)) return; e.preventDefault(); dentro = 0; $('#tzo')?.classList.remove('ahi'); const en = [...e.dataTransfer.items].map((i) => i.webkitGetAsEntry?.()).filter(Boolean); recibe(en.length ? (await Promise.all(en.map((x) => deCarpeta(x)))).flat() : [...e.dataTransfer.files].map((f) => ({ n: f.name, f }))); });

  document.head.insertAdjacentHTML('beforeend', `<style>
.tzo{display:grid;grid-template-columns:auto minmax(0,1fr) auto;gap:18px;align-items:center;padding:22px;border-radius:16px;background:#1E5FE0;color:#fff;margin-bottom:18px;transition:transform .15s}.tzo.ahi{transform:scale(1.01);outline:4px dashed #fff;outline-offset:-12px}
.tzo h2{margin:0;font-size:21px}.tzo p{margin:3px 0 0;max-width:62ch}.tzi{display:grid;place-items:center;width:58px;height:58px;border-radius:16px;background:#fff;color:#1E5FE0}.tzi svg.i{width:28px;height:28px}.tzb{display:flex;gap:8px;flex-wrap:wrap}.tzo .btn,.tzo .btn.p{background:#fff;color:#1E5FE0;border-color:#fff}.tzo .btn.tzc{background:none;color:#fff}
.tta{margin-bottom:14px}.tgr2{display:grid;grid-template-columns:repeat(auto-fill,minmax(270px,1fr));gap:14px}.tca{padding:0;overflow:hidden;text-align:left;display:flex;flex-direction:column;border:1px solid var(--line)}.tca:hover{border-color:var(--acc)}
.tcp{position:relative;display:grid;place-items:center;aspect-ratio:16/10;overflow:hidden;background:var(--hov);border-bottom:1px solid var(--line);width:100%}.tcp iframe{position:absolute;left:0;top:0;width:400%;height:400%;transform:scale(.25);transform-origin:0 0;border:0;pointer-events:none;background:#fff}.tcp img,.tcp video{position:absolute;inset:0;width:100%;height:100%;object-fit:cover;pointer-events:none}
.tnv{display:grid;justify-items:center;gap:6px;color:var(--mut);font-size:14px;margin:0;padding:16px;text-align:center}.tnv svg.i{width:30px;height:30px}.tci{display:grid;gap:7px;padding:13px 15px 15px}.tci>b{font:600 16px "Space Grotesk",Inter,sans-serif}.tcm{display:flex;gap:7px;align-items:center;flex-wrap:wrap;font-size:13.5px;color:var(--mut)}.tcm b{color:var(--ink)}
.tvo{display:inline-flex;align-items:center;gap:4px;margin-bottom:8px;min-height:36px;font-size:14px}.tdt{display:grid;grid-template-columns:minmax(0,1fr) 340px;gap:18px;align-items:start}.tvi{display:grid;gap:10px;justify-items:center}.tde button{display:inline-flex;align-items:center;gap:6px}.tde svg.i{width:16px;height:16px}
.tve{width:100%;height:min(72vh,760px);border:1px solid var(--line);border-radius:14px;overflow:hidden;background:var(--panel);display:grid;place-items:center}.tve.tel:has(iframe){width:min(390px,100%);border:8px solid #0B0D12;border-radius:34px}.tve iframe{width:100%;height:100%;border:0;background:#fff}.tve video,.tve img{max-width:100%;max-height:100%;width:auto;height:auto;min-height:0}.tve:has(video,img){background:#0B0D12}.tve.todo{position:fixed;inset:0;z-index:60;width:100%;height:100%;border:0;border-radius:0}#tce{position:fixed;z-index:61;right:14px;top:calc(14px + env(safe-area-inset-top))}
.tfo,.tla{padding:16px;display:grid;gap:14px}.tfo label{display:grid;gap:5px;font-weight:600;font-size:14px}.tfo input,.tfo textarea,.tfo select,.tcf textarea{width:100%;border:1px solid var(--line);border-radius:10px;padding:10px 12px;background:var(--bg);font-weight:400;font-size:15px;resize:vertical}.aviso.tav{margin:0}.tlb{font-size:14px}.tfi{list-style:none;margin:6px 0 0;padding:0;font-size:13.5px;max-height:210px;overflow:auto}.tfi li{display:flex;gap:8px;align-items:center;padding:6px 0;border-top:1px solid var(--line2)}.tfi span{flex:1;overflow-wrap:anywhere}.tfi span b{color:var(--acc);font-weight:500}.tfi small{color:var(--mut);white-space:nowrap}
.tac{display:flex;gap:8px;flex-wrap:wrap}.tac .btn{flex:1 1 130px}.tpr{height:10px;border-radius:5px;background:var(--hov);overflow:hidden}.tpr i{display:block;height:100%;background:var(--acc)}.tno{margin:0;white-space:pre-wrap;font-size:15px}.tvt{display:grid;grid-template-columns:repeat(3,1fr);gap:6px}.tvt button{border:1px solid var(--line);background:none;border-radius:12px;padding:9px 4px 7px;font-weight:500;display:grid;gap:5px;justify-items:center;min-height:62px}.tvt button.on{background:var(--accs);border-color:var(--acc);color:var(--acc)}.tvt button>span{display:flex}.tvt .av+.av{margin-left:-6px}.tvt button:disabled{opacity:1;cursor:default}
.tco{display:grid;gap:10px}.tcf{display:grid;gap:8px}.tsw{display:flex;gap:10px;align-items:flex-start;font-size:13.5px;color:var(--mut)}.tsw b{display:block;color:var(--ink);font-size:14.5px}.tsw input{width:20px;height:20px;margin:2px 0 0;accent-color:var(--acc)}.tdf summary{cursor:pointer;font-size:14px;color:var(--mut);padding:4px 0}.tbo{color:var(--bad)!important;justify-self:start}
@media(max-width:860px){.tzo{grid-template-columns:auto minmax(0,1fr);padding:18px 16px;gap:12px}.tzb{grid-column:1/-1}.tzb .btn{flex:1;min-height:46px}.tzo .btn.tzc{display:none}.tzi{width:48px;height:48px}.tzo h2{font-size:19px}.tta{display:flex;width:100%}.tta button{flex:1 1 auto;white-space:nowrap}.tdt{grid-template-columns:minmax(0,1fr)}.tve{height:68vh}.tve.tel:has(iframe){width:100%;border-width:1px;border-radius:14px}.tvi .tde,.ph .tde{display:none}.ph [data-tfull]{width:100%;min-height:44px}}
</style>`);
  return { k: 'tal', seccion: ['tal', 'Taller', 'tal'], tras: 'prop', vista, despues, refresca, cargar, tablas: ['equipo_taller'], aviso: porOpinar, titulo: 'Te falta opinar',
    menu: () => TAL.filter((x) => x.estado === 'aprobada' && x.en_menu).map((x) => ({ id: x.id, t: x.titulo, ic: ICO[claseDe(x.principal)] })), abre,
    datos: () => ({ TAL, OPT }), limpia() { TAL = []; OPT = []; sel = nuevo = null; listo = false; } };
});
