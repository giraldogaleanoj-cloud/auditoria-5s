/* Lee el Excel "Auditorías 5S" (.xlsx) directamente en el navegador, sin librerías.
   Toma la hoja "Histórico" y cada hoja "Datos Aud. N" que el Histórico referencia. */
(function (root) {
  'use strict';

  const AREAS = [
    { id: 'maq', nombre: 'Maquilas + Step Lap', clave: /maquila/i },
    { id: 'bob', nombre: 'Bobinas', clave: /bobina/i },
    { id: 'ens', nombre: 'Ensamble y Conexiones', clave: /ensamble/i },
    { id: 'enc', nombre: 'Encube', clave: /encube/i },
    { id: 'ter', nombre: 'Terminado', clave: /terminado/i },
    { id: 'z10', nombre: 'Zona 10', clave: /zona\s*10/i },
  ];
  const ESES = [
    { id: 'seg', nombre: 'Seguridad', items: 8 },
    { id: 'sep', nombre: 'Separar', items: 5 },
    { id: 'org', nombre: 'Organizar', items: 6 },
    { id: 'lim', nombre: 'Limpiar', items: 4 },
    { id: 'est', nombre: 'Estandarizar', items: 5 },
    { id: 'sos', nombre: 'Sostener', items: 4 },
  ];
  const MESES = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre'];

  /* ---------- ZIP ---------- */
  async function inflar(bytes) {
    const ds = new DecompressionStream('deflate-raw');
    const out = new Blob([bytes]).stream().pipeThrough(ds);
    return new Uint8Array(await new Response(out).arrayBuffer());
  }
  async function leerZip(buf) {
    const u8 = new Uint8Array(buf), dv = new DataView(u8.buffer, u8.byteOffset, u8.byteLength);
    let eocd = -1;
    for (let i = u8.length - 22; i >= Math.max(0, u8.length - 65557); i--) {
      if (dv.getUint32(i, true) === 0x06054b50) { eocd = i; break; }
    }
    if (eocd < 0) throw new Error('El archivo no es un Excel .xlsx válido.');
    const n = dv.getUint16(eocd + 10, true);
    let p = dv.getUint32(eocd + 16, true);
    const archivos = {};
    const td = new TextDecoder();
    for (let k = 0; k < n; k++) {
      const metodo = dv.getUint16(p + 10, true);
      const tam = dv.getUint32(p + 20, true);
      const lnom = dv.getUint16(p + 28, true), lext = dv.getUint16(p + 30, true), lcom = dv.getUint16(p + 32, true);
      const off = dv.getUint32(p + 42, true);
      const nombre = td.decode(u8.subarray(p + 46, p + 46 + lnom));
      archivos[nombre] = { metodo, tam, off };
      p += 46 + lnom + lext + lcom;
    }
    return {
      nombres: Object.keys(archivos),
      async texto(nombre) {
        const f = archivos[nombre];
        if (!f) return null;
        const ini = f.off + 30 + dv.getUint16(f.off + 26, true) + dv.getUint16(f.off + 28, true);
        const datos = u8.subarray(ini, ini + f.tam);
        const crudo = f.metodo === 0 ? datos : await inflar(datos);
        return td.decode(crudo);
      },
    };
  }

  /* ---------- XML mínimo ---------- */
  const ENT = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'" };
  function des(s) {
    return s.replace(/&(#x[0-9a-f]+|#\d+|\w+);/gi, (m, e) => {
      if (e[0] === '#') return String.fromCodePoint(e[1] === 'x' || e[1] === 'X' ? parseInt(e.slice(2), 16) : parseInt(e.slice(1), 10));
      return ENT[e] ?? m;
    });
  }
  function attr(tag, nombre) {
    const m = new RegExp('\\s' + nombre + '="([^"]*)"').exec(tag);
    return m ? des(m[1]) : null;
  }
  function textoRico(xml) {
    let s = '';
    const re = /<t(?:\s[^>]*)?>([\s\S]*?)<\/t>/g; let m;
    while ((m = re.exec(xml))) s += des(m[1]);
    return s;
  }
  function colNum(letras) { let n = 0; for (const c of letras) n = n * 26 + (c.charCodeAt(0) - 64); return n; }

  function leerHoja(xml, compartidas) {
    const celdas = {};
    const re = /<c\s([^>]*?)(?:\/>|>([\s\S]*?)<\/c>)/g; let m;
    while ((m = re.exec(xml))) {
      const tag = ' ' + m[1], cuerpo = m[2] || '';
      const ref = attr(tag, 'r'); if (!ref) continue;
      const t = attr(tag, 't');
      let v = null;
      if (t === 'inlineStr') v = textoRico(cuerpo);
      else {
        const mv = /<v>([\s\S]*?)<\/v>/.exec(cuerpo);
        if (mv) {
          const raw = des(mv[1]);
          if (t === 's') v = compartidas[+raw] ?? '';
          else if (t === 'str') v = raw;
          else if (t === 'b') v = raw === '1';
          else if (t === 'e') v = null;
          else v = Number(raw);
        }
      }
      if (v !== null && v !== '') celdas[ref] = v;
    }
    const get = (col, fila) => celdas[col + fila];
    get.celdas = celdas;
    return get;
  }

  async function abrirLibro(buf) {
    const zip = await leerZip(buf);
    const ssXml = await zip.texto('xl/sharedStrings.xml');
    const compartidas = [];
    if (ssXml) { const re = /<si>([\s\S]*?)<\/si>/g; let m; while ((m = re.exec(ssXml))) compartidas.push(textoRico(m[1])); }
    const wb = await zip.texto('xl/workbook.xml');
    const rels = await zip.texto('xl/_rels/workbook.xml.rels');
    const destino = {};
    { const re = /<Relationship\s([^>]*)\/?>/g; let m; while ((m = re.exec(rels))) destino[attr(' ' + m[1], 'Id')] = attr(' ' + m[1], 'Target'); }
    const hojas = {};
    { const re = /<sheet\s([^>]*)\/?>/g; let m;
      while ((m = re.exec(wb))) {
        const tag = ' ' + m[1];
        let t = destino[attr(tag, 'r:id')] || '';
        t = t.startsWith('/') ? t.slice(1) : 'xl/' + t.replace(/^\.\//, '');
        hojas[attr(tag, 'name')] = t;
      } }
    const cache = {};
    return {
      nombres: Object.keys(hojas),
      async hoja(nombre) {
        if (!hojas[nombre]) return null;
        if (!cache[nombre]) cache[nombre] = leerHoja(await zip.texto(hojas[nombre]), compartidas);
        return cache[nombre];
      },
    };
  }

  /* ---------- Interpretación del libro de auditorías ---------- */
  const num = v => (typeof v === 'number' && isFinite(v) ? v : null);
  const limpio = s => String(s ?? '').replace(/\s+/g, ' ').trim();
  function areaDe(texto) { const t = limpio(texto); const a = AREAS.find(x => x.clave.test(t)); return a ? a.id : null; }

  function leerDatosAud(get) {
    const filas = Object.keys(get.celdas).map(r => /^([A-Z]+)(\d+)$/.exec(r)).filter(Boolean);
    const maxFila = filas.reduce((a, m) => Math.max(a, +m[2]), 0);
    const res = { areas: {}, obs: [] };
    for (const a of AREAS) res.areas[a.id] = { s: {} };

    // Tabla "Resultado Área" (fila 3 en adelante) → conformes / no conformes totales
    for (let f = 3; f <= 12; f++) {
      const id = areaDe(get('A', f)); if (!id) continue;
      if (num(get('B', f)) !== null) { res.areas[id].c = num(get('B', f)); res.areas[id].nc = num(get('C', f)); }
    }
    // Tablas por S
    for (let f = 1; f <= maxFila; f++) {
      const titulo = limpio(get('A', f));
      const s = ESES.find(e => e.nombre.toLowerCase() === titulo.toLowerCase());
      if (!s) continue;
      for (let g = f + 1; g <= f + 10; g++) {
        const id = areaDe(get('A', g));
        if (/^general$/i.test(limpio(get('A', g)))) break;
        if (!id) continue;
        const c = num(get('B', g)), nc = num(get('C', g));
        if (c !== null || nc !== null) res.areas[id].s[s.id] = [c || 0, nc || 0];
      }
    }
    // No conformidades por tipo (columnas V:Z) y observaciones
    for (let f = 1; f <= maxFila; f++) {
      if (/^área$/i.test(limpio(get('V', f))) && /^alcance$/i.test(limpio(get('W', f)))) {
        for (let g = f + 1; g <= f + 10; g++) {
          const id = areaDe(get('V', g)); if (!id) continue;
          const A = num(get('W', g)), AD = num(get('X', g)), D = num(get('Y', g));
          if (A !== null || AD !== null || D !== null) res.areas[id].tipo = { a: A || 0, ad: AD || 0, d: D || 0 };
        }
      }
      if (/detalle nc/i.test(limpio(get('V', f)))) {
        for (let g = f + 2; g <= maxFila; g++) {
          const id = areaDe(get('V', g)), cant = num(get('W', g)), txt = limpio(get('X', g));
          if (id && txt) res.obs.push({ area: id, cant: cant || 1, texto: txt });
        }
      }
    }
    return res;
  }

  async function interpretar(buf) {
    const libro = await abrirLibro(buf);
    const nomHist = libro.nombres.find(n => /hist[oó]rico/i.test(n));
    if (!nomHist) throw new Error('No se encontró la hoja "Histórico" en el archivo.');
    const h = await libro.hoja(nomHist);
    const colsArea = ['E', 'F', 'G', 'H', 'I', 'J'];
    const colsA = ['M', 'N', 'O', 'P', 'Q', 'R'], colsAD = ['S', 'T', 'U', 'V', 'W', 'X'], colsD = ['Y', 'Z', 'AA', 'AB', 'AC', 'AD'];
    const meses = [];
    for (let f = 6; f <= 400; f++) {
      const mes = limpio(h('A', f)).toLowerCase(), anio = num(h('B', f));
      if (!mes && !anio) { if (f > 30) break; continue; }
      const general = num(h('K', f));
      if (general === null) continue;
      const mi = MESES.indexOf(mes); if (mi < 0 || !anio) continue;
      const m = {
        id: anio + '-' + String(mi + 1).padStart(2, '0'),
        meta: num(h('L', f)) ?? 0.8,
        general,
        hoja: limpio(h('D', f)) || null,
        areas: {}, obs: [],
      };
      AREAS.forEach((a, i) => {
        const r = num(h(colsArea[i], f));
        const x = { res: r };
        const A = num(h(colsA[i], f)), AD = num(h(colsAD[i], f)), D = num(h(colsD[i], f));
        if (A !== null || AD !== null || D !== null) x.tipo = { a: A || 0, ad: AD || 0, d: D || 0 };
        m.areas[a.id] = x;
      });
      if (m.hoja && libro.nombres.includes(m.hoja)) {
        const d = leerDatosAud(await libro.hoja(m.hoja));
        for (const a of AREAS) {
          const da = d.areas[a.id], x = m.areas[a.id];
          if (Object.keys(da.s).length === ESES.length) x.s = da.s;
          if (da.c != null) { x.c = da.c; x.nc = da.nc; }
          if (!x.tipo && da.tipo) x.tipo = da.tipo;
        }
        m.obs = d.obs;
      }
      meses.push(m);
    }
    if (!meses.length) throw new Error('La hoja "Histórico" no tiene meses con resultado.');
    meses.sort((a, b) => a.id.localeCompare(b.id));
    return { version: 1, actualizado: new Date().toISOString(), origen: 'excel', meses };
  }

  const api = { AREAS, ESES, MESES, interpretar };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.LectorExcel = api;
})(typeof self !== 'undefined' ? self : this);
