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
.iaBtn{display:inline-flex;align-items:center;gap:7px;border:1px solid var(--line);background:var(--panel);border-radius:10px;padding:8px 13px;min-height:40px;font-weight:600;color:var(--ink);cursor:pointer}
.iaBtn b{font-size:15px;line-height:1}
@media(max-width:860px){.iaBtn .tx{display:none}}
.iaPan{position:fixed;top:0;right:0;bottom:0;width:min(460px,100vw);z-index:40;background:var(--panel);border-left:1px solid var(--line);box-shadow:-18px 0 50px rgba(0,0,0,.18);display:flex;flex-direction:column}
.iaPan[hidden]{display:none}
.iaCab{display:flex;align-items:center;gap:10px;padding:14px 16px;border-bottom:1px solid var(--line)}
.iaCab h2{margin:0;font-size:17px;flex:1}
.iaCab small{display:block;font-weight:400;color:var(--mut);font-size:12px;margin-top:2px}
.iaX{border:0;background:none;font-size:20px;line-height:1;padding:6px 8px;border-radius:8px;color:var(--mut);cursor:pointer}
.iaX:hover{background:var(--hov)}
.iaCuerpo{flex:1;overflow:auto;padding:14px 16px;display:flex;flex-direction:column;gap:12px}
.iaIntro{color:var(--mut);font-size:14px;line-height:1.5}
.iaChips{display:flex;flex-wrap:wrap;gap:6px;margin-top:10px}
.iaChips button{border:1px solid var(--line);background:var(--bg);border-radius:999px;padding:7px 12px;font-size:13px;color:var(--ink);cursor:pointer;text-align:left}
.iaChips button:hover{border-color:var(--acc)}
.iaP{align-self:flex-end;max-width:85%;background:var(--acc);color:#fff;border-radius:14px 14px 4px 14px;padding:9px 12px;font-size:14px;line-height:1.45;white-space:pre-wrap}
.iaR{align-self:flex-start;max-width:100%;background:var(--bg);border:1px solid var(--line);border-radius:14px 14px 14px 4px;padding:10px 13px;font-size:14px;line-height:1.55}
.iaR p{margin:0 0 8px}.iaR p:last-child{margin:0}
.iaR ul{margin:4px 0 8px;padding-left:18px}.iaR li{margin:2px 0}
.iaR h4{margin:10px 0 4px;font-size:14px}
.iaCopia{position:relative;margin:6px 0 10px;border:1px solid var(--line);border-radius:10px;background:var(--panel)}
.iaCopia pre{margin:0;padding:10px 12px 34px;white-space:pre-wrap;font:14px/1.5 Inter,system-ui,sans-serif}
.iaCopia button{position:absolute;right:8px;bottom:6px;border:1px solid var(--line);background:var(--panel);border-radius:8px;padding:4px 10px;font-size:12px;font-weight:600;color:var(--acc);cursor:pointer}
.iaEsp{color:var(--mut);font-size:13px;font-style:italic}
.iaErr{color:var(--bad);font-size:13px}
.iaPie{border-top:1px solid var(--line);padding:10px 12px 12px}
.iaPie form{display:flex;gap:8px;align-items:flex-end}
.iaPie textarea{flex:1;resize:none;border:1px solid var(--line);background:var(--bg);color:var(--ink);border-radius:12px;padding:10px 12px;font:16px/1.4 Inter,system-ui,sans-serif;max-height:140px;min-height:44px}
.iaPie .env{border:0;background:var(--acc);color:#fff;border-radius:12px;min-width:46px;min-height:44px;font-size:18px;cursor:pointer}
.iaPie .env:disabled{opacity:.45;cursor:default}
.iaNota{margin-top:6px;font-size:11.5px;color:var(--faint);line-height:1.4}
.iaApagada{background:var(--accs);border-radius:10px;padding:10px 12px;font-size:13px;color:var(--ink)}
`;
  document.head.appendChild(css);
  const pan = document.createElement('aside');
  pan.className = 'iaPan'; pan.id = 'iaPan'; pan.hidden = true; pan.setAttribute('role', 'dialog'); pan.setAttribute('aria-label', 'Pregúntale al Cerebro');
  pan.innerHTML = `<div class="iaCab"><h2>✨ Pregúntale al Cerebro<small>Responde con el brief, la librería, las tareas y el calendario</small></h2><button class="iaX" id="iaX" aria-label="Cerrar">✕</button></div>
  <div class="iaCuerpo" id="iaCuerpo"></div>
  <div class="iaPie"><form id="iaForm"><textarea id="iaIn" rows="1" placeholder="Escribe tu pregunta…" aria-label="Tu pregunta"></textarea><button class="env" id="iaEnv" aria-label="Preguntar">➤</button></form><div class="iaNota" id="iaNota"></div></div>`;
  document.body.appendChild(pan);
  const top = $q('header.top'), nueva = $q('#nueva');
  if (top) { const b = document.createElement('button'); b.className = 'iaBtn'; b.id = 'iaAbrir'; b.innerHTML = '<b>✨</b><span class="tx">Pregúntale</span>'; b.title = 'Pregúntale al Cerebro'; b.hidden = true; top.insertBefore(b, nueva || null);
    setInterval(() => { b.hidden = !(window.cerebro && window.cerebro.datos().perfil); }, 1000); }   // solo con sesión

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
  function abrir() { pan.hidden = false; intro(); estado().then(intro); privado().catch(() => {}); setTimeout(() => $q('#iaIn').focus(), 50); }
  function cerrar() { pan.hidden = true; }
  document.addEventListener('click', (e) => {
    const b = e.target.closest('button'); if (!b) return;
    if (b.id === 'iaAbrir') { if (pan.hidden) abrir(); else cerrar(); return; }
    if (b.id === 'iaX') { cerrar(); return; }
    if (b.dataset.iachip !== undefined) { const [t, directo] = CHIPS[+b.dataset.iachip]; if (directo) preguntar(t); else { const i = $q('#iaIn'); i.value = t; i.focus(); i.setSelectionRange(t.length, t.length); } return; }
    if (b.hasAttribute('data-iacopiar')) { const t = b.parentElement.querySelector('pre').textContent; navigator.clipboard.writeText(t).then(() => { b.textContent = 'Copiado'; setTimeout(() => { b.textContent = 'Copiar'; }, 1600); }, () => { b.textContent = 'Selecciónalo'; }); }
  });
  $q('#iaForm').addEventListener('submit', (e) => { e.preventDefault(); const i = $q('#iaIn'), t = i.value; i.value = ''; i.style.height = ''; preguntar(t); });
  $q('#iaIn').addEventListener('keydown', (e) => { if (e.key === 'Enter' && !e.shiftKey && !e.isComposing) { e.preventDefault(); $q('#iaForm').requestSubmit(); } });
  $q('#iaIn').addEventListener('input', (e) => { const t = e.target; t.style.height = 'auto'; t.style.height = Math.min(140, t.scrollHeight) + 'px'; });
  document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && !pan.hidden) cerrar(); });
  window.preguntaCerebro = { abrir, cerrar };
})();
