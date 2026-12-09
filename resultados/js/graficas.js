/* Gráficas SVG hechas a mano (sin librerías). Cada función devuelve el SVG como texto. */
(function (root) {
  'use strict';

  const fmtPct = (v, d = 1) => v == null || isNaN(v) ? '—' : (v * 100).toLocaleString('es-CO', { minimumFractionDigits: 0, maximumFractionDigits: d }) + ' %';
  const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  /* tooltip: {t: título, f: [[color, etiqueta, valor], ...], n: nota} */
  const tt = o => ' data-tt="' + encodeURIComponent(JSON.stringify(o)) + '"';
  const r1 = n => Math.round(n * 10) / 10;

  /* barra horizontal con el extremo derecho redondeado (4px) anclada a la base */
  function barraH(x, y, w, h, r = 4) {
    if (w <= 0) return '';
    r = Math.min(r, w, h / 2);
    return `M${r1(x)},${r1(y)}h${r1(w - r)}a${r},${r} 0 0 1 ${r},${r}v${r1(h - 2 * r)}a${r},${r} 0 0 1 -${r},${r}h-${r1(w - r)}z`;
  }
  /* barra vertical con el extremo superior redondeado */
  function barraV(x, yBase, w, h, r = 4) {
    if (h <= 0) return '';
    r = Math.min(r, h, w / 2);
    const y = yBase - h;
    return `M${r1(x)},${r1(yBase)}v-${r1(h - r)}a${r},${r} 0 0 1 ${r},-${r}h${r1(w - 2 * r)}a${r},${r} 0 0 1 ${r},${r}v${r1(h - r)}z`;
  }

  /* ---------- 1. Resultado por área: barras horizontales (comparación vs actual) ---------- */
  function barrasArea({ filas, meta, w, nomActual, nomComp }) {
    const estrecho = w < 520;
    const etq = estrecho ? 0 : Math.min(180, w * 0.26);
    const der = 64;
    const filaH = estrecho ? 58 : 44;
    const top = 26, bot = 22;
    const h = top + filas.length * filaH + bot;
    const x0 = etq, x1 = w - der, ancho = x1 - x0;
    const X = v => x0 + Math.max(0, Math.min(1, v)) * ancho;
    let s = `<svg viewBox="0 0 ${w} ${h}" height="${h}" role="img" aria-label="Resultado por área">`;
    for (let g = 0; g <= 100; g += 20) {
      const x = X(g / 100);
      s += `<line class="grid" x1="${x}" x2="${x}" y1="${top - 6}" y2="${h - bot}"/>`;
      s += `<text x="${x}" y="${h - 6}" text-anchor="middle" class="num">${g}%</text>`;
    }
    filas.forEach((f, i) => {
      const y = top + i * filaH;
      const yb = estrecho ? y + 20 : y + 8;
      const hc = nomComp ? 9 : 0, ha = 14;
      if (estrecho) s += `<text x="0" y="${y + 13}" class="fuerte">${esc(f.nombre)}</text>`;
      else s += `<text x="${x0 - 12}" y="${yb + (hc + ha + 2) / 2 + 4}" text-anchor="end" class="fuerte">${esc(f.nombre)}</text>`;
      const filasTT = [];
      if (nomComp) filasTT.push(['var(--s-comp)', nomComp, fmtPct(f.comp)]);
      filasTT.push(['var(--s-actual)', nomActual, fmtPct(f.actual)]);
      const nota = f.actual != null && f.comp != null ? 'Variación: ' + (f.actual >= f.comp ? '+' : '') + r1((f.actual - f.comp) * 100).toLocaleString('es-CO') + ' pts' : '';
      s += `<rect class="hit" x="${estrecho ? 0 : 0}" y="${y}" width="${w}" height="${filaH}"${tt({ t: f.nombre, f: filasTT, n: nota })}/>`;
      if (nomComp && f.comp != null) {
        s += `<path d="${barraH(x0, yb, X(f.comp) - x0, hc, 3)}" fill="var(--s-comp)" pointer-events="none"/>`;
      }
      const ya = yb + hc + (nomComp ? 2 : 0);
      if (f.actual != null) {
        s += `<path d="${barraH(x0, ya, X(f.actual) - x0, ha)}" fill="var(--s-actual)" pointer-events="none"/>`;
        s += `<text x="${X(f.actual) + 6}" y="${ya + ha / 2 + 4}" class="fuerte num" pointer-events="none">${fmtPct(f.actual)}</text>`;
      }
    });
    s += `<line class="eje" x1="${x0}" x2="${x0}" y1="${top - 6}" y2="${h - bot}"/>`;
    if (meta != null) {
      const xm = X(meta);
      s += `<line class="meta" x1="${xm}" x2="${xm}" y1="${top - 8}" y2="${h - bot}" pointer-events="none"/>`;
      s += `<text x="${xm}" y="${top - 12}" text-anchor="middle" class="fuerte num" pointer-events="none">Meta ${fmtPct(meta, 0)}</text>`;
    }
    return s + '</svg>';
  }

  /* ---------- 2. Resultado por S: barras verticales agrupadas ---------- */
  function barrasS({ cats, meta, w, nomActual, nomComp, h = 250 }) {
    const izq = 36, der = 8, top = 22, bot = 40;
    const ancho = w - izq - der, alto = h - top - bot;
    const Y = v => top + alto - Math.max(0, Math.min(1, v)) * alto;
    const banda = ancho / cats.length;
    const bw = Math.min(30, (banda - 18) / (nomComp ? 2 : 1));
    let s = `<svg viewBox="0 0 ${w} ${h}" height="${h}" role="img" aria-label="Resultado por S">`;
    for (let g = 0; g <= 100; g += 20) {
      const y = Y(g / 100);
      s += `<line class="${g ? 'grid' : 'eje'}" x1="${izq}" x2="${w - der}" y1="${y}" y2="${y}"/>`;
      s += `<text x="${izq - 6}" y="${y + 4}" text-anchor="end" class="num">${g}%</text>`;
    }
    if (meta != null) {
      const ym = Y(meta);
      s += `<line class="meta" x1="${izq}" x2="${w - der}" y1="${ym}" y2="${ym}" pointer-events="none"/>`;
    }
    cats.forEach((c, i) => {
      const cx = izq + banda * i + banda / 2;
      const total = (nomComp ? 2 : 1) * bw + (nomComp ? 2 : 0);
      let x = cx - total / 2;
      const filasTT = [];
      if (nomComp) filasTT.push(['var(--s-comp)', nomComp, fmtPct(c.comp)]);
      filasTT.push(['var(--s-actual)', nomActual, fmtPct(c.actual)]);
      s += `<rect class="hit" x="${izq + banda * i}" y="${top - 10}" width="${banda}" height="${alto + 10}"${tt({ t: c.nombre + (c.items ? ' · ' + c.items + ' ítems por área' : ''), f: filasTT })}/>`;
      if (nomComp) {
        if (c.comp != null) s += `<path d="${barraV(x, Y(0), bw, Y(0) - Y(c.comp))}" fill="var(--s-comp)" pointer-events="none"/>`;
        x += bw + 2;
      }
      if (c.actual != null) {
        s += `<path d="${barraV(x, Y(0), bw, Y(0) - Y(c.actual))}" fill="var(--s-actual)" pointer-events="none"/>`;
        s += `<text x="${x + bw / 2}" y="${Y(c.actual) - 6}" text-anchor="middle" class="fuerte num" pointer-events="none">${Math.round(c.actual * 100)}</text>`;
      }
      s += `<text x="${cx}" y="${h - bot + 18}" text-anchor="middle" class="fuerte">${esc(banda < 70 ? c.nombre.slice(0, 3) + '.' : c.nombre)}</text>`;
    });
    return s + '</svg>';
  }

  /* ---------- 3. No conformidades por tipo: barras apiladas ---------- */
  const TIPOS = [
    { k: 'a', nombre: 'Alcance', color: 'var(--s-alc)' },
    { k: 'ad', nombre: 'Alcance y disciplina', color: 'var(--s-ad)' },
    { k: 'd', nombre: 'Disciplina', color: 'var(--s-dis)' },
  ];
  function apiladoNC({ filas, w }) {
    const estrecho = w < 520;
    const etq = estrecho ? 0 : Math.min(180, w * 0.28);
    const der = 34, filaH = estrecho ? 46 : 34, top = 4, bot = 22;
    const h = top + filas.length * filaH + bot;
    const max = Math.max(4, ...filas.map(f => f.a + f.ad + f.d));
    const paso = max > 12 ? 4 : max > 6 ? 2 : 1;
    const tope = Math.ceil(max / paso) * paso;
    const x0 = etq, ancho = w - der - x0;
    const X = v => x0 + (v / tope) * ancho;
    let s = `<svg viewBox="0 0 ${w} ${h}" height="${h}" role="img" aria-label="No conformidades por tipo">`;
    for (let g = 0; g <= tope; g += paso) {
      const x = X(g);
      s += `<line class="${g ? 'grid' : 'eje'}" x1="${x}" x2="${x}" y1="${top}" y2="${h - bot}"/>`;
      s += `<text x="${x}" y="${h - 6}" text-anchor="middle" class="num">${g}</text>`;
    }
    filas.forEach((f, i) => {
      const y = top + i * filaH;
      const yb = estrecho ? y + 20 : y + 8, bh = 16;
      if (estrecho) s += `<text x="0" y="${y + 13}" class="fuerte">${esc(f.nombre)}</text>`;
      else s += `<text x="${x0 - 12}" y="${yb + bh / 2 + 4}" text-anchor="end" class="fuerte">${esc(f.nombre)}</text>`;
      const total = f.a + f.ad + f.d;
      s += `<rect class="hit" x="0" y="${y}" width="${w}" height="${filaH}"${tt({ t: f.nombre, f: TIPOS.map(t => [t.color, t.nombre, String(f[t.k])]), n: 'Total: ' + total })}/>`;
      let acc = 0;
      const segs = TIPOS.filter(t => f[t.k] > 0);
      segs.forEach((t, j) => {
        const xa = X(acc), xb = X(acc + f[t.k]);
        const ultimo = j === segs.length - 1;
        const wseg = xb - xa - (ultimo ? 0 : 2);
        if (ultimo) s += `<path d="${barraH(xa, yb, wseg, bh)}" fill="${t.color}" pointer-events="none"/>`;
        else s += `<rect x="${r1(xa)}" y="${yb}" width="${r1(Math.max(0, wseg))}" height="${bh}" fill="${t.color}" pointer-events="none"/>`;
        if (wseg > 18) s += `<text x="${xa + wseg / 2}" y="${yb + bh / 2 + 4}" text-anchor="middle" style="fill:#fff;font-weight:700" class="num" pointer-events="none">${f[t.k]}</text>`;
        acc += f[t.k];
      });
      s += `<text x="${X(total) + 6}" y="${yb + bh / 2 + 4}" class="fuerte num" pointer-events="none">${total}</text>`;
    });
    return s + '</svg>';
  }

  /* ---------- 4. Tendencia: líneas con meta ---------- */
  function lineas({ etiquetas, titulos, series, meta, w, h = 300, minY }) {
    const izq = 40, der = estrechoDer(w), top = 16, bot = 34;
    const ancho = w - izq - der, alto = h - top - bot;
    const todos = series.flatMap(s => s.valores).filter(v => v != null).concat(meta.filter(v => v != null));
    let lo = minY != null ? minY : Math.floor((Math.min(...todos) - 0.03) * 20) / 20;
    lo = Math.max(0, Math.min(lo, 0.9));
    const hi = 1;
    const n = etiquetas.length;
    const X = i => izq + (n === 1 ? ancho / 2 : (i / (n - 1)) * ancho);
    const Y = v => top + alto - ((v - lo) / (hi - lo)) * alto;
    let s = `<svg viewBox="0 0 ${w} ${h}" height="${h}" role="img" aria-label="Tendencia mensual">`;
    const pasoG = (hi - lo) > 0.3 ? 0.1 : 0.05;
    for (let g = hi; g >= lo - 1e-9; g -= pasoG) {
      const y = Y(g);
      s += `<line class="grid" x1="${izq}" x2="${w - der}" y1="${y}" y2="${y}"/>`;
      s += `<text x="${izq - 6}" y="${y + 4}" text-anchor="end" class="num">${Math.round(g * 100)}%</text>`;
    }
    s += `<line class="eje" x1="${izq}" x2="${w - der}" y1="${top + alto}" y2="${top + alto}"/>`;
    const cada = Math.ceil(n / Math.max(1, Math.floor(ancho / 58)));
    etiquetas.forEach((e, i) => {
      if (i % cada === 0 || i === n - 1) s += `<text x="${X(i)}" y="${h - 12}" text-anchor="middle">${esc(e)}</text>`;
    });
    // columnas de hover (crosshair)
    const colW = n > 1 ? ancho / (n - 1) : ancho;
    etiquetas.forEach((e, i) => {
      const f = series.map(se => [se.color, se.nombre, fmtPct(se.valores[i])]);
      if (meta[i] != null) f.push(['var(--meta)', 'Meta', fmtPct(meta[i], 0)]);
      const hx0 = Math.max(izq, X(i) - colW / 2), hx1 = Math.min(w - der, X(i) + colW / 2);
      s += `<rect class="hit" x="${hx0}" y="${top}" width="${Math.max(1, hx1 - hx0)}" height="${alto}"${tt({ t: titulos[i], f })}/>`;
    });
    // meta (escalonada si cambia)
    let dm = '';
    meta.forEach((v, i) => { if (v == null) return; dm += (dm && meta[i - 1] != null ? 'L' : 'M') + r1(X(i)) + ',' + r1(Y(v)); });
    if (dm) s += `<path d="${dm}" class="meta" fill="none" pointer-events="none"/>`;
    // series
    const finales = [];
    series.forEach(se => {
      let d = '', ult = -1;
      se.valores.forEach((v, i) => {
        if (v == null) return;
        d += (ult === i - 1 && d ? 'L' : 'M') + r1(X(i)) + ',' + r1(Y(v));
        ult = i;
      });
      s += `<path d="${d}" fill="none" stroke="${se.color}" stroke-width="${se.grueso || 2}" stroke-linejoin="round" stroke-linecap="round" pointer-events="none"/>`;
      se.valores.forEach((v, i) => {
        if (v == null) return;
        const solo = (se.valores[i - 1] == null && se.valores[i + 1] == null);
        if (solo || i === ult || n <= 14) s += `<circle cx="${r1(X(i))}" cy="${r1(Y(v))}" r="${i === ult ? 4.5 : 3.2}" fill="${se.color}" stroke="var(--sup)" stroke-width="2" pointer-events="none"/>`;
      });
      if (ult >= 0) finales.push({ y: Y(se.valores[ult]), x: X(ult), txt: fmtPct(se.valores[ult]), nombre: se.etqCorta || se.nombre });
    });
    // etiquetas directas al final (evita choques)
    if (der > 30) {
      finales.sort((a, b) => a.y - b.y);
      for (let i = 1; i < finales.length; i++) if (finales[i].y - finales[i - 1].y < 15) finales[i].y = finales[i - 1].y + 15;
      finales.forEach(f => {
        s += `<text x="${f.x + 9}" y="${r1(f.y + 4)}" class="fuerte num" pointer-events="none">${f.txt}</text>`;
      });
    }
    return s + '</svg>';
  }
  function estrechoDer(w) { return w < 420 ? 12 : 58; }

  /* ---------- 5. Velocímetro ---------- */
  function velocimetro({ valor, meta, w = 220 }) {
    const h = Math.round(w * 0.6);
    const cx = w / 2, cy = h - 10, R = w / 2 - 14, grosor = 16;
    const pt = (v, r) => { const a = Math.PI * (1 - v); return [cx + r * Math.cos(a), cy - r * Math.sin(a)]; };
    const arco = (v0, v1, r) => { const [a, b] = pt(v0, r), [c, d] = pt(v1, r); return `M${r1(a)},${r1(b)}A${r},${r} 0 0 1 ${r1(c)},${r1(d)}`; };
    const cumple = valor >= meta;
    const color = cumple ? 'var(--ok)' : 'var(--mal)';
    let s = `<svg viewBox="0 0 ${w} ${h}" height="${h}" role="img" aria-label="Resultado general ${fmtPct(valor)}">`;
    // bandas de referencia (Muy mal → Muy bueno), muy tenues
    s += `<path d="${arco(0, 1, R)}" fill="none" stroke="var(--linea-2)" stroke-width="${grosor}"/>`;
    s += `<path d="${arco(0, Math.max(0.001, Math.min(1, valor)), R)}" fill="none" stroke="${color}" stroke-width="${grosor}"/>`;
    for (let k = 1; k < 5; k++) { const [a, b] = pt(k / 5, R - grosor / 2 - 3), [c, d] = pt(k / 5, R - grosor / 2 - 8); s += `<line x1="${a}" y1="${b}" x2="${c}" y2="${d}" stroke="var(--eje)" stroke-width="1.5"/>`; }
    const [ma, mb] = pt(meta, R + grosor / 2 + 4), [mc, md] = pt(meta, R - grosor / 2 - 4);
    s += `<line x1="${r1(ma)}" y1="${r1(mb)}" x2="${r1(mc)}" y2="${r1(md)}" stroke="var(--meta)" stroke-width="2.5"/>`;
    // aguja
    const [na, nb] = pt(Math.min(1, valor), R - grosor - 6);
    s += `<line x1="${cx}" y1="${cy}" x2="${r1(na)}" y2="${r1(nb)}" stroke="var(--tinta)" stroke-width="3" stroke-linecap="round"/>`;
    s += `<circle cx="${cx}" cy="${cy}" r="6" fill="var(--tinta)"/>`;
    s += `<text x="${14}" y="${h - 1}" style="font-size:10.5px">0</text><text x="${w - 14}" y="${h - 1}" text-anchor="end" style="font-size:10.5px">100</text>`;
    return s + '</svg>';
  }

  /* ---------- 6. Mini tendencia (sparkline) ---------- */
  function minilinea({ valores, color, meta, w, h = 34 }) {
    const v = valores.filter(x => x != null);
    if (v.length < 2) return '';
    const lo = Math.min(...v, meta ?? 1) - 0.02, hi = Math.max(...v, meta ?? 0) + 0.02;
    const X = i => 2 + (i / (valores.length - 1)) * (w - 8);
    const Y = x => 3 + (h - 6) * (1 - (x - lo) / (hi - lo));
    let d = '', prev = false, ult = 0;
    valores.forEach((x, i) => { if (x == null) { prev = false; return; } d += (prev ? 'L' : 'M') + r1(X(i)) + ',' + r1(Y(x)); prev = true; ult = i; });
    let s = `<svg viewBox="0 0 ${w} ${h}" height="${h}" aria-hidden="true">`;
    if (meta != null) s += `<line x1="0" x2="${w}" y1="${Y(meta)}" y2="${Y(meta)}" class="meta" style="stroke-width:1;opacity:.5"/>`;
    s += `<path d="${d}" fill="none" stroke="${color}" stroke-width="2" stroke-linejoin="round"/>`;
    s += `<circle cx="${X(ult)}" cy="${Y(valores[ult])}" r="3.5" fill="${color}" stroke="var(--sup)" stroke-width="1.5"/>`;
    return s + '</svg>';
  }

  /* ---------- color divergente para mapas de calor (centrado en la meta) ---------- */
  function hex(h) { h = h.replace('#', ''); return [0, 2, 4].map(i => parseInt(h.slice(i, i + 2), 16)); }
  function mezcla(a, b, t) { const A = hex(a), B = hex(b); return '#' + A.map((x, i) => Math.round(x + (B[i] - x) * t).toString(16).padStart(2, '0')).join(''); }
  function colorCalor(v, meta, oscuro) {
    const neutro = oscuro ? '#353d47' : '#eef0f2';
    const rojo = oscuro ? '#c64243' : '#d64546', azul = oscuro ? '#2f7fd8' : '#1f68c1';
    let bg;
    if (v < meta) bg = mezcla(neutro, rojo, Math.min(1, (meta - v) / 0.25));
    else bg = mezcla(neutro, azul, Math.min(1, (v - meta) / (1 - meta || 0.2)));
    const [r, g, b] = hex(bg);
    const lum = (0.2126 * r + 0.7152 * g + 0.0722 * b) / 255;
    return { bg, fg: lum > 0.58 ? '#18212b' : '#ffffff' };
  }
  function escalaCSS(meta, oscuro) {
    const pasos = [0.55, 0.65, meta, 0.9, 1].map(v => colorCalor(v, meta, oscuro).bg);
    return `linear-gradient(90deg, ${pasos.join(',')})`;
  }

  root.Graficas = { barrasArea, barrasS, apiladoNC, lineas, velocimetro, minilinea, colorCalor, escalaCSS, TIPOS, fmtPct, esc, tt };
})(self);
