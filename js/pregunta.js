// «Pregúntale al Cerebro»: el equipo pregunta y la IA responde con lo que hay en el Cerebro
// (brief, librería, tareas, calendario, equipo y herramientas). También escribe el texto de un post en español e inglés.
// Usa la misma función de IA del editor (editor-ia): misma llave en el servidor, mismo tope de gasto y registro de uso.
// No guarda datos del equipo: todo llega con la sesión. Nunca incluye datos de jugadores ni de niños.
(() => {
  'use strict';
  const $q = (s, r = document) => r.querySelector(s);
  const escH = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const IA = { estado: null, ctx: null, historial: [], ocupado: false };

  // ── estilos y piezas ──
  const css = document.createElement('style');
  css.textContent = `
.iaReper{position:fixed;right:22px;bottom:22px;z-index:39;width:64px;height:64px;border-radius:50%;border:4px solid #fff;padding:0;background:#1E5FE0 url(img/reper.png) center/cover;box-shadow:0 10px 26px rgba(15,63,168,.45);cursor:pointer;animation:iaFlota 3s ease-in-out infinite}
.iaReper[hidden],.iaHola[hidden],.iaMini[hidden]{display:none}
.iaReper:focus-visible{outline:3px solid #1E5FE0;outline-offset:3px}
@keyframes iaFlota{50%{transform:translateY(-6px)}}
.iaHola{position:fixed;right:98px;bottom:44px;z-index:39;background:#1E5FE0;color:#fff;font-weight:600;font-size:13px;padding:8px 12px;border-radius:14px 14px 4px 14px;box-shadow:0 8px 20px rgba(15,63,168,.35);white-space:nowrap;cursor:pointer}
.iaMini{display:inline-flex;align-items:center;justify-content:center;width:40px;height:40px;border-radius:50%;border:2px solid #fff;background:#1E5FE0 url(img/reper.png) center/cover;box-shadow:0 2px 8px rgba(15,63,168,.35);cursor:pointer;padding:0}
.iaPan{position:fixed;right:22px;bottom:102px;width:min(380px,calc(100vw - 32px));height:min(540px,calc(100vh - 140px));z-index:40;background:var(--panel);border:2px solid #1E5FE0;border-radius:24px;box-shadow:0 22px 50px rgba(15,63,168,.3);display:flex;flex-direction:column;transform-origin:bottom right;animation:iaSale .2s ease-out}
.iaPan::after{content:"";position:absolute;right:24px;bottom:-12px;width:22px;height:22px;background:var(--panel);border-right:2px solid #1E5FE0;border-bottom:2px solid #1E5FE0;transform:rotate(45deg)}
.iaPan.arriba{top:68px;bottom:auto;transform-origin:top right}
.iaPan.arriba::after{display:none}
.iaPan[hidden]{display:none}
@keyframes iaSale{from{transform:scale(.7);opacity:0}}
@media(max-width:860px){.iaReper{bottom:76px;right:14px}.iaHola{bottom:96px;right:90px}.iaPan{right:10px;left:10px;width:auto;bottom:152px;height:calc(100dvh - 230px)}.iaPan::after{right:30px}.iaPan.arriba{height:calc(100dvh - 150px)}}
@media (prefers-reduced-motion:reduce){.iaReper,.iaPan{animation:none}}
.iaCab{display:flex;align-items:center;gap:10px;padding:12px 14px 10px;border-bottom:1px solid var(--line)}
.iaCab h2{margin:0;font-size:16px;flex:1}
.iaCab small{display:block;font-weight:400;color:var(--mut);font-size:12px;margin-top:2px}
.iaX{border:0;background:none;font-size:22px;line-height:1;padding:6px 9px;border-radius:9px;color:var(--mut);cursor:pointer}
.iaX:hover{background:var(--hov)}
.iaCuerpo{flex:1;overflow:auto;padding:12px 14px;display:flex;flex-direction:column;gap:10px}
.iaIntro{color:var(--mut);font-size:14px;line-height:1.5}
.iaChips{display:flex;flex-wrap:wrap;gap:6px;margin-top:10px}
.iaChips button{border:1.5px solid #1E5FE0;background:var(--panel);border-radius:999px;padding:7px 12px;font-size:13px;font-weight:600;color:var(--acc);cursor:pointer;text-align:left}
.iaP{align-self:flex-end;max-width:85%;background:#1E5FE0;color:#fff;border-radius:16px 16px 4px 16px;padding:8px 12px;font-size:14px;line-height:1.45;white-space:pre-wrap}
.iaR{align-self:flex-start;max-width:100%;background:var(--bg);border:1px solid var(--line);border-radius:16px 16px 16px 4px;padding:9px 12px;font-size:14px;line-height:1.55}
.iaR p{margin:0 0 8px}.iaR p:last-child{margin:0}
.iaR ul{margin:4px 0 8px;padding-left:18px}.iaR li{margin:2px 0}
.iaR h4{margin:10px 0 4px;font-size:14px}
.iaCopia{position:relative;margin:6px 0 10px;border:1px solid var(--line);border-radius:10px;background:var(--panel)}
.iaCopia pre{margin:0;padding:10px 12px 34px;white-space:pre-wrap;font:14px/1.5 Inter,system-ui,sans-serif}
.iaCopia button{position:absolute;right:8px;bottom:6px;border:1px solid var(--line);background:var(--panel);border-radius:8px;padding:4px 10px;font-size:12px;font-weight:700;color:var(--acc);cursor:pointer}
.iaEsp{color:var(--mut);font-size:13px;font-style:italic}
.iaErr{color:var(--bad);font-size:13px}
.iaPie{border-top:1px solid var(--line);padding:10px 12px 12px}
.iaPie form{display:flex;gap:8px;align-items:flex-end}
.iaPie textarea{flex:1;resize:none;border:1.5px solid var(--line);background:var(--bg);color:var(--ink);border-radius:18px;padding:10px 14px;font:16px/1.4 Inter,system-ui,sans-serif;max-height:140px;min-height:44px}
.iaPie .env{border:0;background:#1E5FE0;color:#fff;border-radius:50%;width:44px;height:44px;font-size:18px;cursor:pointer;flex:none}
.iaPie .env:disabled{opacity:.45;cursor:default}
.iaNota{margin-top:6px;font-size:11.5px;color:var(--faint);line-height:1.4}
.iaApagada{background:var(--accs);border-radius:10px;padding:10px 12px;font-size:13px;color:var(--ink)}
`;
  document.head.appendChild(css);
  const pan = document.createElement('aside');
  pan.className = 'iaPan'; pan.id = 'iaPan'; pan.hidden = true; pan.setAttribute('role', 'dialog'); pan.setAttribute('aria-label', 'Pregúntale al Cerebro');
  pan.innerHTML = `<div class="iaCab"><h2>Pregúntale al Cerebro<small>Responde con el brief, la librería, las tareas y el calendario</small></h2><button class="iaX" id="iaX" aria-label="Cerrar">×</button></div>
  <div class="iaCuerpo" id="iaCuerpo"></div>
  <div class="iaPie"><form id="iaForm"><textarea id="iaIn" rows="1" placeholder="Escribe tu pregunta…" aria-label="Tu pregunta"></textarea><button class="env" id="iaEnv" aria-label="Preguntar">➤</button></form><div class="iaNota" id="iaNota"></div></div>`;
  document.body.appendChild(pan);
  // el Reper flota abajo a la derecha; dentro de una herramienta (editor, librería, brief) pasa a la barra de arriba para no tapar sus botones
  const reper = document.createElement('button');
  reper.className = 'iaReper'; reper.id = 'iaAbrir'; reper.hidden = true; reper.title = 'Pregúntale al Cerebro'; reper.setAttribute('aria-label', 'Pregúntale al Cerebro');
  document.body.appendChild(reper);
  const hola = document.createElement('div');
  hola.className = 'iaHola'; hola.id = 'iaHola'; hola.hidden = true; hola.textContent = '¿Te ayudo?';
  document.body.appendChild(hola);
  const top = $q('header.top'), nueva = $q('#nueva'), mini = document.createElement('button');
  mini.className = 'iaMini'; mini.id = 'iaAbrir2'; mini.hidden = true; mini.title = 'Pregúntale al Cerebro'; mini.setAttribute('aria-label', 'Pregúntale al Cerebro');
  if (top) top.insertBefore(mini, nueva || null);
  const conSesion = () => !!(window.cerebro && window.cerebro.datos().perfil);
  const enHerramienta = () => { const v = document.getElementById('vivas'); return !!(v && !v.hidden); };
  function ubicar() {
    const s = conSesion(), h = enHerramienta();
    reper.hidden = !s || h; mini.hidden = !s || !h;
    pan.classList.toggle('arriba', h);
    if (hola.dataset.ya !== '1' && s && !h && pan.hidden) {   // saluda una vez al día, unos segundos
      hola.dataset.ya = '1';
      let hoy = ''; try { hoy = new Date().toDateString(); if (localStorage.getItem('cerebro-ia-hola') === hoy) return; localStorage.setItem('cerebro-ia-hola', hoy); } catch {}
      hola.hidden = false; setTimeout(() => { hola.hidden = true; }, 6000);
    }
    if (!s || h) hola.hidden = true;
  }
  setInterval(ubicar, 700);

  const CHIPS = [
    ['¿Qué tengo que hacer esta semana?', true],
    ['✍️ Texto para un post, en español e inglés, de un reel sobre: ', false],
    ['¿Qué música uso para un reel?', true],
    ['¿Qué hook me recomiendas para el próximo reel?', true],
  ];
  function intro() {
    const c = $q('#iaCuerpo');
    if (IA.historial.length) return;
    c.innerHTML = `<div class="iaIntro">Pregunta lo que necesites sobre Repers: qué te toca, dónde está algo de la librería, qué dice el brief o qué se viene en el calendario. También te escribe el texto de un post en <b>español e inglés</b>.
      <div class="iaChips">${CHIPS.map((x, i) => `<button type="button" data-iachip="${i}">${escH(x[0].replace(/: $/, '…'))}</button>`).join('')}</div></div>`
      + (IA.estado && !IA.estado.activa ? '<div class="iaApagada">La IA se activa cuando se conecten los créditos de Claude. Avísale al administrador del Cerebro.</div>' : '');
  }
  function nota() {
    const e = IA.estado, n = $q('#iaNota');
    if (!e) { n.textContent = ''; return; }
    if (!e.activa) { n.textContent = 'La IA todavía no está conectada.'; return; }
    const quedan = Math.max(0, (e.topeDiarioPersona || 0) - (e.usosHoy || 0));
    n.textContent = `Te quedan ${quedan} preguntas en las próximas 24 horas. Revisa lo importante antes de usarlo.`;
  }
  function bloquear(no) { $q('#iaIn').disabled = no; $q('#iaEnv').disabled = no; }

  async function funcion(nombre, cuerpo) {
    const { data } = await window.cerebro.sb().auth.getSession();
    const r = await fetch(`${CONFIG.url}/functions/v1/${nombre}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', apikey: CONFIG.clave, Authorization: 'Bearer ' + ((data.session && data.session.access_token) || '') },
      body: JSON.stringify(cuerpo),
    });
    const j = await r.json().catch(() => ({}));
    if (!r.ok) { const e = new Error(j.error || 'Error ' + r.status); e.code = j.code || ''; throw e; }
    return j;
  }
  async function estado() { try { IA.estado = await funcion('editor-ia', { accion: 'estado' }); } catch { IA.estado = null; } nota(); bloquear(!!IA.estado && !IA.estado.activa); }

  // ── contexto: brief y librería (R2, privados), más lo que el Cerebro ya tiene cargado ──
  function textoDeHtml(html) {
    const doc = new DOMParser().parseFromString(html, 'text/html');
    doc.querySelectorAll('style,script,video,img,svg').forEach((x) => x.remove());
    const out = [], BL = 'h1,h2,h3,h4,p,li,td,th,pre,figcaption,blockquote,dt,dd,summary';
    doc.querySelectorAll(BL).forEach((el) => {
      if (el.parentElement && el.parentElement.closest(BL)) return;
      const t = (el.textContent || '').replace(/\s+/g, ' ').trim(); if (!t) return;
      const tag = el.tagName.toLowerCase();
      out.push((tag === 'h1' || tag === 'h2' ? '## ' : tag === 'h3' || tag === 'h4' ? '### ' : tag === 'li' ? '- ' : '') + t);
    });
    return out.join('\n');
  }
  async function privado() {
    if (IA.ctx) return IA.ctx;
    const rutas = ['brief/pagina.html', 'libreria/datos.json'];
    const { urls } = await funcion('academia-media', { accion: 'ver', rutas });
    const [rb, rl] = await Promise.all(urls.map((u) => fetch(u, { cache: 'no-store' }).catch(() => null)));
    let brief = '', lib = '';
    try { if (rb && rb.ok) brief = textoDeHtml(await rb.text()).slice(0, 24000); } catch {}
    try {
      if (rl && rl.ok) {
        const L = await rl.json(), SEC = L.secciones || [], SUB = L.sub || {};
        lib = SEC.map(([k, n, d]) => {
          const ps = (L.piezas || []).filter((p) => p.sec === k); if (!ps.length) return '';
          return `## ${n} (Herramientas → Librería Repers → ${n}): ${d || ''}\n` + ps.map((p) => {
            const idi = [...new Set((p.v || []).map((v) => v.l).filter(Boolean))].join('/');
            return `- ${p.t}${p.sub && SUB[p.sub] ? ' · ' + SUB[p.sub] : ''}${p.d ? ' · ' + p.d : ''}${idi ? ' · ' + idi : ''}${p.est ? ' · ' + p.est : ''}`;
          }).join('\n');
        }).filter(Boolean).join('\n').slice(0, 14000);
      }
    } catch {}
    IA.ctx = { brief, lib };
    return IA.ctx;
  }
  function contextoCerebro() {
    const { T, F, P, TOOLS, quien: q, hoy } = window.cerebro.datos();
    const nom = (k) => (P[k] && P[k].nom) || k;
    const ESTN = { hacer: 'por hacer', curso: 'en curso', listo: 'listo' };
    const tareas = (T || []).slice().sort((a, b) => String(a.due || '9').localeCompare(String(b.due || '9'))).slice(0, 90)
      .map((t) => `- ${t.t} · ${nom(t.who)} · ${ESTN[t.est] || t.est}${t.due ? ' · vence ' + t.due : ''}${t.listo ? ' · listo cuando: ' + t.listo : ''}`).join('\n');
    const fechas = (F || []).filter((f) => !f.fecha || f.fecha >= hoy).slice(0, 40)
      .map((f) => `- ${f.fecha}${f.hora ? ' ' + f.hora : ''} · ${f.t}${f.quien ? ' · ' + nom(f.quien) : ''}`).join('\n');
    const equipo = Object.keys(P || {}).map((k) => `- ${P[k].nom}: ${P[k].cargo || ''}`).join('\n');
    const herr = (TOOLS || []).map((x) => `- ${x.t}: ${x.d || ''} (para: ${(x.para || []).map(nom).join(', ')})`).join('\n');
    return { hoy, tareas, fechas, equipo, herr, yo: q && P[q] ? `${P[q].nom}${P[q].cargo ? ' (' + P[q].cargo + ')' : ''}` : '' };
  }
  async function armarPedido(pregunta) {
    const c = contextoCerebro(), p = await privado();
    const hist = IA.historial.slice(-4).map((h) => `${h.rol === 'p' ? 'Pregunta' : 'Respuesta'}: ${h.texto.slice(0, 1500)}`).join('\n');
    return `Eres el asistente del Cerebro de Repers, la página interna del equipo de Repers SpA (Chile). Repers es un juego gratis para el celular que se juega moviéndose frente a la cámara: la cámara lee el cuerpo y tu Reper (avatar) hace lo mismo. Es para niños de 8 a 14 años y sus familias.

Cómo responder:
- En español neutro (tú, sin voseo), breve y claro: primero la respuesta en 1 a 3 frases; si ayuda, una lista corta.
- Usa SOLO la información de abajo. Si algo no está, dilo en una frase y sugiere preguntarle al administrador del Cerebro. No inventes datos, fechas ni archivos.
- Cuando nombres algo del Cerebro, di dónde está (ejemplo: Herramientas → Librería Repers → Bases sin texto).
- Si piden el texto de un post (caption), un texto para redes o algo en inglés: entrega SIEMPRE dos versiones, primero «**Español**» y luego «**Inglés**», cada una dentro de su propio bloque de código (\`\`\` al inicio y al final) para copiarla; con la voz de la marca del brief, 1 a 3 frases, emojis con moderación y 3 a 6 hashtags al final.
- Nunca pidas ni muestres datos personales de jugadores o niños.

Hoy es ${c.hoy}. Quien pregunta: ${c.yo || 'alguien del equipo'}.

<equipo>
${c.equipo}
</equipo>
<tareas>
${c.tareas || '(sin tareas)'}
</tareas>
<calendario>
${c.fechas || '(sin fechas próximas)'}
</calendario>
<herramientas>
${c.herr}
</herramientas>
<libreria>
${p.lib || '(no se pudo leer la librería)'}
</libreria>
<brief>
${p.brief || '(no se pudo leer el brief)'}
</brief>
${hist ? '\n<conversacion_anterior>\n' + hist + '\n</conversacion_anterior>\n' : ''}
Pregunta: ${pregunta}`.slice(0, 59000);
  }

  // ── respuesta en formato simple (negritas, listas, títulos y bloques para copiar) ──
  function formato(t) {
    const partes = String(t || '').split(/```[a-zA-Z]*\n?/);
    return partes.map((x, i) => {
      if (i % 2 === 1) return `<div class="iaCopia"><pre>${escH(x.trim())}</pre><button type="button" data-iacopiar>Copiar</button></div>`;
      let html = '', lista = false;
      for (const l0 of escH(x).split('\n')) {
        const l = l0.trim(), li = /^[-•*]\s+/.test(l), h = /^#{1,4}\s+/.test(l);
        if (li && !lista) { html += '<ul>'; lista = true; }
        if (!li && lista) { html += '</ul>'; lista = false; }
        const fmt = (s) => s.replace(/\*\*(.+?)\*\*/g, '<b>$1</b>');
        if (!l) continue;
        if (li) html += `<li>${fmt(l.replace(/^[-•*]\s+/, ''))}</li>`;
        else if (h) html += `<h4>${fmt(l.replace(/^#{1,4}\s+/, ''))}</h4>`;
        else html += `<p>${fmt(l)}</p>`;
      }
      return html + (lista ? '</ul>' : '');
    }).join('');
  }
  function agregar(rol, texto, extra) {
    const c = $q('#iaCuerpo');
    if (!IA.historial.length && rol === 'p') c.innerHTML = '';
    const d = document.createElement('div');
    d.className = rol === 'p' ? 'iaP' : 'iaR';
    if (rol === 'p') d.textContent = texto; else d.innerHTML = extra || formato(texto);
    c.appendChild(d); c.scrollTop = c.scrollHeight;
    return d;
  }
  async function preguntar(texto) {
    const q = String(texto || '').trim(); if (!q || IA.ocupado) return;
    if (IA.estado && !IA.estado.activa) { nota(); return; }
    IA.ocupado = true; bloquear(true);
    agregar('p', q); IA.historial.push({ rol: 'p', texto: q });
    const esp = agregar('r', '', '<span class="iaEsp">Pensando…</span>');
    try {
      const r = await funcion('editor-ia', { prompt: await armarPedido(q) });
      esp.innerHTML = formato(r.text) + (r.truncated ? '<p class="iaEsp">La respuesta quedó cortada: pide que la resuma.</p>' : '');
      IA.historial.push({ rol: 'r', texto: r.text || '' });
      if (IA.estado) IA.estado.usosHoy = (IA.estado.usosHoy || 0) + 1;
    } catch (e) {
      esp.innerHTML = `<span class="iaErr">${escH(e.message || 'No se pudo preguntar.')}</span>`;
      IA.historial.pop();
    } finally { IA.ocupado = false; bloquear(!!IA.estado && !IA.estado.activa); nota(); $q('#iaCuerpo').scrollTop = 1e9; }
  }

  // ── abrir, cerrar, chips, copiar ──
  function abrir() { hola.hidden = true; ubicar(); pan.hidden = false; intro(); estado().then(intro); privado().catch(() => {}); setTimeout(() => $q('#iaIn').focus(), 50); }
  function cerrar() { pan.hidden = true; const b = enHerramienta() ? mini : reper; if (b && !b.hidden) b.focus(); }
  document.addEventListener('click', (e) => {
    const b = e.target.closest('button'); if (!b) return;
    if (b.id === 'iaAbrir' || b.id === 'iaAbrir2') { if (pan.hidden) abrir(); else cerrar(); return; }
    if (b.id === 'iaX') { cerrar(); return; }
    if (b.dataset.iachip !== undefined) { const [t, directo] = CHIPS[+b.dataset.iachip]; if (directo) preguntar(t); else { const i = $q('#iaIn'); i.value = t; i.focus(); i.setSelectionRange(t.length, t.length); } return; }
    if (b.hasAttribute('data-iacopiar')) { const t = b.parentElement.querySelector('pre').textContent; navigator.clipboard.writeText(t).then(() => { b.textContent = 'Copiado'; setTimeout(() => { b.textContent = 'Copiar'; }, 1600); }, () => { b.textContent = 'Selecciónalo'; }); }
  });
  $q('#iaForm').addEventListener('submit', (e) => { e.preventDefault(); const i = $q('#iaIn'), t = i.value; i.value = ''; i.style.height = ''; preguntar(t); });
  $q('#iaIn').addEventListener('keydown', (e) => { if (e.key === 'Enter' && !e.shiftKey && !e.isComposing) { e.preventDefault(); $q('#iaForm').requestSubmit(); } });
  $q('#iaIn').addEventListener('input', (e) => { const t = e.target; t.style.height = 'auto'; t.style.height = Math.min(140, t.scrollHeight) + 'px'; });
  document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && !pan.hidden) cerrar(); });
  hola.addEventListener('click', abrir);
  window.preguntaCerebro = { abrir, cerrar };
})();
