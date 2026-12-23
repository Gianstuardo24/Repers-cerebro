// Guiones de anuncios: herramienta del Cerebro. Aquí no hay nada del contenido: todo llega con la sesión.
// Tablas: guiones_videos (escenas y opciones) y guiones_versiones (lo que se elige; «oficial» y una por integrante).
(() => {
'use strict';
let V=[],VERS=[],PERF=[],NOTAS=[],IDEAS=[],who='oficial',yo=null,admin=false,pend={},GUARD={},tGuarda=null,enVuelo=0,seguro=null,porPintar=false;
const C=window.CONFIG||{},sb=window.supabase.createClient(C.url,C.clave);
const puede=()=>who==='oficial'?admin:who===yo;
const nombre=id=>PERF.find(p=>p.id===id)?.nombre||'alguien del equipo';
const $=i=>document.getElementById(i),esc=s=>String(s).replace(/[&<>"']/g,c=>'&#'+c.charCodeAt(0)+';');
// t ventana, z opciones abiertas, e textos editados, w edición abierta, p frase elegida, x escenas quitadas, m frase escrita, o orden, c frases creadas, d borrador
let S={v:'toma',p:{},x:{},m:{},o:{},c:{},d:{},e:{},w:null,t:'ed',z:{}};
const cur=()=>V.find(v=>v.id===S.v)||V[0],k=i=>cur().id+'-'+i;
const mine=()=>S.c[cur().id]||[];
const get=i=>String(i)[0]==='c'?mine().find(a=>a.id===i):cur().l[i];
// out: escena que pasó a otro video; se deja aquí para no correr los números guardados
const ids=()=>[...cur().l.map((_,i)=>String(i)).filter(i=>!cur().l[i].out),...mine().map(a=>a.id)];
const base=()=>{const a=ids(),o=(cur().ord||[]).map(String);return [...o,...a.filter(i=>!o.includes(i))].filter(i=>a.includes(i))};
// una escena nueva entra detrás de la que le toca, sin deshacer el orden guardado
const order=()=>{const b=base(),o=(S.o[cur().id]||[]).filter(i=>b.includes(i));if(!o.length)return b;b.forEach((i,n)=>{if(!o.includes(i))o.splice(n?o.indexOf(b[n-1])+1:0,0,i)});return o};
const hid=i=>S.x[k(i)]??!!get(i).off;
const all=()=>order().map(i=>({i,l:get(i)}));
const on=()=>all().filter(a=>!hid(a.i));
const el=i=>S.p[k(i)]!==undefined;
const orig=(l,j)=>j==='s'?l.s||'':j==='v'?l.v||'':l.o[j];
const txt=(l,i,j)=>j==='m'?S.m[k(i)]||'':S.e[k(i)+'-'+j]??orig(l,j);
const secs=(l,i)=>{const w=say(l,i).split(/\s+/).filter(Boolean).length;return l.t||(w/2.5+.6)};
const say=(l,i)=>{const p=S.p[k(i)]??l.d??0;return p==='m'?(S.m[k(i)]||''):txt(l,i,l.o[p]===undefined?0:p)};
// ── guardar: lo de este video, en la versión abierta ──
const canon=o=>JSON.stringify(o,(_,v)=>v&&typeof v==='object'&&!Array.isArray(v)?Object.fromEntries(Object.keys(v).sort().map(x=>[x,v[x]])):v);
const PARTES=['p','x','m','o','c','e'];
const pack=()=>Object.fromEntries(PARTES.map(x=>[x,S[x]]));
const llave=()=>cur().id+'|'+who;
function save(){try{localStorage.setItem('guiones-vista',JSON.stringify({v:S.v,t:S.t,who}))}catch(e){}
 if(!V.length||!puede())return;const d=canon(pack()),q=llave();if(d===GUARD[q])return;
 GUARD[q]=d;pend[q]=JSON.parse(d);estado('Guardando…');clearTimeout(tGuarda);tGuarda=setTimeout(guardar,500)}
async function guardar(){clearTimeout(tGuarda);const xs=Object.entries(pend);pend={};
 for(const [q,datos] of xs){const [video,clave]=q.split('|');enVuelo++;
  const {error}=await sb.from('guiones_versiones').upsert({video,clave,autor:yo,datos},{onConflict:'video,clave'});enVuelo--;
  if(error){console.error(error);if(!pend[q])pend[q]=datos;estado('No se pudo guardar. Se reintenta solo.');clearTimeout(tGuarda);tGuarda=setTimeout(guardar,5000);return}
  const f=VERS.find(x=>x.video===video&&x.clave===clave);if(f)f.datos=datos;else VERS.push({video,clave,autor:yo,datos,presentada:false})}
 if(!Object.keys(pend).length)estado('Guardado')}
const estado=t=>{const e=$('est');if(e)e.textContent=t};
function side(){let d=0;const a=order();
 $('out').innerHTML=on().map(({l,i})=>{const t=say(l,i);d+=secs(l,i);
  return `<li data-id="${i}" class="${l.t||el(i)?'':'pend'}"><button class="grip" id="g-${i}" aria-label="Mover ${esc(l.n)}. Usa las flechas arriba y abajo del teclado">⠿</button><div><b>${a.indexOf(i)+1}. ${esc(l.q||'Sin voz')}${l.t?'':el(i)?' ✓':' · por elegir'}</b>${esc(t||l.n+' (solo imagen y sonido)')}</div></li>`}).join('');
 const q=on().filter(a=>!a.l.t);$('cnt').textContent=q.filter(a=>el(a.i)).length+' de '+q.length+' frases seleccionadas';
 $('dur').textContent=Math.round(d)+' s';save()}
const bt=(id,i,j,s)=>`<button id="${id}-b${j}" data-i="${i}" data-p="${j}" aria-pressed="${s}">${s?'✓ Seleccionada':'Seleccionar'}</button>`;
const PEN='<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round" aria-hidden="true"><path d="M4 20l1-5L16.5 3.5l4 4L9 19z"/><path d="M14 6l4 4"/></svg>';
// frases que otros eligieron en una versión presentada y que aquí no están
function ideas(l,i){if(!puede()||l.t)return '';const id=k(i),ya=new Set([...l.o.map((o,j)=>txt(l,i,j)),...l.o,S.m[id]]);
 return VERS.filter(x=>x.video===cur().id&&x.clave!=='oficial'&&x.clave!==who&&x.presentada).map(x=>{const d=norm(x.datos,cur()),p=d.p[id],t=p==='m'?d.m[id]:p!==undefined?d.e[id+'-'+p]:'';if(!t||ya.has(t))return '';ya.add(t);
  return `<div class="op"><span>${esc(t)}<small>Idea de ${esc(nombre(x.autor))}</small></span><button data-idea="${IDEAS.push(t)-1}" data-i="${i}">Seleccionar</button></div>`}).join('')}
function opts(l,i,p,id){const own=`<div class="op ${p==='m'?'sel':''}"><span><input type="text" id="${id}-t" data-t="${i}" aria-label="Escribir otra versión de ${esc(l.n)}" placeholder="Escribe otra versión de esta frase" value="${esc(S.m[id]||'')}"></span>${bt(id,i,'m',p==='m')}</div>`;
 const a=l.o.map((_,j)=>[j,opt(l,i,j,p)]).concat([['m',own]]);if(p===undefined)return a.map(x=>x[1]).join('')+ideas(l,i);
 const open=S.z[id],n=l.o.length-(p==='m'?0:1);
 return a.filter(x=>open||x[0]===p).map(x=>x[1]).join('')+ideas(l,i)+`<button class="more" id="z-${i}" data-z="${i}" aria-expanded="${!!open}">${open?'Minimizar las otras opciones':n?'Ver las otras opciones ('+n+')':'Escribir otra versión'}</button>`}
function edBox(ed){return `<textarea id="ed" rows="4" aria-label="Editar texto">${esc(S.w.t)}</textarea><div class="row" style="margin-top:8px"><button id="ed-ok">Guardar</button><button id="ed-no">Cancelar</button>${ed?'<button id="ed-or">Volver a la original</button>':''}</div>`}
const EN=['','Serio','Contenido','Animado','Desatado','Fuera de control'];
function hint(t){const h=[];if(t.includes('('))h.push('Lo que va entre paréntesis no se lee: es una pausa o una acción.');if(t.includes('…'))h.push('Pausa en los puntos suspensivos.');if(/[A-ZÁÉÍÓÚÑ]{4,}/.test(t))h.push('Grito en las palabras en mayúsculas.');if(/digo/i.test(t))h.push('Antes del «digo», se da cuenta de lo que dijo; después corrige rápido.');if(/a{4,}/i.test(t))h.push('Alargar la vocal hasta quedarse sin aire.');if(t.includes('?'))h.push('Que suene a pregunta: la voz sube al final.');return h}
function big(){const a=order(),L=on(),W=j=>i=>S.w&&S.w.key===k(i)+'-'+j;
 const pen=(i,j,w)=>`<button class="pen" id="${k(i)}-e${j}" data-e="${i}" data-j="${j}" aria-label="Editar ${w}" title="Editar">${PEN}</button>`;
 $('big').innerHTML=`<div class="row" style="justify-content:space-between;margin-bottom:20px"><p><b>${L.length} escenas, ${Math.round(L.reduce((x,b)=>x+secs(b.l,b.i),0))} s aprox.</b> Así quedaría el video, en el orden de tu guion. Con el lápiz cambias lo que se ve, lo que se dice o cómo se dice.</p><button class="pri" id="cp2">Copiar guion con escenas</button></div>`+
 L.map(({l,i})=>{const id=k(i),p=S.p[id],j=p??l.d??0,t=say(l,i),h=hint(t),box=x=>edBox(S.e[id+'-'+x]!==undefined);
  return `<article class="esc" id="es-${i}"><div class="ve"><div class="nu">${a.indexOf(i)+1}</div><h3>Qué se ve ${W('s')(i)?'':pen(i,'s','lo que se ve')}</h3>${W('s')(i)?'<div>'+box('s')+'</div>':`<p>${esc(txt(l,i,'s')||'Por definir. Usa el lápiz para escribirla.')}</p>`}<span style="margin-top:auto">${esc(l.n)}, ${Math.max(1,Math.round(secs(l,i)))} s aprox.</span></div>
  <div class="di"><div><h3>Qué se dice ${l.t||W(j)(i)?'':pen(i,j,'la frase')}</h3>${W(j)(i)?box(j):l.t?'<p class="fr">Sin voz, solo sonido</p>':`<p class="tag">${esc(l.q)}</p><p class="fr">${esc(t)}</p>${el(i)?'':`<p class="tag" style="margin-top:8px">Todavía no la eliges.</p> <button class="more" data-pick="${i}">Ver las opciones</button>`}`}</div>
  <div><h3>Cómo se dice ${W('v')(i)?'':pen(i,'v','cómo se dice')}</h3>${W('v')(i)?box('v'):`<p class="ton">${esc(txt(l,i,'v')||'Por definir. Usa el lápiz para escribirlo.')}</p>${h.length?'<ul>'+h.map(x=>'<li>'+x+'</li>').join('')+'</ul>':''}${l.t?'':`<div class="en">${[1,2,3,4,5].map(n=>`<i class="${n<=l.e?'y':''}"></i>`).join('')}<span>Energía ${l.e} de 5: ${EN[l.e].toLowerCase()}</span></div>`}`}</div></div></article>`}).join('')}
function opt(l,i,j,p){const id=k(i),key=id+'-'+j,t=txt(l,i,j),ed=S.e[key]!==undefined;
 if(S.w&&S.w.key===key)return `<div class="op"><span class="wide"><textarea id="ed" rows="3" aria-label="Editar frase">${esc(S.w.t)}</textarea></span><button id="ed-ok">Guardar</button><button id="ed-no">Cancelar</button>${ed?'<button id="ed-or">Volver a la original</button>':''}</div>`;
 return `<div class="op ${p===j?'sel':''}"><span>${esc(t)}<small>${l.i?'Idea de Claude':j&&j!==l.d?'Alternativa':'Frase original'}${ed?' · editada':''}</small></span><button class="pen" id="${id}-e${j}" data-e="${i}" data-j="${j}" aria-label="Editar esta frase" title="Editar">${PEN}</button>${bt(id,i,j,p===j)}</div>`}
function closeEd(){ const w=S.w;S.w=null;draw();if(w)$(k(w.i)+'-e'+w.j)?.focus({preventScroll:true})}
function draw(){if(!V.length)return;barra();document.body.classList.toggle('ro',!puede());const v=cur(),L=all(),es=S.t==='es';
 $('v-ed').setAttribute('aria-pressed',!es);$('v-es').setAttribute('aria-pressed',es);$('work').hidden=es;$('big').hidden=!es;
 $('tabs').innerHTML=V.map(a=>{const n=VERS.filter(x=>x.video===a.id&&x.clave!=='oficial'&&x.presentada&&x.clave!==yo).length;return `<button data-v="${a.id}" aria-pressed="${a===v}">${esc(a.t)}${n?` <span class="nn" title="Versiones presentadas">${n}</span>`:''}</button>`}).join('');
 $('vt').textContent=v.t;$('vf').textContent='Enfoque: '+v.f;$('vg').textContent=v.g;
 $('bars').innerHTML=L.map(({l,i},n)=>`<button data-go="${i}" class="${l.e>3?'hi':''} ${hid(i)?'off':''}" style="height:${l.e*20}%" aria-label="${esc(l.n)}, energía ${l.e} de 5" title="${esc(l.n)}">${n+1}</button>`).join('');
 if(es)big();else $('big').innerHTML='';
 $('lines').innerHTML=es?'':L.map(({l,i},n)=>{const id=k(i),p=S.p[id],off=hid(i),own=i[0]==='c';
  return `<article class="ln ${off?'off':''}" id="ln-${i}"><div class="hd"><h3>${n+1}. ${esc(l.n)}</h3><div class="row"><button class="ar" id="up-${i}" data-mv="-1" data-i="${i}" aria-label="Subir ${esc(l.n)}" ${n?'':'disabled'}>↑</button><button class="ar" id="dn-${i}" data-mv="1" data-i="${i}" aria-label="Bajar ${esc(l.n)}" ${n<L.length-1?'':'disabled'}>↓</button>${own?`<button data-del="${i}">Borrar</button>`:`<button data-x="${i}">${off?'Agregar escena':'Quitar escena'}</button>`}</div></div><div class="body">${txt(l,i,'s')?`<p class="sc">${esc(txt(l,i,'s'))}</p>`:''}<p class="vo">${l.q?esc(l.q)+(txt(l,i,'v')?': ':''):''}${esc(txt(l,i,'v'))}</p>`+
  (l.t?'':opts(l,i,p,id))+
  '' +
  (l.r?`<p class="rq">Antes de publicar: ${esc(l.r)}</p>`:'')+`</div></article>`}).join('');
 $('nf').value=S.d.f||'';$('ns').value=S.d.s||'';$('nq').value=S.d.q||'Locutor';side()}
function move(i,d){const a=order(),n=a.indexOf(i),m=n+d;if(m<0||m>=a.length)return false;a.splice(n,1);a.splice(m,0,i);S.o[cur().id]=a;return true}
// al mover en el guion, las escenas quitadas conservan su puesto
function setVisible(vis){const s=new Set(vis);let n=0;S.o[cur().id]=order().map(i=>s.has(i)?vis[n++]:i)}
document.addEventListener('click',e=>{const b=e.target.closest('button');if(!b)return;const d=b.dataset;
 if(d.ver||d.acc){accion(d,b);return}
 if(!V.length)return;
 if(!puede()&&!(d.v||d.go||d.z||d.pick||['v-ed','v-es','cp','cp2','cv'].includes(b.id)))return;
 if(d.v){abrir(d.v,who);return}
 if(d.idea!==undefined){const id=k(d.i);S.m[id]=IDEAS[+d.idea];S.p[id]='m';delete S.z[id];draw();return}
 if(0){}
 else if(d.go)($('ln-'+d.go)||$('es-'+d.go))?.scrollIntoView({behavior:matchMedia('(prefers-reduced-motion:reduce)').matches?'auto':'smooth'});
 else if(d.e!==undefined){const l=get(d.e),j=/\d/.test(d.j)?+d.j:d.j;S.w={key:k(d.e)+'-'+d.j,i:d.e,j,t:txt(l,d.e,j)};draw();const t=$('ed');t.focus({preventScroll:true});t.setSelectionRange(t.value.length,t.value.length)}
 else if(b.id==='ed-ok'){const t=$('ed').value.trim();const w=S.w;if(!t){$('ed').focus();return}if(w.j==='m')S.m[k(w.i)]=t;else if(t===orig(get(w.i),w.j))delete S.e[w.key];else S.e[w.key]=t;closeEd()}
 else if(b.id==='ed-no')closeEd();
 else if(b.id==='ed-or'){delete S.e[S.w.key];closeEd()}
 else if(d.mv){const y=b.getBoundingClientRect().top;if(move(d.i,+d.mv)){draw();const c=$(b.id);scrollBy(0,c.getBoundingClientRect().top-y);(c.disabled?$((d.mv>0?'up-':'dn-')+d.i):c).focus({preventScroll:true})}}
 else if(d.del){const v=cur().id;S.c[v]=mine().filter(a=>a.id!==d.del);delete S.p[k(d.del)];delete S.m[k(d.del)];draw();$('msg').textContent='Frase borrada.'}
 else if(d.p!==undefined){const id=k(d.i),n=d.p==='m'?'m':+d.p;if(n==='m'&&!(S.m[id]||'').trim()){$(id+'-t').focus();return}if(S.p[id]===n)delete S.p[id];else {S.p[id]=n;delete S.z[id]}draw();$(b.id).focus({preventScroll:true})}
 else if(d.x){const id=k(d.x);S.x[id]=!hid(d.x);draw();$('msg').textContent=hid(d.x)?'Escena quitada. Para devolverla, usa «Agregar escena» en la lista.':'';document.querySelector(`#lines [data-x="${d.x}"]`)?.focus({preventScroll:true})}
 else if(b.id==='v-ed'||b.id==='v-es'){S.t=b.id.slice(2);S.w=null;draw()}
 else if(d.z){const id=k(d.z);S.z[id]=!S.z[id];draw();$(b.id).focus({preventScroll:true})}
 else if(d.pick){S.t='ed';S.w=null;draw();$('ln-'+d.pick).scrollIntoView()}
 else if(b.id==='reset'){ids().forEach(i=>{delete S.p[k(i)];delete S.x[k(i)]});draw()}
 else if(b.id==='ord'){delete S.o[cur().id];draw()}
 else if(b.id==='cp'||b.id==='cp2'||b.id==='cv'){const full=b.id!=='cv';
  const t=(full?'GUION: '+cur().t+'\nEnfoque: '+cur().f+'\n\n':'')+on().filter(a=>full||say(a.l,a.i)).map(({l,i},n)=>full?`${n+1}. ${l.n}${l.t||el(i)?'':' (por elegir)'}\nSe ve: ${txt(l,i,'s')||'por definir'}\n${txt(l,i,'v')?'Cómo se dice: '+txt(l,i,'v')+' (energía '+l.e+' de 5)\n':''}${l.q?l.q+': '+say(l,i):'Sin voz'}`:`${l.q}: ${say(l,i).replace(/\s*\([^)]*\)/g,' …').trim()}`).join('\n\n');
  navigator.clipboard.writeText(t).then(()=>{$('msg').textContent='Copiado. Pégalo en el chat.';if(b.id==='cp2')b.textContent='Copiado'},()=>$('msg').textContent='No se pudo copiar. Selecciona el texto a mano.')}});
$('nw').addEventListener('submit',e=>{e.preventDefault();if(!puede())return;const f=$('nf').value.trim();if(!f){$('nf').focus();return}
 const v=cur().id,id='c'+Date.now().toString(36);(S.c[v]=S.c[v]||[]).push({id,n:f.length>28?f.slice(0,27).trim()+'…':f,e:3,q:$('nq').value,s:$('ns').value.trim(),v:'',o:[f]});
 S.p[k(id)]=0;S.d={q:$('nq').value};draw();const li=document.querySelector(`#out [data-id="${id}"]`);li.scrollIntoView({block:'nearest'});$('msg').textContent='Frase creada. Quedó al final: arrástrala a su lugar.'});
document.addEventListener('input',e=>{if(!V.length||!puede())return;const t=e.target,i=t.dataset.t;if(i!==undefined){S.m[k(i)]=t.value;side()}
 else if(t.id==='ed'){S.w.t=t.value;save()}
 else if(t.form===$('nw')){S.d={f:$('nf').value,s:$('ns').value,q:$('nq').value};save()}});
document.addEventListener('keydown',e=>{if(e.target.id!=='ed')return;if(e.key==='Escape')$('ed-no').click();else if(e.key==='Enter'&&!e.shiftKey&&!e.isComposing){e.preventDefault();$('ed-ok').click()}});
// arrastrar: con mouse desde cualquier parte de la tarjeta; con el dedo desde los puntitos
let g=null;const out=$('out');
out.addEventListener('pointerdown',e=>{const li=e.target.closest('li');if(!li||!puede()||e.button||(e.pointerType!=='mouse'&&!e.target.closest('.grip')))return;
 e.preventDefault();g={li,y:e.clientY};li.classList.add('drag');out.setPointerCapture(e.pointerId);requestAnimationFrame(tick)});
function place(){const n=[...out.children].filter(c=>c!==g.li).find(c=>{const r=c.getBoundingClientRect();return g.y<r.top+r.height/2})||null;if(g.li.nextElementSibling!==n)out.insertBefore(g.li,n)}
function tick(){if(!g)return;const s=$('side'),own=s.scrollHeight>s.clientHeight+2&&getComputedStyle(s).overflowY==='auto',r=own?s.getBoundingClientRect():{top:0,bottom:innerHeight},dy=g.y<r.top+50?-9:g.y>r.bottom-50?9:0;
 if(dy){own?s.scrollBy(0,dy):scrollBy(0,dy);place()}requestAnimationFrame(tick)}
out.addEventListener('pointermove',e=>{if(g){g.y=e.clientY;place()}});
function drop(){if(!g)return;const id=g.li.dataset.id;g=null;setVisible([...out.children].map(c=>c.dataset.id));draw();$('g-'+id).focus({preventScroll:true})}
out.addEventListener('pointerup',drop);out.addEventListener('pointercancel',drop);
out.addEventListener('keydown',e=>{const b=e.target.closest('.grip'),d=e.key==='ArrowUp'?-1:e.key==='ArrowDown'?1:0;if(!b||!d||!puede())return;e.preventDefault();
 const a=[...out.children].map(c=>c.dataset.id),i=b.id.slice(2),n=a.indexOf(i);if(n+d<0||n+d>=a.length)return;a.splice(n,1);a.splice(n+d,0,i);setVisible(a);draw();$(b.id).focus()});

// ── limpiar lo que llega: otra persona pudo escribirlo ──
const str=(x,n=4000)=>typeof x==='string'?x.slice(0,n):'';
const ent=(x,a,b,d)=>{x=Math.round(+x);return x>=a&&x<=b?x:d};
const esObj=x=>x&&typeof x==='object'&&!Array.isArray(x)?x:{};
function linea(l){l=esObj(l);const r={n:str(l.n,120),e:ent(l.e,1,5,2),s:str(l.s),v:str(l.v),o:(Array.isArray(l.o)?l.o:[]).map(x=>str(x)).slice(0,30)};
 if(!r.o.length)r.o=[''];if(l.q)r.q=str(l.q,60);if(l.r)r.r=str(l.r,400);for(const f of ['c','i','off','out'])if(l[f])r[f]=1;if(l.t)r.t=ent(l.t,1,60,2);if(l.d!==undefined)r.d=ent(l.d,0,r.o.length-1,0);return r}
function video(f){const d=esObj(f.datos);return {id:f.id,t:str(d.t,120),g:str(d.g),f:str(d.f),ord:Array.isArray(d.ord)?d.ord.map(x=>ent(x,0,200,0)):undefined,l:(Array.isArray(d.l)?d.l:[]).map(linea)}}
function norm(d,v){d=esObj(d);const r={p:{},x:{},m:{},o:{},c:{},e:{}},c=(Array.isArray(esObj(d.c)[v.id])?d.c[v.id]:[]).filter(a=>a&&/^c[a-z0-9]{1,20}$/.test(a.id)).slice(0,60).map(a=>({id:a.id,...linea(a)}));
 if(c.length)r.c[v.id]=c;const L=[...v.l.map((l,i)=>[String(i),l]),...c.map(l=>[l.id,l])],ok=new Set(L.map(x=>x[0]));
 for(const [i,l] of L){const id=v.id+'-'+i,p=esObj(d.p)[id],x=esObj(d.x)[id],m=esObj(d.m)[id];
  if(p==='m'||(Number.isInteger(p)&&p>=0&&p<l.o.length))r.p[id]=p;if(typeof x==='boolean')r.x[id]=x;if(typeof m==='string'&&m)r.m[id]=str(m);
  for(const j of [...l.o.keys(),'s','v']){const t=esObj(d.e)[id+'-'+j];if(typeof t==='string')r.e[id+'-'+j]=str(t)}}
 const o=esObj(d.o)[v.id];if(Array.isArray(o)){const l=[...new Set(o.map(String))].filter(i=>ok.has(i));if(l.length)r.o[v.id]=l}
 return r}

// ── abrir un video en una versión ──
const fila=(v,c)=>VERS.find(x=>x.video===v&&x.clave===c);
function cargar(){const v=cur(),f=fila(v.id,who);Object.assign(S,norm(pend[v.id+'|'+who]||(f&&f.datos),v),{w:null,d:{}});GUARD[llave()]=canon(pack())}
function abrir(v,c){S.v=v;who=c;seguro=null;if(who!=='oficial'&&!fila(cur().id,who))who='oficial';S.z={};cargar();draw()}
function barra(){IDEAS=[];const v=cur(),o=VERS.filter(x=>x.video===v.id&&x.clave!=='oficial'&&x.clave!==yo&&x.presentada),mia=fila(v.id,yo),f=fila(v.id,who);
 const b=(c,t)=>`<button data-ver="${esc(c)}" aria-pressed="${who===c}">${esc(t)}</button>`,a=(k,t,p)=>`<button data-acc="${k}" class="${p?'pri':''}">${seguro===k?'Toca otra vez para confirmar':t}</button>`;
 $('vb').innerHTML=`<div class="row"><b>Versión</b>${b('oficial','Oficial')}${mia&&!admin?b(yo,'La mía'):''}${o.map(x=>b(x.clave,'De '+nombre(x.autor))).join('')}</div><div class="row">`+
  (who==='oficial'?(admin?(f&&f.anterior?a('volver','Volver a la anterior'):''):(mia?'':a('crear','Hacer mi versión',1))):
   who===yo?a(f&&f.presentada?'ocultar':'presentar',f&&f.presentada?'Dejar de presentar':'Presentar al equipo',!(f&&f.presentada))+a('borrar','Borrar mi versión'):
   admin?a('usar','Usar como oficial',1):'')+`<span id="est" role="status" class="cap" style="margin:0"></span></div><p class="cap">`+
  (who==='oficial'?(admin?'Lo que elijas aquí lo ve todo el equipo al momento. Las frases que propongan aparecen como «Idea de…».':'Es la versión que manda y se actualiza sola. Para cambiar algo, haz la tuya: es una copia y no toca esta.'):
   who===yo?(f&&f.presentada?'El equipo ya puede ver tu versión. Lo que cambies también lo ven.':'Es tu borrador: solo lo ves tú. Cambia lo que quieras y preséntalo cuando te guste.'):
   'Versión de '+esc(nombre(f&&f.autor))+'. '+(admin?'Si la usas como oficial, puedes volver a la anterior.':'Solo para mirar.'))+'</p>'}
async function accion(d,b){
 if(d.ver){if(d.ver!==who){await guardar();abrir(cur().id,d.ver)}return}
 const k=d.acc;if(k==='importar'){importar();return}if(k==='abrirImp'){$('imp').hidden=!$('imp').hidden;if(!$('imp').hidden)$('impT').focus();return}
 const v=cur().id;
 if(['usar','borrar','volver'].includes(k)&&seguro!==k){seguro=k;barra();document.querySelector(`[data-acc="${k}"]`).focus();return}
 seguro=null;b.disabled=true;await guardar();let r;const T=()=>sb.from('guiones_versiones'),of=fila(v,'oficial');
 if(k==='crear')r=await T().upsert({video:v,clave:yo,autor:yo,datos:(of&&of.datos)||{}},{onConflict:'video,clave'});
 else if(k==='presentar'||k==='ocultar')r=await T().update({presentada:k==='presentar'}).eq('video',v).eq('clave',yo);
 else if(k==='borrar')r=await T().delete().eq('video',v).eq('clave',yo);
 else if(k==='usar')r=await T().upsert({video:v,clave:'oficial',autor:yo,datos:fila(v,who).datos,anterior:(of&&of.datos)||{}},{onConflict:'video,clave'});
 else if(k==='volver')r=await T().update({datos:of.anterior,anterior:null}).eq('video',v).eq('clave','oficial');
 if(!r||r.error){console.error(r&&r.error);b.disabled=false;barra();estado('No se pudo. Intenta de nuevo.');return}
 await traer();abrir(v,k==='crear'?yo:k==='presentar'||k==='ocultar'?yo:'oficial');
 estado({crear:'Lista: ya puedes cambiarla',presentar:'Presentada al equipo',ocultar:'Ya no la ve el equipo',borrar:'Borrada',usar:'Ahora es la oficial',volver:'Volviste a la anterior'}[k])}

// ── traer los guiones desde la página de Claude (solo el administrador) ──
async function importar(){const m=t=>{$('impM').textContent=t};let j;try{j=JSON.parse($('impT').value)}catch(e){m('Ese texto no está completo. Vuelve a copiarlo desde la página de Claude.');return}
 if(!j||j.guiones!==1||!Array.isArray(j.V)||!j.V.length||!j.V.every(v=>v&&/^[a-z0-9]{1,30}$/.test(v.id))){m('Ese texto no es de la página de guiones.');return}
 m('Trayendo los guiones…');const s=esObj(j.S),fs=j.V.map((v,i)=>{const {id,...datos}=v;return {id,orden:i,datos}});
 fs.push({id:'_notas',orden:999,datos:{notas:Array.isArray(j.notas)?j.notas:[]}});
 let r=await sb.from('guiones_videos').upsert(fs,{onConflict:'id'});
 if(!r.error)r=await sb.from('guiones_versiones').upsert(fs.filter(f=>f.id!=='_notas').map(f=>({video:f.id,clave:'oficial',autor:yo,datos:norm(s,video(f)),anterior:(fila(f.id,'oficial')||{}).datos||null})),{onConflict:'video,clave'});
 if(r.error){console.error(r.error);m('No se pudo guardar. Intenta de nuevo.');return}
 $('impT').value='';$('imp').hidden=true;m('');pend={};await traer();abrir(V[0].id,'oficial');estado('Guiones listos para el equipo')}

// ── datos en vivo ──
async function traer(){const [a,b]=await Promise.all([sb.from('guiones_videos').select('id,orden,datos').order('orden'),sb.from('guiones_versiones').select('video,clave,autor,datos,anterior,presentada')]);
 if(a.error||b.error)throw a.error||b.error;
 V=(a.data||[]).filter(f=>f.id!=='_notas').map(video).filter(v=>v.l.length);VERS=b.data||[];
 const n=(a.data||[]).find(f=>f.id==='_notas');NOTAS=n&&Array.isArray(esObj(n.datos).notas)?n.datos.notas:[];
 $('vacio').hidden=!!V.length;$('todo').hidden=!V.length;$('vacioT').textContent=admin?'Todavía no traes los guiones':'Todavía no hay guiones';
 $('vacioP').textContent=admin?'En la página de Claude aprieta «Copiar todo para el Cerebro» y pégalo aquí abajo. Llegan con lo que ya elegiste.':'Aparecen aquí apenas el administrador los suba.';
 $('imp').hidden=!admin||!!V.length;$('impAb').hidden=!admin||!V.length;$('notas').hidden=!NOTAS.length;
 $('notasC').innerHTML=NOTAS.map(x=>`<div><h2>${esc(str(esObj(x).t,200))}</h2><ul>${(Array.isArray(esObj(x).li)?x.li:[]).map(t=>`<li>${esc(str(t))}</li>`).join('')}</ul></div>`).join('')}
const escribiendo=()=>g||(document.activeElement&&/^(INPUT|TEXTAREA|SELECT)$/.test(document.activeElement.tagName));
let tR=null;const recargar=()=>{clearTimeout(tR);tR=setTimeout(async()=>{if(enVuelo||Object.keys(pend).length){recargar();return}
 try{await traer()}catch(e){console.error(e);return}if(!V.length)return;if(escribiendo()){porPintar=true;return}refrescar()},350)};
function refrescar(){porPintar=false;if(Object.keys(pend).length)return;const v=cur();if(who!=='oficial'&&!fila(v.id,who))who='oficial';const w=S.w,z=S.z;cargar();S.w=puede()?w:null;S.z=z;draw()}
document.addEventListener('focusout',()=>setTimeout(()=>{if(porPintar&&!escribiendo())refrescar()},50));
document.addEventListener('visibilitychange',()=>{if(document.hidden)guardar();else recargar()});addEventListener('pagehide',()=>guardar());
const aviso=(t,p)=>{$('todo').hidden=true;$('vacio').hidden=false;$('imp').hidden=true;$('vacioT').textContent=t;$('vacioP').innerHTML=p};
(async()=>{const {data}=await sb.auth.getSession();if(!data.session){aviso('Entra con tu cuenta','Los guiones son parte del Cerebro. <a href="../" target="_top">Entra al Cerebro</a> con tu usuario de la Academy y vuelve a abrirlos.');return}
 yo=data.session.user.id;const {data:ps,error}=await sb.from('academia_perfiles').select('id,nombre,rol');if(error)throw error;PERF=ps||[];
 const p=PERF.find(x=>x.id===yo);if(!p){aviso('Tu cuenta no es del equipo','Pídele acceso al administrador del Cerebro.');return}
 admin=p.rol==='admin';await traer();
 let u={};try{u=JSON.parse(localStorage.getItem('guiones-vista'))||{}}catch(e){}
 S.t=u.t==='es'?'es':'ed';if(V.length)abrir(V.some(v=>v.id===u.v)?u.v:V[0].id,typeof u.who==='string'?u.who:'oficial');
 sb.channel('guiones').on('postgres_changes',{event:'*',schema:'public',table:'guiones_versiones'},recargar).on('postgres_changes',{event:'*',schema:'public',table:'guiones_videos'},recargar).subscribe();
 sb.auth.onAuthStateChange(ev=>{if(ev==='SIGNED_OUT')aviso('Saliste de tu cuenta','<a href="../" target="_top">Vuelve a entrar al Cerebro</a>.')});
 if(window.top===window){const ping=()=>{if(!document.hidden)sb.from('equipo_presencia').upsert({usuario:yo,visto:new Date().toISOString(),donde:'guiones'}).then(()=>{},()=>{})};ping();setInterval(ping,60000)}
})().catch(e=>{console.error(e);aviso('No se pudo conectar','Revisa tu internet y recarga la página.')});
})();
