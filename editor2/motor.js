// Motor del editor de reels Repers: arma el MP4 en el navegador (WebCodecs + mp4box + Mediabunny).
// Audio siempre en AAC: el codificador del navegador si lo tiene; si no, el de FFmpeg en WebAssembly (@mediabunny/aac-encoder).
// Mismo resultado que el editor del Mac (editor-reels/repers/armar.py): 1080x1920 · 30 fps · cortes secos ·
// tarjeta de texto arriba (y = 300, o sobre la tapa) · golpe de la música en el primer corte a la acción · -14 LUFS.
export const W = 1080, H = 1920, FPS = 30;
const GRUPO = { hook: 0, intro: 0, ejecucion: 1, montaje: 1, feature: 2, cierre: 2 };
const espera = ms => new Promise(r => setTimeout(r, ms));

// ---------- lectura exacta de cuadros ----------
const cacheClips = new Map();
async function cargarClip(url) {
  if (cacheClips.has(url)) return cacheClips.get(url);
  const p = (async () => {
    const r = await fetch(url); if (!r.ok) throw new Error('No se pudo cargar ' + url);
    const buf = await r.arrayBuffer();
    const f = globalThis.MP4Box.createFile(); let track = null; const samples = [];
    await new Promise((ok, mal) => {
      f.onError = e => mal(new Error('Video ilegible: ' + e));
      f.onReady = info => { track = info.videoTracks[0]; if (!track) return mal(new Error('El archivo no tiene video')); f.setExtractionOptions(track.id, null, { nbSamples: Infinity }); f.start(); };
      f.onSamples = (id, u, ss) => { for (const x of ss) samples.push({ cts: x.cts, dur: x.duration, sync: x.is_sync, data: x.data }); };
      buf.fileStart = 0; f.appendBuffer(buf); f.flush(); setTimeout(ok, 0);
    });
    const trak = f.getTrackById(track.id); let description;
    const el = trak.edts && trak.edts.elst && trak.edts.elst.entries && trak.edts.elst.entries.find(e => e.media_time >= 0);
    if (el && el.media_time) for (const x of samples) x.cts -= el.media_time;   // sin esto todo queda 2 cuadros atrasado
    for (const e of trak.mdia.minf.stbl.stsd.entries) { const b = e.avcC || e.hvcC; if (b) { const st = new globalThis.DataStream(undefined, 0, globalThis.DataStream.BIG_ENDIAN); b.write(st); description = new Uint8Array(st.buffer, 8); break; } }
    return { ts: track.timescale, samples, config: { codec: track.codec, codedWidth: track.video.width, codedHeight: track.video.height, description } };
  })();
  cacheClips.set(url, p);
  try { return await p; } catch (e) { cacheClips.delete(url); throw e; }
}

const cacheImg = new Map();
function cargarImagen(url) {
  if (!cacheImg.has(url)) cacheImg.set(url, (async () => { const i = new Image(); i.src = url; await i.decode(); return i; })());
  return cacheImg.get(url);
}

// Llama a dibujar(fuente, i) una vez por cada cuadro de salida i = 0..n-1 (fuente: VideoFrame, o null = repetir el anterior)
async function tramo(clip, desde, n, dibujar) {
  const ts = clip.ts, S = clip.samples, obj = i => desde + (i + 0.5) / FPS;
  const t0 = obj(0) * ts, tFin = obj(n - 1) * ts;
  let s0 = 0; for (let i = 0; i < S.length; i++) if (S[i].sync && S[i].cts <= t0) s0 = i;
  let s1 = S.length; for (let i = s0; i < S.length; i++) if (S[i].cts > tFin + ts * 0.25) { s1 = Math.min(S.length, i + 16); break; }
  let sig = 0, err = null; const cola = [];
  const dec = new VideoDecoder({ output: fr => cola.push(fr), error: e => { err = e; } });
  dec.configure(clip.config);
  const procesar = async () => {
    while (cola.length) {
      const fr = cola.shift(), a = fr.timestamp / 1e6, b = a + (fr.duration || 1e6 / FPS) / 1e6;
      while (sig < n && obj(sig) < b) { await dibujar(fr, sig); sig++; }
      fr.close();
    }
  };
  try {
    for (let i = s0; i < s1 && sig < n; i++) {
      if (err) throw err;
      const x = S[i];
      dec.decode(new EncodedVideoChunk({ type: x.sync ? 'key' : 'delta', timestamp: Math.round(x.cts * 1e6 / ts), duration: Math.round(x.dur * 1e6 / ts), data: x.data }));
      while (dec.decodeQueueSize > 6) await espera(1);
      await procesar();
    }
    await dec.flush(); await procesar();
  } finally { if (dec.state !== 'closed') dec.close(); while (cola.length) cola.shift().close(); }
  if (err) throw err;
  while (sig < n) { await dibujar(null, sig); sig++; }
}

// ---------- tarjeta de texto (igual que tarjeta() de armar.py) ----------
function separarEmoji(texto) {
  let limpio = '', cps = [];
  for (const ch of String(texto || '')) {
    const c = ch.codePointAt(0);
    if ((c >= 0x2190 && !/[\p{L}\p{N}]/u.test(ch)) || c === 0x200d || c === 0xfe0f) cps.push(c.toString(16));
    else limpio += ch;
  }
  return { limpio: limpio.trim(), cps };
}
export function emojiDe(texto, codigo, emojis) {
  const { cps } = separarEmoji(texto), cand = [];
  if (codigo) cand.push(codigo);
  if (cps.length) cand.push(cps.join('-'), cps.filter(c => c !== 'fe0f').join('-'), cps[0], cps.find(c => c !== '200d' && c !== 'fe0f') || '');
  return cand.map(c => emojis[c]).find(Boolean) || null;
}
export async function tarjeta(texto, codigo, emojis, tam = 62) {
  const { limpio } = separarEmoji(texto), emUrl = emojiDe(texto, codigo, emojis);
  const fuente = `700 ${tam}px Poppins`;
  const m = new OffscreenCanvas(10, 10).getContext('2d'); m.font = fuente;
  const palabras = limpio.toUpperCase().split(/\s+/).filter(Boolean), lineas = []; let cur = '';
  for (const p of palabras) { const prueba = (cur + ' ' + p).trim(); if (m.measureText(prueba).width > 860 && cur) { lineas.push(cur); cur = p; } else cur = prueba; }
  lineas.push(cur);
  const ems = Math.floor(tam * 1.05), altoL = Math.floor(tam * 1.25), pad = 20;
  const anchos = lineas.map(l => m.measureText(l).width);
  if (emUrl) anchos[anchos.length - 1] += ems + 12;
  const cw = Math.floor(Math.max(...anchos)) + pad * 2, ch = altoL * lineas.length + pad * 2;
  const c = new OffscreenCanvas(cw, ch), g = c.getContext('2d');
  g.fillStyle = 'rgba(0,0,0,' + (235 / 255) + ')'; g.fillRect(0, 0, cw, ch);
  g.font = fuente; g.fillStyle = '#fff'; g.textBaseline = 'alphabetic';
  const asc = m.measureText('HÁg').fontBoundingBoxAscent;
  const img = emUrl ? await cargarImagen(emUrl) : null;
  lineas.forEach((l, i) => {
    const x = (cw - anchos[i]) / 2, y = pad + i * altoL;
    g.fillText(l, x, y + asc);
    if (i === lineas.length - 1 && img) g.drawImage(img, Math.floor(x + m.measureText(l).width + 12), Math.floor(y + (altoL - ems) / 2), ems, ems);
  });
  return c;
}

// ---------- audio: golpe en el corte, fundido final y -14 LUFS ----------
async function lufs(buf) {
  const ctx = new OfflineAudioContext(buf.numberOfChannels, buf.length, buf.sampleRate);
  const s = ctx.createBufferSource(); s.buffer = buf;   // ponderación K de la norma BS.1770 (48 kHz)
  const sh = ctx.createIIRFilter([1.53512485958697, -2.69169618940638, 1.19839281085285], [1.0, -1.69065929318241, 0.73248077421585]);
  const hp = ctx.createIIRFilter([1.0, -2.0, 1.0], [1.0, -1.99004745483398, 0.99007225036621]);
  s.connect(sh).connect(hp).connect(ctx.destination); s.start();
  const k = await ctx.startRendering(), sr = k.sampleRate, blq = Math.round(0.4 * sr), paso = Math.round(0.1 * sr), z = [];
  for (let i = 0; i + blq <= k.length; i += paso) {
    let s2 = 0;
    for (let c = 0; c < k.numberOfChannels; c++) { const d = k.getChannelData(c); let a = 0; for (let j = i; j < i + blq; j++) a += d[j] * d[j]; s2 += a / blq; }
    z.push(s2);
  }
  const L = x => -0.691 + 10 * Math.log10(x);
  const abs = z.filter(x => L(x) > -70); if (!abs.length) return -70;
  const rel = L(abs.reduce((a, b) => a + b, 0) / abs.length) - 10, fin = abs.filter(x => L(x) > rel);
  return L(fin.reduce((a, b) => a + b, 0) / fin.length);
}
async function mezclar(musica, desfase, total, sr = 48000) {
  const ab = await (await fetch(musica.url)).arrayBuffer();
  const ctx = new OfflineAudioContext(2, Math.ceil(total * sr), sr);
  const buf = await ctx.decodeAudioData(ab);
  const s = ctx.createBufferSource(); s.buffer = buf; s.loop = !!musica.loop;
  const g = ctx.createGain();
  g.gain.setValueAtTime(1, 0); g.gain.setValueAtTime(1, Math.max(0, total - 0.6)); g.gain.linearRampToValueAtTime(0, total);
  s.connect(g).connect(ctx.destination);
  if (desfase >= 0) s.start(0, s.loop ? desfase % buf.duration : desfase); else s.start(-desfase, 0);
  const out = await ctx.startRendering();
  const l = await lufs(out);
  let gan = Math.pow(10, (-14 - l) / 20), pico = 0;
  for (let c = 0; c < 2; c++) { const d = out.getChannelData(c); for (let i = 0; i < d.length; i++) pico = Math.max(pico, Math.abs(d[i])); }
  const techo = Math.pow(10, -1.5 / 20); if (pico * gan > techo) gan = techo / pico;
  for (let c = 0; c < 2; c++) { const d = out.getChannelData(c); for (let i = 0; i < d.length; i++) d[i] *= gan; }
  return out;
}

// ---------- qué puede este navegador ----------
export async function soporte() {
  const r = { webcodecs: typeof VideoEncoder !== 'undefined' && typeof VideoDecoder !== 'undefined' };
  r.wasm = typeof WebAssembly !== 'undefined' && typeof Worker !== 'undefined';
  if (!r.webcodecs) return { ...r, h264: false, aac: false, opus: false };
  const v = async c => { try { return (await VideoEncoder.isConfigSupported({ codec: c, width: W, height: H, bitrate: 8e6, framerate: FPS })).supported; } catch { return false; } };
  const a = async c => { try { return typeof AudioEncoder !== 'undefined' && (await AudioEncoder.isConfigSupported({ codec: c, sampleRate: 48000, numberOfChannels: 2, bitrate: 192000 })).supported; } catch { return false; } };
  r.h264 = await v('avc1.640028'); r.aac = await a('mp4a.40.2'); r.opus = await a('opus');
  return r;
}

// ---------- AAC en cualquier navegador ----------
// Si el navegador no trae codificador AAC, se carga el de FFmpeg en WebAssembly (una sola vez) y se prueba con
// un cuarto de segundo de silencio antes de armar, para no perder el video si fallara.
const AUDIO = { numberOfChannels: 2, sampleRate: 48000, bitrate: 192000 };
let aacListo = null;
function cargarScript(src) {
  return new Promise((ok, mal) => { const s = document.createElement('script'); s.src = src; s.onload = ok; s.onerror = () => mal(new Error('No se pudo cargar ' + src)); document.head.appendChild(s); });
}
export function prepararAac() {
  if (!aacListo) aacListo = (async () => {
    const MB = globalThis.Mediabunny;
    if (await MB.canEncodeAudio('aac', AUDIO)) return 'nativo';
    if (typeof WebAssembly === 'undefined' || typeof Worker === 'undefined') throw new Error('sin wasm');
    const base = new URL('../editor/lib/', document.baseURI);
    globalThis[Symbol.for('@mediabunny/aac-encoder:workerUrl')] = new URL('mediabunny-aac-encoder.worker.js', base).href;
    if (!globalThis.MediabunnyAacEncoder) await cargarScript(new URL('mediabunny-aac-encoder.js', base).href);
    globalThis.MediabunnyAacEncoder.registerAacEncoder();
    const prueba = new MB.Output({ format: new MB.Mp4OutputFormat({ fastStart: 'in-memory' }), target: new MB.BufferTarget() });
    const fuente = new MB.AudioBufferSource({ codec: 'aac', bitrate: AUDIO.bitrate });
    prueba.addAudioTrack(fuente); await prueba.start();
    await fuente.add(new AudioBuffer({ length: 12000, numberOfChannels: 2, sampleRate: 48000 })); fuente.close();
    await prueba.finalize();
    if (!prueba.target.buffer || prueba.target.buffer.byteLength < 200) throw new Error('prueba vacía');
    return 'wasm';
  })().catch(e => { aacListo = null; throw e; });
  return aacListo;
}

// ---------- armado ----------
// tomas: [{src:{url}|{partes:[{url,ini,fin}]}|{img}, desde, hasta, rol, tapa, tapaDir: 'abajo'|'arriba', tapaColor: '#rrggbb'|''}] · textos: [[texto, emoji], ×3]
// musica: {url, drop, loop} | null · outro: {url} | null · formato: 'estandar' | 'amigos'
export async function armarReel({ tomas, textos = [], capas = null, musica = null, outro = null, formato = 'estandar', emojis = {}, permitirOpus = false, onProgreso = () => {} }) {
  const t0 = performance.now(), sop = await soporte();
  if (!sop.webcodecs || !sop.h264) throw new Error('Este navegador no puede crear video. Usa Chrome o Safari actualizado en un computador.');
  let audioCodec = null, aacModo = null;
  if (musica) {
    try { aacModo = await prepararAac(); audioCodec = 'aac'; }
    catch { if (permitirOpus && sop.opus) audioCodec = 'opus'; else { const e = new Error('Este navegador no pudo crear el audio en AAC, que es el que aceptan Instagram y TikTok.'); e.codigo = 'sin_aac'; throw e; } }
  }
  const segs = []; let n0 = 0;
  for (const tm of tomas) { const n = Math.max(1, Math.round((tm.hasta - tm.desde) * FPS)); segs.push({ ...tm, n, ini: n0 }); n0 += n; }
  const totalP = n0, totalPS = totalP / FPS;
  // qué texto va en cada toma (1 hook/intro · 2 ejecución/montaje · 3 feature/cierre; nunca vuelve atrás)
  let idx;
  if (formato === 'amigos') {
    const mont = segs.filter(s => s.rol === 'montaje'), mitad = mont.length ? mont[Math.floor(mont.length / 2)].ini : totalP / 2;
    idx = segs.map(s => (s.rol === 'intro' || s.rol === 'hook') ? 0 : (s.ini < mitad ? 1 : 2));
  } else { let max = 0; idx = segs.map(s => (max = Math.max(max, GRUPO[s.rol] ?? Math.min(2, Math.floor(3 * (s.ini / FPS) / Math.max(totalPS, 0.1)))))); }
  segs.forEach((s, i) => { let k = idx[i]; while (k > 0 && (k >= textos.length || !String((textos[k] || [])[0] || '').trim())) k--; s.texto = (k < textos.length && String((textos[k] || [])[0] || '').trim()) ? k : -1; });
  const tarjetas = {};
  for (const s of segs) if (s.texto >= 0 && !tarjetas[s.texto]) tarjetas[s.texto] = await tarjeta(textos[s.texto][0], textos[s.texto][1] || '', emojis);
  // editor nuevo: cada texto con su tramo (segundos) y su lugar (x = centro, y = borde de arriba, de 0 a 1); sin lugar, va donde siempre
  const CAPAS = Array.isArray(capas) ? capas.filter(c => c && c.fin > c.ini && String((textos[c.k] || [])[0] || '').trim()) : null;
  if (CAPAS) for (const c of CAPAS) if (!tarjetas[c.k]) tarjetas[c.k] = await tarjeta(textos[c.k][0], textos[c.k][1] || '', emojis);
  // salida
  let out = null; if (outro) { try { out = await cargarClip(outro.url); } catch { out = null; } }
  const nOutro = out ? Math.round((out.samples.reduce((a, x) => Math.max(a, x.cts + x.dur), 0) / out.ts) * FPS) : 0;
  const totalN = totalP + nOutro, total = totalN / FPS;
  // contenedor MP4 (Mediabunny): pista de video con los paquetes H.264 de WebCodecs + pista de audio AAC
  const MB = globalThis.Mediabunny;
  const salidaMp4 = new MB.Output({ format: new MB.Mp4OutputFormat({ fastStart: 'in-memory' }), target: new MB.BufferTarget() });
  const vsrc = new MB.EncodedVideoPacketSource('avc');
  salidaMp4.addVideoTrack(vsrc, { frameRate: FPS });
  const asrc = audioCodec ? new MB.AudioBufferSource({ codec: audioCodec, bitrate: AUDIO.bitrate }) : null;
  if (asrc) salidaMp4.addAudioTrack(asrc);
  await salidaMp4.start();
  // el audio se mezcla y codifica en paralelo con el video (no depende de los cuadros: solo de los tiempos)
  const pAudio = !asrc ? Promise.resolve() : (async () => {
    const tAccion = (segs.find(s => s.rol === 'ejecucion' || s.rol === 'montaje') || segs[1] || segs[0]).ini / FPS;
    const audio = await mezclar(musica, (musica.drop || 0) - tAccion, total);
    await asrc.add(audio); asrc.close();
  })();
  pAudio.catch(() => {});
  let errV = null, colaV = Promise.resolve(), venc = null;
  try {
  venc = new VideoEncoder({ output: (c, m) => { const pk = MB.EncodedPacket.fromEncodedChunk(c); colaV = colaV.then(() => vsrc.add(pk, m)).catch(e => { errV = errV || e; }); }, error: e => { errV = e; } });
  venc.configure({ codec: 'avc1.640028', width: W, height: H, bitrate: 8_000_000, framerate: FPS, latencyMode: 'quality', avc: { format: 'avc' } });
  const lienzo = new OffscreenCanvas(W, H), g = lienzo.getContext('2d', { alpha: false });
  const blur = typeof g.filter === 'string';
  let n = 0;
  const pintar = (fuente, s) => {
    if (fuente) {
      const vw = fuente.displayWidth || fuente.naturalWidth || fuente.width, vh = fuente.displayHeight || fuente.naturalHeight || fuente.height;
      const esc = Math.max(W / vw, H / vh), dw = vw * esc, dh = vh * esc;
      g.drawImage(fuente, (W - dw) / 2, (H - dh) / 2, dw, dh);
      if (s && s.tapa) {   // tapa: desde ese % del alto hacia abajo (o hacia arriba), desenfocada, con un color opcional y borde degradado
        const y0 = Math.round(H * s.tapa), a = 110, arriba = s.tapaDir === 'arriba';
        const r0 = arriba ? 0 : y0 - a / 2, r1 = arriba ? y0 + a / 2 : H;
        g.save();
        if (blur) { g.filter = 'blur(28px) brightness(0.9)'; g.beginPath(); g.rect(0, r0, W, r1 - r0); g.clip(); g.drawImage(fuente, (W - dw) / 2, (H - dh) / 2, dw, dh); g.filter = 'none'; }
        else { g.fillStyle = 'rgba(0,0,0,.85)'; g.fillRect(0, arriba ? 0 : y0, W, arriba ? y0 : H - y0); }
        g.restore();
        if (/^#[0-9a-f]{6}$/i.test(s.tapaColor || '')) {
          const n = parseInt(s.tapaColor.slice(1), 16), rgb = `${n >> 16 & 255},${n >> 8 & 255},${n & 255}`;
          const gt = arriba ? g.createLinearGradient(0, y0 + a / 2, 0, y0) : g.createLinearGradient(0, y0 - a / 2, 0, y0);
          gt.addColorStop(0, `rgba(${rgb},0)`); gt.addColorStop(1, `rgba(${rgb},.38)`);
          g.fillStyle = gt; g.fillRect(0, arriba ? y0 : y0 - a / 2, W, a / 2);
          g.fillStyle = `rgba(${rgb},.38)`; g.fillRect(0, arriba ? 0 : y0, W, arriba ? y0 : H - y0);
        }
        const gr = arriba ? g.createLinearGradient(0, y0 + a, 0, y0) : g.createLinearGradient(0, y0 - a, 0, y0);
        gr.addColorStop(0, 'rgba(0,0,0,0)'); gr.addColorStop(1, 'rgba(0,0,0,.15)'); g.fillStyle = gr; g.fillRect(0, arriba ? y0 : y0 - a, W, a);
      }
    }
    if (s && CAPAS) {
      const ts = n / FPS;
      for (const c of CAPAS) {
        if (ts + 1e-6 < c.ini || ts >= c.fin - 1e-6) continue;
        const t = tarjetas[c.k]; if (!t) continue;
        let x = Math.floor((W - t.width) / 2), y;
        if (c.x != null && c.y != null) { x = Math.round(c.x * W - t.width / 2); y = Math.round(c.y * H); }
        else y = !s.tapa ? 300 : s.tapaDir === 'arriba' ? Math.max(Math.round(H * 0.14), Math.round((H * s.tapa - t.height) / 2)) : Math.round(H * s.tapa + (H * (1 - s.tapa) - t.height) / 2);
        g.drawImage(t, Math.max(0, Math.min(W - t.width, x)), Math.max(0, Math.min(H - t.height, y)));
      }
    } else if (s && s.texto >= 0) {
      const t = tarjetas[s.texto];
      const y = !s.tapa ? 300 : s.tapaDir === 'arriba' ? Math.max(Math.round(H * 0.14), Math.round((H * s.tapa - t.height) / 2)) : Math.round(H * s.tapa + (H * (1 - s.tapa) - t.height) / 2);
      g.drawImage(t, Math.floor((W - t.width) / 2), y);
    }
  };
  const emitir = async () => {
    if (errV) throw errV;
    const vf = new VideoFrame(lienzo, { timestamp: Math.round(n * 1e6 / FPS), duration: Math.round(1e6 / FPS) });
    venc.encode(vf, { keyFrame: n % (FPS * 2) === 0 }); vf.close(); n++;
    while (venc.encodeQueueSize > 8) await espera(2);
    if (n % 15 === 0) onProgreso({ fase: 'video', hecho: n, total: totalN });
  };
  for (const s of segs) {
    if (s.src.img) {
      const im = await cargarImagen(s.src.img);
      for (let i = 0; i < s.n; i++) { pintar(im, s); await emitir(); }
      continue;
    }
    let url = s.src.url, desde = s.desde;
    if (s.src.partes) { const p = s.src.partes.filter(x => x.ini <= s.desde + 1e-6).pop() || s.src.partes[0]; url = p.url; desde = s.desde - p.ini; }
    const clip = await cargarClip(url);
    await tramo(clip, desde, s.n, async fr => { if (fr) pintar(fr, s); await emitir(); });   // sin cuadro nuevo: se repite el anterior
  }
  if (out) await tramo(out, 0, nOutro, async fr => { if (fr) pintar(fr, null); await emitir(); });
  await venc.flush(); venc.close();
  await colaV; if (errV) throw errV;
  vsrc.close();
  if (asrc) onProgreso({ fase: 'audio' });
  await pAudio;
  await salidaMp4.finalize();
  return { blob: new Blob([salidaMp4.target.buffer], { type: 'video/mp4' }), segundos: (performance.now() - t0) / 1000, duracion: total, audio: audioCodec, aacModo, soporte: sop };
  } catch (e) {
    try { if (venc && venc.state !== 'closed') venc.close(); } catch {}
    salidaMp4.cancel().catch(() => {});
    throw e;
  }
}
