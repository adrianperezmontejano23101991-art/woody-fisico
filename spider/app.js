'use strict';
// Woody Library · Spider-Man
const $ = s => document.querySelector(s);
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'}[c]));
const norm = s => String(s || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();
const LOTE = 360;
let CAT, MARCA = {tengo: {}}, USA_POR = {}, SERIE = {}, ESP = {}, PROPIO_POR_USA = {}, COLEC = {};
const st = {vista: 'usa', formato: 'usa', grupo: 'principal', estado: 'todos', serie: 'as1', vol: 'v1', colec: '', q: '', orden: 'fecha', sentido: 'asc', limite: LOTE};
try { Object.assign(st, JSON.parse(localStorage.getItem('woodySpider') || '{}'), {q: '', limite: LOTE}); } catch (e) {}
const recordar = () => { try { localStorage.setItem('woodySpider', JSON.stringify({vista: st.vista, formato: st.formato, grupo: st.grupo, estado: st.estado, serie: st.serie, vol: st.vol, colec: st.colec, orden: st.orden, sentido: st.sentido})); } catch (e) {} };

const tengo = c => !!MARCA.tengo[c];
// del compendio: números USA que tienes en alguna edición española, y notas «a revisar»
const historia = k => !!(MARCA.historia || {})[k];
const notaRevisar = k => (MARCA.revisar || {})[k] || '';
// números USA que vienen dentro de algún cómic español tuyo (aunque no sea su primera edición)
let EN_TOMO = new Map();
function recalcTomos() {
  EN_TOMO = new Map();
  for (const e of Object.values(ESP)) if (tengo(e.c)) for (const k of e.todo || e.usa) if (!EN_TOMO.has(k)) EN_TOMO.set(k, e.c);
}
const enTomo = k => EN_TOMO.has(k) || historia(k);
const cubiertoU = u => tengo(u.esp) || enTomo(u.k);
// dónde lo tienes: el nombre del tomo tuyo que lo trae, o «compendio» si solo consta allí
const dondeLoTienes = k => EN_TOMO.has(k) ? ESP[EN_TOMO.get(k)].n : '';
const loTienesEn = k => dondeLoTienes(k) ? 'lo tienes en ' + dondeLoTienes(k) : 'lo tienes (según tu compendio)';
// cómic español que no tienes, pero cuyos números USA ya tienes todos en otra edición
// (no cuenta en Vértice vol.1 y vol.2, que quieres completar enteros)
const otraEd = e => !tengo(e.c) && !['v1', 'v2'].includes(e.vertice) && e.usa.length > 0 && e.usa.every(enTomo);
const cubiertoE = e => tengo(e.c) || otraEd(e);
const revisarE = e => e.usa.map(notaRevisar).filter(Boolean);
// versión móvil (sin servidor): marcas guardadas en el teléfono y portadas directas de Universo Marvel
const MOVIL = !!window.WOODY_MOVIL;
const ALT_IMG = {};
const imgU = u => MOVIL ? u.img_url || u.img_alt || '' : `/portadas/usa/${u.f}.jpg`;
const imgE = e => MOVIL ? e.img_url || '' : `/portadas/esp/${e.f}.jpg`;
const fechaClave = e => (e.ano || 9999) * 100 + (e.mes || 0);
// la web a veces nombra igual colección de dos formas («Spiderman nº 11» / «Spiderman Vol.1 nº 12»): se agrupa por el código de la ficha
const claveCol = e => e.propio ? 'propio-' + e.propio : e.vertice ? 'vertice-' + e.vertice : e.c.replace(/\d+$/, '') + '|' + ((e.col.match(/vol\.?\s*(\d+)/i) || [0, '1'])[1]) + '|' + norm(e.ed);
// colecciones que se listan enteras: Vértice vol.1-3 y Spiderman de John Romita (Forum y Panini)
const NOMBRE_COMP = {v1: 'Spiderman Vol.1 · Vértice', v2: 'Spiderman Vol.2 · Vértice', v3: 'Spiderman Vol.3 · Vértice'};
const nombreComp = v => NOMBRE_COMP[v] || v;
const nombreCol = e => e.propio === 'jr' ? 'Spiderman de John Romita (tus tomos)' : e.vertice ? 'Spiderman ' + e.vertice.replace('v', 'Vol.') : e.col;
// rama principal: colecciones españolas cuyo contenido es sobre todo Amazing Spider-Man
const RAMA = {};
const rama = e => RAMA[claveCol(e)] ?? 1;
function calcularRama() {
  const asm = new Set(CAT.series.filter(s => /^Amazing Spider-Man (Vol\.?\s*\d|vol\.\d)/i.test(s.titulo)).map(s => s.id));
  const cuenta = {};
  for (const u of CAT.usa) { const k = claveCol(ESP[u.esp]); cuenta[k] = cuenta[k] || [0, 0]; cuenta[k][1]++; if (asm.has(u.serie)) cuenta[k][0]++; }
  // rama principal: los Vértice y las colecciones que publicaron de verdad Amazing (al menos 12 números y una quinta parte)
  for (const [k, [a, n]] of Object.entries(cuenta)) RAMA[k] = a >= 12 && a >= n * .2 ? 0 : 1;
  for (const e of Object.values(ESP)) if (e.vertice || e.propio) RAMA[claveCol(e)] = 0;
  // fecha para ordenar: si la ficha solo da el año, se toma la del número anterior de la misma colección
  const cols = {};
  for (const e of Object.values(ESP)) (cols[claveCol(e)] = cols[claveCol(e)] || []).push(e);
  for (const l of Object.values(cols)) {
    l.sort((a, b) => (parseFloat(a.num) || 0) - (parseFloat(b.num) || 0));
    let prev = null;
    for (const e of l) {
      e.fo = !e.ano ? 999999 : e.mes ? e.ano * 100 + e.mes : (prev && Math.floor(prev / 100) === e.ano ? prev + .01 : e.ano * 100 + .5);
      prev = e.fo;
    }
  }
}
const fechaOrden = e => e.fo ?? fechaClave(e);

// Vértice vol.1 va aparte, como extra: cada número americano cuenta con la siguiente edición española que lo trae
// (normalmente Vértice vol.3, la que tienes). El vol.1 sigue en la lista, pero en su propio bloque.
function separarVerticeV1() {
  const orden = {}; CAT.usa.forEach((u, i) => orden[u.k] = i);
  const contiene = {};
  for (const e of Object.values(ESP)) for (const k of e.todo || []) (contiene[k] = contiene[k] || []).push(e);
  for (const u of CAT.usa) {
    const e = ESP[u.esp];
    if (e.vertice !== 'v1') continue;
    const alt = (contiene[u.k] || []).filter(x => x.vertice !== 'v1').sort((a, b) => fechaOrden(a) - fechaOrden(b))[0];
    if (!alt) continue;
    u.espV1 = u.esp; u.esp = alt.c;
    e.usa = e.usa.filter(k => k !== u.k); e.extra = true;
    if (!alt.usa.includes(u.k)) { alt.usa.push(u.k); alt.usa.sort((a, b) => orden[a] - orden[b]); }
  }
}

// Línea de Amazing Spider-Man en orden de publicación americano (con la numeración «legacy» intercalada)
// y un bloque aparte con todos sus Annuals.
let BLOQUES_ASM = null;
function bloquesASM() {
  if (BLOQUES_ASM) return BLOQUES_ASM;
  const n = u => parseFloat(u.num) || 0;
  const de = id => CAT.usa.filter(u => u.serie === id);
  const v1 = de('as1');
  const tramo = (titulo, usa) => ({titulo, usa});
  const linea = [
    tramo('Amazing Fantasy #15 (1962) y #16–18 (1995-1996)', de('af15')),
    tramo('Amazing Spider-Man Vol.1 #1–441 (1963-1998)', v1.filter(u => n(u) < 500)),
    tramo('Amazing Spider-Man Vol.2 #1–58 (1999-2003)', de('as2001')),
    tramo('Amazing Spider-Man Vol.1 #500–700 (2003-2013)', v1.filter(u => n(u) >= 500 && n(u) < 789)),
    tramo('Amazing Spider-Man Vol.3 (2014-2015)', de('as3001')),
    tramo('Amazing Spider-Man Vol.4 (2015-2017)', de('as4001')),
    tramo('Amazing Spider-Man Vol.1 #789–801 (2017-2018)', v1.filter(u => n(u) >= 789)),
    tramo('Amazing Spider-Man Vol.5 (2018-2022)', de('as5001')),
    tramo('Amazing Spider-Man Vol.6 (2022-2024)', de('as6001')),
    tramo('Amazing Spider-Man Vol.7 (2025-)', de('as7001')),
  ];
  const annuals = CAT.series.filter(x => /^asa/.test(x.id)).sort((a, b) => (a.ano || 0) - (b.ano || 0))
    .map(x => tramo(x.titulo.replace(/, The\b/, ''), de(x.id)));
  BLOQUES_ASM = [
    {titulo: 'Rama principal · Amazing Spider-Man, en el orden de los números americanos', tramos: linea},
    {titulo: 'Amazing Spider-Man · Annuals', tramos: annuals},
  ];
  return BLOQUES_ASM;
}
const titUSA = u => u.t.replace(/^The /, '');

function toast(t) { const el = $('#toast'); el.textContent = t; el.hidden = false; clearTimeout(toast.t); toast.t = setTimeout(() => el.hidden = true, 3200); }

const CLAVE_MARCAS = 'woodySpiderMarcas';
function guardarLocal() { try { localStorage.setItem(CLAVE_MARCAS, JSON.stringify(MARCA)); } catch (e) { toast('No se pudo guardar en el móvil'); } }
async function apiMovil(ruta, cuerpo) {
  if (ruta === '/api/catalogo') { const r = await fetch('catalogo.json'); return r.json(); }
  if (ruta === '/api/marcas') {
    let m = null; try { m = JSON.parse(localStorage.getItem(CLAVE_MARCAS) || 'null'); } catch (e) {}
    if (!m || !Object.keys(m.tengo || {}).length) {   // móvil sin marcas todavía: las que vienen con la app
      const r = await fetch('marcas.json').catch(() => null);
      m = r && r.ok ? await r.json() : {tengo: {}, historia: {}, revisar: {}, whakoom: {}};
      MARCA = m; guardarLocal();
    }
    if (!Object.keys(m.tengo || {}).length) setTimeout(() => toast('Aún no hay marcas en este móvil: ⓘ › «Cargar copia» con la copia del ordenador'), 1200);
    return m;
  }
  if (ruta === '/api/tengo') { if (cuerpo.v) MARCA.tengo[cuerpo.c] = new Date().toISOString().slice(0, 10); else delete MARCA.tengo[cuerpo.c]; guardarLocal(); return {ok: true}; }
  if (ruta === '/api/marcas/cargar') { MARCA = cuerpo; guardarLocal(); return {ok: true}; }
  if (ruta === '/api/whakoom') { const r = await whakoomJS(cuerpo.archivo); guardarLocal(); return r; }
  throw new Error('No disponible en el móvil');
}
async function api(ruta, cuerpo) {
  if (MOVIL) return apiMovil(ruta, cuerpo);
  const r = await fetch(ruta, cuerpo ? {method: 'POST', headers: {'Content-Type': 'application/json'}, body: JSON.stringify(cuerpo)} : {});
  const d = await r.json();
  if (!r.ok) throw new Error(d.error || 'Error');
  return d;
}

async function iniciar() {
  [CAT, MARCA] = await Promise.all([api('/api/catalogo'), api('/api/marcas')]);
  ESP = CAT.esp;
  for (const u of CAT.usa) if (u.img_url && u.img_alt) ALT_IMG[u.img_url] = u.img_alt;
  for (const s of CAT.series) SERIE[s.id] = s;
  for (const x of CAT.colecciones || []) COLEC[x.t] = x;
  for (const u of CAT.usa) USA_POR[u.k] = u;
  if (!SERIE[st.serie]) st.serie = 'as1';
  if (!CAT.vertice[st.vol]) st.vol = 'v1';
  if (!['fecha', 'coleccion', 'titulo'].includes(st.orden)) st.orden = 'fecha';
  calcularRama();
  separarVerticeV1();
  recalcTomos();
  for (const e of Object.values(ESP)) if (e.propio) for (const k of e.todo) (PROPIO_POR_USA[k] = PROPIO_POR_USA[k] || []).push(e.c);
  enlazar();
  pintar();
}

// ------------------------------------------------------------ filtros
// grupos: Spider-Man (Peter Parker), familia arácnida y apariciones de Spider-Man en otras series (del compendio)
const grupoDe = s => s.aparicion ? 'apariciones' : s.familia ? 'familia' : 'principal';
const GRUPOS = [['principal', 'Spider-Man (Peter Parker)'], ['familia', 'Familia arácnida'], ['apariciones', 'Apariciones en otras series']];
function enGrupo(u) { return st.grupo === 'todo' || st.grupo === grupoDe(SERIE[u.serie]); }
function pasaEstado(ok) { return st.estado === 'todos' || (st.estado === 'tengo') === ok; }

// lo que va antes de una serie en la línea principal: Amazing Fantasy #15 antes de Amazing Spider-Man
// «Amazing Spider-Man» es la línea entera: Amazing Fantasy, vol.1 a vol.7 en el orden de los números americanos
const deSerie = id => id === 'as1' ? bloquesASM()[0].tramos.flatMap(t => t.usa) : CAT.usa.filter(u => u.serie === id);
const tituloSerie = s => s.id === 'as1' ? 'Amazing Spider-Man · toda la línea, vol.1 a vol.7 (1962-hoy)' : s.titulo;
function progresoSerie(id) {
  const us = deSerie(id);
  return [us.filter(cubiertoU).length, us.length];
}

function chips() {
  const g = [...GRUPOS, ['todo', 'Todo']];
  $('#grupos').innerHTML = ['usa', 'esp'].includes(st.vista) ? g.map(([k, t]) => `<button class="chip${st.grupo === k ? ' on' : ''}" data-grupo="${k}">${t}</button>`).join('') : '';
  const e = [['todos', 'Todos'], ['falta', 'Me falta'], ['tengo', 'Lo tengo']];
  $('#estados').innerHTML = e.map(([k, t]) => `<button class="chip${st.estado === k ? ' on' : ''}" data-estado="${k}">${t}</button>`).join('');
}

function selector() {
  const sel = $('#serie');
  if (st.colec && !COLEC[st.colec]) st.colec = '';
  $('#orden').hidden = st.vista !== 'esp' || !!st.colec;
  // selector de colección española (Lista España): ver una colección entera y lo que te falta
  const sc = $('#coleccion');
  sc.hidden = st.vista !== 'esp';
  if (!sc.hidden) {
    sc.innerHTML = '<option value="">Todas las colecciones españolas</option>' + CAT.colecciones.map(x => {
      const a = x.c.filter(tengo).length;
      return `<option value="${esc(x.t)}">${esc(x.t)} · ${a}/${x.c.length}${a === x.c.length ? ' ✓' : ''}</option>`;
    }).join('');
    sc.value = st.colec;
  }
  $('#orden').value = st.orden;
  $('#sentido').textContent = st.sentido === 'desc' ? '↓ Más nuevo primero' : '↑ Más antiguo primero';
  if (st.vista === 'usa') {
    const grupos = GRUPOS.filter(([k]) => st.grupo === 'todo' || st.grupo === k);
    let h = `<option value="*">Todas las series (${st.grupo === 'todo' ? 'todo' : (GRUPOS.find(([k]) => k === st.grupo) || ['', ''])[1].toLowerCase()})</option>`;
    for (const [k, t] of grupos) {
      const ss = CAT.series.filter(s => grupoDe(s) === k).sort((a, b) => a.titulo.localeCompare(b.titulo));
      h += `<optgroup label="${t}">` + ss.map(s => { const [a, n] = progresoSerie(s.id); return `<option value="${s.id}">${esc(tituloSerie(s))} · ${a}/${n}${a === n ? ' ✓' : ''}</option>`; }).join('') + '</optgroup>';
    }
    sel.innerHTML = h;
    if (st.serie !== '*' && !grupos.some(([k]) => SERIE[st.serie] && grupoDe(SERIE[st.serie]) === k)) st.serie = '*';
    sel.value = st.serie; sel.hidden = false;
  } else if (st.vista === 'vertice') {
    sel.innerHTML = Object.keys(CAT.vertice).map(v => { const l = CAT.vertice[v]; const a = l.filter(tengo).length; return `<option value="${v}">${nombreComp(v)} · ${a}/${l.length}</option>`; }).join('');
    sel.value = st.vol; sel.hidden = false;
  } else sel.hidden = true;
}

// ------------------------------------------------------------ tarjetas
function tarjetaUSA(u) {
  const e = ESP[u.esp], t = tengo(u.esp), h = !t && enTomo(u.k), rv = notaRevisar(u.k);
  const tags = (h ? `<span class="tag o" title="${esc(loTienesEn(u.k))}">${esc(loTienesEn(u.k))}</span>` : '') + (rv ? `<span class="tag r" title="${esc(rv)}">a revisar</span>` : '');
  return `<div class="card ${t ? 'tengo' : h ? 'tengo otra' : 'falta'}" data-usa="${esc(u.k)}"><div class="cover">
    <img class="us" loading="lazy" src="${imgU(u)}" alt="" onerror="this.replaceWith(Object.assign(document.createElement('div'),{className:'ph',textContent:${esc(JSON.stringify(titUSA(u)))}}))">
    <div class="mini-es" title="${esc(e.n)}"><img loading="lazy" src="${imgE(e)}" alt=""></div>
    <button class="marca${t ? ' on' : h ? ' on otra' : ''}" data-tengo="${esc(u.esp)}" title="${t ? 'Lo tengo' : h ? 'Lo tienes en otra edición (pulsa para marcar este cómic español)' : 'Marcar como que lo tengo'}">✓</button></div>
    <h3 title="${esc(u.t)}">${esc(st.serie === '*' || st.q || u.serie !== st.serie ? titUSA(u) : '#' + u.num)}</h3>
    <p class="es">${tags}→ <b>${esc(e.n)}</b></p><p class="meta">${esc(e.ed)}${e.fecha ? ' · ' + esc(e.fecha) : ''}</p></div>`;
}

function etiquetas(e) {
  let h = '';
  if (e.vertice) h += `<span class="tag v">Vértice ${e.vertice.replace('v', 'vol.')}${e.extra ? ' · extra' : ''}</span>`;
  if (e.propio === 'jr') h += '<span class="tag v">John Romita · tuyo</span>';
  if (e.grupos.includes('familia') && !e.grupos.includes('principal')) h += '<span class="tag f">familia</span>';
  if (e.grupos.includes('apariciones') && !e.grupos.includes('principal') && !e.grupos.includes('familia')) h += '<span class="tag a">aparición</span>';
  if (e.grupos.includes('espanol')) h += '<span class="tag e">hecho en España</span>';
  return h;
}

// una sola fila de portadas USA, en pequeño, en la parte de abajo de la portada española
const TIRA_MAX = 5;
// las que ya habían salido antes en España van atenuadas
function tira(us, e) {
  if (!us.length) return '';
  const caben = us.length > TIRA_MAX ? TIRA_MAX - 1 : us.length;
  const re = u => e && u.esp !== e.c ? ' class="re"' : '';
  return `<div class="tira">${us.slice(0, caben).map(u => `<img loading="lazy"${re(u)} src="${imgU(u)}" alt="" title="${esc(titUSA(u))}${re(u) ? ' (ya publicado antes)' : ''}" onerror="this.style.visibility='hidden'">`).join('')}` +
    (us.length > caben ? `<span class="tira-mas" title="${esc(us.slice(caben).map(titUSA).join(', '))}">+${us.length - caben}</span>` : '') + '</div>';
}

const todoUS = e => (e.todo && e.todo.length ? e.todo : e.usa).map(k => USA_POR[k]).filter(Boolean);
const corto = u => titUSA(u).replace(/ Vol\.\d+/, '');
function tarjetaESP(e) {
  const t = tengo(e.c), o = otraEd(e), rv = revisarE(e);
  const us = e.usa.map(k => USA_POR[k]);
  const re = todoUS(e).filter(u => u.esp !== e.c);
  const lista = l => l.slice(0, 4).map(corto).join(', ') + (l.length > 4 ? ` y ${l.length - 4} más` : '');
  const resumen = us.length ? 'Trae: ' + lista(us) + (re.length ? ` · reedita ${re.length}` : '')
    : re.length ? 'Reedita: ' + lista(re) : (e.nota || 'Sin correspondencia USA');
  return `<div class="card ${t ? 'tengo' : o ? 'tengo otra' : 'falta'}" data-esp="${esc(e.c)}"><div class="cover">
    <img class="us" loading="lazy" src="${imgE(e)}" alt="" onerror="this.replaceWith(Object.assign(document.createElement('div'),{className:'ph',textContent:${esc(JSON.stringify(e.n))}}))">
    ${tira(todoUS(e), e)}
    <button class="marca${t ? ' on' : o ? ' on otra' : ''}" data-tengo="${esc(e.c)}" title="${t ? 'Lo tengo' : o ? 'Lo que trae ya lo tienes en otro tomo (pulsa para marcar este cómic)' : 'Marcar como que lo tengo'}">✓</button></div>
    <h3 title="${esc(e.n)}">${esc(e.n)}</h3><p class="es">${etiquetas(e)}${o ? `<span class="tag o" title="${esc(e.usa.map(loTienesEn).join(' · '))}">ya ${esc(loTienesEn(e.usa[0]))}${e.usa.length > 1 ? '…' : ''}</span>` : ''}${rv.length ? `<span class="tag r" title="${esc(rv.join(' '))}">a revisar</span>` : ''}${esc(resumen)}</p><p class="meta">${esc(e.ed)}${e.fecha ? ' · ' + esc(e.fecha) : ''}</p></div>`;
}

// ------------------------------------------------------------ vistas
function buscaUSA(u) { const e = ESP[u.esp]; return norm(u.t + ' ' + e.n + ' ' + e.ed).includes(norm(st.q)); }
function buscaESP(e) { return norm(e.n + ' ' + e.ed + ' ' + e.usa.map(k => USA_POR[k].t).join(' ')).includes(norm(st.q)); }

function pintar() {
  document.body.dataset.vista = st.vista;
  document.querySelectorAll('.views .nav').forEach(b => b.classList.toggle('active', b.dataset.view === st.vista));
  chips(); selector(); recordar();
  document.querySelectorAll('#formato [data-formato]').forEach(b => b.classList.toggle('on', b.dataset.formato === st.formato));
  $('#formato').hidden = st.vista !== 'usa';
  const grid = $('#grid'), barra = $('#barra');
  let html = '', total = 0, hechos = 0, mostrados = 0, base = [];
  if (st.vista === 'usa') {
    base = st.q || st.serie === '*' ? CAT.usa.filter(u => enGrupo(u) && (!st.q || buscaUSA(u))) : deSerie(st.serie);
    if (st.sentido === 'desc') base.reverse();
    grid.className = 'grid';
    if (st.formato === 'esp') {
      // formato España: los cómics españoles que cubren esta serie, en el orden de los números USA
      const esps = [...new Set(base.map(u => u.esp))].map(c => ESP[c]);
      // en el orden de los números USA, repitiendo el cómic si vuelve a hacer falta más adelante
      const secuencia = base.map(u => u.esp).filter((c, i, l) => c !== l[i - 1]).map(c => ESP[c]);
      const vis = secuencia.filter(e => pasaEstado(cubiertoE(e)));
      total = esps.length; hechos = esps.filter(cubiertoE).length;
      const parte = vis.slice(0, st.limite); mostrados = parte.length;
      html = parte.map(tarjetaESP).join('');
      // Vértice vol.1, aparte: extra para conseguir (lo que trae lo tienes en otra edición)
      const extras = [...new Set(base.filter(u => u.espV1).map(u => u.espV1))].map(c => ESP[c]).filter(e => pasaEstado(tengo(e.c)));
      if (extras.length && mostrados < st.limite) html += `<p class="tramo tramo-grid">Extra · Spiderman Vol.1 de Vértice (${extras.length})</p>` + extras.map(tarjetaESP).join('');
      $('#contador').textContent = `${hechos} de ${total} cómics españoles · cubren ${base.length} números USA` + (extras.length ? ` · aparte, ${extras.length} de Vértice vol.1 como extra` : '');
      $('#mas').hidden = vis.length <= st.limite;
    } else {
      const vis = base.filter(u => pasaEstado(cubiertoU(u)));
      total = base.length; hechos = base.filter(cubiertoU).length;
      const parte = vis.slice(0, st.limite); mostrados = parte.length;
      html = parte.map(tarjetaUSA).join('');
      $('#contador').textContent = `${hechos} de ${total} números USA cubiertos · ${new Set(base.map(u => u.esp)).size} cómics españoles`;
      $('#mas').hidden = vis.length <= st.limite;
    }
  } else if (st.vista === 'esp' && st.colec && COLEC[st.colec]) {
    // una colección española entera, en su orden
    const x = COLEC[st.colec];
    base = x.c.map(c => ESP[c]).filter(e => !st.q || buscaESP(e));
    if (st.sentido === 'desc') base.reverse();
    total = base.length; hechos = base.filter(e => tengo(e.c)).length;
    grid.className = 'grid';
    const vis = base.filter(e => pasaEstado(tengo(e.c)));
    const parte = vis.slice(0, st.limite); mostrados = parte.length;
    html = parte.map(tarjetaESP).join('');
    $('#contador').textContent = `${x.t}: tienes ${hechos} de ${total} · te faltan ${total - hechos}` + (x.completa ? '' : ' (solo los números con Spider-Man)');
    $('#mas').hidden = vis.length <= st.limite;
  } else if (st.vista === 'esp') {
    base = Object.values(ESP).filter(e => ((e.usa.length && (st.grupo === 'todo' || e.usa.some(k => enGrupo(USA_POR[k])))) || ((e.vertice || e.propio) && ['principal', 'todo'].includes(st.grupo))) && (!st.q || buscaESP(e)));
    total = base.length; hechos = base.filter(cubiertoE).length;
    const nOtra = base.filter(otraEd).length;
    const vis = base.filter(e => pasaEstado(cubiertoE(e)));
    const s = st.sentido === 'desc' ? -1 : 1;
    const num = e => parseFloat(e.num) || 0;
    grid.className = 'grouped';
    if (st.orden === 'fecha') {
      // por fecha: todo mezclado como salía al quiosco; en el mismo mes, primero la rama principal
      const lista = vis.slice().sort((a, b) => s * (fechaOrden(a) - fechaOrden(b)) || rama(a) - rama(b) || nombreCol(a).localeCompare(nombreCol(b)) || num(a) - num(b));
      const anos = new Map();
      for (const e of lista.slice(0, st.limite)) { const k = e.ano || 'Sin fecha'; if (!anos.has(k)) anos.set(k, []); anos.get(k).push(e); }
      mostrados = Math.min(lista.length, st.limite);
      for (const [ano, l] of anos) {
        const delAno = base.filter(e => (e.ano || 'Sin fecha') === ano);
        html += `<section class="grupo-col"><h2>${esc(ano)} <small>tienes ${delAno.filter(cubiertoE).length} de ${delAno.length}</small></h2><div class="grid">${l.map(e => tarjetaESP(e, true)).join('')}</div></section>`;
      }
    } else {
      // por colección: primero la línea de Amazing Spider-Man siguiendo la numeración americana, luego sus Annuals,
      // y después el resto de cómics agrupados por colección española (sin repetir los ya puestos)
      const visto = new Set();
      if (st.orden === 'coleccion' && ['principal', 'todo'].includes(st.grupo)) {
        const enVis = new Set(vis.map(e => e.c));
        const bloques = bloquesASM();
        for (const b of bloques) {
          const tramos = s < 0 ? b.tramos.slice().reverse() : b.tramos;
          let cab = false;
          for (const t of tramos) {
            const us = s < 0 ? t.usa.slice().reverse() : t.usa;
            // cada número americano con su cómic español, aunque ese cómic ya haya salido en otro tramo
            // (solo no se repite cuando dos números seguidos van en el mismo cómic)
            const base0 = [], enTramo = new Set();
            let prev = null;
            for (const u of us) {
              if (enVis.has(u.esp) && u.esp !== prev) { base0.push(ESP[u.esp]); enTramo.add(u.esp); }
              prev = u.esp; visto.add(u.esp);
              // tus tomos de John Romita, junto al primer número americano que traen
              for (const c of PROPIO_POR_USA[u.k] || []) if (!enTramo.has(c) && enVis.has(c)) { visto.add(c); enTramo.add(c); base0.push(ESP[c]); }
            }
            const lista = base0, unicos = [...enTramo].map(c => ESP[c]);
            if (!lista.length || mostrados >= st.limite) continue;
            if (!cab) { html += `<p class="tramo">${esc(b.titulo)}</p>`; cab = true; }
            const parte = lista.slice(0, st.limite - mostrados); mostrados += parte.length;
            html += `<section class="grupo-col"><h2>${esc(t.titulo)} <small>${unicos.length} ${unicos.length === 1 ? 'cómic español' : 'cómics españoles'} · tienes ${unicos.filter(cubiertoE).length}</small></h2><div class="grid">${parte.map(e => tarjetaESP(e)).join('')}</div></section>`;
          }
          // aunque el límite corte la página, lo de este bloque no se repite abajo
          for (const t of b.tramos) for (const u of t.usa) visto.add(u.esp);
        }
        // Vértice vol.1, aparte: extra para conseguir
        const extras = vis.filter(e => e.extra && !visto.has(e.c)).sort((a, b) => s * ((parseFloat(a.num) || 0) - (parseFloat(b.num) || 0)));
        if (extras.length && mostrados < st.limite) {
          const parte = extras.slice(0, st.limite - mostrados); mostrados += parte.length;
          html += `<p class="tramo">Extra · Spiderman Vol.1 de Vértice</p><section class="grupo-col"><h2>Spiderman Vol.1 · Vértice <small>lo que trae lo tienes en otra edición (sobre todo Vértice vol.3) · tienes ${extras.filter(e => tengo(e.c)).length} de ${extras.length}</small></h2><div class="grid">${parte.map(e => tarjetaESP(e)).join('')}</div></section>`;
        }
        for (const e of extras) visto.add(e.c);
        if (mostrados < st.limite) html += '<p class="tramo">Otras colecciones</p>';
      }
      const cols = new Map();
      for (const e of vis.filter(e => !visto.has(e.c))) { const k = claveCol(e); if (!cols.has(k)) cols.set(k, []); cols.get(k).push(e); }
      const lista = [...cols.values()].map(l => l.sort((a, b) => s * (num(a) - num(b) || fechaOrden(a) - fechaOrden(b))));
      const primera = l => Math.min(...l.map(fechaOrden));
      lista.sort(st.orden === 'titulo'
        ? (a, b) => s * nombreCol(a[0]).localeCompare(nombreCol(b[0]))
        : (a, b) => s * (primera(a) - primera(b)));
      for (const l of lista) {
        if (mostrados >= st.limite) break;
        const parte = l.slice(0, st.limite - mostrados); mostrados += parte.length;
        const todos = base.filter(e => claveCol(e) === claveCol(l[0]) && !visto.has(e.c));
        const fs = todos.map(fechaOrden), ini = todos[fs.indexOf(Math.min(...fs))], fin = todos[fs.indexOf(Math.max(...fs))];
        html += `<section class="grupo-col"><h2>${esc(nombreCol(l[0]))} <small>${esc(l[0].ed)} · ${esc(ini.fecha)}${ini !== fin ? ' – ' + esc(fin.fecha) : ''} · tienes ${todos.filter(cubiertoE).length} de ${todos.length}</small></h2><div class="grid">${parte.map(e => tarjetaESP(e)).join('')}</div></section>`;
      }
    }
    $('#contador').textContent = `Necesitas ${total} cómics españoles · tienes ${hechos - nOtra}${nOtra ? ` · ${nOtra} ya los tienes en otra edición` : ''} · te faltan ${total - hechos}`;
    $('#mas').hidden = vis.length <= st.limite;
  } else if (st.vista === 'vertice') {
    base = (CAT.vertice[st.vol] || []).map(c => ESP[c]).filter(e => !st.q || buscaESP(e));
    if (st.sentido === 'desc') base.reverse();
    total = base.length; hechos = base.filter(e => tengo(e.c)).length;
    grid.className = 'grid';
    html = base.filter(e => pasaEstado(tengo(e.c))).map(tarjetaESP).join('');
    $('#contador').textContent = `${nombreComp(st.vol)}: tienes ${hechos} de ${total}`;
    $('#mas').hidden = true;
  } else {
    base = Object.values(ESP).filter(e => e.grupos.includes('espanol'));
    total = base.length; hechos = base.filter(e => tengo(e.c)).length;
    grid.className = 'grouped';
    html = `<p class="aviso">Historietas de Spider-Man hechas en España, sin equivalente americano. Ediciones Recreativas (ERSA) publicó en 1981-1982 tres libros de historieta de producción española, sin autores acreditados; un cuarto, «El escorpión», se anunció pero no llegó a salir (Tebeosfera).</p><div class="grid">${base.filter(e => pasaEstado(tengo(e.c))).map(tarjetaESP).join('')}</div>`;
    $('#contador').textContent = `Tienes ${hechos} de ${total}`;
    $('#mas').hidden = true;
  }
  barra.hidden = !total;
  barra.firstElementChild.style.width = (total ? 100 * hechos / total : 0) + '%';
  grid.innerHTML = html || '<p class="empty">Nada que mostrar con estos filtros.</p>';
  const nEsp = Object.values(ESP).filter(e => (e.usa.length || e.vertice || e.propio) && !cubiertoE(e)).length;
  $('#espCount').textContent = nEsp || '';
  resumen();
}

function resumen() {
  const usaP = CAT.usa.filter(u => grupoDe(SERIE[u.serie]) === 'principal');
  const espP = new Set(usaP.map(u => u.esp));
  const t = Object.keys(MARCA.tengo).length;
  $('#summary').innerHTML = `<b>${CAT.usa.length}</b> números USA en <b>${CAT.series.length}</b> series. Para tener el primer número español de cada uno de Peter Parker hacen falta <b>${espP.size}</b> cómics; con la familia arácnida y las apariciones en otras series, <b>${new Set(CAT.usa.map(u => u.esp)).size}</b>. Marcados como tuyos: <b>${t}</b>.` + (MARCA.historia ? ` Números USA que tienes en alguna edición (compendio): <b>${Object.keys(MARCA.historia).length}</b>.` : '') + (MARCA.whakoom_fecha ? `<br><small>Última importación de Whakoom: ${esc(MARCA.whakoom_fecha)}</small>` : '');
}

// ------------------------------------------------------------ ficha
function fichaESP(c, desdeUsa) {
  const e = ESP[c], t = tengo(c);
  const u = desdeUsa ? USA_POR[desdeUsa] : null;
  const us = e.usa.map(k => USA_POR[k]);
  let h = `<div class="ficha"><div class="par">` +
    (u ? `<figure><img src="${imgU(u)}" data-zoom alt=""><figcaption>USA · ${esc(titUSA(u))}</figcaption></figure>` : '') +
    `<figure><img src="${imgE(e)}" data-zoom alt=""><figcaption>España · ${us.length ? 'primera edición' : 'reedición'}</figcaption></figure>` +
    (!u && todoUS(e)[0] ? `<figure><img src="${imgU(todoUS(e)[0])}" data-zoom alt=""><figcaption>USA · ${esc(titUSA(todoUS(e)[0]))}</figcaption></figure>` : '') +
    `</div><h2>${esc(e.n)}</h2><p class="sub">${etiquetas(e)}${esc(e.ed)}${e.fecha ? ' · ' + esc(e.fecha) : ''}</p>`;
  if (e.nota) h += `<p class="aviso">${esc(e.nota)}</p>`;
  if (u && u.espV1) h += `<p class="aviso">Primera edición en España: ${esc(ESP[u.espV1].n)} (Vértice), que va aparte como extra. Aquí cuenta ${esc(e.n)}.</p>`;
  if (u && !t && enTomo(u.k)) h += `<p class="aviso">Este número americano ya ${esc(loTienesEn(u.k))}.</p>`;
  else if (!u && otraEd(e)) h += `<p class="aviso">Este cómic no lo tienes, pero todo lo que publica por primera vez ya lo tienes en otros tomos: ${esc([...new Set(e.usa.map(k => dondeLoTienes(k) || 'tu compendio'))].join(' · '))}.</p>`;
  for (const x of (u ? [u.k] : e.usa)) if (notaRevisar(x)) h += `<p class="aviso">A revisar · ${esc(titUSA(USA_POR[x]))}: ${esc(notaRevisar(x))}</p>`;
  h += `<div class="acciones"><button class="primary${t ? ' on' : ''}" data-tengo="${esc(c)}">${t ? '✓ Lo tengo' : 'Marcar: lo tengo'}</button><a href="${esc(e.ficha)}" target="_blank" rel="noopener"><button>Ficha española ↗</button></a>` +
    (u && u.ficha ? `<a href="${esc(u.ficha)}" target="_blank" rel="noopener"><button>Ficha USA ↗</button></a>` : '') + '</div>';
  if (MARCA.whakoom && MARCA.whakoom[c]) h += `<p class="fine">En Whakoom: ${esc(MARCA.whakoom[c])}</p>`;
  if (u && u.resto.length) h += `<p class="aviso">Este número americano trae más historias, y alguna salió antes en otro sitio: ${u.resto.map(x => esc(ESP[x] ? ESP[x].n : x)).join(', ')}. Aquí cuenta la historia principal.</p>`;
  if (us.length) h += `<h3 class="md-rel-title">Es la primera edición española de ${us.length === 1 ? 'este número' : `estos ${us.length} números`} USA</h3><div class="lista-usa">` +
    us.map(x => `<button data-zoomsrc="${imgU(x)}"><img loading="lazy" src="${imgU(x)}" alt="">${esc(titUSA(x))}</button>`).join('') + '</div>';
  const re = todoUS(e).filter(x => x.esp !== c);
  if (re.length) h += `<h3 class="md-rel-title">${us.length ? 'También trae' : 'Trae'} ${re.length === 1 ? 'este número USA, que ya había salido' : `estos ${re.length} números USA, que ya habían salido`} antes en España</h3><div class="lista-usa">` +
    re.map(x => `<button data-zoomsrc="${imgU(x)}"><img loading="lazy" class="re" src="${imgU(x)}" alt="">${esc(titUSA(x))}<small class="antes">1ª vez: ${esc(ESP[x.esp].n)} (${esc(ESP[x.esp].ed)}${ESP[x.esp].fecha ? ', ' + esc(ESP[x.esp].fecha) : ''})</small></button>`).join('') + '</div>';
  $('#detailContent').innerHTML = h + '</div>';
  if (!$('#detail').open) $('#detail').showModal();
}

async function marcar(c) {
  const v = !tengo(c);
  try {
    await api('/api/tengo', {c, v});
    if (v) MARCA.tengo[c] = new Date().toISOString().slice(0, 10); else delete MARCA.tengo[c];
    recalcTomos();
    const y = window.scrollY; pintar(); window.scrollTo(0, y);
    if ($('#detail').open) fichaESP(c, $('#detail').dataset.usa || null);
  } catch (e) { toast(e.message); }
}

// ------------------------------------------------------------ eventos
function enlazar() {
  document.querySelector('.views').addEventListener('click', e => { const b = e.target.closest('[data-view]'); if (!b) return; st.vista = b.dataset.view; st.limite = LOTE; pintar(); window.scrollTo(0, 0); });
  $('#grupos').addEventListener('click', e => { const b = e.target.closest('[data-grupo]'); if (!b) return; st.grupo = b.dataset.grupo; st.limite = LOTE; pintar(); });
  $('#estados').addEventListener('click', e => { const b = e.target.closest('[data-estado]'); if (!b) return; st.estado = b.dataset.estado; st.limite = LOTE; pintar(); });
  $('#serie').addEventListener('change', e => { if (st.vista === 'vertice') st.vol = e.target.value; else st.serie = e.target.value; st.limite = LOTE; pintar(); window.scrollTo(0, 0); });
  $('#orden').addEventListener('change', e => { st.orden = e.target.value; st.limite = LOTE; pintar(); });
  $('#coleccion').addEventListener('change', e => { st.colec = e.target.value; st.limite = LOTE; pintar(); window.scrollTo(0, 0); });
  $('#sentido').addEventListener('click', () => { st.sentido = st.sentido === 'desc' ? 'asc' : 'desc'; st.limite = LOTE; pintar(); });
  $('#formato').addEventListener('click', e => { const b = e.target.closest('[data-formato]'); if (!b) return; st.formato = b.dataset.formato; st.limite = LOTE; pintar(); });
  let tq; $('#search').addEventListener('input', e => { clearTimeout(tq); tq = setTimeout(() => { st.q = e.target.value.trim(); st.limite = LOTE; pintar(); }, 200); });
  $('#mas').addEventListener('click', () => { st.limite += LOTE; const y = window.scrollY; pintar(); window.scrollTo(0, y); });
  $('#grid').addEventListener('click', e => {
    const m = e.target.closest('[data-tengo]'); if (m) { e.stopPropagation(); return marcar(m.dataset.tengo); }
    const cu = e.target.closest('[data-usa]'); if (cu) { const u = USA_POR[cu.dataset.usa]; $('#detail').dataset.usa = u.k; return fichaESP(u.esp, u.k); }
    const ce = e.target.closest('[data-esp]'); if (ce) { $('#detail').dataset.usa = ''; return fichaESP(ce.dataset.esp); }
  });
  $('#detailContent').addEventListener('click', e => {
    const m = e.target.closest('[data-tengo]'); if (m) return marcar(m.dataset.tengo);
    const z = e.target.closest('[data-zoom],[data-zoomsrc]'); if (z) { $('#zoom img').src = z.dataset.zoomsrc || z.src; $('#zoom').hidden = false; }
  });
  $('#zoom').addEventListener('click', () => $('#zoom').hidden = true);
  $('#closeDetail').addEventListener('click', () => $('#detail').close());
  $('#detail').addEventListener('click', e => { if (e.target === $('#detail')) $('#detail').close(); });
  $('#infoBtn').addEventListener('click', () => { const p = $('#infoPanel'); p.hidden = !p.hidden; $('#infoBtn').setAttribute('aria-expanded', String(!p.hidden)); });
  $('#wkFile').addEventListener('change', async e => {
    const f = e.target.files[0]; if (!f) return;
    $('#wkRes').textContent = 'Leyendo el Excel…';
    try {
      const b64 = MOVIL ? '' : await new Promise(ok => { const r = new FileReader(); r.onload = () => ok(String(r.result).split(',')[1]); r.readAsDataURL(f); });
      const r = await api('/api/whakoom', MOVIL ? {archivo: f} : {xlsx: b64});
      MARCA = await api('/api/marcas'); recalcTomos();
      $('#wkRes').innerHTML = `${r.spider} cómics arácnidos en tu comicteca; reconocidos ${r.casados} (${r.nuevos} nuevos marcados).` +
        (r.sin_casar.length ? `<details><summary>${r.sin_casar.length} sin reconocer (reediciones u otras ediciones que no hacen falta, o nombres distintos)</summary>${r.sin_casar.map(esc).join('<br>')}</details>` : '');
      pintar();
    } catch (err) { $('#wkRes').textContent = err.message; }
    e.target.value = '';
  });
  document.addEventListener('keydown', e => { if (e.key === 'Escape') $('#zoom').hidden = true; });
  // portada que no carga: se prueba la de Marvel Fandom
  document.addEventListener('error', e => { const i = e.target; if (i.tagName === 'IMG' && ALT_IMG[i.src] && !i.dataset.alt) { i.dataset.alt = 1; i.src = ALT_IMG[i.src]; } }, true);
  // copia de tus marcas: para pasarlas del ordenador al móvil o al revés
  $('#expMarcas').addEventListener('click', () => {
    const a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob([JSON.stringify(MARCA)], {type: 'application/json'}));
    a.download = 'marcas-spider-' + new Date().toISOString().slice(0, 10) + '.json'; a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 4000);
  });
  $('#impMarcas').addEventListener('change', async e => {
    const f = e.target.files[0]; if (!f) return;
    try {
      const m = JSON.parse(await f.text());
      if (!m || typeof m.tengo !== 'object') throw new Error('Ese archivo no es una copia de tus marcas');
      if (!confirm(`¿Cargar esta copia (${Object.keys(m.tengo).length} cómics marcados)? Sustituye las marcas de ${MOVIL ? 'este móvil' : 'este ordenador'}.`)) return;
      await api('/api/marcas/cargar', m);
      MARCA = MOVIL ? m : await api('/api/marcas'); recalcTomos(); pintar(); toast('Marcas cargadas');
    } catch (err) { toast(err.message); }
    e.target.value = '';
  });
}

// ------------------------------------------------------------ Whakoom en el móvil (lo mismo que hace el programa del ordenador)
async function leerXlsx(archivo) {
  const buf = new Uint8Array(await archivo.arrayBuffer()), dv = new DataView(buf.buffer);
  let fin = buf.length - 22; while (fin >= 0 && dv.getUint32(fin, true) !== 0x06054b50) fin--;
  if (fin < 0) throw new Error('El archivo no es un Excel (.xlsx)');
  const n = dv.getUint16(fin + 10, true); let p = dv.getUint32(fin + 16, true); const ficheros = {};
  for (let i = 0; i < n; i++) {
    const met = dv.getUint16(p + 10, true), tam = dv.getUint32(p + 20, true), ln = dv.getUint16(p + 28, true), le = dv.getUint16(p + 30, true), lc = dv.getUint16(p + 32, true), off = dv.getUint32(p + 42, true);
    const nombre = new TextDecoder().decode(buf.subarray(p + 46, p + 46 + ln));
    ficheros[nombre] = {met, tam, off}; p += 46 + ln + le + lc;
  }
  const leer = async nombre => {
    const f = ficheros[nombre]; if (!f) return null;
    const ini = f.off + 30 + dv.getUint16(f.off + 26, true) + dv.getUint16(f.off + 28, true), datos = buf.subarray(ini, ini + f.tam);
    if (f.met === 0) return new TextDecoder().decode(datos);
    return new Response(new Blob([datos]).stream().pipeThrough(new DecompressionStream('deflate-raw'))).text();
  };
  const xml = t => new DOMParser().parseFromString(t, 'application/xml');
  const ss = [], sst = await leer('xl/sharedStrings.xml');
  if (sst) for (const si of xml(sst).getElementsByTagName('si')) ss.push([...si.getElementsByTagName('t')].map(t => t.textContent).join(''));
  const hoja = ficheros['xl/worksheets/sheet1.xml'] ? 'xl/worksheets/sheet1.xml' : Object.keys(ficheros).filter(k => k.startsWith('xl/worksheets/sheet')).sort()[0];
  const filas = [];
  for (const row of xml(await leer(hoja)).getElementsByTagName('row')) {
    const f = {};
    for (const c of row.getElementsByTagName('c')) {
      const col = (c.getAttribute('r') || '').replace(/\d+/g, ''), v = c.getElementsByTagName('v')[0], t = c.getAttribute('t');
      f[col] = (t === 's' && v ? ss[+v.textContent] : t === 'inlineStr' ? [...c.getElementsByTagName('t')].map(x => x.textContent).join('') : v ? v.textContent : '').trim();
    }
    filas.push(f);
  }
  if (!filas.length) return [];
  const cab = filas[0];
  return filas.slice(1).filter(f => Object.values(f).some(Boolean)).map(f => Object.fromEntries(Object.entries(f).filter(([k]) => k in cab).map(([k, v]) => [cab[k], v])));
}
// parecido entre dos textos, como SequenceMatcher.ratio() de Python
function parecido(a, b) {
  const bloques = (a0, a1, b0, b1) => {
    let mi = a0, mj = b0, mk = 0, prev = {};
    for (let i = a0; i < a1; i++) { const cur = {}; for (let j = b0; j < b1; j++) if (a[i] === b[j]) { const k = (prev[j - 1] || 0) + 1; cur[j] = k; if (k > mk) { mi = i - k + 1; mj = j - k + 1; mk = k; } } prev = cur; }
    return mk ? mk + (a0 < mi && b0 < mj ? bloques(a0, mi, b0, mj) : 0) + (mi + mk < a1 && mj + mk < b1 ? bloques(mi + mk, a1, mj + mk, b1) : 0) : 0;
  };
  return a.length + b.length ? 2 * bloques(0, a.length, 0, b.length) / (a.length + b.length) : 1;
}
const normW = s => norm(s).replace(/[^a-z0-9ñ]+/g, ' ').trim();
const volDe = t => (String(t).match(/vol\W*(\d+)/i) || [0, '1'])[1];
const sinVol = t => normW(String(t).replace(/\(.*?\)/g, ' ').replace(/vol\W*\d+/gi, ' ').replace(/Spider[- ]Man/g, 'Spiderman'));
function numNorm(n) { n = String(n ?? '').trim(); const x = parseFloat(n.replace(',', '.')); return /^-?[\d.,]+$/.test(n) && !isNaN(x) ? String(x) : normW(n); }
let INDICE_W = null;
function casarW(serie, numero, editorial) {
  if (!INDICE_W) { INDICE_W = {}; for (const e of Object.values(ESP)) (INDICE_W[numNorm(e.num)] = INDICE_W[numNorm(e.num)] || []).push(e); }
  const cands = INDICE_W[numNorm(numero)] || []; if (!cands.length) return null;
  let ed = normW(editorial).replace('ediciones ', '').replace('comics ', ''); if (ed.includes('planeta')) ed += ' forum';
  const partes = [serie, ...serie.split(/\s+\/\s+/).filter(x => x !== serie)];
  let mejor = null, puntos = 0;
  for (const parte of partes) {
    const base = sinVol(parte), vol = volDe(parte);
    for (const e of cands) {
      const pa = parecido(base, sinVol(e.col)); if (pa < .8) continue;
      let p = pa + (volDe(e.col) === vol ? .08 : 0); const ee = normW(e.ed || '');
      if (ee && ed && (ed.includes(ee.split(' ')[0]) || ee.includes(ed.split(' ')[0]))) p += .12;
      if (p > puntos) { mejor = e; puntos = p; }
    }
  }
  return mejor && puntos >= .9 ? mejor.c : null;
}
async function whakoomJS(archivo) {
  const filas = await leerXlsx(archivo);
  if (!filas.length || !('Series' in filas[0])) throw new Error('Este Excel no parece la comicteca de Whakoom (falta la columna Series)');
  const hoy = new Date().toISOString().slice(0, 10), r = {filas: filas.length, spider: 0, casados: 0, nuevos: 0, sin_casar: []};
  MARCA.whakoom = MARCA.whakoom || {};
  for (const f of filas) {
    const serie = f.Series || '', num = f.Number || '', ed = f.Publisher || '';
    if (!/spider|ara[ñn]a|venom|parker|team-up|carnage/i.test(serie + ' ' + (f.Title || ''))) continue;
    r.spider++;
    const c = casarW(serie, num, ed);
    if (!c) { r.sin_casar.push(`${serie} ${num}`.trim() + (ed ? ` (${ed})` : '')); continue; }
    r.casados++;
    if (!MARCA.tengo[c]) { MARCA.tengo[c] = 'whakoom ' + hoy; r.nuevos++; }
    MARCA.whakoom[c] = `${serie} ${num}`.trim();
  }
  MARCA.whakoom_fecha = hoy;
  return r;
}

iniciar().catch(e => { $('#grid').innerHTML = `<p class="empty">No se pudo cargar el catálogo: ${esc(e.message)}</p>`; });
