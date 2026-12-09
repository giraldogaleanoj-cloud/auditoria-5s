/* Tablero de resultados — Auditorías 5'S Planta Ensamble */
(function () {
  'use strict';
  const { AREAS, ESES, MESES } = LectorExcel;
  const G = Graficas;
  const { fmtPct, esc } = G;
  const CLAVE_LOCAL = 'r5s-datos-v1';
  const ITEMS_AREA = ESES.reduce((a, s) => a + s.items, 0); // 32

  const $ = (s, el = document) => el.querySelector(s);
  const $$ = (s, el = document) => [...el.querySelectorAll(s)];
  const vista = $('#vista');

  const st = {
    pub: null, local: null,
    vista: 'resumen', mes: null, comp: null, area: 'maq', rango: 12,
    reg: null, graficas: [],
  };

  /* ================= utilidades ================= */
  const cap = s => s.charAt(0).toUpperCase() + s.slice(1);
  function nombreMes(id, corto) {
    const [a, m] = id.split('-').map(Number);
    return corto ? cap(MESES[m - 1].slice(0, 3)) + ' ' + String(a).slice(2) : cap(MESES[m - 1]) + ' ' + a;
  }
  function sigMes(id) { let [a, m] = id.split('-').map(Number); m++; if (m > 12) { m = 1; a++; } return a + '-' + String(m).padStart(2, '0'); }
  function pts(d) {
    if (d == null || isNaN(d)) return '';
    const v = Math.round(d * 1000) / 10;
    const cls = v > 0 ? 'sube' : v < 0 ? 'baja' : 'igual';
    const ico = v > 0 ? '▲' : v < 0 ? '▼' : '●';
    return `<span class="delta ${cls}">${ico} ${v > 0 ? '+' : ''}${v.toLocaleString('es-CO')} pts</span>`;
  }
  const ICO_OK = '<svg viewBox="0 0 16 16"><path d="M3 8.5l3 3 7-7" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/></svg>';
  const ICO_X = '<svg viewBox="0 0 16 16"><path d="M8 3v6M8 12.5v.5" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"/></svg>';
  function chipMeta(v, meta) {
    if (v == null) return '';
    return v >= meta ? `<span class="chip ok">${ICO_OK}Cumple meta</span>` : `<span class="chip mal">${ICO_X}Bajo la meta</span>`;
  }
  function toast(msg) {
    const t = $('#toast'); t.textContent = msg; t.classList.add('ver');
    clearTimeout(toast.h); toast.h = setTimeout(() => t.classList.remove('ver'), 3200);
  }
  function descargar(nombre, contenido, tipo) {
    const url = URL.createObjectURL(new Blob([contenido], { type: tipo }));
    const a = Object.assign(document.createElement('a'), { href: url, download: nombre });
    document.body.appendChild(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 2000);
  }
  const oscuro = () => {
    const t = document.documentElement.getAttribute('data-theme');
    return t ? t === 'dark' : matchMedia('(prefers-color-scheme: dark)').matches;
  };

  /* ================= cálculos ================= */
  const datos = () => st.local || st.pub;
  const meses = () => datos().meses;
  const mesPorId = id => meses().find(m => m.id === id);

  function resArea(m, aid) {
    const a = m && m.areas[aid]; if (!a) return null;
    if (a.res != null) return a.res;
    if (a.c != null) return a.c / (a.c + a.nc);
    return null;
  }
  function general(m) {
    if (!m) return null;
    if (m.general != null) return m.general;
    let c = 0, t = 0;
    for (const a of AREAS) { const x = m.areas[a.id]; if (x && x.c != null) { c += x.c; t += x.c + x.nc; } }
    if (t) return c / t;
    const v = AREAS.map(a => resArea(m, a.id)).filter(x => x != null);
    return v.length ? v.reduce((p, q) => p + q, 0) / v.length : null;
  }
  const tieneTipo = m => m && AREAS.every(a => m.areas[a.id] && m.areas[a.id].tipo);
  function pctTipo(m, k, aid) {
    if (!m) return null;
    if (aid) { const t = m.areas[aid] && m.areas[aid].tipo; return t ? 1 - t[k] / ITEMS_AREA : null; }
    if (!tieneTipo(m)) return null;
    const suma = AREAS.reduce((p, a) => p + m.areas[a.id].tipo[k], 0);
    return 1 - suma / (ITEMS_AREA * AREAS.length);
  }
  const disciplina = (m, aid) => pctTipo(m, 'd', aid);
  const alcance = (m, aid) => pctTipo(m, 'a', aid);
  function totalNC(m) {
    if (!m) return null;
    let n = 0, ok = false;
    for (const a of AREAS) { const x = m.areas[a.id]; if (x && x.nc != null) { n += x.nc; ok = true; } }
    return ok ? n : null;
  }
  function resS(m, sid, aid) {
    if (!m) return null;
    let c = 0, t = 0;
    for (const a of (aid ? [{ id: aid }] : AREAS)) {
      const x = m.areas[a.id]; if (!x || !x.s || !x.s[sid]) continue;
      c += x.s[sid][0]; t += x.s[sid][0] + x.s[sid][1];
    }
    return t ? c / t : null;
  }
  const areasEnMeta = m => AREAS.filter(a => { const v = resArea(m, a.id); return v != null && v >= m.meta; }).length;

  /* ================= almacenamiento ================= */
  function cargarLocal() {
    try { const t = localStorage.getItem(CLAVE_LOCAL); return t ? JSON.parse(t) : null; } catch (e) { return null; }
  }
  function guardarLocal(d) {
    st.local = d;
    try { localStorage.setItem(CLAVE_LOCAL, JSON.stringify(d)); } catch (e) { toast('No se pudo guardar en este equipo.'); }
  }
  function borrarLocal() { st.local = null; try { localStorage.removeItem(CLAVE_LOCAL); } catch (e) {} }
  function copiaParaEditar() {
    const d = JSON.parse(JSON.stringify(datos()));
    d.base = st.pub ? st.pub.actualizado : null;
    d.origen = 'local';
    return d;
  }

  /* ================= navegación ================= */
  const VISTAS = [
    ['resumen', 'Resumen del mes'],
    ['historico', 'Histórico'],
    ['areas', 'Por área'],
    ['registrar', 'Registrar mes'],
    ['datos', 'Datos y publicación'],
  ];
  function pintarPestanas() {
    $('#pestanas').innerHTML = VISTAS.map(([id, n]) =>
      `<button class="pestana${id === 'registrar' || id === 'datos' ? ' ocultar-presentar' : ''}" role="tab" data-v="${id}" aria-selected="${st.vista === id}">${n}</button>`).join('');
  }
  function ir(v) {
    st.vista = v;
    try { history.replaceState(null, '', '#' + v); } catch (e) {}
    pintarPestanas(); render();
    vista.focus({ preventScroll: true });
  }
  $('#pestanas').addEventListener('click', e => { const b = e.target.closest('[data-v]'); if (b) ir(b.dataset.v); });

  function selectorMeses(nombre, valor, conNinguno) {
    const ops = meses().slice().reverse().map(m => `<option value="${m.id}"${m.id === valor ? ' selected' : ''}>${nombreMes(m.id)}</option>`).join('');
    return `<select data-sel="${nombre}">${conNinguno ? `<option value=""${!valor ? ' selected' : ''}>Sin comparación</option>` : ''}${ops}</select>`;
  }
  function controlesMes() {
    return `<div class="controles">
      <label class="campo"><span>Mes</span>${selectorMeses('mes', st.mes)}</label>
      <label class="campo"><span>Comparar con</span>${selectorMeses('comp', st.comp, true)}</label>
    </div>`;
  }
  vista.addEventListener('change', e => {
    const s = e.target.closest('[data-sel]'); if (!s) return;
    st[s.dataset.sel] = s.value || null;
    if (s.dataset.sel === 'mes' && st.comp === st.mes) st.comp = null;
    render();
  });

  /* ================= gráficas: montaje y tooltip ================= */
  function graf(id, fn) { st.graficas.push({ id, fn }); return `<div class="grafica" id="${id}"></div>`; }
  function montarGraficas() {
    for (const g of st.graficas) {
      const el = document.getElementById(g.id); if (!el) continue;
      const w = Math.max(260, Math.floor(el.clientWidth));
      el.innerHTML = g.fn(w);
    }
  }
  let tRes;
  addEventListener('resize', () => { clearTimeout(tRes); tRes = setTimeout(montarGraficas, 120); });
  matchMedia('(prefers-color-scheme: dark)').addEventListener?.('change', () => render());

  const tip = $('#tt');
  function mostrarTip(el, x, y) {
    let o; try { o = JSON.parse(decodeURIComponent(el.getAttribute('data-tt'))); } catch (e) { return; }
    tip.innerHTML = `<b>${esc(o.t)}</b>` + (o.f || []).map(([c, n, v]) => `<div class="fila-tt"><i style="background:${c}"></i><span>${esc(n)}</span><span>${esc(v)}</span></div>`).join('') + (o.n ? `<div style="opacity:.75;margin-top:3px">${esc(o.n)}</div>` : '');
    tip.hidden = false;
    const r = tip.getBoundingClientRect();
    let px = x + 14, py = y + 14;
    if (px + r.width > innerWidth - 8) px = x - r.width - 14;
    if (py + r.height > innerHeight - 8) py = y - r.height - 14;
    tip.style.left = Math.max(8, px) + 'px'; tip.style.top = Math.max(8, py) + 'px';
  }
  document.addEventListener('pointermove', e => {
    const el = e.target.closest && e.target.closest('[data-tt]');
    $$('.hit.activo').forEach(h => h !== el && h.classList.remove('activo'));
    if (!el) { tip.hidden = true; return; }
    el.classList.add('activo');
    mostrarTip(el, e.clientX, e.clientY);
  });
  document.addEventListener('pointerleave', () => { tip.hidden = true; });
  addEventListener('scroll', () => { tip.hidden = true; }, { passive: true });

  /* ================= vista: RESUMEN ================= */
  function vResumen() {
    const m = mesPorId(st.mes), c = st.comp ? mesPorId(st.comp) : null;
    const nomA = nombreMes(m.id), nomC = c ? nombreMes(c.id) : null;
    const gen = general(m), genC = general(c);
    const ultimos = meses().filter(x => x.id <= m.id).slice(-12);
    const dis = disciplina(m), alc = alcance(m), nc = totalNC(m);
    const enMeta = areasEnMeta(m);

    let h = `<div class="encabezado">
      <div><h2>Resultado ${esc(nomA)}</h2><p class="sub">${nomC ? 'Comparado con ' + esc(nomC) : 'Sin mes de comparación'} · Meta ${fmtPct(m.meta, 0)}</p></div>
      ${controlesMes()}
    </div>
    <div class="rejilla">
      <section class="tarjeta c6"><div class="hero">
        ${graf('g-vel', w => G.velocimetro({ valor: gen, meta: m.meta, w: Math.min(220, w) }))}
        <div>
          <div class="etq">Resultado general 5'S</div>
          <div class="grande">${fmtPct(gen)}</div>
          <div class="linea-info">${chipMeta(gen, m.meta)} ${c ? pts(gen - genC) + `<span class="sub" style="color:var(--tinta-2);font-size:12.5px">vs ${esc(nombreMes(c.id, true))} (${fmtPct(genC)})</span>` : ''}</div>
          <p class="nota">${enMeta} de ${AREAS.length} áreas en meta${nc != null ? ' · ' + nc + ' ítems no conformes de ' + ITEMS_AREA * AREAS.length : ''}</p>
        </div>
      </div></section>
      ${kpi('Disciplina', 'var(--s-dis)', dis, c ? disciplina(c) : null, ultimos.map(x => disciplina(x)), m.meta, 'g-kd', 'Ítems sin NC de disciplina')}
      ${kpi('Alcance', 'var(--s-alc)', alc, c ? alcance(c) : null, ultimos.map(x => alcance(x)), m.meta, 'g-ka', 'Ítems sin NC de alcance')}
      <section class="tarjeta c12">
        <header><div><h3>Resultado por área</h3><p class="sub">Porcentaje de ítems conformes sobre ${ITEMS_AREA} por área</p></div>
          <div class="leyenda">${c ? `<span><i style="background:var(--s-comp)"></i>${esc(nomC)}</span>` : ''}<span><i style="background:var(--s-actual)"></i>${esc(nomA)}</span><span><i class="discont"></i>Meta</span></div>
        </header>
        ${graf('g-areas', w => G.barrasArea({
          w, meta: m.meta, nomActual: nomA, nomComp: nomC,
          filas: AREAS.map(a => ({ nombre: a.nombre, actual: resArea(m, a.id), comp: c ? resArea(c, a.id) : null })),
        }))}
        ${c ? tablaVariacion(m, c) : ''}
      </section>`;

    const hayS = AREAS.some(a => m.areas[a.id].s);
    if (hayS) {
      h += `<section class="tarjeta c6">
          <header><div><h3>Resultado por S</h3><p class="sub">Todas las áreas juntas</p></div>
          <div class="leyenda">${c ? `<span><i style="background:var(--s-comp)"></i>${esc(nombreMes(c.id, true))}</span>` : ''}<span><i style="background:var(--s-actual)"></i>${esc(nombreMes(m.id, true))}</span></div></header>
          ${graf('g-s', w => G.barrasS({ w, h: 300, meta: m.meta, nomActual: nomA, nomComp: nomC, cats: ESES.map(s => ({ nombre: s.nombre, items: s.items, actual: resS(m, s.id), comp: c ? resS(c, s.id) : null })) }))}
        </section>
        <section class="tarjeta c6">
          <header><div><h3>Mapa de calor · área × S</h3><p class="sub">${esc(nomA)} · rojo bajo la meta, azul sobre la meta</p></div></header>
          ${mapaAreaS(m)}
        </section>`;
    }
    if (tieneTipo(m)) {
      h += `<section class="tarjeta c7">
          <header><div><h3>No conformidades por tipo</h3><p class="sub">${esc(nomA)} · cantidad de NC por área</p></div>
          <div class="leyenda">${G.TIPOS.map(t => `<span><i style="background:${t.color}"></i>${t.nombre}</span>`).join('')}</div></header>
          ${graf('g-nc', w => G.apiladoNC({ w, filas: AREAS.map(a => ({ nombre: a.nombre, ...m.areas[a.id].tipo })) }))}
        </section>
        <section class="tarjeta c5">
          <header><div><h3>Observaciones de alcance</h3><p class="sub">Detalle de las NC de alcance del mes</p></div></header>
          ${listaObs(m)}
        </section>`;
    }
    h += `</div>`;
    return h;
  }
  function kpi(nombre, color, v, vc, serie, meta, id, nota) {
    return `<section class="tarjeta c3 kpi">
      <div class="etq"><span class="punto" style="background:${color}"></span>${nombre}</div>
      <div class="valor">${fmtPct(v)}</div>
      <div class="detalle">${v != null ? chipMeta(v, meta) : '<span class="chip neutro">Sin datos este mes</span>'} ${v != null && vc != null ? pts(v - vc) : ''}</div>
      <div class="mini">${graf(id, w => G.minilinea({ valores: serie, color, meta, w }))}</div>
      <div class="detalle" style="margin-top:4px">${nota} · últimos meses</div>
    </section>`;
  }
  function tablaVariacion(m, c) {
    const filas = AREAS.map(a => ({ a, v: resArea(m, a.id), p: resArea(c, a.id) })).filter(x => x.v != null && x.p != null);
    filas.sort((x, y) => (y.v - y.p) - (x.v - x.p));
    const mejor = filas[0], peor = filas[filas.length - 1];
    if (!mejor) return '';
    return `<p class="sub" style="margin-top:10px;display:flex;gap:16px;flex-wrap:wrap">
      <span>Mayor mejora: <b style="color:var(--tinta)">${esc(mejor.a.nombre)}</b> ${pts(mejor.v - mejor.p)}</span>
      ${peor !== mejor ? `<span>Mayor caída: <b style="color:var(--tinta)">${esc(peor.a.nombre)}</b> ${pts(peor.v - peor.p)}</span>` : ''}
    </p>`;
  }
  function celda(v, meta, ttTxt) {
    if (v == null) return '<td class="vacio">—</td>';
    const { bg, fg } = G.colorCalor(v, meta, oscuro());
    return `<td style="background:${bg};color:${fg}"${ttTxt ? ` title="${esc(ttTxt)}"` : ''}>${Math.round(v * 100)}</td>`;
  }
  function escala(meta) {
    return `<div class="escala" style="margin-top:10px"><span>Bajo meta</span><span class="barra-esc" style="background:${G.escalaCSS(meta, oscuro())}"></span><span>100 %</span><span style="margin-left:6px">Valores en %</span></div>`;
  }
  function mapaAreaS(m) {
    let h = `<div class="desplaza"><table class="calor"><thead><tr><th></th>${ESES.map(s => `<th title="${s.items} ítems">${s.nombre.slice(0, 3)}.</th>`).join('')}<th>Total</th></tr></thead><tbody>`;
    for (const a of AREAS) {
      h += `<tr><th class="fila">${esc(a.nombre)}</th>`;
      for (const s of ESES) {
        const x = m.areas[a.id].s && m.areas[a.id].s[s.id];
        h += celda(resS(m, s.id, a.id), m.meta, x ? `${a.nombre} · ${s.nombre}: ${x[0]} de ${x[0] + x[1]} conformes` : '');
      }
      h += celda(resArea(m, a.id), m.meta) + '</tr>';
    }
    h += `<tr class="total"><th class="fila">General</th>${ESES.map(s => celda(resS(m, s.id), m.meta)).join('')}${celda(general(m), m.meta)}</tr>`;
    return h + `</tbody></table></div>` + escala(m.meta);
  }
  function listaObs(m) {
    if (!m.obs || !m.obs.length) return '<div class="vacio-msg">No hay observaciones registradas para este mes.</div>';
    const nom = id => (AREAS.find(a => a.id === id) || {}).nombre || id;
    return `<ul class="obs">${m.obs.map(o => `<li><span class="cant" title="Cantidad de NC">${o.cant}</span><div><div class="area">${esc(nom(o.area))}</div><div class="txt">${esc(o.texto)}</div></div></li>`).join('')}</ul>`;
  }

  /* ================= vista: HISTÓRICO ================= */
  function vHistorico() {
    const todos = meses();
    const lista = st.rango ? todos.slice(-st.rango) : todos;
    const etiquetas = lista.map(m => nombreMes(m.id, true));
    const titulos = lista.map(m => nombreMes(m.id));
    const conTipo = lista.some(tieneTipo);
    const series = [{ nombre: 'General', color: 'var(--s-gen)', valores: lista.map(general), grueso: 2.5 }];
    if (conTipo) {
      series.push({ nombre: 'Disciplina', color: 'var(--s-dis)', valores: lista.map(m => disciplina(m)) });
      series.push({ nombre: 'Alcance', color: 'var(--s-alc)', valores: lista.map(m => alcance(m)) });
    }
    const prom = lista.map(general).filter(v => v != null);
    const promedio = prom.reduce((a, b) => a + b, 0) / (prom.length || 1);
    const mejor = lista.reduce((a, m) => (general(m) > general(a) ? m : a), lista[0]);
    const peor = lista.reduce((a, m) => (general(m) < general(a) ? m : a), lista[0]);
    const enMeta = lista.filter(m => general(m) >= m.meta).length;

    let h = `<div class="encabezado">
      <div><h2>Histórico mensual</h2><p class="sub">${lista.length} meses · ${esc(titulos[0])} a ${esc(titulos[titulos.length - 1])}</p></div>
      <div class="controles"><div class="campo"><span>Periodo</span><div class="segmento" role="group">
        ${[[6, '6 meses'], [12, '12 meses'], [0, 'Todo']].map(([v, n]) => `<button data-rango="${v}" aria-pressed="${st.rango === v}">${n}</button>`).join('')}
      </div></div></div>
    </div>
    <div class="rejilla">
      ${mini('Promedio del periodo', fmtPct(promedio), '')}
      ${mini('Meses en meta', `${enMeta} de ${lista.length}`, '')}
      ${mini('Mejor mes', fmtPct(general(mejor)), esc(nombreMes(mejor.id)))}
      ${mini('Mes más bajo', fmtPct(general(peor)), esc(nombreMes(peor.id)))}
      <section class="tarjeta c12">
        <header><div><h3>Tendencia del resultado</h3><p class="sub">Resultado general${conTipo ? ', disciplina y alcance (desde que se registra el tipo de NC)' : ''}</p></div>
          <div class="leyenda">${series.map(s => `<span><i class="linea" style="background:${s.color}"></i>${s.nombre}</span>`).join('')}<span><i class="discont"></i>Meta</span></div></header>
        ${graf('g-tend', w => G.lineas({ w, etiquetas, titulos, series, meta: lista.map(m => m.meta), h: w < 520 ? 240 : 320 }))}
      </section>
      <section class="tarjeta c12">
        <header><div><h3>Mapa de calor · área × mes</h3><p class="sub">Resultado de cada área por mes</p></div></header>
        <div class="desplaza"><table class="calor"><thead><tr><th></th>${lista.map(m => `<th>${esc(nombreMes(m.id, true))}</th>`).join('')}</tr></thead><tbody>
        ${AREAS.map(a => `<tr><th class="fila">${esc(a.nombre)}</th>${lista.map(m => celda(resArea(m, a.id), m.meta, `${a.nombre} · ${nombreMes(m.id)}`)).join('')}</tr>`).join('')}
        <tr class="total"><th class="fila">General</th>${lista.map(m => celda(general(m), m.meta)).join('')}</tr>
        </tbody></table></div>
        ${escala(lista[lista.length - 1].meta)}
      </section>
      <section class="tarjeta c12">
        <header><div><h3>Tabla de resultados</h3><p class="sub">Valores bajo la meta en rojo</p></div>
          <button class="btn ocultar-presentar" data-acc="csv">${icoDesc}Descargar CSV</button></header>
        <div class="desplaza">${tablaHistorico(lista)}</div>
      </section>
    </div>`;
    return h;
  }
  const icoDesc = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 4v11m0 0l-4.5-4.5M12 15l4.5-4.5M5 19h14" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"/></svg>';
  function mini(etq, valor, sub) {
    return `<section class="tarjeta c3 kpi"><div class="etq">${etq}</div><div class="valor">${valor}</div><div class="detalle">${sub || '&nbsp;'}</div></section>`;
  }
  function tablaHistorico(lista) {
    const td = (v, meta) => `<td class="${v != null && v < meta ? 'bajo' : ''}">${fmtPct(v)}</td>`;
    return `<table class="tabla"><thead><tr><th>Mes</th>${AREAS.map(a => `<th>${esc(a.nombre)}</th>`).join('')}<th>General</th><th>Disciplina</th><th>Alcance</th><th>Meta</th></tr></thead><tbody>
      ${lista.slice().reverse().map(m => `<tr><td>${esc(nombreMes(m.id))}</td>${AREAS.map(a => td(resArea(m, a.id), m.meta)).join('')}${td(general(m), m.meta)}${td(disciplina(m), m.meta)}${td(alcance(m), m.meta)}<td>${fmtPct(m.meta, 0)}</td></tr>`).join('')}
    </tbody></table>`;
  }
  vista.addEventListener('click', e => {
    const r = e.target.closest('[data-rango]'); if (r) { st.rango = +r.dataset.rango; render(); }
    const ar = e.target.closest('[data-area]'); if (ar) { st.area = ar.dataset.area; render(); }
  });

  /* ================= vista: POR ÁREA ================= */
  function vAreas() {
    const m = mesPorId(st.mes), c = st.comp ? mesPorId(st.comp) : null;
    const a = AREAS.find(x => x.id === st.area);
    const lista = meses().filter(x => x.id <= m.id).slice(-12);
    const v = resArea(m, a.id), vc = c ? resArea(c, a.id) : null;
    const vals = lista.map(x => resArea(x, a.id)).filter(x => x != null);
    const prom = vals.reduce((p, q) => p + q, 0) / (vals.length || 1);
    const enMeta = lista.filter(x => resArea(x, a.id) >= x.meta).length;
    const ranking = AREAS.map(x => ({ id: x.id, v: resArea(m, x.id) })).sort((p, q) => q.v - p.v);
    const puesto = ranking.findIndex(x => x.id === a.id) + 1;
    const xa = m.areas[a.id];

    let h = `<div class="encabezado">
      <div><h2>${esc(a.nombre)}</h2><p class="sub">${esc(nombreMes(m.id))}${c ? ' comparado con ' + esc(nombreMes(c.id)) : ''}</p></div>
      ${controlesMes()}
    </div>
    <div class="chips" style="margin-bottom:16px">${AREAS.map(x => `<button data-area="${x.id}" aria-pressed="${x.id === a.id}">${esc(x.nombre)}</button>`).join('')}</div>
    <div class="rejilla">
      <section class="tarjeta c3 kpi"><div class="etq">Resultado del mes</div><div class="valor">${fmtPct(v)}</div><div class="detalle">${chipMeta(v, m.meta)} ${vc != null ? pts(v - vc) : ''}</div></section>
      ${mini('Puesto entre áreas', `${puesto}.º de ${AREAS.length}`, xa.c != null ? `${xa.c} conformes · ${xa.nc} no conformes` : '')}
      ${mini('Promedio 12 meses', fmtPct(prom), `${enMeta} de ${lista.length} meses en meta`)}
      ${mini('No conformidades por tipo', xa.tipo ? String(xa.tipo.a + xa.tipo.ad + xa.tipo.d) : '—', xa.tipo ? `Alcance ${xa.tipo.a} · A y D ${xa.tipo.ad} · Disciplina ${xa.tipo.d}` : 'Sin registro de tipo este mes')}
      <section class="tarjeta c7">
        <header><div><h3>Tendencia del área</h3><p class="sub">Comparada con el resultado general de la planta</p></div>
          <div class="leyenda"><span><i class="linea" style="background:var(--s-actual)"></i>${esc(a.nombre)}</span><span><i class="linea" style="background:var(--s-comp)"></i>General planta</span><span><i class="discont"></i>Meta</span></div></header>
        ${graf('g-at', w => G.lineas({ w, etiquetas: lista.map(x => nombreMes(x.id, true)), titulos: lista.map(x => nombreMes(x.id)),
          series: [{ nombre: a.nombre, color: 'var(--s-actual)', valores: lista.map(x => resArea(x, a.id)), grueso: 2.5 }, { nombre: 'General planta', color: 'var(--s-comp)', valores: lista.map(general) }],
          meta: lista.map(x => x.meta), h: 280 }))}
      </section>
      <section class="tarjeta c5">
        <header><div><h3>Resultado por S</h3><p class="sub">${esc(a.nombre)}</p></div>
        <div class="leyenda">${c ? `<span><i style="background:var(--s-comp)"></i>${esc(nombreMes(c.id, true))}</span>` : ''}<span><i style="background:var(--s-actual)"></i>${esc(nombreMes(m.id, true))}</span></div></header>
        ${xa.s ? graf('g-as', w => G.barrasS({ w, h: 280, meta: m.meta, nomActual: nombreMes(m.id), nomComp: c ? nombreMes(c.id) : null,
          cats: ESES.map(s => ({ nombre: s.nombre, items: s.items, actual: resS(m, s.id, a.id), comp: c ? resS(c, s.id, a.id) : null })) })) : '<div class="vacio-msg">Este mes no tiene el detalle por S.</div>'}
      </section>
      <section class="tarjeta c12">
        <header><div><h3>Detalle por S · últimos meses</h3><p class="sub">Conformes sobre el total de ítems de cada S</p></div></header>
        <div class="desplaza"><table class="calor"><thead><tr><th></th>${lista.map(x => `<th>${esc(nombreMes(x.id, true))}</th>`).join('')}</tr></thead><tbody>
          ${ESES.map(s => `<tr><th class="fila">${s.nombre} <span style="color:var(--tinta-3);font-size:11.5px">(${s.items})</span></th>${lista.map(x => { const d = x.areas[a.id].s && x.areas[a.id].s[s.id]; return celda(resS(x, s.id, a.id), x.meta, d ? `${d[0]} de ${d[0] + d[1]} conformes` : ''); }).join('')}</tr>`).join('')}
          <tr class="total"><th class="fila">Total área</th>${lista.map(x => celda(resArea(x, a.id), x.meta)).join('')}</tr>
        </tbody></table></div>
        ${escala(m.meta)}
      </section>
      ${(m.obs || []).some(o => o.area === a.id) ? `<section class="tarjeta c12"><header><div><h3>Observaciones de alcance</h3><p class="sub">${esc(nombreMes(m.id))}</p></div></header>${listaObs({ obs: m.obs.filter(o => o.area === a.id) })}</section>` : ''}
    </div>`;
    return h;
  }

  /* ================= vista: REGISTRAR MES ================= */
  function nuevoBorrador(id) {
    const ex = mesPorId(id);
    const ult = meses()[meses().length - 1];
    if (ex) {
      const b = JSON.parse(JSON.stringify(ex));
      for (const a of AREAS) {
        const x = b.areas[a.id] || (b.areas[a.id] = {});
        if (!x.s) x.s = Object.fromEntries(ESES.map(s => [s.id, [s.items, 0]]));
        if (!x.tipo) x.tipo = { a: 0, ad: 0, d: 0 };
      }
      b.obs = b.obs || [];
      b.existe = true;
      return b;
    }
    return {
      id, meta: ult ? ult.meta : 0.8, existe: false, obs: [],
      areas: Object.fromEntries(AREAS.map(a => [a.id, { s: Object.fromEntries(ESES.map(s => [s.id, [s.items, 0]])), tipo: { a: 0, ad: 0, d: 0 } }])),
    };
  }
  function recalcular(b) {
    for (const a of AREAS) {
      const x = b.areas[a.id];
      x.c = ESES.reduce((p, s) => p + x.s[s.id][0], 0);
      x.nc = ESES.reduce((p, s) => p + x.s[s.id][1], 0);
      x.res = x.c / (x.c + x.nc);
    }
    let c = 0, t = 0; for (const a of AREAS) { c += b.areas[a.id].c; t += b.areas[a.id].c + b.areas[a.id].nc; }
    b.general = c / t;
  }
  function vRegistrar() {
    if (!st.reg) st.reg = nuevoBorrador(sigMes(meses()[meses().length - 1].id));
    const b = st.reg; recalcular(b);
    const [anio, mm] = b.id.split('-').map(Number);
    const anioAct = new Date().getFullYear();
    const anios = []; for (let y = 2025; y <= anioAct + 2; y++) anios.push(y);

    let h = `<div class="encabezado">
      <div><h2>Registrar resultados de un mes</h2><p class="sub">Marque las no conformidades de cada S por área. Los porcentajes se calculan solos.</p></div>
      <div class="controles">
        <label class="campo"><span>Mes</span><select id="regMes">${MESES.map((n, i) => `<option value="${i + 1}"${i + 1 === mm ? ' selected' : ''}>${cap(n)}</option>`).join('')}</select></label>
        <label class="campo"><span>Año</span><select id="regAnio">${anios.map(y => `<option${y === anio ? ' selected' : ''}>${y}</option>`).join('')}</select></label>
        <label class="campo"><span>Meta %</span><input type="number" id="regMeta" min="0" max="100" step="1" value="${Math.round(b.meta * 100)}" style="width:80px"></label>
      </div>
    </div>
    ${b.existe ? `<div class="aviso" style="padding:0;margin:0 0 14px"><div>Este mes ya existe: está editando sus valores. Al guardar se reemplazan.</div></div>` : ''}
    <div class="reg-resumen">
      <div><div class="sub" style="margin:0;font-size:12px;color:var(--tinta-2);text-transform:uppercase;letter-spacing:.5px;font-weight:600">Resultado general · ${esc(nombreMes(b.id))}</div>
        <div style="display:flex;gap:10px;align-items:center"><span class="gen" id="regGen">${fmtPct(b.general)}</span><span id="regChip">${chipMeta(b.general, b.meta)}</span></div></div>
      <div class="acc">
        ${b.existe ? '<button class="btn peligro" data-acc="reg-borrar">Eliminar mes</button>' : ''}
        <button class="btn" data-acc="reg-limpiar">Reiniciar formulario</button>
        <button class="btn pri" data-acc="reg-guardar">${ICO_OK.replace('viewBox', 'width="16" height="16" viewBox')}Guardar mes</button>
      </div>
    </div>
    <div class="areas-form">
      ${AREAS.map(a => {
        const x = b.areas[a.id];
        return `<section class="tarjeta area-form" data-af="${a.id}">
          <h3><span>${esc(a.nombre)}</span><span class="pct" data-pct="${a.id}">${fmtPct(x.res)}</span></h3>
          <div class="filas-s">
            ${ESES.map(s => { const [c, nc] = x.s[s.id]; return `<div class="fila-s">
              <div class="n">${s.nombre}<small>${s.items} ítems</small></div>
              <div><div class="paso"><button type="button" data-paso="-1" data-a="${a.id}" data-s="${s.id}" aria-label="Menos NC"${nc <= 0 ? ' disabled' : ''}>−</button><output>${nc}</output><button type="button" data-paso="1" data-a="${a.id}" data-s="${s.id}" aria-label="Más NC"${nc >= s.items ? ' disabled' : ''}>+</button></div><div class="paso-etq">No conformes</div></div>
              <div class="res"><b>${c}</b>/${s.items}<br>${Math.round(c / s.items * 100)} %</div>
            </div>`; }).join('')}
          </div>
          <div class="seccion-titulo">No conformidades por tipo</div>
          <div class="tipos">
            ${[['a', 'Alcance'], ['ad', 'Alc. y disc.'], ['d', 'Disciplina']].map(([k, n]) => `<label>${n}<input type="number" min="0" max="${ITEMS_AREA}" value="${x.tipo[k]}" data-tipo="${k}" data-a="${a.id}"></label>`).join('')}
          </div>
          <div class="seccion-titulo">Observaciones de alcance</div>
          <div class="obs-form">
            ${b.obs.map((o, i) => o.area !== a.id ? '' : `<div class="fila-obs"><input type="number" min="1" value="${o.cant}" data-obs-cant="${i}" title="Cantidad" aria-label="Cantidad"><input type="text" value="${esc(o.texto)}" data-obs-txt="${i}" placeholder="Descripción de la NC"><button class="quitar" type="button" data-obs-quitar="${i}" aria-label="Quitar">✕</button></div>`).join('')}
            <button class="enlace-btn" type="button" data-obs-add="${a.id}">+ Agregar observación</button>
          </div>
        </section>`;
      }).join('')}
    </div>`;
    return h;
  }
  function actualizarResumenReg() {
    const b = st.reg; recalcular(b);
    $('#regGen').textContent = fmtPct(b.general);
    $('#regChip').innerHTML = chipMeta(b.general, b.meta);
    for (const a of AREAS) { const el = $(`[data-pct="${a.id}"]`); if (el) el.textContent = fmtPct(b.areas[a.id].res); }
  }
  vista.addEventListener('click', e => {
    if (st.vista !== 'registrar') return;
    const b = st.reg;
    const p = e.target.closest('[data-paso]');
    if (p) {
      const s = ESES.find(x => x.id === p.dataset.s), par = b.areas[p.dataset.a].s[s.id];
      const nc = Math.max(0, Math.min(s.items, par[1] + +p.dataset.paso));
      b.areas[p.dataset.a].s[s.id] = [s.items - nc, nc];
      const fila = p.closest('.fila-s');
      fila.querySelector('output').textContent = nc;
      fila.querySelector('[data-paso="-1"]').disabled = nc <= 0;
      fila.querySelector('[data-paso="1"]').disabled = nc >= s.items;
      fila.querySelector('.res').innerHTML = `<b>${s.items - nc}</b>/${s.items}<br>${Math.round((s.items - nc) / s.items * 100)} %`;
      actualizarResumenReg();
      return;
    }
    const add = e.target.closest('[data-obs-add]');
    if (add) { b.obs.push({ area: add.dataset.obsAdd, cant: 1, texto: '' }); render(); const ins = $$(`[data-obs-txt]`); ins.length && ins[ins.length - 1] && $(`[data-obs-txt="${b.obs.length - 1}"]`).focus(); return; }
    const q = e.target.closest('[data-obs-quitar]');
    if (q) { b.obs.splice(+q.dataset.obsQuitar, 1); render(); return; }
  });
  vista.addEventListener('input', e => {
    if (st.vista !== 'registrar') return;
    const b = st.reg, t = e.target;
    if (t.dataset.tipo) b.areas[t.dataset.a].tipo[t.dataset.tipo] = Math.max(0, parseInt(t.value, 10) || 0);
    else if (t.dataset.obsCant != null) b.obs[+t.dataset.obsCant].cant = Math.max(1, parseInt(t.value, 10) || 1);
    else if (t.dataset.obsTxt != null) b.obs[+t.dataset.obsTxt].texto = t.value;
    else if (t.id === 'regMeta') { const v = parseFloat(t.value); if (!isNaN(v)) { b.meta = Math.max(0, Math.min(100, v)) / 100; actualizarResumenReg(); } }
  });
  vista.addEventListener('change', e => {
    if (st.vista !== 'registrar') return;
    if (e.target.id === 'regMes' || e.target.id === 'regAnio') {
      const id = $('#regAnio').value + '-' + String($('#regMes').value).padStart(2, '0');
      st.reg = nuevoBorrador(id); render();
    }
  });
  function guardarMes() {
    const b = st.reg; recalcular(b);
    const d = copiaParaEditar();
    const m = {
      id: b.id, meta: b.meta, general: b.general, hoja: b.hoja || null, manual: true,
      areas: Object.fromEntries(AREAS.map(a => { const x = b.areas[a.id]; return [a.id, { res: x.res, c: x.c, nc: x.nc, s: x.s, tipo: { ...x.tipo } }]; })),
      obs: b.obs.filter(o => o.texto.trim()).map(o => ({ area: o.area, cant: o.cant, texto: o.texto.trim() })),
    };
    d.meses = d.meses.filter(x => x.id !== m.id).concat(m).sort((p, q) => p.id.localeCompare(q.id));
    d.actualizado = new Date().toISOString();
    guardarLocal(d);
    st.mes = m.id;
    const idx = d.meses.findIndex(x => x.id === m.id);
    st.comp = idx > 0 ? d.meses[idx - 1].id : null;
    st.reg = null;
    toast(nombreMes(m.id) + ' guardado en este equipo.');
    avisoFuente(); ir('resumen');
  }

  /* ================= vista: DATOS ================= */
  function vDatos() {
    const d = datos();
    const fecha = s => s ? new Date(s).toLocaleString('es-CO', { dateStyle: 'medium', timeStyle: 'short' }) : '—';
    const ico = p => `<span class="ico"><svg viewBox="0 0 24 24" aria-hidden="true">${p}</svg></span>`;
    return `<div class="encabezado"><div><h2>Datos y publicación</h2><p class="sub">Cargue el Excel del mes o publique los datos para que todos vean lo mismo.</p></div></div>
    <div class="rejilla">
      <section class="tarjeta c7">
        <header><div><h3>Fuente de los datos</h3></div></header>
        <div class="estado-fuente" style="margin-bottom:14px">
          ${st.local ? '<span class="chip neutro">Datos modificados en este equipo</span>' : '<span class="chip ok">' + ICO_OK + 'Datos publicados</span>'}
          <span>${d.meses.length} meses · último: <b style="color:var(--tinta)">${esc(nombreMes(d.meses[d.meses.length - 1].id))}</b> · actualizado ${esc(fecha(d.actualizado))}</span>
        </div>
        <div class="lista-acc">
          <div class="acc-fila">${ico('<path d="M6 3h9l4 4v14H6zM14 3v5h5M9 13l3 3 3-3M12 16V10" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round"/>')}
            <div><b>Cargar el Excel de auditorías</b><span>Lee las hojas “Histórico” y “Datos Aud.” del archivo .xlsx y actualiza todo el tablero.</span></div>
            <button class="btn pri" data-acc="excel">Elegir archivo .xlsx</button></div>
          <div class="acc-fila">${ico('<path d="M12 3v12m0 0l-4-4m4 4l4-4M5 19h14" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/>')}
            <div><b>Descargar datos.json</b><span>El archivo que se sube al repositorio para publicar los datos a todos.</span></div>
            <button class="btn" data-acc="json">Descargar</button></div>
          <div class="acc-fila">${ico('<path d="M4 5h16v14H4zM4 10h16M10 10v9" fill="none" stroke="currentColor" stroke-width="1.8"/>')}
            <div><b>Descargar tabla en CSV</b><span>Resultados por área y mes para abrir en Excel.</span></div>
            <button class="btn" data-acc="csv">Descargar</button></div>
          <div class="acc-fila">${ico('<path d="M12 21V9m0 0l-4 4m4-4l4 4M5 5h14" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/>')}
            <div><b>Restaurar desde un respaldo .json</b><span>Carga un datos.json descargado antes.</span></div>
            <button class="btn" data-acc="json-in">Elegir archivo</button></div>
          ${st.local ? `<div class="acc-fila">${ico('<path d="M4 12a8 8 0 1 0 3-6.2M4 4v4h4" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/>')}
            <div><b>Volver a los datos publicados</b><span>Descarta los cambios hechos en este equipo.</span></div>
            <button class="btn peligro" data-acc="reset">Descartar cambios</button></div>` : ''}
        </div>
      </section>
      <section class="tarjeta c5">
        <header><div><h3>Cómo publicar para todos</h3><p class="sub">Lo que se carga o registra aquí solo se ve en este equipo hasta que se publica.</p></div></header>
        <ol class="pasos-pub">
          <li>Cargue el Excel o registre el mes en esta página.</li>
          <li>Pulse <b>Descargar datos.json</b>.</li>
          <li>En GitHub abra el repositorio <b>auditoria-5s</b> → carpeta <b>resultados</b> → <b>Add file → Upload files</b>.</li>
          <li>Suba el datos.json (reemplaza el anterior) y pulse <b>Commit changes</b>.</li>
          <li>En uno o dos minutos todos ven los datos nuevos en el mismo enlace.</li>
        </ol>
      </section>
    </div>`;
  }
  function csv() {
    const filas = [['Mes', ...AREAS.map(a => a.nombre), 'General', 'Disciplina', 'Alcance', 'Meta']];
    const p = v => v == null ? '' : (Math.round(v * 10000) / 100).toString().replace('.', ',');
    for (const m of meses()) filas.push([nombreMes(m.id), ...AREAS.map(a => p(resArea(m, a.id))), p(general(m)), p(disciplina(m)), p(alcance(m)), p(m.meta)]);
    return '﻿' + filas.map(f => f.map(c => /[;"\n]/.test(c) ? '"' + c.replace(/"/g, '""') + '"' : c).join(';')).join('\r\n');
  }
  async function cargarExcel(file) {
    toast('Leyendo ' + file.name + '…');
    try {
      const d = await LectorExcel.interpretar(await file.arrayBuffer());
      d.base = st.pub ? st.pub.actualizado : null; d.origen = 'local'; d.archivo = file.name;
      guardarLocal(d);
      fijarMesesPorDefecto(true);
      avisoFuente();
      toast(`Excel cargado: ${d.meses.length} meses, último ${nombreMes(d.meses[d.meses.length - 1].id)}.`);
      ir('resumen');
    } catch (err) {
      console.error(err);
      toast('No se pudo leer el Excel: ' + (err.message || err));
    }
  }
  async function cargarJson(file) {
    try {
      const d = JSON.parse(await file.text());
      if (!d || !Array.isArray(d.meses) || !d.meses.length) throw new Error('formato no válido');
      d.origen = 'local'; d.base = st.pub ? st.pub.actualizado : null;
      guardarLocal(d); fijarMesesPorDefecto(true); avisoFuente();
      toast('Respaldo cargado.'); ir('resumen');
    } catch (err) { toast('El archivo no es un respaldo válido.'); }
  }
  $('#archivoExcel').addEventListener('change', e => { const f = e.target.files[0]; e.target.value = ''; if (f) cargarExcel(f); });
  $('#archivoJson').addEventListener('change', e => { const f = e.target.files[0]; e.target.value = ''; if (f) cargarJson(f); });

  document.addEventListener('click', e => {
    const b = e.target.closest('[data-acc]'); if (!b) return;
    const a = b.dataset.acc;
    if (a === 'excel') $('#archivoExcel').click();
    else if (a === 'json-in') $('#archivoJson').click();
    else if (a === 'json') { const d = JSON.parse(JSON.stringify(datos())); delete d.base; d.origen = 'publicado'; d.actualizado = new Date().toISOString(); descargar('datos.json', JSON.stringify(d), 'application/json'); }
    else if (a === 'csv') descargar('Resultados 5S Planta Ensamble.csv', csv(), 'text/csv;charset=utf-8');
    else if (a === 'reset') { if (confirm('¿Descartar los cambios de este equipo y volver a los datos publicados?')) { borrarLocal(); fijarMesesPorDefecto(true); avisoFuente(); toast('Se restauraron los datos publicados.'); render(); } }
    else if (a === 'usar-pub') { borrarLocal(); fijarMesesPorDefecto(true); avisoFuente(); render(); }
    else if (a === 'reg-guardar') guardarMes();
    else if (a === 'reg-limpiar') { st.reg = nuevoBorrador(st.reg.id); render(); }
    else if (a === 'reg-borrar') {
      if (!confirm('¿Eliminar ' + nombreMes(st.reg.id) + ' de los datos de este equipo?')) return;
      const d = copiaParaEditar(); d.meses = d.meses.filter(x => x.id !== st.reg.id);
      if (!d.meses.length) { toast('Debe quedar al menos un mes.'); return; }
      guardarLocal(d); st.reg = null; fijarMesesPorDefecto(true); avisoFuente(); toast('Mes eliminado.'); render();
    }
    else if (a === 'ir-datos') ir('datos');
  });

  function avisoFuente() {
    const av = $('#aviso');
    if (!st.local) { av.hidden = true; av.innerHTML = ''; return; }
    const pubNuevo = st.pub && st.local.base && st.pub.actualizado > st.local.base;
    av.hidden = false;
    av.innerHTML = `<div class="ocultar-presentar">${pubNuevo
      ? 'Hay datos publicados más recientes que los de este equipo.'
      : 'Está viendo datos cargados o editados en este equipo; los demás no los ven hasta que se publiquen.'}
      <button class="btn" data-acc="${pubNuevo ? 'usar-pub' : 'ir-datos'}">${pubNuevo ? 'Usar los publicados' : 'Cómo publicar'}</button></div>`;
  }

  /* ================= render general ================= */
  function fijarMesesPorDefecto(forzar) {
    const ms = meses();
    if (forzar || !mesPorId(st.mes)) st.mes = ms[ms.length - 1].id;
    if (forzar || (st.comp && !mesPorId(st.comp))) { const i = ms.findIndex(m => m.id === st.mes); st.comp = i > 0 ? ms[i - 1].id : null; }
  }
  function render() {
    st.graficas = [];
    tip.hidden = true;
    const fn = { resumen: vResumen, historico: vHistorico, areas: vAreas, registrar: vRegistrar, datos: vDatos }[st.vista] || vResumen;
    vista.innerHTML = fn();
    montarGraficas();
  }

  /* tema */
  const ICO_SOL = '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="4" fill="none" stroke="currentColor" stroke-width="1.8"/><path d="M12 2v2M12 20v2M2 12h2M20 12h2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/></svg>';
  const ICO_LUNA = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M20 14.5A8 8 0 0 1 9.5 4 8 8 0 1 0 20 14.5z" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round"/></svg>';
  function pintarTema() { $('#btnTema').innerHTML = oscuro() ? ICO_SOL : ICO_LUNA; }
  $('#btnTema').addEventListener('click', () => {
    const nuevo = oscuro() ? 'light' : 'dark';
    document.documentElement.setAttribute('data-theme', nuevo);
    try { localStorage.setItem('a5s-theme', nuevo); } catch (e) {}
    pintarTema(); render();
  });

  /* presentación */
  $('#btnPresentar').addEventListener('click', () => {
    const on = !document.body.classList.contains('presentar');
    document.body.classList.toggle('presentar', on);
    if (on) { document.documentElement.requestFullscreen?.().catch(() => {}); if (st.vista === 'registrar' || st.vista === 'datos') st.vista = 'resumen'; toast('Modo presentación: use ← → para cambiar de sección. Esc para salir.'); }
    else if (document.fullscreenElement) document.exitFullscreen?.();
    pintarPestanas(); render();
  });
  document.addEventListener('fullscreenchange', () => {
    if (!document.fullscreenElement && document.body.classList.contains('presentar')) { document.body.classList.remove('presentar'); pintarPestanas(); render(); }
  });
  document.addEventListener('keydown', e => {
    if (!document.body.classList.contains('presentar') || /INPUT|SELECT|TEXTAREA/.test(e.target.tagName)) return;
    const orden = ['resumen', 'historico', 'areas'];
    const i = orden.indexOf(st.vista);
    if (e.key === 'ArrowRight') ir(orden[(i + 1) % orden.length]);
    if (e.key === 'ArrowLeft') ir(orden[(i + orden.length - 1) % orden.length]);
  });

  addEventListener('hashchange', () => { const h = location.hash.slice(1); if (h !== st.vista && VISTAS.some(v => v[0] === h) && datos()) ir(h); });

  /* arranque */
  async function iniciar() {
    pintarTema();
    const h = location.hash.slice(1);
    if (VISTAS.some(v => v[0] === h)) st.vista = h;
    try {
      const r = await fetch('datos.json', { cache: 'no-cache' });
      if (!r.ok) throw new Error(r.status);
      st.pub = await r.json();
    } catch (e) { st.pub = null; }
    st.local = cargarLocal();
    if (!st.pub && !st.local) {
      vista.innerHTML = `<div class="tarjeta" style="max-width:560px;margin:40px auto;text-align:center"><h3>No se pudieron cargar los datos publicados</h3><p class="sub" style="margin:8px 0 16px">Revise la conexión o cargue el Excel de auditorías directamente.</p><button class="btn pri" data-acc="excel">Cargar Excel .xlsx</button></div>`;
      return;
    }
    fijarMesesPorDefecto(true);
    pintarPestanas(); avisoFuente(); render();
  }
  iniciar();
})();
