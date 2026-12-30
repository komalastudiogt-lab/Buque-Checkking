(function () {
/* Lector de planos: recibe {data,width,height} (RGBA) y devuelve las bahías y sus casillas. Sin red ni dependencias. */
function leerPlano(im) {
  var D = im.data, W = im.width, H = im.height;
  function mx(x, y) { var i = (y * W + x) * 4; return Math.max(D[i], D[i + 1], D[i + 2]); }
  function med(a) { a.sort(function (p, q) { return p - q; }); return a[a.length >> 1]; }

  // 1. Barras negras (tapas de escotilla): una por bahía
  var act = [], bars = [], y, x;
  for (y = 0; y < H; y++) {
    var runs = [], st = -1, gap = 0;
    for (x = 0; x <= W; x++) {
      if (x < W && mx(x, y) < 70) { if (st < 0) st = x; gap = 0; }
      else if (st >= 0 && (++gap > 2 || x === W)) { var en = x - gap; if (en - st > W * 0.12 && en - st < W * 0.6) runs.push([st, en]); st = -1; gap = 0; }
    }
    var nx = [];
    runs.forEach(function (r) {
      var a = act.filter(function (b) { return Math.abs(b.x0 - r[0]) < W * 0.012 && Math.abs(b.x1 - r[1]) < W * 0.012; })[0];
      if (a) { a.y1 = y; a.xs.push(r[0]); a.xe.push(r[1]); nx.push(a); } else nx.push({ x0: r[0], x1: r[1], y0: y, y1: y, xs: [r[0]], xe: [r[1]] });
    });
    act.forEach(function (a) { if (nx.indexOf(a) < 0) bars.push(a); });
    act = nx;
  }
  bars = bars.concat(act).filter(function (b) { return b.y1 - b.y0 + 1 >= W * 0.005; });
  bars.forEach(function (b) { b.x0 = med(b.xs); b.x1 = med(b.xe); });

  // Contraste local: cuánto más oscuro es p[i] que lo que tiene a ambos lados
  function dips(p, g) {
    return p.map(function (v, i) {
      var a = 0, b = 0, d;
      for (d = 1; d <= g; d++) { a = Math.max(a, p[i - d] === undefined ? 255 : p[i - d]); b = Math.max(b, p[i + d] === undefined ? 255 : p[i + d]); }
      return Math.max(0, Math.min(a, b) - v);
    });
  }
  function perfilY(xa, xb, y0, y1) {
    var p = [], y, x, s;
    for (y = y0; y <= y1; y++) { if (y < 0 || y >= H) { p.push(255); continue; } s = 0; for (x = xa; x <= xb; x++) s += mx(x, y); p.push(s / (xb - xa + 1)); }
    return p;
  }
  // Sigue líneas horizontales desde i0 con separación parecida a rh
  function filas(p, dp, i0, dir, rh, max) {
    var r = [i0], tol = Math.max(2, rh * 0.18), d, k, last, best, bv;
    while (r.length <= max) {
      last = r[r.length - 1]; best = -1; bv = 0;
      for (d = Math.floor(rh * 0.74); d <= Math.round(rh + tol); d++) { k = Math.round(last + dir * d); if (dp[k] > bv) { bv = dp[k]; best = k; } }
      if (best < 0 || bv < 28) {
        var b2 = -1, v2 = 0;
        for (d = Math.round(2 * rh - tol); d <= Math.round(2 * rh + tol); d++) { k = Math.round(last + dir * d); if (dp[k] > v2) { v2 = dp[k]; b2 = k; } }
        if (b2 < 0 || v2 < 45 || r.length + 1 > max) {
          // La última fila puede terminar contra una casilla negra: ahí no hay línea, sino un borde
          for (d = Math.floor(rh * 0.85); d <= Math.round(rh + tol) && dir > 0; d++) { k = Math.round(last + d); if (p[k - 2] > 130 && p[k + 1] < 90 && p[k + 3] < 90) { r.push(k); break; } }
          break;
        }
        r.push(Math.round((last + b2) / 2)); r.push(b2); continue;
      }
      r.push(best);
    }
    return r;
  }

  function analizar(b, ref) {
    var w = b.x1 - b.x0 + 1, bh = b.y1 - b.y0 + 1, cells = [], c, i, r, x, y;
    var g = Math.max(3, Math.round(w / 70));
    // 2. Alto de fila: la separación que mejor explica las 3 primeras líneas sobre la barra (parecida al alto de la barra)
    var alto = Math.round(bh * 9), y0 = b.y0 - alto, pu = perfilY(b.x0 + 3, b.x1 - 3, y0, b.y0 - 1), du = dips(pu, g), rh = 0, bs = 0, h;
    for (h = bh * 0.75; h <= bh * 1.35; h += 0.25) {
      var s = 0;
      for (i = 1; i <= 3; i++) { var k = Math.round(alto - i * h); s += Math.max(du[k - 1] || 0, du[k] || 0, du[k + 1] || 0); }
      if (s > bs) { bs = s; rh = h; }
    }
    if (bs < 90) return null;
    var up = filas(pu, du, alto, -1, rh, 9).map(function (v) { return v + y0; });
    // 3. Columnas: líneas verticales oscuras a todo lo alto de la cubierta
    var pc = [], v;
    for (x = b.x0 - 1; x <= b.x1 + 1; x++) {
      v = []; for (y = up[Math.min(3, up.length - 1)] + 1; y < b.y0 - 1; y++) v.push(mx(Math.max(0, Math.min(W - 1, x)), y));
      v.sort(function (p, q) { return p - q; }); pc.push(v[Math.floor(v.length * 0.88)]);
    }
    var dc = dips(pc, g), N = w, mejor = null;
    for (c = 8; c <= 14; c++) {
      if (ref && Math.abs(N / c / ref - 1) > 0.16) continue;
      var cw = N / c, lo = Math.floor(cw * 0.72), hi = Math.ceil(cw * 1.35), F = [], T = [];
      for (i = 0; i <= c; i++) { F.push(new Array(N + 2).fill(-1e9)); T.push([]); }
      F[0][1] = 0;
      for (i = 1; i <= c; i++) for (x = 1; x <= N + 1; x++) {
        if (i === c && Math.abs(x - N) > 1) continue;
        for (var d = lo; d <= hi; d++) if (x - d >= 1 && F[i - 1][x - d] > -1e8) {
          v = F[i - 1][x - d] + (i < c ? Math.min(120, dc[x]) : 0) - 25 * Math.pow((d - cw) / cw, 2);
          if (v > F[i][x]) { F[i][x] = v; T[i][x] = x - d; }
        }
      }
      var ex = [N - 1, N, N + 1].sort(function (p, q) { return F[c][q] - F[c][p]; })[0], sc = F[c][ex] / (c - 1) - (ref ? 80 * Math.abs(cw / ref - 1) : 0);
      if (sc > 0 && (!mejor || sc > mejor.s)) { var ln = [ex]; for (i = c, x = ex; i > 0; i--) { x = T[i][x]; ln.unshift(x); } mejor = { s: sc, c: c, ln: ln.map(function (q) { return q + b.x0 - 1; }) }; }
    }
    if (!mejor) return null;
    if (ref === 0) return { cw: N / mejor.c, s: mejor.s, b: b };
    var cols = mejor.ln, nc = mejor.c, m = nc >> 1;
    var pd = perfilY(cols[m - 1] + 2, cols[m + 1] - 2, b.y1, b.y1 + Math.round(bh * 11)), dd = dips(pd, g);
    var dn = filas(pd, dd, 0, 1, rh, 10).map(function (q) { return q + b.y1; });
    // ¿Hay línea vertical en la columna i, entre las alturas ya e yb?
    function linea(i, ya, yb) {
      var p = [], v, x, y;
      for (x = cols[i] - g - 1; x <= cols[i] + g + 1; x++) { v = []; for (y = ya + 2; y < yb - 1; y++) v.push(mx(x, y)); v.sort(function (p, q) { return p - q; }); p.push(v[Math.floor(v.length * 0.88)]); }
      var q = dips(p, g);
      return Math.max.apply(null, p) < 90 || Math.max(q[g], q[g + 1], q[g + 2]) >= 25;
    }
    // La bodega termina donde ya no hay línea en el centro; la cubierta, donde falta la mayoría de las líneas
    for (r = 0; r < dn.length - 1; r++) if (!linea(m, dn[r], dn[r + 1])) { dn = dn.slice(0, r + 1); break; }
    for (r = 0; r < up.length - 1; r++) {
      var hay = 0;
      for (i = 1; i < nc; i++) if (linea(i, up[r + 1], up[r])) hay++;
      if (hay < (nc - 1) * 0.5) { up = up.slice(0, r + 1); break; }
    }
    function celda(ci, ya, yb, deck, ti) {
      var xa = cols[ci] + 2, xb = cols[ci + 1] - 2, R = [], G = [], B = [], px, py, k;
      ya += 2; yb -= 2; if (xb - xa < 4 || yb - ya < 3) return;
      for (py = ya; py <= yb; py++) for (px = xa; px <= xb; px++) if (py === ya || py === yb || px <= xa + 1 || px >= xb - 1) { k = (py * W + px) * 4; R.push(D[k]); G.push(D[k + 1]); B.push(D[k + 2]); }
      var bg = [med(R), med(G), med(B)], hi = Math.max.apply(null, bg), lo = Math.min.apply(null, bg);
      var t = hi < 85 ? 'negro' : hi - lo < 40 ? (hi > 195 ? 'blanco' : 'gris') : 'color', ink = 0;
      // Tinta solo en el centro: los bordes negros de casillas vecinas no cuentan
      var ex = (xb - xa) * 0.16, ey = (yb - ya) * 0.2, tot = 0;
      for (py = Math.round(ya + ey); py <= yb - ey; py++) for (px = Math.round(xa + ex); px <= xb - ex; px++) { k = (py * W + px) * 4; tot++; if (Math.abs(D[k] - bg[0]) + Math.abs(D[k + 1] - bg[1]) + Math.abs(D[k + 2] - bg[2]) > 120) ink++; }
      ink /= tot || 1;
      if (t === 'blanco' && ink < 0.08) return;
      cells.push({ col: ci, deck: deck, tier: ti, t: t, bg: bg, ink: ink, box: [cols[ci], ya - 2, cols[ci + 1], yb + 2] });
    }
    for (r = 0; r < up.length - 1; r++) for (i = 0; i < nc; i++) celda(i, up[r + 1], up[r], true, r);
    for (r = 0; r < dn.length - 1; r++) for (i = 0; i < nc; i++) celda(i, dn[r], dn[r + 1], false, dn.length - 2 - r);
    // Celdas combinadas (notas escritas sobre varias columnas): mismo color y sin línea entre ellas
    cells.forEach(function (p) {
      if (p.t !== 'color') return;
      var q = cells.filter(function (o) { return o.t === 'color' && o.deck === p.deck && o.tier === p.tier && o.col === p.col + 1; })[0];
      if (q && Math.abs(p.bg[0] - q.bg[0]) + Math.abs(p.bg[1] - q.bg[1]) + Math.abs(p.bg[2] - q.bg[2]) < 60 && !linea(q.col, p.box[1], p.box[3])) p.nota = q.nota = true;
    });
    // El casco es simétrico: una blanca de bodega sin casilla espejo es un número del margen
    cells = cells.filter(function (o) {
      return !o.nota && (o.t !== 'blanco' || o.deck || cells.some(function (q) { return !q.deck && q.tier === o.tier && q.col === nc - 1 - o.col; }));
    });
    return ({ x0: b.x0, x1: b.x1, y0: up[up.length - 1], y1: dn[dn.length - 1], by: b.y0, rh: rh, sc: mejor.s, cols: cols, up: up, dn: dn, rows: nc, on: up.length - 1, un: dn.length - 1, cells: cells });
  }
  // Dos pasadas: primero el ancho de celda típico de la hoja, luego cada bahía con ese dato
  var est = bars.map(function (b) { return analizar(b, 0); }).filter(Boolean), out = [];
  est.forEach(function (e) {
    var bh = e.b.y1 - e.b.y0, v = est.filter(function (o) { return Math.abs((o.b.y1 - o.b.y0) / bh - 1) < 0.15 && o.s > 100; }).map(function (o) { return o.cw; });
    var o = analizar(e.b, v.length ? med(v) : e.cw);
    if (o) out.push(o);
  });
  return out;
}
/* Agrupa las casillas que se ven iguales (color de fondo, color de tinta y forma del código). */
function agruparCasillas(im, bahias) {
  var D = im.data, W = im.width, GW = 16, GH = 10, grupos = [];
  // Color de fondo (píxeles más vivos) y de tinta (los del centro que más se alejan del fondo)
  function colores(c) {
    var w = c.box[2] - c.box[0], h = c.box[3] - c.box[1], L = [], x, y, k, a;
    for (y = Math.round(c.box[1] + h * 0.2); y <= c.box[3] - h * 0.2; y++) for (x = Math.round(c.box[0] + w * 0.15); x <= c.box[2] - w * 0.15; x++) { k = (y * W + x) * 4; L.push([D[k], D[k + 1], D[k + 2]]); }
    function medio(l) { return [0, 1, 2].map(function (i) { var v = l.map(function (p) { return p[i]; }).sort(function (p, q) { return p - q; }); return v[v.length >> 1]; }); }
    function cr(p) { return Math.max(p[0], p[1], p[2]) - Math.min(p[0], p[1], p[2]); }
    var gen = medio(L);
    L.sort(function (p, q) { return cr(q) - cr(p); });
    a = medio(L.slice(0, Math.max(3, Math.round(L.length * 0.3))));
    L.sort(function (p, q) { return dc(q, a) - dc(p, a); });
    return { gen: gen, bg: a, ink: medio(L.slice(0, Math.max(3, Math.round(L.length * 0.15)))) };
  }
  function firma(c) {
    var K = colores(c);
    var x0 = c.box[0] + 2, x1 = c.box[2] - 1, y0 = c.box[1] + 2, y1 = c.box[3] - 1, m = [], i, j, k, px, py, d, fx, fy;
    function dif(px, py) { k = (py * W + px) * 4; return Math.abs(D[k] - c.bg[0]) + Math.abs(D[k + 1] - c.bg[1]) + Math.abs(D[k + 2] - c.bg[2]); }
    // Centro del texto, para comparar aunque esté corrido un poco
    var sx = 0, sy = 0, st = 0;
    for (py = y0; py < y1; py++) for (px = x0; px < x1; px++) { d = dif(px, py); if (d > 90) { sx += d * px; sy += d * py; st += d; } }
    var cx = st ? sx / st : (x0 + x1) / 2, cy = st ? sy / st : (y0 + y1) / 2, w = (x1 - x0) * 1.0, h = (y1 - y0) * 1.0;
    for (j = 0; j < GH; j++) for (i = 0; i < GW; i++) {
      fx = cx + ((i + 0.5) / GW - 0.5) * w; fy = cy + ((j + 0.5) / GH - 0.5) * h;
      var ax = Math.floor(fx), ay = Math.floor(fy), u = fx - ax, t = fy - ay;
      function g(a, b) { return a < x0 || a >= x1 || b < y0 || b >= y1 ? 0 : dif(a, b); }
      m.push(g(ax, ay) * (1 - u) * (1 - t) + g(ax + 1, ay) * u * (1 - t) + g(ax, ay + 1) * (1 - u) * t + g(ax + 1, ay + 1) * u * t);
    }
    var mu = m.reduce(function (a, b) { return a + b; }, 0) / m.length, sd = Math.sqrt(m.reduce(function (a, b) { return a + (b - mu) * (b - mu); }, 0)) || 1;
    return { bg: K.bg, ink: K.ink, gen: K.gen, m: m.map(function (v) { return (v - mu) / sd; }) };
  }
  function dc(a, b) { return Math.abs(a[0] - b[0]) + Math.abs(a[1] - b[1]) + Math.abs(a[2] - b[2]); }
  function sim(a, b) { var s = 0, i; for (i = 0; i < a.length; i++) s += a[i] * b[i]; return s; }
  bahias.forEach(function (b, bi) {
    b.cells.forEach(function (c) {
      if (c.t !== 'color') return;
      var f = firma(c), best = null, bs = 9;
      grupos.forEach(function (g) {
        var s = dc(g.bg, f.bg) / 90 + dc(g.ink, f.ink) / 230;
        if (dc(g.bg, f.bg) < 90 && dc(g.gen, f.gen) < 130 && dc(g.ink, f.ink) < 230 && s < bs) { bs = s; best = g; }
      });
      if (best) {
        best.m = best.m.map(function (v, i) { return (v * best.n + f.m[i]) / (best.n + 1); }); best.n++; best.norm = Math.sqrt(sim(best.m, best.m)); best.cells.push([bi, c]); best.f.push(f);
      } else grupos.push({ bg: f.bg, ink: f.ink, gen: f.gen, m: f.m, norm: 1, n: 1, f: [f], cells: [[bi, c]] });
    });
  });
  // Las casillas menos parecidas a su grupo van primero: son las que conviene revisar
  var raras = [];
  grupos.forEach(function (g) {
    var o = g.cells.map(function (c, i) { return { c: c, s: sim(g.m, g.f[i].m) }; }).sort(function (a, b) { return a.s - b.s; });
    // Mismo color pero letras muy distintas a las del grupo: se separan para preguntar su código
    var me = o[o.length >> 1].s;
    if (o.length > 2 && me > 0.75) o = o.filter(function (q) { if (q.s >= me * 0.55) return true; raras.push({ bg: g.bg, ink: g.ink, n: 1, rara: true, cells: [q.c] }); return false; });
    g.cells = o.map(function (q) { return q.c; }); g.n = g.cells.length; delete g.f;
  });
  grupos = grupos.concat(raras);
  return grupos.sort(function (a, b) { return b.n - a.n; });
}
/* Separa las hojas (importación y exportación en una misma imagen) y ordena las bahías como se leen. */
function hojasPlano(bahias) {
  var fs = [], hojas, gaps, m;
  bahias.slice().sort(function (a, b) { return a.by - b.by; }).forEach(function (b) {
    var f = fs[fs.length - 1];
    if (f && b.by - f[0].by < b.rh * 3) f.push(b); else fs.push([b]);
  });
  fs.forEach(function (f) { f.sort(function (a, b) { return a.x0 - b.x0; }); });
  if (!fs.length) return [];
  gaps = fs.slice(1).map(function (f, i) { return f[0].by - fs[i][0].by; });
  m = gaps.length ? gaps.slice().sort(function (a, b) { return a - b; })[(gaps.length - 1) >> 1] : 0;
  hojas = [[fs[0]]];
  gaps.forEach(function (g, i) { if (g > m * 1.6) hojas.push([]); hojas[hojas.length - 1].push(fs[i + 1]); });
  return hojas.map(function (h) { return { filas: h.map(function (f) { return f.length; }), bahias: [].concat.apply([], h) }; });
}
window.Plano = { leer: leerPlano, agrupar: agruparCasillas, hojas: hojasPlano };
})();
