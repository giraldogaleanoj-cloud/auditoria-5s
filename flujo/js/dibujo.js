/* Dibujo de diagramas de flujo en SVG (sin librerías). */
(function (root) {
  'use strict';

  const TIPOS = [
    { id: 'op', nombre: 'Operación', ayuda: 'Se transforma o trabaja el material' },
    { id: 'ins', nombre: 'Inspección', ayuda: 'Se verifica calidad o cantidad' },
    { id: 'tra', nombre: 'Transporte', ayuda: 'Se mueve material o personas' },
    { id: 'esp', nombre: 'Espera', ayuda: 'Demora o espera no planeada' },
    { id: 'alm', nombre: 'Almacenamiento', ayuda: 'Se guarda o almacena' },
    { id: 'dec', nombre: 'Decisión', ayuda: 'Pregunta con respuesta Sí / No' },
    { id: 'doc', nombre: 'Registro', ayuda: 'Se diligencia un formato o documento' },
  ];

  const TEMAS = {
    claro: {
      fondo: '#ffffff', tinta: '#18212b', tinta2: '#5c6877', flecha: '#5c6877', borde: '#c9d0d9',
      term: '#1f3a5f', termTxt: '#ffffff', ext: '#f1f3f6', extBorde: '#9aa5b2',
      tipos: {
        op: ['#e7f0fc', '#257de0'], ins: ['#e2f6f0', '#00a383'], tra: ['#fdeee4', '#e0601f'],
        esp: ['#fdf4dc', '#c08400'], alm: ['#eeeafc', '#6a4ce2'], dec: ['#fdebf2', '#cc4579'], doc: ['#eef1f4', '#6b7785'],
      },
      estado: { listo: '#0aac23', progreso: '#f2a600', pendiente: '#9aa5b2' },
    },
    oscuro: {
      fondo: '#161d25', tinta: '#e6ebf1', tinta2: '#a2adba', flecha: '#8d99a8', borde: '#3a4552',
      term: '#3a6aa6', termTxt: '#ffffff', ext: '#1f2833', extBorde: '#5b6776',
      tipos: {
        op: ['#14273f', '#4d9cf2'], ins: ['#0f2e28', '#1cc49f'], tra: ['#36200f', '#f07a3c'],
        esp: ['#33290f', '#e0a52a'], alm: ['#221d3d', '#9887ef'], dec: ['#3a1a28', '#e26b9b'], doc: ['#222a34', '#8a96a5'],
      },
      estado: { listo: '#2fbf47', progreso: '#e0a52a', pendiente: '#6b7785' },
    },
  };

  const FUENTE = 'Segoe UI, system-ui, -apple-system, Roboto, Helvetica Neue, Arial, sans-serif';
  const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const r1 = n => Math.round(n * 10) / 10;

  function partir(texto, max) {
    const palabras = String(texto || '').trim().split(/\s+/).filter(Boolean);
    const lineas = []; let act = '';
    for (let p of palabras) {
      while (p.length > max) { if (act) { lineas.push(act); act = ''; } lineas.push(p.slice(0, max - 1) + '-'); p = p.slice(max - 1); }
      if (!act) act = p;
      else if ((act + ' ' + p).length <= max) act += ' ' + p;
      else { lineas.push(act); act = p; }
    }
    if (act) lineas.push(act);
    return lineas.length ? lineas : [''];
  }
  function textoLineas(lineas, x, y, alto, attrs) {
    return lineas.map((l, i) => `<text x="${r1(x)}" y="${r1(y + i * alto)}" ${attrs}>${esc(l)}</text>`).join('');
  }

  /* Símbolos ASME (centrados en cx, cy) */
  function simbolo(tipo, cx, cy, color, fondo) {
    const s = `stroke="${color}" stroke-width="1.8" fill="${fondo}"`;
    switch (tipo) {
      case 'op': return `<circle cx="${cx}" cy="${cy}" r="9" ${s}/>`;
      case 'ins': return `<rect x="${cx - 8.5}" y="${cy - 8.5}" width="17" height="17" ${s}/>`;
      case 'tra': return `<path d="M${cx - 10},${cy - 4}h11v-5l9,9l-9,9v-5h-11z" ${s} stroke-linejoin="round"/>`;
      case 'esp': return `<path d="M${cx - 8},${cy - 9}h7a9,9 0 0 1 0,18h-7z" ${s}/>`;
      case 'alm': return `<path d="M${cx - 10},${cy - 8}h20l-10,17z" ${s} stroke-linejoin="round"/>`;
      case 'dec': return `<path d="M${cx},${cy - 10}l10,10l-10,10l-10,-10z" ${s}/>`;
      case 'doc': return `<path d="M${cx - 8},${cy - 9}h16v15q-4,-3 -8,0t-8,0z" ${s}/>`;
    }
    return '';
  }
  function iconoTipo(tipo, T) {
    const [f, c] = T.tipos[tipo];
    return `<svg viewBox="0 0 28 28" width="22" height="22" aria-hidden="true">${simbolo(tipo, 14, 14, c, f)}</svg>`;
  }

  function flechaDefs(id, color) {
    return `<defs><marker id="${id}" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse"><path d="M0,0L10,5L0,10z" fill="${color}"/></marker></defs>`;
  }

  function metaPaso(p) {
    const m = [];
    if (p.resp) m.push(p.resp);
    if (p.equipo) m.push(p.equipo);
    if (p.tiempo) m.push(p.tiempo + ' min');
    if (p.dist) m.push(p.dist + ' m');
    return m.join(' · ');
  }

  /* ================= Diagrama de un área (vertical) ================= */
  function diagramaArea(area, ctx, T, opc = {}) {
    const uid = 'f' + Math.random().toString(36).slice(2, 8);
    const pasos = area.pasos || [];
    const NW = 300, gap = 38;
    const nodos = [];

    // inicio
    const recibeDe = (ctx.recibeDe || []).join(', ');
    const tIni = partir((area.recibe ? 'Recibe ' + area.recibe : 'Inicio del proceso') + (recibeDe ? ' de ' + recibeDe : ''), 36);
    nodos.push({ k: 'ini', w: NW - 30, h: 28 + tIni.length * 16, lineas: tIni });
    pasos.forEach((p, i) => {
      if (p.tipo === 'dec') {
        const l = partir(p.texto || '¿Pregunta?', 24).slice(0, 5);
        const dw = 250, dh = Math.max(84, l.length * 16 + 52);
        nodos.push({ k: 'paso', p, i, w: dw, h: dh, lineas: l, dec: true });
      } else {
        const l = partir(p.texto || '(sin descripción)', 34).slice(0, 6);
        const meta = metaPaso(p);
        const ml = meta ? partir(meta, 42).slice(0, 2) : [];
        nodos.push({ k: 'paso', p, i, w: NW, h: Math.max(50, 18 + l.length * 17 + ml.length * 15 + 8), lineas: l, meta: ml });
      }
    });
    const entregaA = (ctx.entregaA || []).join(', ');
    const tFin = partir((area.entrega ? 'Entrega ' + area.entrega : 'Fin del proceso') + (entregaA ? ' a ' + entregaA : ''), 36);
    nodos.push({ k: 'fin', w: NW - 30, h: 28 + tFin.length * 16, lineas: tFin });

    // rutas "No"
    const loops = [], externos = [];
    pasos.forEach((p, i) => {
      if (p.tipo !== 'dec' || !p.no) return;
      if (p.no === 'fuera') externos.push({ i, texto: p.noTexto || 'Sale del proceso' });
      else if (p.no === 'fin') loops.push({ i, dest: nodos.length - 1 });
      else { const j = pasos.findIndex(x => x.id === p.no); if (j >= 0 && j !== i) loops.push({ i, dest: j + 1 }); }
    });
    const izq = externos.length ? 200 : 40;
    const der = 50 + loops.length * 16;
    const W = izq + NW + der;
    const cx = izq + NW / 2;
    let y = 24 + (opc.titulo ? 36 : 0);
    nodos.forEach(n => { n.y = y; n.cy = y + n.h / 2; y += n.h + gap; });
    const H = y - gap + 24;

    let s = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" width="${W}" height="${H}" font-family="${FUENTE}" role="img" aria-label="Diagrama de flujo ${esc(area.nombre)}">`;
    s += flechaDefs(uid, T.flecha);
    s += `<rect width="${W}" height="${H}" fill="${T.fondo}"/>`;
    if (opc.titulo) s += `<text x="${cx}" y="28" text-anchor="middle" font-size="17" font-weight="700" fill="${T.tinta}">${esc(area.nombre)}</text>`;

    // conectores principales
    for (let k = 0; k < nodos.length - 1; k++) {
      const a = nodos[k], b = nodos[k + 1];
      s += `<line x1="${cx}" y1="${a.y + a.h}" x2="${cx}" y2="${b.y - 2}" stroke="${T.flecha}" stroke-width="1.6" marker-end="url(#${uid})"/>`;
      if (a.dec) s += `<text x="${cx + 8}" y="${a.y + a.h + 16}" font-size="12" font-weight="700" fill="${T.tinta2}">Sí</text>`;
    }
    // rutas No a otros pasos (por la derecha)
    loops.forEach((L, k) => {
      const a = nodos[L.i + 1], b = nodos[L.dest];
      const x0 = cx + a.w / 2, chX = izq + NW + 26 + k * 16, xb = cx + b.w / 2;
      const yb = b.cy + (b.cy < a.cy ? 6 : -6);
      s += `<path d="M${x0},${a.cy}H${chX}V${yb}H${xb + 2}" fill="none" stroke="${T.flecha}" stroke-width="1.6" stroke-dasharray="${b.cy < a.cy ? '0' : '0'}" marker-end="url(#${uid})"/>`;
      s += `<text x="${x0 + 8}" y="${a.cy - 6}" font-size="12" font-weight="700" fill="${T.tinta2}">No</text>`;
    });
    // salidas del proceso (por la izquierda)
    externos.forEach(E => {
      const a = nodos[E.i + 1];
      const l = partir(E.texto, 20).slice(0, 3);
      const bw = 150, bh = 16 + l.length * 15;
      const bx = cx - a.w / 2 - 38 - bw;
      s += `<line x1="${cx - a.w / 2}" y1="${a.cy}" x2="${bx + bw + 2}" y2="${a.cy}" stroke="${T.flecha}" stroke-width="1.6" marker-end="url(#${uid})"/>`;
      s += `<text x="${cx - a.w / 2 - 8}" y="${a.cy - 6}" text-anchor="end" font-size="12" font-weight="700" fill="${T.tinta2}">No</text>`;
      s += `<rect x="${bx}" y="${a.cy - bh / 2}" width="${bw}" height="${bh}" rx="${bh / 2}" fill="${T.ext}" stroke="${T.extBorde}" stroke-width="1.3" stroke-dasharray="4 3"/>`;
      s += textoLineas(l, bx + bw / 2, a.cy - bh / 2 + 19, 15, `text-anchor="middle" font-size="12" fill="${T.tinta}"`);
    });

    // nodos
    nodos.forEach(n => {
      if (n.k === 'ini' || n.k === 'fin') {
        const x = cx - n.w / 2;
        s += `<rect x="${x}" y="${n.y}" width="${n.w}" height="${n.h}" rx="${Math.min(n.h / 2, 24)}" fill="${T.term}"/>`;
        s += `<text x="${cx}" y="${n.y + 17}" text-anchor="middle" font-size="10.5" font-weight="700" letter-spacing="1" fill="${T.termTxt}" opacity=".8">${n.k === 'ini' ? 'INICIO' : 'FIN'}</text>`;
        s += textoLineas(n.lineas, cx, n.y + 33, 16, `text-anchor="middle" font-size="13" font-weight="600" fill="${T.termTxt}"`);
        return;
      }
      const p = n.p, [f, c] = T.tipos[p.tipo] || T.tipos.op;
      const marca = opc.resaltar === p.id ? ` stroke-width="3"` : ` stroke-width="1.5"`;
      if (n.dec) {
        const x = cx - n.w / 2;
        s += `<path d="M${cx},${n.y}L${x + n.w},${n.cy}L${cx},${n.y + n.h}L${x},${n.cy}z" fill="${f}" stroke="${c}"${marca} stroke-linejoin="round"/>`;
        s += textoLineas(n.lineas, cx, n.cy - (n.lineas.length - 1) * 8 + 4, 16, `text-anchor="middle" font-size="12.5" fill="${T.tinta}"`);
        s += `<text x="${x - 6}" y="${n.cy + 4}" text-anchor="end" font-size="11" font-weight="700" fill="${c}">${n.i + 1}</text>`;
        return;
      }
      const x = cx - n.w / 2;
      if (p.tipo === 'doc') {
        s += `<path d="M${x},${n.y + 6}q0,-6 6,-6h${n.w - 12}q6,0 6,6v${n.h - 12}q-${n.w / 4},-10 -${n.w / 2},0t-${n.w / 2},0z" fill="${f}" stroke="${c}"${marca}/>`;
      } else {
        s += `<rect x="${x}" y="${n.y}" width="${n.w}" height="${n.h}" rx="8" fill="${f}" stroke="${c}"${marca}/>`;
      }
      s += `<line x1="${x + 44}" y1="${n.y + 8}" x2="${x + 44}" y2="${n.y + n.h - 8}" stroke="${c}" stroke-opacity=".35"/>`;
      s += simbolo(p.tipo, x + 22, n.y + Math.min(n.h / 2, 24) - 4, c, T.fondo);
      s += `<text x="${x + 22}" y="${n.y + Math.min(n.h / 2, 24) + 21}" text-anchor="middle" font-size="11" font-weight="700" fill="${c}">${n.i + 1}</text>`;
      s += textoLineas(n.lineas, x + 54, n.y + 21, 17, `font-size="13" fill="${T.tinta}"`);
      if (n.meta.length) s += textoLineas(n.meta, x + 54, n.y + 21 + n.lineas.length * 17 + 1, 15, `font-size="11.5" fill="${T.tinta2}"`);
    });
    s += '</svg>';
    return { svg: s, w: W, h: H };
  }

  /* ================= Mapa de la planta (izquierda → derecha) ================= */
  function mapaPlanta(d, T, opc = {}) {
    const uid = 'm' + Math.random().toString(36).slice(2, 8);
    const usados = new Set();
    (d.flujos || []).forEach(f => { usados.add(f.de); usados.add(f.a); });
    const nodos = [];
    d.areas.forEach((a, i) => nodos.push({ id: a.id, area: a, orden: i }));
    (d.externos || []).forEach((e, i) => { if (usados.has(e.id)) nodos.push({ id: e.id, ext: e, orden: 100 + i }); });
    const porId = Object.fromEntries(nodos.map(n => [n.id, n]));
    const aristas = (d.flujos || []).filter(f => porId[f.de] && porId[f.a] && f.de !== f.a);

    // capas por camino más largo (ignora ciclos)
    const sal = {}; aristas.forEach(e => (sal[e.de] = sal[e.de] || []).push(e.a));
    const ent = {}; aristas.forEach(e => (ent[e.a] = ent[e.a] || []).push(e.de));
    const capa = {}, visit = {};
    function prof(id) {
      if (capa[id] != null) return capa[id];
      if (visit[id]) return 0;
      visit[id] = true;
      const pr = (ent[id] || []).map(p => prof(p) + 1);
      visit[id] = false;
      return (capa[id] = pr.length ? Math.max(...pr) : 0);
    }
    const conectados = nodos.filter(n => sal[n.id] || ent[n.id]);
    const sueltos = nodos.filter(n => !sal[n.id] && !ent[n.id]);
    conectados.forEach(n => prof(n.id));
    // los orígenes (sin entradas) se acercan a su primer destino
    conectados.forEach(n => { if (!ent[n.id] && sal[n.id]) capa[n.id] = Math.max(0, Math.min(...sal[n.id].map(x => capa[x])) - 1); });
    const ncap = conectados.length ? Math.max(...conectados.map(n => capa[n.id])) + 1 : 0;
    const capas = Array.from({ length: ncap }, () => []);
    conectados.forEach(n => capas[capa[n.id]].push(n));
    // ordenar dentro de cada capa por el promedio de posición de sus predecesores (reduce cruces)
    const pos = {};
    capas.forEach((c, k) => {
      c.sort((a, b) => {
        const pa = (ent[a.id] || []).map(p => pos[p]).filter(v => v != null), pb = (ent[b.id] || []).map(p => pos[p]).filter(v => v != null);
        const ma = pa.length ? pa.reduce((x, y) => x + y, 0) / pa.length : a.orden, mb = pb.length ? pb.reduce((x, y) => x + y, 0) / pb.length : b.orden;
        return k === 0 ? a.orden - b.orden : (ma - mb) || (a.orden - b.orden);
      });
      c.forEach((n, i) => (pos[n.id] = i));
    });

    const NW = 200, NH = 92, GX = 80, GY = 26, M = 28;
    const salta = aristas.filter(e => capa[e.a] != null && capa[e.de] != null && capa[e.a] - capa[e.de] > 1);
    const TOPX = salta.length ? 16 + salta.length * 12 : 0;
    const maxFil = Math.max(1, ...capas.map(c => c.length));
    const altoCapas = maxFil * NH + (maxFil - 1) * GY;
    capas.forEach((c, k) => {
      const alto = c.length * NH + (c.length - 1) * GY;
      c.forEach((n, i) => { n.x = M + k * (NW + GX); n.y = M + 30 + TOPX + (altoCapas - alto) / 2 + i * (NH + GY); });
    });
    let yS = M + 30 + TOPX + (ncap ? altoCapas + 70 : 0);
    const porFila = Math.max(3, ncap || 4);
    sueltos.forEach((n, i) => { n.x = M + (i % porFila) * (NW + GX / 2); n.y = yS + Math.floor(i / porFila) * (NH + GY); });
    const W = Math.max(M * 2 + Math.max(ncap, sueltos.length ? Math.min(sueltos.length, porFila) : 0) * (NW + GX) - GX, 520);
    const H = (sueltos.length ? yS + Math.ceil(sueltos.length / porFila) * (NH + GY) - GY : M + 30 + TOPX + altoCapas) + M;

    let s = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" width="${W}" height="${H}" font-family="${FUENTE}" role="img" aria-label="Diagrama de flujo de la planta">`;
    s += flechaDefs(uid, T.flecha);
    s += `<rect width="${W}" height="${H}" fill="${T.fondo}"/>`;
    s += `<text x="${M}" y="${M + 6}" font-size="16" font-weight="700" fill="${T.tinta}">${esc(opc.titulo || 'Flujo de la planta')}</text>`;
    if (!ncap) s += `<text x="${M}" y="${M + 28}" font-size="12.5" fill="${T.tinta2}">Aún no hay conexiones: defina en cada área de quién recibe y a quién entrega.</text>`;
    if (sueltos.length && ncap) s += `<text x="${M}" y="${yS - 14}" font-size="12" font-weight="600" fill="${T.tinta2}">Áreas sin conexiones definidas</text>`;

    // aristas
    const salidasDe = {}, entradasA = {};
    aristas.forEach(e => { (salidasDe[e.de] = salidasDe[e.de] || []).push(e); (entradasA[e.a] = entradasA[e.a] || []).push(e); });
    const off = (lista, e) => { const i = lista.indexOf(e), n = lista.length; return (i - (n - 1) / 2) * Math.min(16, (NH - 30) / Math.max(1, n)); };
    Object.values(salidasDe).forEach(l => l.sort((a, b) => porId[a.a].y - porId[b.a].y));
    Object.values(entradasA).forEach(l => l.sort((a, b) => porId[a.de].y - porId[b.de].y));
    aristas.forEach(e => {
      const A = porId[e.de], B = porId[e.a];
      const y1 = A.y + NH / 2 + off(salidasDe[e.de], e), y2 = B.y + NH / 2 + off(entradasA[e.a], e);
      let d;
      const k = salta.indexOf(e);
      if (k >= 0) {
        const yt = M + 30 + 6 + k * 12, x1 = A.x + NW, x2 = B.x - 2;
        d = `M${x1},${r1(y1)}C${x1 + 34},${r1(y1)} ${x1 + 6},${yt} ${x1 + 40},${yt}H${x2 - 40}C${x2 - 6},${yt} ${x2 - 34},${r1(y2)} ${x2},${r1(y2)}`;
      } else if (B.x > A.x) {
        const x1 = A.x + NW, x2 = B.x - 2, mx = (x1 + x2) / 2;
        d = `M${x1},${r1(y1)}C${mx},${r1(y1)} ${mx},${r1(y2)} ${x2},${r1(y2)}`;
      } else {
        const x1 = A.x + NW / 2, x2 = B.x + NW / 2, yb = Math.max(A.y, B.y) + NH + 30;
        d = `M${x1},${A.y + NH}C${x1},${yb} ${x2},${yb} ${x2},${B.y + NH + 2}`;
      }
      s += `<path d="${d}" fill="none" stroke="${T.flecha}" stroke-width="1.8" marker-end="url(#${uid})"/>`;
    });
    // nodos
    nodos.forEach(n => {
      if (n.ext) {
        s += `<rect x="${n.x}" y="${n.y + 14}" width="${NW}" height="${NH - 28}" rx="${(NH - 28) / 2}" fill="${T.ext}" stroke="${T.extBorde}" stroke-width="1.4" stroke-dasharray="5 4"/>`;
        const l = partir(n.ext.nombre, 24).slice(0, 2);
        s += textoLineas(l, n.x + NW / 2, n.y + NH / 2 + 5 - (l.length - 1) * 8, 16, `text-anchor="middle" font-size="13" font-weight="600" fill="${T.tinta}"`);
        return;
      }
      const a = n.area, est = a.estado || 'pendiente';
      const pasos = a.pasos || [];
      const t = pasos.reduce((x, p) => x + (parseFloat(p.tiempo) || 0), 0);
      s += `<rect x="${n.x}" y="${n.y}" width="${NW}" height="${NH}" rx="10" fill="${T.fondo}" stroke="${T.borde}" stroke-width="1.4"/>`;
      s += `<rect x="${n.x}" y="${n.y}" width="5" height="${NH}" rx="2.5" fill="${T.term}"/>`;
      const l = partir(a.nombre, 22).slice(0, 2);
      s += textoLineas(l, n.x + 16, n.y + 24, 17, `font-size="14" font-weight="700" fill="${T.tinta}"`);
      const yb = n.y + 24 + l.length * 17;
      s += `<text x="${n.x + 16}" y="${yb}" font-size="12" fill="${T.tinta2}">${pasos.length} pasos${t ? ' · ' + Math.round(t * 10) / 10 + ' min' : ''}</text>`;
      const etq = { listo: 'Terminada', progreso: 'En progreso', pendiente: 'Pendiente' }[est];
      s += `<circle cx="${n.x + 21}" cy="${n.y + NH - 15}" r="4.5" fill="${T.estado[est]}"/>`;
      s += `<text x="${n.x + 31}" y="${n.y + NH - 11}" font-size="11.5" font-weight="600" fill="${T.tinta2}">${etq}</text>`;
      // conteo por tipo
      let xi = n.x + NW - 10;
      ['dec', 'ins', 'op'].forEach(tp => {
        const c = pasos.filter(p => p.tipo === tp).length; if (!c) return;
        const [f, col] = T.tipos[tp];
        s += `<text x="${xi}" y="${n.y + NH - 11}" text-anchor="end" font-size="11.5" font-weight="700" fill="${T.tinta2}">${c}</text>`;
        xi -= String(c).length * 7 + 14;
        s += `<g transform="translate(${xi + 4},${n.y + NH - 15}) scale(.55)">${simbolo(tp, 0, 0, col, f)}</g>`;
        xi -= 10;
      });
      if (opc.enlaces) s += `<rect x="${n.x}" y="${n.y}" width="${NW}" height="${NH}" rx="10" fill="transparent" data-ir-area="${a.id}" style="cursor:pointer"><title>Abrir ${esc(a.nombre)}</title></rect>`;
    });
    s += '</svg>';
    return { svg: s, w: W, h: H };
  }

  /* SVG → PNG */
  function svgAPng(svg, w, h, escala = 2) {
    return new Promise((res, rej) => {
      const img = new Image();
      const url = URL.createObjectURL(new Blob([svg], { type: 'image/svg+xml;charset=utf-8' }));
      img.onload = () => {
        const c = document.createElement('canvas'); c.width = w * escala; c.height = h * escala;
        const g = c.getContext('2d'); g.scale(escala, escala); g.drawImage(img, 0, 0, w, h);
        URL.revokeObjectURL(url);
        c.toBlob(b => b ? res(b) : rej(new Error('No se pudo crear la imagen')), 'image/png');
      };
      img.onerror = () => { URL.revokeObjectURL(url); rej(new Error('No se pudo crear la imagen')); };
      img.src = url;
    });
  }

  root.Dibujo = { TIPOS, TEMAS, diagramaArea, mapaPlanta, svgAPng, iconoTipo, simbolo, metaPaso, esc };
})(self);
