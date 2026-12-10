/* Diagramas de flujo — Planta Ensamble */
(function () {
  'use strict';
  const D = Dibujo, { TIPOS, esc } = D;
  const CLAVE = 'flujo-planta-v1';
  const $ = (s, el = document) => el.querySelector(s);
  const $$ = (s, el = document) => [...el.querySelectorAll(s)];
  const vista = $('#vista');
  const st = { pub: null, local: null, vista: 'planta', area: null, zoom: 1, grande: null };
  const ESTADOS = [['pendiente', 'Pendiente'], ['progreso', 'En progreso'], ['listo', 'Terminada']];
  const nuevoId = p => p + Math.random().toString(36).slice(2, 8);

  /* ---------- utilidades ---------- */
  function toast(msg) {
    const t = $('#toast'); t.textContent = msg; t.classList.add('ver');
    clearTimeout(toast.h); toast.h = setTimeout(() => t.classList.remove('ver'), 3000);
  }
  function descargar(nombre, contenido, tipo) {
    const blob = contenido instanceof Blob ? contenido : new Blob([contenido], { type: tipo });
    const url = URL.createObjectURL(blob);
    const a = Object.assign(document.createElement('a'), { href: url, download: nombre });
    document.body.appendChild(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 2000);
  }
  const oscuro = () => { const t = document.documentElement.getAttribute('data-theme'); return t ? t === 'dark' : matchMedia('(prefers-color-scheme: dark)').matches; };
  const tema = () => D.TEMAS[oscuro() ? 'oscuro' : 'claro'];
  const nombreArchivo = s => s.normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^\w .-]+/g, '').trim() || 'diagrama';
  const fecha = s => s ? new Date(s).toLocaleString('es-CO', { dateStyle: 'medium', timeStyle: 'short' }) : '—';

  /* ---------- datos ---------- */
  const datos = () => st.local || st.pub;
  const areaPorId = id => datos().areas.find(a => a.id === id);
  function nombreNodo(id) {
    const a = areaPorId(id); if (a) return a.nombre;
    const e = (datos().externos || []).find(x => x.id === id); return e ? e.nombre : id;
  }
  const recibeDe = id => datos().flujos.filter(f => f.a === id).map(f => f.de);
  const entregaA = id => datos().flujos.filter(f => f.de === id).map(f => f.a);
  function editable() {
    if (!st.local) { st.local = JSON.parse(JSON.stringify(st.pub)); st.local.base = st.pub.actualizado; }
    return st.local;
  }
  function guardar() {
    const d = st.local; if (!d) return;
    d.actualizado = new Date().toISOString();
    try { localStorage.setItem(CLAVE, JSON.stringify(d)); } catch (e) { toast('No se pudo guardar en este equipo.'); }
    avisoFuente();
  }
  function resumen(a) {
    const c = Object.fromEntries(TIPOS.map(t => [t.id, 0]));
    let tiempo = 0, dist = 0;
    for (const p of a.pasos) { c[p.tipo] = (c[p.tipo] || 0) + 1; tiempo += parseFloat(p.tiempo) || 0; dist += parseFloat(p.dist) || 0; }
    return { c, tiempo: Math.round(tiempo * 10) / 10, dist: Math.round(dist * 10) / 10 };
  }
  const ctxArea = a => ({ recibeDe: recibeDe(a.id).map(nombreNodo), entregaA: entregaA(a.id).map(nombreNodo) });

  /* ---------- navegación ---------- */
  const VISTAS = [['planta', 'Planta'], ['area', 'Llenar área'], ['documento', 'Documento final'], ['datos', 'Datos y publicación']];
  function pintarPestanas() {
    $('#pestanas').innerHTML = VISTAS.map(([id, n]) => `<button class="pestana" role="tab" data-v="${id}" aria-selected="${st.vista === id}">${n}</button>`).join('');
  }
  function ir(v, area) {
    st.vista = v; if (area) st.area = area;
    if (!st.area || !areaPorId(st.area)) st.area = datos().areas[0] && datos().areas[0].id;
    try { history.replaceState(null, '', '#' + v + (v === 'area' && st.area ? '/' + st.area : '')); } catch (e) {}
    pintarPestanas(); render(); scrollTo(0, 0);
  }
  $('#pestanas').addEventListener('click', e => { const b = e.target.closest('[data-v]'); if (b) ir(b.dataset.v); });

  function chipEstado(est) {
    const n = (ESTADOS.find(x => x[0] === est) || ESTADOS[0])[1];
    const cls = { listo: 'ok', progreso: 'prog', pendiente: 'neutro' }[est] || 'neutro';
    return `<span class="chip ${cls}"><i class="pto"></i>${n}</span>`;
  }

  /* ================= PLANTA ================= */
  function vPlanta() {
    const d = datos(), T = tema();
    const listos = d.areas.filter(a => a.estado === 'listo').length;
    const totPasos = d.areas.reduce((x, a) => x + a.pasos.length, 0);
    const mapa = D.mapaPlanta(d, T, { titulo: 'Flujo de la ' + (d.planta || 'planta'), enlaces: true });
    st.mapa = mapa;
    return `<div class="encabezado">
      <div><h2>Levantamiento de procesos</h2><p class="sub">Llene el proceso de cada área; al terminar, el diagrama de toda la planta se arma solo.</p></div>
      <div class="controles"><button class="btn" data-acc="agregar-area">+ Agregar área</button><button class="btn pri" data-acc="ir-doc">Ver documento final</button></div>
    </div>
    <section class="tarjeta avance">
      <div><div class="etq-may">Avance</div><div class="avance-num"><b>${listos}</b> de ${d.areas.length} áreas terminadas</div></div>
      <div class="barra-avance" role="progressbar" aria-valuemin="0" aria-valuemax="${d.areas.length}" aria-valuenow="${listos}">
        ${d.areas.map(a => `<span class="seg ${a.estado}" title="${esc(a.nombre)}"></span>`).join('')}
      </div>
      <div class="sub">${totPasos} pasos registrados en total</div>
    </section>
    <div class="grid-areas">
      ${d.areas.map((a, i) => {
        const r = resumen(a);
        return `<button class="tarjeta area-card" data-abrir="${a.id}">
          <div class="ac-top"><span class="ac-num">${i + 1}</span>${chipEstado(a.estado)}</div>
          <div class="ac-nom">${esc(a.nombre)}</div>
          <div class="ac-meta">${a.pasos.length ? `${a.pasos.length} pasos${r.tiempo ? ' · ' + r.tiempo + ' min' : ''}` : 'Sin pasos todavía'}</div>
          <div class="ac-tipos">${TIPOS.filter(t => r.c[t.id]).map(t => `<span title="${t.nombre}">${D.iconoTipo(t.id, D.TEMAS[oscuro() ? 'oscuro' : 'claro'])}${r.c[t.id]}</span>`).join('')}</div>
          <div class="ac-rel">${recibeDe(a.id).length || entregaA(a.id).length ? `${recibeDe(a.id).length} entradas · ${entregaA(a.id).length} salidas` : 'Conexiones sin definir'}</div>
          <span class="ac-ir">${a.pasos.length ? 'Continuar' : 'Empezar'} →</span>
        </button>`;
      }).join('')}
    </div>
    <section class="tarjeta" style="margin-top:16px">
      <header><div><h3>Diagrama de la planta</h3><p class="sub">Cada recuadro es un área; las flechas salen de “Recibe de” y “Entrega a”. Toque un área para abrirla.</p></div>
        <div class="controles"><button class="btn" data-acc="mapa-grande">Ver en grande</button><button class="btn" data-acc="mapa-png">Descargar imagen</button></div></header>
      <div class="lienzo mapa">${mapa.svg}</div>
    </section>
    <section class="tarjeta" style="margin-top:16px">
      <header><div><h3>Puntos fuera de las áreas</h3><p class="sub">Orígenes o destinos del material que no son áreas de la planta (almacén, otra planta, despacho…)</p></div></header>
      <div class="externos">
        ${d.externos.map(x => `<div class="ext-fila"><input type="text" value="${esc(x.nombre)}" data-ext="${x.id}" aria-label="Nombre"><button class="btn" data-ext-borrar="${x.id}" aria-label="Quitar">Quitar</button></div>`).join('')}
        <button class="enlace-btn" data-acc="agregar-ext">+ Agregar punto</button>
      </div>
    </section>`;
  }

  /* ================= EDITOR DE ÁREA ================= */
  function vArea() {
    const d = datos(), a = areaPorId(st.area), i = d.areas.indexOf(a);
    const otros = d.areas.filter(x => x.id !== a.id).map(x => ({ id: x.id, nombre: x.nombre })).concat(d.externos.map(x => ({ id: x.id, nombre: x.nombre, ext: true })));
    const rd = recibeDe(a.id), ea = entregaA(a.id);
    const chips = (lista, sel, rel) => lista.map(o => `<button type="button" class="${o.ext ? 'ext' : ''}" data-rel="${rel}" data-nodo="${o.id}" aria-pressed="${sel.includes(o.id)}">${esc(o.nombre)}</button>`).join('');
    return `<div class="encabezado">
      <div><p class="sub" style="margin:0 0 2px">Área ${i + 1} de ${d.areas.length}</p><h2>${esc(a.nombre)}</h2></div>
      <div class="controles">
        <label class="campo"><span>Área</span><select data-sel-area>${d.areas.map(x => `<option value="${x.id}"${x.id === a.id ? ' selected' : ''}>${esc(x.nombre)}</option>`).join('')}</select></label>
        <label class="campo"><span>Estado</span><select data-af="estado">${ESTADOS.map(([v, n]) => `<option value="${v}"${a.estado === v ? ' selected' : ''}>${n}</option>`).join('')}</select></label>
      </div>
    </div>
    <div class="editor">
      <div class="col-form">
        <section class="tarjeta">
          <header><div><h3>1. Datos del área</h3></div></header>
          <div class="form-2">
            <label class="campo"><span>Nombre del área</span><input type="text" data-af="nombre" value="${esc(a.nombre)}"></label>
            <label class="campo"><span>Quién hace el levantamiento</span><input type="text" data-af="responsable" value="${esc(a.responsable)}" placeholder="Nombre y cargo"></label>
          </div>
        </section>
        <section class="tarjeta">
          <header><div><h3>2. Entradas y salidas</h3><p class="sub">Con esto se conectan las áreas en el diagrama de la planta.</p></div></header>
          <label class="campo"><span>¿Qué recibe el área?</span><input type="text" data-af="recibe" value="${esc(a.recibe)}" placeholder="Ej.: núcleos y bobinas"></label>
          <div class="campo" style="margin-top:10px"><span>Recibe de</span><div class="chips">${chips(otros, rd, 'de')}</div></div>
          <label class="campo" style="margin-top:14px"><span>¿Qué entrega el área?</span><input type="text" data-af="entrega" value="${esc(a.entrega)}" placeholder="Ej.: parte activa ensamblada"></label>
          <div class="campo" style="margin-top:10px"><span>Entrega a</span><div class="chips">${chips(otros, ea, 'a')}</div></div>
        </section>
        <section class="tarjeta">
          <header><div><h3>3. Pasos del proceso</h3><p class="sub">En orden, desde que llega el material hasta que sale. Elija el tipo de cada paso.</p></div></header>
          <div class="leyenda-tipos">${TIPOS.map(t => `<span title="${esc(t.ayuda)}">${D.iconoTipo(t.id, tema())}${t.nombre}</span>`).join('')}</div>
          <ol class="pasos" id="pasos">
            ${a.pasos.map((p, k) => pasoHTML(a, p, k)).join('') || '<li class="vacio-msg" style="list-style:none">Todavía no hay pasos. Agregue el primero.</li>'}
          </ol>
          <div class="agregar-rapido">
            <span class="sub">Agregar paso:</span>
            ${TIPOS.map(t => `<button type="button" class="btn" data-agregar="${t.id}">${D.iconoTipo(t.id, tema())}${t.nombre}</button>`).join('')}
          </div>
        </section>
        <section class="tarjeta">
          <header><div><h3>4. Observaciones</h3></div></header>
          <textarea data-af="notas" rows="3" placeholder="Problemas, oportunidades de mejora, dudas por resolver…" style="width:100%">${esc(a.notas)}</textarea>
          <div class="fin-area">
            ${a.estado !== 'listo' ? '<button class="btn pri" data-acc="terminar">Marcar área como terminada</button>' : '<span class="chip ok"><i class="pto"></i>Área terminada</span>'}
            ${i < d.areas.length - 1 ? `<button class="btn" data-abrir="${d.areas[i + 1].id}">Siguiente área: ${esc(d.areas[i + 1].nombre)} →</button>` : '<button class="btn" data-acc="ir-doc">Ver documento final →</button>'}
            <button class="btn peligro" data-acc="borrar-area">Eliminar área</button>
          </div>
        </section>
      </div>
      <aside class="col-vista">
        <section class="tarjeta pegajosa">
          <header><div><h3>Diagrama</h3><p class="sub">Se actualiza mientras escribe</p></div>
            <div class="controles"><button class="btn" data-acc="area-grande" title="Ver en grande">Ampliar</button><button class="btn" data-acc="area-png">PNG</button><button class="btn" data-acc="area-svg">SVG</button></div></header>
          <div class="lienzo" id="vistaPrevia"></div>
          <div id="resumenArea"></div>
        </section>
      </aside>
    </div>
    <button class="btn pri flotante" data-acc="ver-diagrama">Ver diagrama ↓</button>`;
  }
  function pasoHTML(a, p, k) {
    const destinos = a.pasos.filter(x => x.id !== p.id).map(x => `<option value="${x.id}"${p.no === x.id ? ' selected' : ''}>${a.pasos.indexOf(x) < k ? 'Volver al' : 'Ir al'} paso ${a.pasos.indexOf(x) + 1}: ${esc((x.texto || '').slice(0, 40))}</option>`).join('');
    return `<li class="pcard tipo-${p.tipo}" data-pid="${p.id}">
      <div class="paso-cab">
        <span class="paso-n">${k + 1}</span>
        <div class="tipos-sel" role="radiogroup" aria-label="Tipo de paso">
          ${TIPOS.map(t => `<button type="button" role="radio" aria-checked="${p.tipo === t.id}" data-tipo="${t.id}" title="${t.nombre}: ${esc(t.ayuda)}">${D.iconoTipo(t.id, tema())}<span>${t.nombre}</span></button>`).join('')}
        </div>
        <div class="paso-acc">
          <button type="button" data-pa="arriba" title="Subir" aria-label="Subir"${k === 0 ? ' disabled' : ''}>↑</button>
          <button type="button" data-pa="abajo" title="Bajar" aria-label="Bajar"${k === a.pasos.length - 1 ? ' disabled' : ''}>↓</button>
          <button type="button" data-pa="insertar" title="Insertar paso debajo" aria-label="Insertar debajo">＋</button>
          <button type="button" data-pa="borrar" title="Eliminar" aria-label="Eliminar">✕</button>
        </div>
      </div>
      <textarea data-pc="texto" rows="2" placeholder="${p.tipo === 'dec' ? '¿Pregunta? Ej.: ¿La bobina pasa la prueba de relación?' : 'Qué se hace. Ej.: Armar el núcleo en la mesa de ensamble'}">${esc(p.texto)}</textarea>
      ${p.tipo === 'dec' ? `<div class="paso-no">
        <label class="campo"><span>Si la respuesta es NO</span><select data-pc="no"><option value="">— Sin definir —</option>${destinos}<option value="fin"${p.no === 'fin' ? ' selected' : ''}>Ir al fin del proceso</option><option value="fuera"${p.no === 'fuera' ? ' selected' : ''}>Sale del proceso (reproceso, rechazo…)</option></select></label>
        ${p.no === 'fuera' ? `<label class="campo"><span>¿A dónde va?</span><input type="text" data-pc="noTexto" value="${esc(p.noTexto)}" placeholder="Ej.: Reproceso en Bobinas"></label>` : ''}
        <p class="sub" style="margin:0">Si la respuesta es SÍ, sigue con el siguiente paso.</p>
      </div>` : ''}
      <details class="paso-mas"${p.resp || p.equipo || p.tiempo || p.dist || p.obs ? ' open' : ''}>
        <summary>Más datos (responsable, equipo, tiempo, distancia)</summary>
        <div class="form-4">
          <label class="campo"><span>Responsable</span><input type="text" data-pc="resp" value="${esc(p.resp)}" placeholder="Cargo"></label>
          <label class="campo"><span>Máquina / equipo</span><input type="text" data-pc="equipo" value="${esc(p.equipo)}"></label>
          <label class="campo"><span>Tiempo (min)</span><input type="number" min="0" step="any" inputmode="decimal" data-pc="tiempo" value="${esc(p.tiempo)}"></label>
          <label class="campo"><span>Distancia (m)</span><input type="number" min="0" step="any" inputmode="decimal" data-pc="dist" value="${esc(p.dist)}"></label>
        </div>
        <label class="campo" style="margin-top:8px"><span>Observación</span><input type="text" data-pc="obs" value="${esc(p.obs)}"></label>
      </details>
    </li>`;
  }
  function tablaResumen(a) {
    const r = resumen(a);
    return `<div class="resumen-tipos">${TIPOS.map(t => `<div class="${r.c[t.id] ? '' : 'cero'}">${D.iconoTipo(t.id, tema())}<b>${r.c[t.id]}</b><span>${t.nombre}</span></div>`).join('')}
      <div><b>${r.tiempo}</b><span>min totales</span></div><div><b>${r.dist}</b><span>m recorridos</span></div></div>`;
  }
  let tPrev;
  function pintarPrevia() {
    const el = $('#vistaPrevia'); if (!el) return;
    const a = areaPorId(st.area);
    el.innerHTML = D.diagramaArea(a, ctxArea(a), tema()).svg;
    $('#resumenArea').innerHTML = tablaResumen(a);
  }
  const previaLuego = () => { clearTimeout(tPrev); tPrev = setTimeout(pintarPrevia, 200); };

  /* eventos del editor */
  vista.addEventListener('input', e => {
    const t = e.target;
    if (t.dataset.af && st.vista === 'area') {
      const a = editable().areas.find(x => x.id === st.area);
      a[t.dataset.af] = t.value; guardar();
      if (t.dataset.af === 'estado') render(); else previaLuego();
      if (t.dataset.af === 'nombre') { $('.encabezado h2').textContent = t.value; }
      return;
    }
    if (t.dataset.pc) {
      const a = editable().areas.find(x => x.id === st.area);
      const p = a.pasos.find(x => x.id === t.closest('[data-pid]').dataset.pid);
      p[t.dataset.pc] = t.value; guardar();
      if (t.dataset.pc === 'no') render(); else previaLuego();
      return;
    }
    if (t.dataset.ext) { const x = editable().externos.find(z => z.id === t.dataset.ext); x.nombre = t.value; guardar(); clearTimeout(tPrev); tPrev = setTimeout(() => { $('.lienzo.mapa').innerHTML = D.mapaPlanta(datos(), tema(), { titulo: 'Flujo de la ' + (datos().planta || 'planta'), enlaces: true }).svg; }, 300); }
  });
  vista.addEventListener('change', e => {
    const t = e.target;
    if (t.matches('[data-sel-area]')) ir('area', t.value);
    if (t.dataset.af === 'estado' || t.dataset.af === 'nombre') render();
  });
  vista.addEventListener('click', e => {
    const abrir = e.target.closest('[data-abrir]'); if (abrir) { ir('area', abrir.dataset.abrir); return; }
    const irA = e.target.closest('[data-ir-area]'); if (irA) { ir('area', irA.dataset.irArea); return; }
    if (st.vista === 'area') clickEditor(e);
    const eb = e.target.closest('[data-ext-borrar]');
    if (eb) {
      const d = editable(), id = eb.dataset.extBorrar;
      const usado = d.flujos.some(f => f.de === id || f.a === id);
      if (usado && !confirm('Este punto tiene conexiones con áreas. ¿Quitarlo de todas formas?')) return;
      d.externos = d.externos.filter(x => x.id !== id); d.flujos = d.flujos.filter(f => f.de !== id && f.a !== id); guardar(); render();
    }
  });
  function clickEditor(e) {
    const d = () => editable();
    const a = () => d().areas.find(x => x.id === st.area);
    const rel = e.target.closest('[data-rel]');
    if (rel) {
      const id = st.area, otro = rel.dataset.nodo;
      const [de, hacia] = rel.dataset.rel === 'de' ? [otro, id] : [id, otro];
      const fl = d().flujos, i = fl.findIndex(f => f.de === de && f.a === hacia);
      if (i >= 0) fl.splice(i, 1); else fl.push({ de, a: hacia });
      rel.setAttribute('aria-pressed', i < 0);
      guardar(); pintarPrevia(); return;
    }
    const tb = e.target.closest('[data-tipo]');
    if (tb) {
      const p = a().pasos.find(x => x.id === tb.closest('[data-pid]').dataset.pid);
      p.tipo = tb.dataset.tipo; if (p.tipo !== 'dec') { delete p.no; delete p.noTexto; }
      guardar(); render(); return;
    }
    const ag = e.target.closest('[data-agregar]');
    if (ag) {
      const p = { id: nuevoId('p'), tipo: ag.dataset.agregar, texto: '' };
      a().pasos.push(p); guardar(); render();
      const ta = $(`[data-pid="${p.id}"] textarea`); if (ta) { ta.focus(); ta.scrollIntoView({ block: 'center' }); }
      return;
    }
    const pa = e.target.closest('[data-pa]');
    if (pa) {
      const lista = a().pasos, id = pa.closest('[data-pid]').dataset.pid, k = lista.findIndex(x => x.id === id);
      const acc = pa.dataset.pa;
      if (acc === 'arriba' && k > 0) [lista[k - 1], lista[k]] = [lista[k], lista[k - 1]];
      else if (acc === 'abajo' && k < lista.length - 1) [lista[k + 1], lista[k]] = [lista[k], lista[k + 1]];
      else if (acc === 'insertar') { const p = { id: nuevoId('p'), tipo: 'op', texto: '' }; lista.splice(k + 1, 0, p); guardar(); render(); const ta = $(`[data-pid="${p.id}"] textarea`); ta && ta.focus(); return; }
      else if (acc === 'borrar') {
        if (lista[k].texto && !confirm('¿Eliminar el paso ' + (k + 1) + '?')) return;
        lista.forEach(x => { if (x.no === id) delete x.no; });
        lista.splice(k, 1);
      }
      guardar(); render();
      const el = $(`[data-pid="${id}"]`); el && el.scrollIntoView({ block: 'nearest' });
      return;
    }
  }

  /* ================= DOCUMENTO FINAL ================= */
  function vDocumento() {
    const d = datos(), T = D.TEMAS.claro;
    const mapa = D.mapaPlanta(d, T, { titulo: 'Flujo de la ' + (d.planta || 'planta') });
    const pendientes = d.areas.filter(a => a.estado !== 'listo');
    const tot = d.areas.map(a => ({ a, r: resumen(a) }));
    return `<div class="encabezado ocultar-imp">
      <div><h2>Documento final</h2><p class="sub">Diagrama de toda la planta y de cada área, listo para imprimir o guardar en PDF.</p></div>
      <div class="controles"><button class="btn" data-acc="doc-png">Imagen de la planta</button><button class="btn pri" data-acc="imprimir">Imprimir / Guardar PDF</button></div>
    </div>
    ${pendientes.length ? `<div class="aviso ocultar-imp" style="padding:0;margin:0 0 14px"><div>Faltan ${pendientes.length} área(s) por marcar como terminadas: ${pendientes.map(a => esc(a.nombre)).join(', ')}.</div></div>` : ''}
    <article class="documento">
      <section class="hoja">
        <div class="doc-portada">
          <div class="etq-may">Levantamiento de procesos</div>
          <h1>Diagramas de flujo · ${esc(d.planta || 'Planta')}</h1>
          <p class="sub">Industrias Electromecánicas Magnetron S.A.S. · ${new Date(d.actualizado).toLocaleDateString('es-CO', { dateStyle: 'long' })}</p>
        </div>
        <div class="lienzo doc">${mapa.svg}</div>
        <h3 class="doc-h3">Resumen por área</h3>
        <div class="desplaza"><table class="tabla doc-tabla"><thead><tr><th>Área</th><th>Estado</th>${TIPOS.map(t => `<th title="${t.nombre}">${D.iconoTipo(t.id, T)}<br>${t.nombre.slice(0, 5)}.</th>`).join('')}<th>Pasos</th><th>Tiempo (min)</th><th>Distancia (m)</th></tr></thead><tbody>
          ${tot.map(({ a, r }) => `<tr><td><b>${esc(a.nombre)}</b></td><td>${(ESTADOS.find(x => x[0] === a.estado) || ESTADOS[0])[1]}</td>${TIPOS.map(t => `<td>${r.c[t.id] || '·'}</td>`).join('')}<td>${a.pasos.length}</td><td>${r.tiempo || '—'}</td><td>${r.dist || '—'}</td></tr>`).join('')}
          <tr class="total"><td><b>Total planta</b></td><td></td>${TIPOS.map(t => `<td><b>${tot.reduce((x, y) => x + y.r.c[t.id], 0)}</b></td>`).join('')}<td><b>${tot.reduce((x, y) => x + y.a.pasos.length, 0)}</b></td><td><b>${Math.round(tot.reduce((x, y) => x + y.r.tiempo, 0) * 10) / 10}</b></td><td><b>${Math.round(tot.reduce((x, y) => x + y.r.dist, 0) * 10) / 10}</b></td></tr>
        </tbody></table></div>
      </section>
      ${d.areas.map((a, i) => {
        const g = D.diagramaArea(a, ctxArea(a), T, { titulo: true });
        return `<section class="hoja">
          <div class="doc-area-cab"><div><div class="etq-may">Área ${i + 1}</div><h2>${esc(a.nombre)}</h2></div><div>${chipEstado(a.estado)}</div></div>
          <dl class="doc-datos">
            <div><dt>Levantamiento</dt><dd>${esc(a.responsable) || '—'}</dd></div>
            <div><dt>Recibe</dt><dd>${[esc(a.recibe), recibeDe(a.id).length ? 'de ' + recibeDe(a.id).map(x => esc(nombreNodo(x))).join(', ') : ''].filter(Boolean).join(' · ') || '—'}</dd></div>
            <div><dt>Entrega</dt><dd>${[esc(a.entrega), entregaA(a.id).length ? 'a ' + entregaA(a.id).map(x => esc(nombreNodo(x))).join(', ') : ''].filter(Boolean).join(' · ') || '—'}</dd></div>
          </dl>
          <div class="doc-cuerpo">
            <div class="lienzo doc-area">${a.pasos.length ? g.svg : '<div class="vacio-msg">Esta área no tiene pasos registrados.</div>'}</div>
            ${a.pasos.length ? `<table class="tabla doc-tabla pasos-t"><thead><tr><th>#</th><th>Tipo</th><th>Actividad</th><th>Responsable</th><th>Equipo</th><th>Min</th><th>m</th></tr></thead><tbody>
              ${a.pasos.map((p, k) => `<tr><td>${k + 1}</td><td>${D.iconoTipo(p.tipo, T)}</td><td style="white-space:normal">${esc(p.texto)}${p.tipo === 'dec' && p.no ? `<br><small>No → ${p.no === 'fin' ? 'fin' : p.no === 'fuera' ? esc(p.noTexto || 'sale del proceso') : 'paso ' + (a.pasos.findIndex(x => x.id === p.no) + 1)}</small>` : ''}${p.obs ? `<br><small>${esc(p.obs)}</small>` : ''}</td><td style="white-space:normal">${esc(p.resp)}</td><td style="white-space:normal">${esc(p.equipo)}</td><td>${esc(p.tiempo)}</td><td>${esc(p.dist)}</td></tr>`).join('')}
            </tbody></table>` : ''}
          </div>
          ${a.notas ? `<div class="doc-notas"><b>Observaciones:</b> ${esc(a.notas)}</div>` : ''}
        </section>`;
      }).join('')}
    </article>`;
  }

  /* ================= DATOS ================= */
  function vDatos() {
    const d = datos();
    const ico = p => `<span class="ico"><svg viewBox="0 0 24 24" aria-hidden="true">${p}</svg></span>`;
    return `<div class="encabezado"><div><h2>Datos y publicación</h2><p class="sub">Guarde, comparta o publique lo que se ha llenado.</p></div></div>
    <div class="rejilla">
      <section class="tarjeta c7">
        <header><div><h3>Información guardada</h3></div></header>
        <div class="estado-fuente" style="margin-bottom:14px">${st.local ? '<span class="chip neutro">Cambios en este equipo</span>' : '<span class="chip ok"><i class="pto"></i>Datos publicados</span>'}<span>Actualizado ${esc(fecha(d.actualizado))}</span></div>
        <div class="lista-acc">
          <div class="acc-fila">${ico('<path d="M12 3v12m0 0l-4-4m4 4l4-4M5 19h14" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/>')}
            <div><b>Descargar datos.json</b><span>Todo lo llenado. Sirve de respaldo y para publicarlo a todos.</span></div><button class="btn pri" data-acc="json">Descargar</button></div>
          <div class="acc-fila">${ico('<path d="M6 3h9l4 4v14H6zM14 3v5h5" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round"/>')}
            <div><b>Enviar una sola área</b><span>Descarga solo un área para que otra persona la una a sus datos.</span></div>
            <div style="display:flex;gap:6px;flex-wrap:wrap"><select id="areaExp">${d.areas.map(a => `<option value="${a.id}">${esc(a.nombre)}</option>`).join('')}</select><button class="btn" data-acc="json-area">Descargar</button></div></div>
          <div class="acc-fila">${ico('<path d="M12 21V9m0 0l-4 4m4-4l4 4M5 5h14" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/>')}
            <div><b>Cargar un archivo .json</b><span>Une las áreas que traiga el archivo (reemplaza solo esas áreas).</span></div><button class="btn" data-acc="json-in">Elegir archivo</button></div>
          ${st.local ? `<div class="acc-fila">${ico('<path d="M4 12a8 8 0 1 0 3-6.2M4 4v4h4" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/>')}
            <div><b>Volver a los datos publicados</b><span>Borra lo que se llenó en este equipo.</span></div><button class="btn peligro" data-acc="reset">Descartar</button></div>` : ''}
        </div>
      </section>
      <section class="tarjeta c5">
        <header><div><h3>Cómo publicar para todos</h3><p class="sub">Lo que se llena aquí queda guardado en este navegador hasta que se publica.</p></div></header>
        <ol class="pasos-pub">
          <li>Pulse <b>Descargar datos.json</b>.</li>
          <li>En GitHub abra el repositorio <b>auditoria-5s</b> → carpeta <b>flujo</b> → <b>Add file → Upload files</b>.</li>
          <li>Suba el archivo (reemplaza el anterior) y pulse <b>Commit changes</b>.</li>
          <li>En uno o dos minutos todos ven la misma información en el enlace.</li>
        </ol>
        <p class="sub" style="margin-top:12px">Si varias personas llenan áreas distintas, cada una usa <b>Enviar una sola área</b> y usted las une con <b>Cargar un archivo .json</b>.</p>
      </section>
    </div>`;
  }
  async function cargarJson(file) {
    let x; try { x = JSON.parse(await file.text()); } catch (e) { toast('El archivo no es válido.'); return; }
    const d = editable();
    const areas = x.areas || (x.area ? [x.area] : []);
    if (!areas.length) { toast('El archivo no trae áreas.'); return; }
    let n = 0;
    for (const a of areas) {
      if (!a || !a.id || !Array.isArray(a.pasos)) continue;
      const i = d.areas.findIndex(z => z.id === a.id);
      if (i >= 0) d.areas[i] = a; else d.areas.push(a);
      n++;
      // conexiones de esa área
      const fl = (x.flujos || []).filter(f => f.de === a.id || f.a === a.id);
      if (fl.length || x.areas) { d.flujos = d.flujos.filter(f => f.de !== a.id && f.a !== a.id).concat(fl); }
    }
    for (const e of (x.externos || [])) if (!d.externos.some(z => z.id === e.id)) d.externos.push(e);
    d.flujos = d.flujos.filter((f, i, arr) => arr.findIndex(g => g.de === f.de && g.a === f.a) === i);
    guardar(); toast(n + (n === 1 ? ' área cargada.' : ' áreas cargadas.')); ir('planta');
  }
  $('#archivoJson').addEventListener('change', e => { const f = e.target.files[0]; e.target.value = ''; if (f) cargarJson(f); });

  /* ---------- acciones globales ---------- */
  async function bajarPng(g, nombre) {
    try { descargar(nombre + '.png', await D.svgAPng(g.svg, g.w, g.h, 2)); }
    catch (e) { toast('No se pudo crear la imagen; descargue el SVG.'); }
  }
  function abrirGrande(g, titulo) {
    st.grande = g; st.zoom = 0;
    $('#grandeTit').textContent = titulo;
    $('#grandeLienzo').innerHTML = g.svg;
    $('#grande').showModal(); aplicarZoom();
  }
  function aplicarZoom() {
    const svg = $('#grandeLienzo svg'); if (!svg) return;
    const cont = $('#grandeLienzo');
    const ajuste = Math.min(1.6, (cont.clientWidth - 24) / st.grande.w, Math.max(0.3, (cont.clientHeight - 24) / st.grande.h));
    const z = st.zoom === 0 ? ajuste : st.zoom;
    svg.style.width = st.grande.w * z + 'px'; svg.style.height = st.grande.h * z + 'px';
    st.zoomAct = z;
  }
  $('#grande').addEventListener('click', e => {
    const z = e.target.closest('[data-zoom]');
    if (z) { const v = +z.dataset.zoom; st.zoom = v === 0 ? 0 : Math.max(0.2, Math.min(4, (st.zoomAct || 1) * (v > 0 ? 1.25 : 0.8))); aplicarZoom(); }
    if (e.target.closest('[data-cerrar]') || e.target === $('#grande')) $('#grande').close();
  });

  document.addEventListener('click', e => {
    const b = e.target.closest('[data-acc]'); if (!b) return;
    const acc = b.dataset.acc, d = datos();
    const a = st.area && areaPorId(st.area);
    switch (acc) {
      case 'ir-doc': ir('documento'); break;
      case 'ir-datos': ir('datos'); break;
      case 'agregar-area': {
        const nombre = prompt('Nombre de la nueva área:'); if (!nombre || !nombre.trim()) return;
        const n = { id: nuevoId('a'), nombre: nombre.trim(), estado: 'pendiente', responsable: '', recibe: '', entrega: '', notas: '', pasos: [] };
        editable().areas.push(n); guardar(); ir('area', n.id); break;
      }
      case 'borrar-area': {
        if (!confirm('¿Eliminar el área "' + a.nombre + '" con todos sus pasos?')) return;
        const dd = editable(); dd.areas = dd.areas.filter(x => x.id !== a.id); dd.flujos = dd.flujos.filter(f => f.de !== a.id && f.a !== a.id);
        guardar(); st.area = null; ir('planta'); break;
      }
      case 'agregar-ext': editable().externos.push({ id: nuevoId('x-'), nombre: 'Nuevo punto' }); guardar(); render(); { const ins = $$('[data-ext]'); ins[ins.length - 1].select(); } break;
      case 'terminar': {
        if (!a.pasos.length && !confirm('El área no tiene pasos. ¿Marcarla como terminada?')) return;
        editable().areas.find(x => x.id === a.id).estado = 'listo'; guardar();
        const faltan = datos().areas.filter(x => x.estado !== 'listo').length;
        toast(faltan ? `${a.nombre} terminada. Faltan ${faltan} áreas.` : '¡Todas las áreas terminadas! Ya puede ver el documento final.');
        render(); break;
      }
      case 'ver-diagrama': $('.col-vista').scrollIntoView({ behavior: 'smooth' }); break;
      case 'area-grande': abrirGrande(D.diagramaArea(a, ctxArea(a), tema(), { titulo: true }), a.nombre); break;
      case 'area-png': bajarPng(D.diagramaArea(a, ctxArea(a), D.TEMAS.claro, { titulo: true }), 'Flujo ' + nombreArchivo(a.nombre)); break;
      case 'area-svg': descargar('Flujo ' + nombreArchivo(a.nombre) + '.svg', D.diagramaArea(a, ctxArea(a), D.TEMAS.claro, { titulo: true }).svg, 'image/svg+xml'); break;
      case 'mapa-grande': abrirGrande(D.mapaPlanta(d, tema(), { titulo: 'Flujo de la ' + (d.planta || 'planta') }), 'Diagrama de la planta'); break;
      case 'mapa-png': case 'doc-png': bajarPng(D.mapaPlanta(d, D.TEMAS.claro, { titulo: 'Flujo de la ' + (d.planta || 'planta') }), 'Flujo ' + nombreArchivo(d.planta || 'planta')); break;
      case 'imprimir': print(); break;
      case 'json': { const x = JSON.parse(JSON.stringify(d)); delete x.base; x.actualizado = new Date().toISOString(); descargar('datos.json', JSON.stringify(x, null, 1), 'application/json'); break; }
      case 'json-area': {
        const id = $('#areaExp').value, ar = areaPorId(id);
        const x = { version: 1, tipo: 'area', actualizado: new Date().toISOString(), areas: [ar], flujos: d.flujos.filter(f => f.de === id || f.a === id), externos: d.externos };
        descargar('Area ' + nombreArchivo(ar.nombre) + '.json', JSON.stringify(x, null, 1), 'application/json'); break;
      }
      case 'json-in': $('#archivoJson').click(); break;
      case 'reset':
        if (!confirm('¿Borrar lo llenado en este equipo y volver a los datos publicados?')) return;
        st.local = null; try { localStorage.removeItem(CLAVE); } catch (e) {} avisoFuente(); toast('Se restauraron los datos publicados.'); render(); break;
      case 'usar-pub': st.local = null; try { localStorage.removeItem(CLAVE); } catch (e) {} avisoFuente(); render(); break;
    }
  });

  function avisoFuente() {
    const av = $('#aviso');
    if (!st.local) { av.hidden = true; return; }
    const nuevo = st.pub && st.local.base && st.pub.actualizado > st.local.base;
    av.hidden = false;
    av.innerHTML = `<div>${nuevo ? 'Hay datos publicados más recientes que los de este equipo.' : 'Lo que llena se guarda en este equipo. Para que otros lo vean, publíquelo.'}
      <button class="btn" data-acc="${nuevo ? 'usar-pub' : 'ir-datos'}">${nuevo ? 'Usar los publicados' : 'Cómo publicar'}</button></div>`;
  }

  /* ---------- render ---------- */
  function render() {
    const y = scrollY;
    const fn = { planta: vPlanta, area: vArea, documento: vDocumento, datos: vDatos }[st.vista] || vPlanta;
    vista.innerHTML = fn();
    if (st.vista === 'area') pintarPrevia();
    scrollTo(0, y);
  }

  const ICO_SOL = '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="4" fill="none" stroke="currentColor" stroke-width="1.8"/><path d="M12 2v2M12 20v2M2 12h2M20 12h2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/></svg>';
  const ICO_LUNA = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M20 14.5A8 8 0 0 1 9.5 4 8 8 0 1 0 20 14.5z" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round"/></svg>';
  const pintarTema = () => { $('#btnTema').innerHTML = oscuro() ? ICO_SOL : ICO_LUNA; };
  $('#btnTema').addEventListener('click', () => {
    const n = oscuro() ? 'light' : 'dark';
    document.documentElement.setAttribute('data-theme', n);
    try { localStorage.setItem('a5s-theme', n); } catch (e) {}
    pintarTema(); render();
  });

  function desdeHash() {
    const [v, area] = location.hash.slice(1).split('/');
    if (VISTAS.some(x => x[0] === v)) { st.vista = v; if (area) st.area = area; }
  }
  addEventListener('hashchange', () => { const [v, ar] = location.hash.slice(1).split('/'); if (v && (v !== st.vista || (ar && ar !== st.area))) ir(v, ar); });

  async function iniciar() {
    pintarTema(); desdeHash();
    try { const r = await fetch('datos.json', { cache: 'no-cache' }); if (!r.ok) throw 0; st.pub = await r.json(); } catch (e) { st.pub = null; }
    try { const t = localStorage.getItem(CLAVE); st.local = t ? JSON.parse(t) : null; } catch (e) { st.local = null; }
    if (!st.pub && !st.local) {
      vista.innerHTML = '<div class="tarjeta" style="max-width:560px;margin:40px auto;text-align:center"><h3>No se pudieron cargar los datos</h3><p class="sub">Revise la conexión y vuelva a abrir la página.</p></div>';
      return;
    }
    if (!st.pub) st.pub = st.local;
    for (const d of [st.pub, st.local]) if (d) { d.externos = d.externos || []; d.flujos = d.flujos || []; }
    if (!st.area || !areaPorId(st.area)) st.area = datos().areas[0] && datos().areas[0].id;
    pintarPestanas(); avisoFuente(); render();
  }
  iniciar();
})();
