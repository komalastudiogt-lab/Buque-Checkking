(function () {
  var P = 'bchk_';
  var PRESET = ['#e0525a', '#3fa7d6', '#59c36a', '#f2a541', '#b57edc', '#2ec4b6', '#f06eaa', '#9aa5b1', '#c9b037', '#ff8a4c', '#7f9cff', '#a3d977'];
  var CHK = '<svg viewBox="0 0 24 24" width="14" height="14"><path d="M4 12l5 5L20 6" fill="none" stroke="currentColor" stroke-width="3"/></svg>';
  var DEF = { rows: 11, on: 5, un: 6 };
  var NA = 'N/A', NACOL = '#6b7785', editC = false;
  var S = defaults();
  var tab = 'cap', bay = null, sel = '', tt = null;

  function mkShip(name) {
    return { id: 's' + Date.now().toString(36) + Math.floor(Math.random() * 1296).toString(36), name: name, bays: [], imp: {}, done: {}, exp: {}, log: [], mk: {}, mx: {}, cuts: [], hat: [], esp: [], inc: [], meta: 0, notes: '', hist: [] };
  }
  function defaults() {
    var sh = mkShip('Mi buque');
    return {
      ships: [sh], cur: sh.id, vib: true, theme: 'dark', accent: 'amber', fs: 'md',
      codes: [
        { c: 'EH', color: '#e0525a' }, { c: 'HN', color: '#3fa7d6' }, { c: 'LN', color: '#59c36a' },
        { c: 'BO', color: '#f2a541' }, { c: 'LM', color: '#b57edc' }, { c: 'MI', color: '#2ec4b6' },
        { c: 'SV', color: '#f06eaa' }, { c: 'B', color: '#9aa5b1' }, { c: 'N/A', color: '#6b7785' }
      ]
    };
  }
  function $(i) { return document.getElementById(i); }
  function esc(s) {
    return String(s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }
  function purgeLog() {
    var sh = SH(), l = sh.log || [], r = [], i, e;
    for (i = 0; i < l.length; i++) { e = l[i]; if (e.a === 'D' ? sh.done[e.k] : sh.exp[e.k]) r.push(e); }
    sh.log = r;
    var k;
    if (sh.mk) { for (k in sh.mk) { if (!sh.imp[k]) delete sh.mk[k]; } }
    if (sh.mx) { for (k in sh.mx) { if (!sh.exp[k]) delete sh.mx[k]; } }
  }
  function logAdd(a, k) {
    var sh = SH();
    if (!sh.log) sh.log = [];
    sh.log.push({ t: Date.now(), a: a, k: k, c: (a === 'D' ? sh.imp[k] : sh.exp[k]) || '' });
    if (sh.log.length > 5000) sh.log.splice(0, sh.log.length - 5000);
  }
  function save() { try { purgeLog(); } catch (e) {}
    try { localStorage.setItem(P + 'data', JSON.stringify(S)); } catch (e) {}
    try { cleanPhotos(); } catch (e) {} }
  /* ---------- Fotos (IndexedDB) ---------- */
  var phDb = null, cpT = null;
  function phOpen() {
    return new Promise(function (res, rej) {
      if (phDb) { res(phDb); return; }
      if (!window.indexedDB) { rej(new Error('idb')); return; }
      var r = window.indexedDB.open('bchk_photos', 1);
      r.onupgradeneeded = function () { r.result.createObjectStore('p'); };
      r.onsuccess = function () { phDb = r.result; res(phDb); };
      r.onerror = function () { rej(r.error); };
    });
  }
  function phReq(mode, fn) {
    return phOpen().then(function (db) {
      return new Promise(function (res, rej) {
        var q = fn(db.transaction('p', mode).objectStore('p'));
        q.onsuccess = function () { res(q.result); };
        q.onerror = function () { rej(q.error); };
      });
    });
  }
  function phPut(id, blob) { return phReq('readwrite', function (st) { return st.put(blob, id); }); }
  function phGet(id) { return phReq('readonly', function (st) { return st.get(id); }); }
  function phDel(id) { return phReq('readwrite', function (st) { return st.delete(id); }); }
  function phKeys() { return phReq('readonly', function (st) { return st.getAllKeys(); }); }
  function cleanPhotos() {
    if (!window.indexedDB || localStorage.getItem(P + 'ph') !== '1') return;
    clearTimeout(cpT);
    cpT = setTimeout(function () {
      var keep = {}, i, k, z, M;
      for (i = 0; i < S.ships.length; i++) {
        for (z = 0; z < 2; z++) {
          M = z ? S.ships[i].mx : S.ships[i].mk;
          for (k in M) { (M[k].p || []).forEach(function (id) { keep[id] = 1; }); }
        }
      }
      phKeys().then(function (ks) {
        ks.forEach(function (id) {
          if (!keep[id] && Date.now() - parseInt(String(id).slice(0, 8), 36) > 600000) phDel(id).catch(function () {});
        });
      }).catch(function () {});
    }, 1500);
  }
  function resizeImage(file) {
    return new Promise(function (res, rej) {
      var url = URL.createObjectURL(file), img = new Image();
      img.onload = function () {
        var w = img.naturalWidth, h = img.naturalHeight, sc = Math.min(1, 1000 / Math.max(w, h)), c = document.createElement('canvas');
        c.width = Math.round(w * sc); c.height = Math.round(h * sc);
        c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
        URL.revokeObjectURL(url);
        c.toBlob(function (b) { if (b) res(b); else rej(new Error('blob')); }, 'image/jpeg', 0.7);
      };
      img.onerror = function () { URL.revokeObjectURL(url); rej(new Error('img')); };
      img.src = url;
    });
  }
  function addPhoto(blob) {
    var v = $('modal')._v, id = Date.now().toString(36) + Math.floor(Math.random() * 1679616).toString(36);
    if (!v || !v.p) return Promise.resolve();
    if (v.p.length >= 3) { toast('Máximo 3 fotos por contenedor'); return Promise.resolve(); }
    return phPut(id, blob).then(function () {
      try { localStorage.setItem(P + 'ph', '1'); } catch (e) {}
      if ($('modal')._v === v) { v.p.push(id); renderPhs(); }
    });
  }
  function pickPhoto(cam) {
    var f = document.createElement('input');
    f.type = 'file'; f.accept = 'image/*'; f.style.display = 'none';
    if (cam) f.setAttribute('capture', 'environment');
    f.addEventListener('change', function () {
      var file = f.files && f.files[0];
      if (f.parentNode) f.parentNode.removeChild(f);
      if (!file) return;
      resizeImage(file).then(addPhoto).catch(function () { toast('No se pudo guardar la foto'); });
    });
    document.body.appendChild(f); f.click();
  }
  function showPhoto(id, blob) {
    var url = URL.createObjectURL(blob), ov = document.createElement('div');
    ov.className = 'phov';
    ov.innerHTML = '<img src="' + url + '"><div class="phact"><button type="button" class="btn" data-x="close">Cerrar</button><button type="button" class="btn dan" data-x="del">Quitar foto</button></div>';
    ov.addEventListener('click', function (e) {
      var x = e.target.getAttribute ? e.target.getAttribute('data-x') : null, v = $('modal')._v;
      if (x === 'del' && v && v.p) { var ix = v.p.indexOf(id); if (ix >= 0) v.p.splice(ix, 1); renderPhs(); }
      if (x !== null || e.target === ov) { if (ov.parentNode) ov.parentNode.removeChild(ov); URL.revokeObjectURL(url); }
    });
    document.body.appendChild(ov);
  }
  function renderPhs() {
    var box = $('phs'), v = $('modal')._v, ids;
    if (!box || !v || !v.p) return;
    ids = v.p.slice();
    Promise.all(ids.map(function (id) { return phGet(id).then(function (b) { return b || null; }).catch(function () { return null; }); })).then(function (bl) {
      if ($('modal')._v !== v) return;
      box.innerHTML = '';
      bl.forEach(function (b, i) {
        if (!b) { var ix = v.p.indexOf(ids[i]); if (ix >= 0) v.p.splice(ix, 1); return; }
        var btn = document.createElement('button'), im = document.createElement('img');
        btn.type = 'button'; btn.className = 'phb'; im.src = URL.createObjectURL(b);
        btn.appendChild(im);
        btn.addEventListener('click', function () { showPhoto(ids[i], b); });
        box.appendChild(btn);
      });
    });
  }
  function SH() {
    for (var i = 0; i < S.ships.length; i++) { if (S.ships[i].id === S.cur) return S.ships[i]; }
    return S.ships[0];
  }
  function bcfg(id) {
    var b = SH().bays;
    for (var i = 0; i < b.length; i++) { if (b[i].id === id) return b[i]; }
    return null;
  }
  function sortBays() { SH().bays.sort(function (a, b) { return a.id.localeCompare(b.id, undefined, { numeric: true }); }); }
  function pad(n) { return ('0' + n).slice(-2); }
  function rowLabels(n) {
    var odd = n % 2 === 1, e = odd ? (n - 1) / 2 : n / 2, r = [], i;
    for (i = e; i >= 1; i--) r.push(pad(i * 2));
    if (odd) r.push('00');
    for (i = 0; i < e; i++) r.push(pad(i * 2 + 1));
    return r;
  }
  function tierLabels(on, n) {
    var r = [];
    for (var i = n - 1; i >= 0; i--) r.push(pad(on ? 82 + 2 * i : 2 * (i + 1)));
    return r;
  }
  function hcStr(t) {
    var o = '', a = 'BCE', i;
    for (i = 0; i < a.length; i++) { if (t.indexOf(a.charAt(i)) >= 0) o += a.charAt(i); }
    return o;
  }
  var HN = { B: 'Babor', C: 'Centro', E: 'Estribor' };
  var ACC = { amber: { d: '#f5b942', l: '#b36200', n: 'Ámbar' }, blue: { d: '#5aa9ff', l: '#1f6fd1', n: 'Azul' }, green: { d: '#3ddc84', l: '#17803d', n: 'Verde' }, red: { d: '#ff6b6b', l: '#c62828', n: 'Rojo' }, purple: { d: '#b78cff', l: '#7b3fc4', n: 'Morado' } };
  var FS = { sm: 0.9, md: 1, lg: 1.14 };
  function rgbOf(h) { return parseInt(h.substr(1, 2), 16) + ',' + parseInt(h.substr(3, 2), 16) + ',' + parseInt(h.substr(5, 2), 16); }
  function tagStr(t) {
    var o = '', a = 'RPVD', i;
    for (i = 0; i < a.length; i++) { if (t.indexOf(a.charAt(i)) >= 0) o += a.charAt(i); }
    return o;
  }
  var TAGS = { R: 'Reefer', P: 'Peligrosa', V: 'Vacío', D: 'Dañado' };
  function ink(c) {
    var r = parseInt(c.substr(1, 2), 16), g = parseInt(c.substr(3, 2), 16), b = parseInt(c.substr(5, 2), 16);
    return (0.299 * r + 0.587 * g + 0.114 * b) / 255 > 0.6 ? '#0b0f14' : '#ffffff';
  }
  function lim(v, a, b, d) { v = parseInt(v, 10); return isNaN(v) ? d : Math.max(a, Math.min(b, v)); }

  /* ---------- Validación y migración ---------- */
  function valid(o) {
    return o && typeof o === 'object' && Array.isArray(o.codes) &&
      (Array.isArray(o.ships) || (Array.isArray(o.bays) && o.imp && typeof o.imp === 'object' && o.exp && typeof o.exp === 'object'));
  }
  function normShip(x) {
    var sh = mkShip(typeof x.name === 'string' && x.name ? x.name.slice(0, 40) : 'Buque');
    if (typeof x.id === 'string' && /^[A-Za-z0-9]{1,20}$/.test(x.id)) sh.id = x.id;
    var i, k, ids = [], bl = Array.isArray(x.bays) ? x.bays : [];
    for (i = 0; i < bl.length; i++) {
      var b = bl[i], id, rows = DEF.rows, on = DEF.on, un = DEF.un, hc = 'BCE';
      if (b && typeof b === 'object') { id = b.id; rows = lim(b.rows, 1, 16, DEF.rows); on = lim(b.on, 0, 8, DEF.on); un = lim(b.un, 0, 10, DEF.un); hc = hcStr(String(b.hc || '')) || 'BCE'; }
      else id = b;
      id = String(id).replace(/[^A-Za-z0-9]/g, '').slice(0, 8);
      if (id && ids.indexOf(id) < 0) { ids.push(id); sh.bays.push({ id: id, rows: rows, on: on, un: un, hc: hc }); }
    }
    var re = /^[A-Za-z0-9]{1,8}\|\d\d\|\d\d$/, im = x.imp || {}, dn = x.done || {}, ex = x.exp || {};
    for (k in im) { if (re.test(k) && ids.indexOf(k.split('|')[0]) >= 0 && typeof im[k] === 'string') sh.imp[k] = im[k].slice(0, 4); }
    for (k in dn) { if (sh.imp[k] && sh.imp[k] !== NA && dn[k]) sh.done[k] = 1; }
    for (k in ex) { if (re.test(k) && ids.indexOf(k.split('|')[0]) >= 0 && typeof ex[k] === 'string') sh.exp[k] = ex[k].slice(0, 4); }
    var lg = Array.isArray(x.log) ? x.log : [], q;
    for (i = 0; i < lg.length && sh.log.length < 5000; i++) {
      q = lg[i];
      if (q && (q.a === 'D' || q.a === 'C') && typeof q.t === 'number' && isFinite(q.t) && q.t > 0 && typeof q.k === 'string' && re.test(q.k)) {
        sh.log.push({ t: q.t, a: q.a, k: q.k, c: typeof q.c === 'string' ? q.c.slice(0, 4) : '' });
      }
    }
    var cu = Array.isArray(x.cuts) ? x.cuts : [];
    for (i = 0; i < cu.length && sh.cuts.length < 500; i++) {
      q = cu[i];
      if (q && isFinite(q.from) && isFinite(q.to) && q.from > 0 && q.to > 0) sh.cuts.push({ from: +q.from, to: +q.to, d: lim(q.d, 0, 99999, 0), c: lim(q.c, 0, 99999, 0), h: lim(q.h, 0, 99999, 0), e: lim(q.e, 0, 99999, 0) });
    }
    sh.meta = lim(x.meta, 0, 99999, 0);
    sh.notes = typeof x.notes === 'string' ? x.notes.slice(0, 3000) : '';
    var hs = Array.isArray(x.hist) ? x.hist : [], hv, hi, hc, hj;
    for (i = 0; i < hs.length && sh.hist.length < 60; i++) {
      hv = hs[i];
      if (!hv || typeof hv !== 'object' || !(hv.t > 0)) continue;
      hc = [];
      for (hj = 0; Array.isArray(hv.cuts) && hj < hv.cuts.length && hj < 100; hj++) {
        hi = hv.cuts[hj];
        if (hi && isFinite(hi.from) && isFinite(hi.to)) hc.push({ from: +hi.from, to: +hi.to, d: lim(hi.d, 0, 99999, 0), c: lim(hi.c, 0, 99999, 0), h: lim(hi.h, 0, 99999, 0), e: lim(hi.e, 0, 99999, 0) });
      }
      sh.hist.push({
        t: +hv.t, from: +hv.from > 0 ? +hv.from : +hv.t, to: +hv.to > 0 ? +hv.to : +hv.t,
        plan: lim(hv.plan, 0, 99999, 0), d: lim(hv.d, 0, 99999, 0), l: lim(hv.l, 0, 99999, 0), bays: lim(hv.bays, 0, 999, 0),
        hat: lim(hv.hat, 0, 99999, 0), hp: { B: lim(hv.hp && hv.hp.B, 0, 99999, 0), C: lim(hv.hp && hv.hp.C, 0, 99999, 0), E: lim(hv.hp && hv.hp.E, 0, 99999, 0) },
        esp: lim(hv.esp, 0, 99999, 0),
        inc: (Array.isArray(hv.inc) ? hv.inc : []).filter(function (q) { return q && typeof q.r === 'string'; }).slice(0, 30).map(function (q) { return { r: q.r.slice(0, 40), n: lim(q.n, 0, 99999, 0) }; }),
        cuts: hc, notes: typeof hv.notes === 'string' ? hv.notes.slice(0, 3000) : ''
      });
    }
    var hl = Array.isArray(x.hat) ? x.hat : [], hq;
    for (i = 0; i < hl.length && sh.hat.length < 2000; i++) {
      hq = hl[i];
      if (!hq || typeof hq !== 'object') continue;
      sh.hat.push({ b: (typeof hq.b === 'string') ? hq.b.replace(/[^A-Za-z0-9]/g, '').slice(0, 8) : '', p: (typeof hq.p === 'string' && hq.p.length === 1 && 'BCE'.indexOf(hq.p) >= 0) ? hq.p : '', t: (typeof hq.t === 'number' && isFinite(hq.t) && hq.t > 0) ? hq.t : 0 });
    }
    var el2 = Array.isArray(x.esp) ? x.esp : [];
    for (i = 0; i < el2.length && sh.esp.length < 2000; i++) {
      hq = el2[i];
      if (!hq || typeof hq !== 'object') continue;
      sh.esp.push({ b: (typeof hq.b === 'string') ? hq.b.replace(/[^A-Za-z0-9]/g, '').slice(0, 8) : '', t: (typeof hq.t === 'number' && isFinite(hq.t) && hq.t > 0) ? hq.t : 0 });
    }
    var il = Array.isArray(x.inc) ? x.inc : [];
    for (i = 0; i < il.length && sh.inc.length < 2000; i++) {
      hq = il[i];
      if (!hq || typeof hq !== 'object' || typeof hq.r !== 'string' || !hq.r) continue;
      sh.inc.push({ t: (typeof hq.t === 'number' && isFinite(hq.t) && hq.t > 0) ? hq.t : 0, r: hq.r.slice(0, 40), n: typeof hq.n === 'string' ? hq.n.slice(0, 40) : '', b: typeof hq.b === 'string' ? hq.b.replace(/[^A-Za-z0-9]/g, '').slice(0, 8) : '' });
    }
    var mm = [['mk', x.mk, sh.imp], ['mx', x.mx, sh.exp]], z, src, tg, mo, mq;
    for (z = 0; z < 2; z++) {
      src = mm[z][1] || {};
      for (k in src) {
        mq = src[k];
        if (!mq || typeof mq !== 'object' || !mm[z][2][k]) continue;
        tg = tagStr(String(mq.t || '')); mo = String(mq.n || '').slice(0, 30);
        var pp = Array.isArray(mq.p) ? mq.p.filter(function (id) { return typeof id === 'string' && /^[a-z0-9]{8,24}$/.test(id); }).slice(0, 3) : [];
        if (tg || mo || pp.length) sh[mm[z][0]][k] = { t: tg, n: mo, p: pp };
      }
    }
    return sh;
  }
  function norm(o) {
    var r = defaults(), i;
    r.vib = o.vib !== false;
    r.theme = (o.theme === 'light' || o.theme === 'oled') ? o.theme : 'dark';
    r.accent = ACC[o.accent] ? o.accent : 'amber';
    r.fs = FS[o.fs] ? o.fs : 'md';
    r.awake = o.awake === true;
    var cs = [];
    for (i = 0; i < o.codes.length; i++) {
      var c = o.codes[i];
      if (c && typeof c.c === 'string' && /^([A-Za-z0-9]{1,4}|N\/A)$/.test(c.c) && /^#[0-9a-fA-F]{6}$/.test(c.color || '')) {
        cs.push({ c: c.c.toUpperCase(), color: c.color });
      }
    }
    if (cs.length) r.codes = cs;
    var hasNA = false;
    for (i = 0; i < r.codes.length; i++) { if (r.codes[i].c === NA) hasNA = true; }
    if (!hasNA) r.codes.push({ c: NA, color: NACOL });
    var list = Array.isArray(o.ships) ? o.ships : [{ name: o.buque, bays: o.bays, imp: o.imp, done: o.done, exp: o.exp }];
    var seen = {};
    r.ships = [];
    for (i = 0; i < list.length; i++) {
      var sh = normShip(list[i] || {});
      while (seen[sh.id]) sh.id += 'x';
      seen[sh.id] = 1; r.ships.push(sh);
    }
    if (!r.ships.length) r.ships = [mkShip('Mi buque')];
    r.cur = (typeof o.cur === 'string' && seen[o.cur]) ? o.cur : r.ships[0].id;
    return r;
  }
  function load() {
    try {
      var t = localStorage.getItem(P + 'data');
      if (t) { var o = JSON.parse(t); if (valid(o)) S = norm(o); }
    } catch (e) {}
    bay = SH().bays.length ? SH().bays[0].id : null;
    sel = S.codes[0].c;
    save();
  }
  function firstReal() {
    for (var i = 0; i < S.codes.length; i++) { if (S.codes[i].c !== NA) return S.codes[i].c; }
    return S.codes[0].c;
  }
  function col(c) {
    for (var i = 0; i < S.codes.length; i++) { if (S.codes[i].c === c) return S.codes[i].color; }
    return '#9aa5b1';
  }
  function count(b) {
    var sh = SH(), r = { p: 0, d: 0, l: 0, na: 0 }, k;
    for (k in sh.imp) { if (!b || k.split('|')[0] === b) { if (sh.imp[k] === NA) { r.na++; continue; } r.p++; if (sh.done[k]) r.d++; } }
    for (k in sh.exp) { if (!b || k.split('|')[0] === b) r.l++; }
    return r;
  }
  function vib(t) { if (S.vib && window.NativeHaptics) { try { window.NativeHaptics(t); } catch (e) {} } }
  function toast(t) {
    var e = $('toast');
    e.textContent = t; e.hidden = false;
    clearTimeout(tt);
    tt = setTimeout(function () { e.hidden = true; }, 2200);
  }

  /* ---------- Ventanas propias ---------- */
  var mPila = [];   // ventanas anteriores, para volver con el gesto de retroceso
  function modal(title, html, btns) {
    var m = $('modal');
    if (!m.hidden && m._b && m._b.length) {
      var fr = document.createDocumentFragment();
      while (m.firstChild) fr.appendChild(m.firstChild);
      mPila.push({ f: fr, b: m._b, v: m._v });
      if (mPila.length > 6) mPila.shift();
    }
    var h = '<div class="mb"><h3>' + esc(title) + '</h3><div>' + html + '</div><div class="mbt">';
    for (var i = 0; i < btns.length; i++) {
      h += '<button type="button" class="btn ' + (btns[i].cls || '') + '" data-mb="' + i + '">' + esc(btns[i].t) + '</button>';
    }
    m.innerHTML = h + '</div></div>';
    m._b = btns; m._v = null; m.hidden = false;
    var inp = m.querySelector('input[type=text]');
    if (inp) setTimeout(function () { inp.focus(); }, 60);
  }
  function closeModal() { mPila = []; var m = $('modal'); m.hidden = true; m.innerHTML = ''; m._b = null; m._v = null; }
  /* ---------- Gesto de retroceso del teléfono ---------- */
  var tabPila = [], salirT = 0;
  // Devuelve 'salir' cuando ya no queda nada que cerrar y se repite el gesto
  function atras() {
    var m = $('modal'), ov = document.querySelector('.phov'), p, t;
    if (ov) { ov.click(); return 'ok'; }
    if (!m.hidden) {
      if (m._b && !m._b.length) return 'ok';   // leyendo un plano: esperar
      p = mPila.pop();
      if (p) { m.innerHTML = ''; m.appendChild(p.f); m._b = p.b; m._v = p.v; } else { pl = null; closeModal(); }
      return 'ok';
    }
    if (fabOpen) { fabOpen = false; renderFab(); return 'ok'; }
    if (editC) { editC = false; render(); return 'ok'; }
    while (tabPila.length) { t = tabPila.pop(); if (t !== tab) { irTab(t); return 'ok'; } }
    if (tab !== 'cap') { irTab('cap'); return 'ok'; }
    if (Date.now() - salirT < 2000) { salirT = 0; return 'salir'; }
    salirT = Date.now(); toast('Repite el gesto para salir'); return 'ok';
  }
  function irTab(t) {
    tab = t; editC = false;
    if (tab !== 'cap' && (!sel || (tab === 'exp' && sel === NA))) sel = firstReal();
    render();
  }
  function ask(title, label, val, cb) {
    modal(title, '<p>' + esc(label) + '</p><input type="text" id="mi" maxlength="40" value="' + esc(val) + '">', [
      { t: 'Cancelar' },
      { t: 'Aceptar', cls: 'pri', fn: function () { return cb($('mi').value.trim()); } }
    ]);
  }
  function sure(title, msg, txt, cb) {
    modal(title, '<p>' + esc(msg) + '</p>', [{ t: 'Cancelar' }, { t: txt, cls: 'dan', fn: cb }]);
  }

  /* ---------- Dibujo ---------- */
  var wl = null;
  function applyAwake() {
    try {
      if (window.AndroidKeepAwake && window.AndroidKeepAwake.set) { window.AndroidKeepAwake.set(!!S.awake); return; }
      if (navigator.wakeLock) {
        if (S.awake) {
          if (!wl) navigator.wakeLock.request('screen').then(function (l) { wl = l; l.addEventListener('release', function () { wl = null; }); }).catch(function () {});
        } else if (wl) { wl.release(); wl = null; }
      }
    } catch (e) {}
  }
  function applyTheme() {
    var b = document.body, light = S.theme === 'light', ac = ACC[S.accent] || ACC.amber, hx = light ? ac.l : ac.d;
    if (b.classList) { b.classList.toggle('light', light); b.classList.toggle('oled', S.theme === 'oled'); }
    if (b.style && b.style.setProperty) { b.style.setProperty('--ac', hx); b.style.setProperty('--ac-rgb', rgbOf(hx)); b.style.setProperty('--fs', String(FS[S.fs] || 1)); }
    var mt = document.querySelector ? document.querySelector('meta[name="theme-color"]') : null;
    if (mt) mt.setAttribute('content', light ? '#f2f4f7' : (S.theme === 'oled' ? '#000000' : '#0e1319'));
  }
  var fabOpen = false, hlK = null, hlT = null, popK = null, prevTab = null;
  var IC = {
    era: '<path d="M7 21h10M5.5 13.5l7-7a2 2 0 0 1 2.8 0l3.2 3.2a2 2 0 0 1 0 2.8L12 20H8l-2.5-2.5a2 2 0 0 1 0-4z"/>',
    find: '<circle cx="11" cy="11" r="6"/><path d="M20 20l-4-4"/>',
    add: '<path d="M12 5v14M5 12h14"/>',
    edit: '<path d="M4 20l1-4L16 5l3 3L8 19z"/>'
  };
  function ico(n, sz) { return '<svg viewBox="0 0 24 24" width="' + (sz || 20) + '" height="' + (sz || 20) + '" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">' + IC[n] + '</svg>'; }
  function buildChrome() {
    var hd = document.querySelector('header'), pr = document.createElement('div'), dk = document.createElement('div'), fb = document.createElement('button'), fm = document.createElement('div');
    pr.id = 'prog'; dk.id = 'dock'; dk.hidden = true;
    fb.id = 'fab'; fb.type = 'button'; fb.setAttribute('data-fab', '1'); fb.setAttribute('aria-label', 'Acciones rápidas');
    fm.id = 'fabm'; fm.setAttribute('data-fabm', '1'); fm.hidden = true;
    if (hd && hd.parentNode) hd.parentNode.insertBefore(pr, hd.nextSibling); else document.body.appendChild(pr);
    document.body.appendChild(dk); document.body.appendChild(fb); document.body.appendChild(fm);
  }
  function layoutVars() {
    var nav = document.querySelector('nav'), dk = $('dock'), st = document.documentElement.style;
    if (nav) st.setProperty('--navtop', Math.round(window.innerHeight - nav.getBoundingClientRect().top) + 'px');
    st.setProperty('--dockh', ((dk && !dk.hidden) ? dk.offsetHeight : 0) + 'px');
  }
  function renderProg() {
    var t = count(null), sh = SH(), meta = sh.meta || 0, pd = t.p ? Math.round(t.d * 100 / t.p) : 0, pl = meta ? Math.min(100, Math.round(t.l * 100 / meta)) : 0;
    var full = t.p > 0 && t.d === t.p;
    $('prog').innerHTML = '<div class="pg' + (full ? ' full' : '') + '"><span>' + (full ? 'Descarga completa ' + CHK + ' <b>' + t.d + '/' + t.p + '</b>' : 'Descarga <b>' + t.d + '/' + t.p + '</b> - ' + pd + '%') + '</span><i><b style="width:' + pd + '%"></b></i></div>' +
      '<button type="button" class="pg cg" data-act="meta"><span>Carga <b>' + t.l + (meta ? '/' + meta + '</b> - ' + pl + '%' : '</b> - fijar meta') + '</span><i><b style="width:' + pl + '%"></b></i></button>';
  }
  function fabItem(a, name, n) {
    return '<button type="button" data-act="' + a + '"><span>' + name + '</span><b>' + n + '</b></button>';
  }
  function renderFab() {
    var fb = $('fab'), fm = $('fabm'), sh = SH(), show = tab !== 'res', n;
    if (!show) fabOpen = false;
    fb.hidden = !show; fm.hidden = !(show && fabOpen);
    if (!show) return;
    n = sinceCut();
    fb.className = 'fab' + (fabOpen ? ' open' : '');
    fb.innerHTML = ico('add', 26) + (n ? '<i class="fb">' + n + '</i>' : '');
    fm.innerHTML = fabItem('cut', 'Corte', n) + fabItem('tap', 'Tapaderas', (sh.hat || []).length) + fabItem('esp', 'Zaperas', (sh.esp || []).length) + fabItem('inc', 'Incidencia', (sh.inc || []).length);
  }
  function renderDock() {
    var d = $('dock'), h = '', old = d.querySelector('.pal'), sl = old ? old.scrollLeft : 0, st = old ? old.scrollTop : 0, np;
    if (tab === 'cap') h = palette(true); else if (tab === 'exp') h = palette(false);
    d.innerHTML = h; d.hidden = !h;
    if (document.body.classList) document.body.classList.toggle('hasdock', !!h);
    np = d.querySelector('.pal');
    if (np) { np.scrollLeft = sl; np.scrollTop = st; }
    layoutVars();
  }
  function fx(el) {
    if (!el || !el.classList) return;
    el.classList.remove('fx'); void el.offsetWidth; el.classList.add('fx');
    setTimeout(function () { el.classList.remove('fx'); }, 280);
  }
  function showSplash() {
    var d = document.createElement('div');
    d.id = 'splash';
    d.innerHTML = '<img src="./icon.png" alt="" onerror="this.style.display=\'none\'"><h1>Buque Checking</h1><p>Plano, descarga y carga</p>';
    document.body.appendChild(d);
    setTimeout(function () { d.className = 'out'; }, 1100);
    setTimeout(function () { if (d.parentNode) d.parentNode.removeChild(d); }, 1500);
  }
  function render() {
    var c = count(null);
    applyTheme();
    $('ttl').textContent = SH().name;
    $('cnt').innerHTML = '<span class="okc">Desc.<br><b>' + c.d + '</b>/' + c.p + '</span><span>Carg.<br><b>' + c.l + '</b></span>';
    var navb = document.querySelectorAll('nav button');
    for (var i = 0; i < navb.length; i++) { navb[i].className = navb[i].getAttribute('data-tab') === tab ? 'on' : ''; }
    var r = tab === 'res';
    if (prevTab !== null && prevTab !== tab) { $('main').scrollTop = 0; fx($('grid')); fx($('res')); fx($('tools')); }
    prevTab = tab;
    $('bays').hidden = r; $('tools').hidden = r; $('grid').hidden = r; $('res').hidden = !r;
    renderProg();
    if (r) { renderRes(); renderDock(); renderFab(); return; }
    renderBays(); renderTools(); renderGrid(); renderFab();
  }
  function renderBays() {
    var h = '', b = SH().bays, i, q, pc;
    for (i = 0; i < b.length; i++) {
      q = count(b[i].id); pc = q.p ? Math.round(q.d * 100 / q.p) : 0;
      h += '<button type="button" class="bay' + (b[i].id === bay ? ' on' : '') + ((q.p && pc === 100) ? ' ok' : '') + '" data-bay="' + esc(b[i].id) + '"><span>' + esc(b[i].id) + ((q.p && pc === 100) ? CHK : '') + '</span>' + (q.p ? '<i class="bp"><b style="width:' + pc + '%"></b></i>' : '') + '</button>';
    }
    h += '<button type="button" class="bay" data-addbay="1">+ Bahía</button>';
    $('bays').innerHTML = h;
  }
  function palette(eraser) {
    var h = '<div class="dtl">', i, c;
    if (eraser) h += '<button type="button" class="ib' + (sel === '' && !editC ? ' on' : '') + '" data-code="" aria-label="Borrar">' + ico('era') + '</button>';
    h += '<button type="button" class="ib" data-find="1" aria-label="Buscar código">' + ico('find') + '</button>' +
      '<button type="button" class="ib" data-addcode="1" aria-label="Nuevo código">' + ico('add') + '</button>' +
      '<button type="button" class="ib' + (editC ? ' on' : '') + '" data-editc="1" aria-label="Editar códigos">' + ico('edit') + '</button></div><div class="pal">';
    for (i = 0; i < S.codes.length; i++) {
      c = S.codes[i];
      if (tab === 'exp' && c.c === NA) continue;
      h += '<button type="button" class="chip' + (sel === c.c && !editC ? ' on' : '') + '" style="background:' + c.color + ';color:' + ink(c.color) + '" data-code="' + esc(c.c) + '">' + esc(c.c) + '</button>';
    }
    return h + '</div>';
  }
  function findList(q) {
    q = q.toUpperCase().trim();
    var h = '', n = 0, i, c;
    for (i = 0; i < S.codes.length; i++) {
      c = S.codes[i];
      if (tab === 'exp' && c.c === NA) continue;
      if (q && c.c.indexOf(q) < 0) continue;
      h += '<button type="button" class="chip" style="background:' + c.color + ';color:' + ink(c.color) + '" data-pick="' + esc(c.c) + '">' + esc(c.c) + '</button>';
      n++;
    }
    return n ? h : '<p class="hint">Sin resultados</p>';
  }
  function findModal() {
    modal(editC ? 'Elegir código para editar' : 'Buscar código', '<input type="text" id="qs" maxlength="4" placeholder="Escribe el código"><div class="pickgrid" id="pg">' + findList('') + '</div>', [{ t: 'Cerrar' }]);
    setTimeout(function () { var a = document.activeElement; if (a && a.blur) a.blur(); }, 150);
  }
  function evAfter(a, from, to) {
    var n = 0, i;
    a = a || [];
    for (i = 0; i < a.length; i++) { if (a[i].t > from && (!to || a[i].t <= to)) n++; }
    return n;
  }
  var REASONS = ['Lluvia', 'Falla de grúa', 'Falta de personal', 'Falla de equipo', 'Sin camiones', 'Otro'];
  function incBtn() {
    var n = (SH().inc || []).length;
    return '<button type="button" class="mini" data-act="inc">Incidencia' + (n ? ' (' + n + ')' : '') + '</button>';
  }
  function incModal() {
    var g = '', i;
    for (i = 0; i < REASONS.length; i++) g += '<button type="button" class="hbtn" data-ir="' + i + '"><b>' + esc(REASONS[i]) + '</b></button>';
    modal('Incidencia' + (bay ? ' - bahía ' + bay : ''), '<input type="text" id="mi" maxlength="40" placeholder="Nota (opcional)"><div class="igrid">' + g + '</div>', [{ t: 'Cancelar' }]);
    setTimeout(function () { var a = document.activeElement; if (a && a.blur) a.blur(); }, 150);
  }
  function incAdd(i) {
    var sh = SH(), note = ($('mi') ? $('mi').value : '').trim().slice(0, 40), r = REASONS[i];
    if (r === 'Otro' && !note) { toast('Escribe en la nota cuál fue la incidencia'); return false; }
    if (!sh.inc) sh.inc = [];
    sh.inc.push({ t: Date.now(), r: r === 'Otro' ? note : r, n: r === 'Otro' ? '' : note, b: bay || '' });
    if (sh.inc.length > 2000) sh.inc.shift();
    save(); vib('exito'); render();
    toast('Incidencia registrada: ' + sh.inc[sh.inc.length - 1].r);
    return true;
  }
  function incUndo() {
    var sh = SH();
    if (!sh.inc || !sh.inc.length) { toast('No hay incidencias'); return; }
    sure('Quitar última incidencia', 'Se quita "' + sh.inc[sh.inc.length - 1].r + '".', 'Quitar', function () { sh.inc.pop(); save(); render(); });
  }
  function incTables(max) {
    var l = SH().inc || [], by = {}, ks = [], i, h, p;
    if (!l.length) return '';
    for (i = 0; i < l.length; i++) { if (!by[l[i].r]) { by[l[i].r] = 0; ks.push(l[i].r); } by[l[i].r]++; }
    h = '<table class="t2"><tr><th>Motivo</th><th>Veces</th></tr>';
    for (i = 0; i < ks.length; i++) h += '<tr><td>' + esc(ks[i]) + '</td><td>' + by[ks[i]] + '</td></tr>';
    h += '</table><table class="t2"><tr><th>Registro</th><th>Motivo</th><th>Bahía</th><th>Nota</th></tr>';
    for (i = l.length - 1; i >= 0 && (!max || l.length - 1 - i < max); i--) {
      p = l[i];
      h += '<tr><td>' + (p.t ? hhd(p.t) : '-') + '</td><td>' + esc(p.r) + '</td><td>' + esc(p.b || '-') + '</td><td>' + esc(p.n) + '</td></tr>';
    }
    return h + '</table>' + (max && l.length > max ? '<p class="hint">Se muestran las últimas ' + max + ' de ' + l.length + '. El PDF trae todas.</p>' : '');
  }
  function incCard() {
    var n = (SH().inc || []).length;
    return '<div class="card"><h4>Incidencias</h4><div class="big"><div><b>' + n + '</b>Registradas</div></div>' + incTables(10) +
      '<button type="button" class="btn pri blk" data-act="inc">Registrar incidencia</button>' +
      (n ? '<button type="button" class="btn blk" data-act="uninc">Quitar la última</button>' : '') +
      '<p class="hint">La hora es la del registro, no la de la incidencia.</p></div>';
  }
  function pdfInc() {
    var n = (SH().inc || []).length;
    return n ? '<h3>Incidencias</h3><p>Total: <b>' + n + '</b></p>' + pdfT(incTables(0)) : '';
  }
  function hatBtn() {
    return '<button type="button" class="tapb" data-act="tap">Tapaderas <b>' + ((SH().hat || []).length) + '</b><span>+1</span></button>';
  }
  function espBtn() {
    return '<button type="button" class="tapb" data-act="esp">Zaperas <b>' + ((SH().esp || []).length) + '</b><span>+1</span></button>';
  }
  function hatModal() {
    var cfg = bcfg(bay), hc = cfg ? (hcStr(cfg.hc || '') || 'BCE') : 'BCE', h = SH().hat || [], n = {}, i, g = '';
    for (i = 0; i < h.length; i++) { if ((h[i].b || '') === (bay || '')) n[h[i].p] = (n[h[i].p] || 0) + 1; }
    for (i = 0; i < hc.length; i++) {
      g += '<button type="button" class="hbtn" data-hp="' + hc.charAt(i) + '"><b>' + HN[hc.charAt(i)] + '</b><span>' + (n[hc.charAt(i)] || 0) + ' en esta bahía</span></button>';
    }
    modal('Tapadera - bahía ' + (bay || 'sin bahía'), '<div class="hgrid" style="grid-template-columns:repeat(' + hc.length + ',1fr)">' + g + '</div>', [{ t: 'Cancelar' }]);
  }
  function hatAdd(p) {
    var sh = SH();
    if (!sh.hat) sh.hat = [];
    sh.hat.push({ b: bay || '', p: p || '', t: Date.now() });
    if (sh.hat.length > 2000) sh.hat.shift();
    save(); vib('exito'); render();
    toast('Tapadera ' + (p ? HN[p].toLowerCase() + ' ' : '') + 'registrada: ' + sh.hat.length + (bay ? ' (bahía ' + bay + ')' : ''));
  }
  function hatUndo() {
    var sh = SH();
    if (!sh.hat || !sh.hat.length) { toast('No hay movimientos de tapaderas'); return; }
    sure('Quitar último movimiento', 'Se quita el último movimiento de tapadera registrado.', 'Quitar', function () { sh.hat.pop(); save(); render(); });
  }
  function espAdd() {
    var sh = SH();
    if (!sh.esp) sh.esp = [];
    sh.esp.push({ b: bay || '', t: Date.now() });
    if (sh.esp.length > 2000) sh.esp.shift();
    save(); vib('exito'); render();
    toast('Zapera registrada: ' + sh.esp.length + (bay ? ' (bahía ' + bay + ')' : ''));
  }
  function espUndo() {
    var sh = SH();
    if (!sh.esp || !sh.esp.length) { toast('No hay zaperas registradas'); return; }
    sure('Quitar última zapera', 'Se quita la última zapera registrada.', 'Quitar', function () { sh.esp.pop(); save(); render(); });
  }
  function hatTable() {
    var h = SH().hat || [], by = {}, ks = [], i, t, e, r;
    if (!h.length) return '';
    for (i = 0; i < h.length; i++) {
      t = h[i].b || '-';
      if (!by[t]) { by[t] = { B: 0, C: 0, E: 0, n: 0 }; ks.push(t); }
      by[t].n++;
      if (h[i].p) by[t][h[i].p]++;
    }
    t = '<table class="t2"><tr><th>Bahía</th><th>Babor</th><th>Centro</th><th>Estribor</th><th>Total</th></tr>';
    for (i = 0; i < ks.length; i++) {
      r = by[ks[i]];
      t += '<tr><td>' + esc(ks[i] === '-' ? 'Sin bahía' : ks[i]) + '</td><td>' + r.B + '</td><td>' + r.C + '</td><td>' + r.E + '</td><td><b>' + r.n + '</b></td></tr>';
    }
    return t + '</table>';
  }
  function espTable() {
    var h = SH().esp || [], by = {}, ks = [], i, t;
    if (!h.length) return '';
    for (i = 0; i < h.length; i++) { t = h[i].b || '-'; if (!by[t]) { by[t] = 0; ks.push(t); } by[t]++; }
    t = '<table class="t2"><tr><th>Bahía</th><th>Zaperas</th></tr>';
    for (i = 0; i < ks.length; i++) t += '<tr><td>' + esc(ks[i] === '-' ? 'Sin bahía' : ks[i]) + '</td><td>' + by[ks[i]] + '</td></tr>';
    return t + '</table>';
  }
  function hatCard() {
    var n = (SH().hat || []).length, m = (SH().esp || []).length;
    return '<div class="card"><h4>Tapaderas</h4><div class="big"><div><b>' + n + '</b>Movimientos</div></div>' + hatTable() +
      '<button type="button" class="btn pri blk" data-act="tap">Registrar movimiento de tapadera</button>' +
      (n ? '<button type="button" class="btn blk" data-act="untap">Quitar el último</button>' : '') +
      '<p class="hint">Se anota en la bahía seleccionada. Si ya se hizo, también puedes registrarlo después.</p></div>' +
      '<div class="card"><h4>Zaperas (cajas de twistlocks)</h4><div class="big"><div><b>' + m + '</b>Movimientos</div></div>' + espTable() +
      '<button type="button" class="btn pri blk" data-act="esp">Registrar zapera (+1)</button>' +
      (m ? '<button type="button" class="btn blk" data-act="unesp">Quitar la última</button>' : '') + '</div>';
  }
  function pdfHat() {
    var n = (SH().hat || []).length, m = (SH().esp || []).length;
    return (n ? '<h3>Tapaderas</h3><p>Movimientos de tapaderas: <b>' + n + '</b></p>' + pdfT(hatTable()) : '') + (m ? '<h3>Zaperas (cajas de twistlocks)</h3><p>Total: <b>' + m + '</b></p>' + pdfT(espTable()) : '');
  }
  function renderTools() {
    var h = '', c = count(bay || null);
    if (tab === 'cap') h = '<div class="row"><p class="step">Paso 1: captura el plano</p><button type="button" class="mini" data-act="plano">Cargar plano</button></div>';
    else if (tab === 'des') h = '<p class="step">Paso 2: descarga - pendientes: <b>' + (c.p - c.d) + '</b></p>';
    else h = '<p class="step">Paso 3: carga</p>';
    $('tools').innerHTML = h;
    renderDock();
  }
  function tagHtml(M, k) {
    var m = M[k], t;
    if (!m) return '';
    t = m.t + (m.n ? '*' : '') + ((m.p && m.p.length) ? '•' : '');
    return t ? '<i class="tg">' + t + '</i>' : '';
  }
  function renderGrid() {
    var cfg = bcfg(bay), sh = SH();
    if (!cfg) {
      $('grid').innerHTML = '<div class="empty">Este buque aún no tiene bahías.<br><br><button type="button" class="btn pri" data-addbay="1">Agregar bahía</button></div>';
      return;
    }
    var M = tab === 'exp' ? sh.mx : sh.mk, R = rowLabels(cfg.rows), secs = [['SOBRE CUBIERTA', tierLabels(true, cfg.on)], ['BAJO CUBIERTA', tierLabels(false, cfg.un)]];
    var h = '<div class="sides"><span>BABOR</span><span class="cj">CRUJÍA</span><span>ESTRIBOR</span></div><div class="g' + (cfg.rows > 12 ? ' sm' : '') + '" style="grid-template-columns:24px repeat(' + R.length + ',minmax(0,1fr))"><div></div>', i, j, s, k, v, t;
    for (i = 0; i < R.length; i++) h += '<div class="ch" data-col="' + R[i] + '">' + R[i] + '</div>';
    for (s = 0; s < 2; s++) {
      if (!secs[s][1].length) continue;
      h += '<div class="sec">' + secs[s][0] + '</div>';
      for (j = 0; j < secs[s][1].length; j++) {
        t = secs[s][1][j];
        h += '<div class="lb" data-tier="' + t + '">' + t + '</div>';
        for (i = 0; i < R.length; i++) {
          k = bay + '|' + R[i] + '|' + t;
          v = tab === 'exp' ? sh.exp[k] : sh.imp[k];
          if (!v) {
            var oc = tab === 'exp' && sh.imp[k], cl = 'c';
            if (oc && sh.done[k]) cl += ' fr';
            if (oc && !sh.done[k]) {
              h += '<button type="button" class="c oc" style="color:' + col(sh.imp[k]) + '" data-k="' + k + '">' + esc(sh.imp[k]) + '</button>';
            } else h += '<button type="button" class="' + cl + '" data-k="' + k + '"></button>';
            continue;
          }
          if (tab !== 'exp' && sh.done[k]) {
            h += '<button type="button" class="c dn" style="border-color:' + col(v) + ';color:' + col(v) + '" data-k="' + k + '">' + CHK + tagHtml(M, k) + '</button>';
          } else {
            h += '<button type="button" class="c" style="background:' + col(v) + ';border-color:' + col(v) + ';color:' + ink(col(v)) + '" data-k="' + k + '">' + esc(v) + tagHtml(M, k) + '</button>';
          }
        }
      }
    }
    h += '</div><div class="brow"><button type="button" class="mini" data-editcells="1">Editar celdas</button><button type="button" class="mini dng" data-delbay="1">Eliminar bahía</button></div><button type="button" class="btn blk imgb" data-act="img">Compartir imagen de la bahía</button>';
    $('grid').innerHTML = h;
    (function () {
      var hz = R.indexOf('00') >= 0, cs = $('grid').querySelectorAll('[data-k]'), hs = $('grid').querySelectorAll('.ch'), z, q, pe;
      for (z = 0; z < cs.length; z++) { q = cs[z].getAttribute('data-k').split('|')[1]; if (hz ? q === '00' : q === '02') cs[z].classList.add(hz ? 'crj' : 'crr'); }
      for (z = 0; z < hs.length; z++) { q = hs[z].getAttribute('data-col'); if (hz ? q === '00' : q === '02') hs[z].classList.add('crh'); }
      if (popK) { pe = $('grid').querySelector('[data-k="' + popK + '"]'); if (pe) pe.classList.add('pop'); popK = null; }
    })();
    if (hlK) hlOn(hlK);
  }
  function hlOff() {
    var a = $('grid').querySelectorAll('.hl, .hlh'), i;
    for (i = 0; i < a.length; i++) a[i].classList.remove('hl', 'hlh');
  }
  function hlOn(k) {
    var p = k.split('|'), g = $('grid'), a, i, q;
    hlOff();
    a = g.querySelectorAll('[data-k]');
    for (i = 0; i < a.length; i++) { q = a[i].getAttribute('data-k').split('|'); if (q[1] === p[1] || q[2] === p[2]) a[i].classList.add('hl'); }
    a = g.querySelectorAll('.ch, .lb');
    for (i = 0; i < a.length; i++) { if (a[i].getAttribute('data-col') === p[1] || a[i].getAttribute('data-tier') === p[2]) a[i].classList.add('hlh'); }
    hlK = k;
  }
  function chartCard() {
    var t = count(null), sh = SH(), meta = sh.meta || 0, pd = t.p ? Math.round(t.d * 100 / t.p) : 0, pl = meta ? Math.min(100, Math.round(t.l * 100 / meta)) : 0;
    var C1 = 2 * Math.PI * 42, C2 = 2 * Math.PI * 30, b = sh.bays, i, q, p2, h;
    function ring(r, C, pc, col) {
      return '<circle cx="50" cy="50" r="' + r + '" fill="none" style="stroke:var(--bd)" stroke-width="9" opacity=".6"/><circle cx="50" cy="50" r="' + r + '" fill="none" style="stroke:' + col + '" stroke-width="9" stroke-linecap="round" stroke-dasharray="' + (C * pc / 100).toFixed(1) + ' ' + C.toFixed(1) + '" transform="rotate(-90 50 50)"/>';
    }
    h = '<div class="card"><h4>Avance</h4><div class="chart"><svg viewBox="0 0 100 100" width="130" height="130">' + ring(42, C1, pd, 'var(--ok)') + (meta ? ring(30, C2, pl, 'var(--ac)') : '') +
      '<text x="50" y="55" text-anchor="middle" style="fill:var(--tx);font-size:17px;font-weight:800">' + pd + '%</text></svg><div class="legend"><div><i style="background:var(--ok)"></i>Descarga ' + t.d + '/' + t.p + '</div>' +
      (meta ? '<div><i style="background:var(--ac)"></i>Carga ' + t.l + '/' + meta + '</div>' : '<div class="hint">Fija una meta de carga para ver su anillo</div>') + '</div></div>';
    for (i = 0; i < b.length; i++) {
      q = count(b[i].id); p2 = q.p ? Math.round(q.d * 100 / q.p) : 0;
      h += '<div class="hb"><span>' + esc(b[i].id) + '</span><i><b style="width:' + p2 + '%"></b></i><em>' + q.d + '/' + q.p + '</em></div>';
    }
    return h + '</div>';
  }
  function renderRes() {
    var t = count(null), h = '';
    h += '<div class="card"><h4>Totales - ' + esc(SH().name) + '</h4><div class="big"><div><b>' + t.p + '</b>Plan</div><div><b>' + t.d + '</b>Descargados</div><div><b>' + (t.p - t.d) + '</b>Pendientes</div><div><b>' + t.l + '</b>Cargados</div></div>';
    h += '<p class="hint">Movimientos totales: <b>' + (t.d + t.l) + '</b>' + (t.na ? ' - Contenedores N/A (no se mueven): <b>' + t.na + '</b>' : '') + ((SH().hat || []).length ? ' - Tapaderas: <b>' + SH().hat.length + '</b>' : '') + ((SH().esp || []).length ? ' - Zaperas: <b>' + SH().esp.length + '</b>' : '') + '</p></div>';
    h += chartCard() + cutsCard() + hatCard() + incCard() + notesCard() + marksCard();
    h += '<div class="card"><h4>Por bahía</h4>' + tabla() + '</div>';
    h += histCard();
    h += '<div class="card"><h4>Archivos</h4><button type="button" class="btn pri blk" data-act="pdf">Compartir resumen en PDF</button>' +
      '<button type="button" class="btn blk" data-act="img">Compartir imagen de las bahías</button>' +
      '<button type="button" class="btn blk" data-act="bak">Guardar respaldo (JSON)</button>' +
      '<button type="button" class="btn blk" data-act="res">Restaurar respaldo</button></div>';
    h += '<div class="card"><h4>Ajustes</h4><div class="lbl">Tema</div><div class="seg2">' + [['dark', 'Oscuro'], ['oled', 'Negro'], ['light', 'Claro']].map(function (q) { return '<button type="button" data-theme="' + q[0] + '"' + (S.theme === q[0] ? ' class="on"' : '') + '>' + q[1] + '</button>'; }).join('') + '</div>' +
      '<div class="lbl">Color de acento</div><div class="accs">' + Object.keys(ACC).map(function (q) { return '<button type="button" class="acb' + (S.accent === q ? ' on' : '') + '" style="background:' + (S.theme === 'light' ? ACC[q].l : ACC[q].d) + '" data-acc="' + q + '" aria-label="' + ACC[q].n + '"></button>'; }).join('') + '</div>' +
      '<div class="lbl">Tamaño de texto</div><div class="seg2">' + [['sm', 'Pequeño'], ['md', 'Normal'], ['lg', 'Grande']].map(function (q) { return '<button type="button" data-fs="' + q[0] + '"' + (S.fs === q[0] ? ' class="on"' : '') + '>' + q[1] + '</button>'; }).join('') + '</div>' +
      '<div class="row"><span>Mantener pantalla encendida</span><button type="button" class="sw' + (S.awake ? ' on' : '') + '" data-act="awake" aria-label="Pantalla encendida"></button></div><p class="hint">Evita que el teléfono se apague mientras trabajas. Gasta más batería.</p>' +
      '<div class="row"><span>Vibrar al marcar</span><button type="button" class="sw' + (S.vib ? ' on' : '') + '" data-act="vib" aria-label="Vibración"></button></div>' +
      '<button type="button" class="btn blk" data-act="vtest">Probar vibración</button>' +
      '<button type="button" class="btn blk" data-act="ships">Cambiar o agregar buque</button>' +
      '<button type="button" class="btn blk" data-act="dep">Depurar este buque (nueva operación)</button>' +
      '<button type="button" class="btn blk" data-act="name">Renombrar este buque</button>' +
      '<button type="button" class="btn dan blk" data-act="wipe">Borrar todo</button></div>' +
      '<div class="card"><h4>Ayuda rápida</h4><p class="hint">Paso 1: elige un código y toca las celdas. Tocar el mismo código quita la celda; elegir otro la cambia. N/A es un contenedor que no se mueve.<br><br>' +
      'Paso 2: toca un contenedor para marcarlo descargado; otra vez para deshacer.<br><br>Paso 3: elige el código y toca donde cargaste.<br><br>' +
      'Mantén presionada una celda con contenedor para marcas, notas y fotos. Mantén presionado un código y arrástralo para moverlo de lugar.</p></div>';
    $('res').innerHTML = h;
  }
  function notesCard() {
    return '<div class="card"><h4>Notas del turno</h4><textarea id="notes" class="ta" maxlength="3000" placeholder="Observaciones del turno...">' + esc(SH().notes || '') + '</textarea><p class="hint">Se guardan solas, salen en el PDF y se archivan al depurar el buque.</p></div>';
  }
  var nT = null;
  function hhd(t) { var d = new Date(t); return pad(d.getDate()) + '/' + pad(d.getMonth() + 1) + ' ' + hh(t); }
  function period(a, b) {
    var x = new Date(a), y = new Date(b);
    return hhd(a) + ' - ' + (x.toDateString() === y.toDateString() ? hh(b) : hhd(b));
  }
  function cutN(u) { return u.d + u.c + (u.h || 0) + (u.e || 0); }
  function sinceCut() {
    var sh = SH(), cs = sh.cuts || [], l = sh.log || [], n = 0, i, t, from = 0;
    if (!cs.length) { t = count(null); n = t.d + t.l; }
    else { from = cs[cs.length - 1].to; for (i = 0; i < l.length; i++) { if (l[i].t > from) n++; } }
    return n + evAfter(sh.hat, from) + evAfter(sh.esp, from);
  }
  function cutNow() {
    var sh = SH(), l = sh.log || [], now = Date.now(), d = 0, c = 0, h, e, i, from, t, cs, a, k;
    if (!sh.cuts) sh.cuts = [];
    cs = sh.cuts;
    if (cs.length) {
      from = cs[cs.length - 1].to;
      for (i = 0; i < l.length; i++) { if (l[i].t > from && l[i].t <= now) { if (l[i].a === 'D') d++; else c++; } }
      h = evAfter(sh.hat, from, now); e = evAfter(sh.esp, from, now);
    } else {
      t = count(null); d = t.d; c = t.l;
      from = now;
      for (i = 0; i < l.length; i++) { if (l[i].t < from) from = l[i].t; }
      h = evAfter(sh.hat, 0, now); e = evAfter(sh.esp, 0, now);
      a = (sh.hat || []).concat(sh.esp || []);
      for (k = 0; k < a.length; k++) { if (a[k].t > 0 && a[k].t < from) from = a[k].t; }
    }
    if (d + c + h + e === 0) { toast(cs.length ? 'Sin movimientos desde el último corte' : 'Aún no hay movimientos'); vib('aviso'); return; }
    cs.push({ from: from, to: now, d: d, c: c, h: h, e: e });
    if (cs.length > 500) cs.splice(0, cs.length - 500);
    save(); vib('exito'); render();
    toast('Corte: ' + (d + c + h + e) + ' movimientos (' + period(from, now) + ')');
  }
  function cutsTable() {
    var cs = SH().cuts || [], h = '<table class="t2"><tr><th>#</th><th>Periodo</th><th>Mov.</th><th>Desc.</th><th>Carg.</th><th>Tapa.</th><th>Zap.</th></tr>', i, tot = 0;
    for (i = 0; i < cs.length; i++) {
      h += '<tr><td>' + (i + 1) + '</td><td>' + period(cs[i].from, cs[i].to) + '</td><td><b>' + cutN(cs[i]) + '</b></td><td>' + cs[i].d + '</td><td>' + cs[i].c + '</td><td>' + (cs[i].h || 0) + '</td><td>' + (cs[i].e || 0) + '</td></tr>';
      tot += cutN(cs[i]);
    }
    return h + '<tr><td></td><td>Total</td><td><b>' + tot + '</b></td><td></td><td></td><td></td><td></td></tr></table>';
  }
  function cutsCard() {
    var cs = SH().cuts || [], h = '<div class="card"><h4>Cortes de hora</h4>', i;
    if (!cs.length) return h + '<p class="hint">Aún no hay cortes. Toca el botón + (abajo a la derecha) y elige Corte al terminar cada periodo.</p></div>';
    h += '<div class="seq">';
    for (i = 0; i < cs.length; i++) h += '<span>' + cutN(cs[i]) + '</span>';
    return h + '</div>' + cutsTable() + '<button type="button" class="btn blk" data-act="uncut">Eliminar último corte</button></div>';
  }
  function hh(t) { var d = new Date(t); return pad(d.getHours()) + ':' + pad(d.getMinutes()); }
  function dur(h) { var m = Math.round(h * 60); return Math.floor(m / 60) + ' h ' + pad(m % 60) + ' min'; }
  function stats() {
    var l = SH().log || [], r = { n: l.length, d: 0, c: 0, first: 0, last: 0, perH: 0, hrs: 0, l60: 0, hours: {} }, i, e, d, hk, now = Date.now();
    for (i = 0; i < l.length; i++) {
      e = l[i];
      if (e.a === 'D') r.d++; else r.c++;
      if (!r.first || e.t < r.first) r.first = e.t;
      if (e.t > r.last) r.last = e.t;
      if (now - e.t <= 3600000) r.l60++;
      d = new Date(e.t);
      hk = d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate()) + ' ' + pad(d.getHours());
      if (!r.hours[hk]) r.hours[hk] = { d: 0, c: 0 };
      if (e.a === 'D') r.hours[hk].d++; else r.hours[hk].c++;
    }
    if (r.n > 1) { r.hrs = Math.max((r.last - r.first) / 3600000, 1 / 60); r.perH = r.n / r.hrs; }
    return r;
  }
  function hoursTable(st, max) {
    var ks = Object.keys(st.hours).sort();
    if (!ks.length) return '';
    if (max) ks = ks.slice(-max);
    var h = '<table class="t2"><tr><th>Hora</th><th>Desc.</th><th>Carg.</th><th>Total</th></tr>';
    for (var i = 0; i < ks.length; i++) {
      var v = st.hours[ks[i]], p = ks[i].split(' ');
      h += '<tr><td>' + p[0].slice(8) + '/' + p[0].slice(5, 7) + ' ' + p[1] + ':00</td><td>' + v.d + '</td><td>' + v.c + '</td><td>' + (v.d + v.c) + '</td></tr>';
    }
    return h + '</table>';
  }
  function logCard() {
    var st = stats(), t = count(null), l = SH().log || [], h = '<div class="card"><h4>Bitácora</h4>';
    if (!st.n) return h + '<p class="hint">Aún no hay movimientos con hora. Se registran al marcar descargas y cargas.</p></div>';
    h += '<div class="big"><div><b>' + (st.n > 1 ? st.perH.toFixed(1) : '-') + '</b>Mov. por hora</div><div><b>' + st.l60 + '</b>Última hora</div><div><b>' + (st.n > 1 ? dur(st.hrs) : '-') + '</b>Duración</div></div>';
    h += '<p class="hint">Primer movimiento: ' + hh(st.first) + ' - Último: ' + hh(st.last) + '</p>';
    if (st.n < t.d + t.l) h += '<p class="hint">Los movimientos marcados antes de esta versión no tienen hora.</p>';
    h += '<p class="hint">Por hora</p>' + hoursTable(st, 12) + '<p class="hint">Últimos movimientos</p><table class="t2"><tr><th>Hora</th><th>Mov.</th><th>Bahía</th><th>Celda</th><th>Cód.</th></tr>';
    for (var i = l.length - 1; i >= 0 && i >= l.length - 10; i--) {
      var p = l[i].k.split('|');
      h += '<tr><td>' + hh(l[i].t) + '</td><td>' + (l[i].a === 'D' ? 'Desc.' : 'Carg.') + '</td><td>' + esc(p[0]) + '</td><td>' + p[1] + '-' + p[2] + '</td><td>' + esc(l[i].c) + '</td></tr>';
    }
    return h + '</table></div>';
  }
  function marksRows() {
    var sh = SH(), rows = [], k, m, z, M, names;
    for (z = 0; z < 2; z++) {
      M = z ? sh.mx : sh.mk;
      for (k in M) {
        m = M[k]; names = [];
        for (var i = 0; i < m.t.length; i++) names.push(TAGS[m.t.charAt(i)]);
        rows.push([z ? 'Carga' : 'Plano', k.split('|'), names.join(', '), m.n + ((m.p && m.p.length) ? ' [' + m.p.length + (m.p.length === 1 ? ' foto' : ' fotos') + ']' : '')]);
      }
    }
    return rows;
  }
  function marksHTML(max) {
    var rows = marksRows(), h, i, p;
    if (!rows.length) return '';
    h = '<table class="t2"><tr><th>Fase</th><th>Bahía</th><th>Celda</th><th>Marcas</th><th>Nota</th></tr>';
    for (i = 0; i < rows.length && (!max || i < max); i++) {
      p = rows[i][1];
      h += '<tr><td>' + rows[i][0] + '</td><td>' + esc(p[0]) + '</td><td>' + p[1] + '-' + p[2] + '</td><td>' + esc(rows[i][2]) + '</td><td>' + esc(rows[i][3]) + '</td></tr>';
    }
    h += '</table>';
    if (max && rows.length > max) h += '<p class="hint">Se muestran ' + max + ' de ' + rows.length + '. El PDF trae todas.</p>';
    return h;
  }
  function marksCard() {
    var h = marksHTML(25);
    return h ? '<div class="card"><h4>Marcas y notas</h4>' + h + '</div>' : '';
  }
  function tabla() {
    var b = SH().bays;
    if (!b.length) return '<p class="hint">Sin bahías.</p>';
    var h = '<table><tr><th>Bahía</th><th>Plan</th><th>Desc.</th><th>Pend.</th><th>Carg.</th></tr>';
    for (var i = 0; i < b.length; i++) {
      var c = count(b[i].id);
      h += '<tr><td>' + esc(b[i].id) + '</td><td>' + c.p + '</td><td>' + c.d + '</td><td>' + (c.p - c.d) + '</td><td>' + c.l + '</td></tr>';
    }
    return h + '</table>';
  }

  /* ---------- Acciones ---------- */
  function tapCell(k) {
    var sh = SH(), pre = count(bay), preAll = count(null);
    popK = k;
    if (tab === 'cap') {
      if (!sel || sh.imp[k] === sel) { delete sh.imp[k]; delete sh.done[k]; }
      else { sh.imp[k] = sel; if (sel === NA) delete sh.done[k]; }
      vib('suave');
    } else if (tab === 'des') {
      if (sh.imp[k] === NA) { vib('aviso'); toast('N/A no se mueve. Cámbialo en el paso 1 si hay que descargarlo'); return; }
      if (sh.imp[k]) {
        if (sh.done[k]) { delete sh.done[k]; vib('aviso'); } else { sh.done[k] = 1; logAdd('D', k); vib('exito'); }
      } else { vib('aviso'); return; }
    } else {
      if (sh.exp[k]) { delete sh.exp[k]; vib('aviso'); } else { sh.exp[k] = (sel && sel !== NA) ? sel : firstReal(); logAdd('C', k); vib('exito'); }
    }
    save(); render();
    if (tab === 'des' && sh.done[k]) {
      var post = count(bay), postAll = count(null);
      if (postAll.p > 0 && postAll.d === postAll.p && preAll.d < preAll.p) { toast('Descarga completa del buque'); vib('exito'); }
      else if (post.p > 0 && post.d === post.p && pre.d < pre.p) { toast('Bahía ' + bay + ' completa'); vib('exito'); }
    }
  }
  function whenLine(k, ex, sh) {
    var a = ex ? 'C' : (sh.done[k] ? 'D' : ''), t, w;
    if (!a) return '';
    t = moveTime(k, a);
    w = a === 'C' ? 'Cargado' : 'Descargado';
    return '<p class="when">' + w + ': ' + (t ? '<b>' + timeLabel(t) + '</b>' : 'sin hora (se marcó antes de esta versión)') + '</p>';
  }
  function moveTime(k, a) {
    var l = SH().log || [], i;
    for (i = l.length - 1; i >= 0; i--) { if (l[i].a === a && l[i].k === k) return l[i].t; }
    return 0;
  }
  function timeLabel(t) {
    return new Date(t).toDateString() === new Date().toDateString() ? hh(t) : hhd(t);
  }
  function cellDetails(k) {
    var sh = SH(), ex = tab === 'exp', has = ex ? sh.exp[k] : sh.imp[k];
    if (tab === 'res') return;
    if (!has) { toast('Primero coloca un contenedor en la celda'); return; }
    var M = ex ? sh.mx : sh.mk, cur = M[k] || { t: '', n: '', p: [] }, v = { t: cur.t, p: (cur.p || []).slice() }, p = k.split('|'), g = '', a;
    for (a in TAGS) { g += '<button type="button" class="tgb' + (v.t.indexOf(a) >= 0 ? ' on' : '') + '" data-tg="' + a + '">' + TAGS[a] + '</button>'; }
    modal('Bahía ' + p[0] + ' - celda ' + p[1] + '-' + p[2], '<p>Contenedor ' + esc(has) + '</p>' + whenLine(k, ex, sh) + '<div class="tgs">' + g + '</div><input type="text" id="mi" maxlength="30" placeholder="Nota o número de contenedor" value="' + esc(cur.n) + '"><div class="lbl">Fotos</div><div class="phs" id="phs"></div><div class="acts"><button type="button" class="mini" data-ph="cam">Tomar foto</button><button type="button" class="mini" data-ph="gal">De la galería</button></div>', [
      { t: 'Cancelar' },
      { t: 'Guardar', cls: 'pri', fn: function () {
        var t = tagStr(v.t), n = $('mi').value.trim().slice(0, 30);
        if (!t && !n && !v.p.length) delete M[k]; else M[k] = { t: t, n: n, p: v.p.slice(0, 3) };
        save(); render();
      } }
    ]);
    $('modal')._v = v;
    renderPhs();
  }
  function addBay() {
    ask('Nueva bahía', 'Solo números o letras sin acentos (ejemplo: 02)', '', function (v) {
      v = v.replace(/[^A-Za-z0-9]/g, '').slice(0, 8);
      if (!v) { toast('Escribe un número de bahía'); return false; }
      if (bcfg(v)) { toast('Esa bahía ya existe'); return false; }
      var base = bcfg(bay) || DEF;
      SH().bays.push({ id: v, rows: base.rows, on: base.on, un: base.un, hc: hcStr(base.hc || '') || 'BCE' });
      sortBays(); bay = v; save(); render();
    });
  }
  function validKeys(v, id) {
    var o = {}, R = rowLabels(v.rows), T = tierLabels(true, v.on).concat(tierLabels(false, v.un)), i, j;
    for (i = 0; i < R.length; i++) { for (j = 0; j < T.length; j++) o[id + '|' + R[i] + '|' + T[j]] = 1; }
    return o;
  }
  function lostCount(v, ids) {
    var sh = SH(), n = 0, i, k, ok;
    for (i = 0; i < ids.length; i++) {
      ok = validKeys(v, ids[i]);
      for (k in sh.imp) { if (k.indexOf(ids[i] + '|') === 0 && !ok[k]) n++; }
      for (k in sh.exp) { if (k.indexOf(ids[i] + '|') === 0 && !ok[k]) n++; }
    }
    return n;
  }
  function applyCfg(v, ids) {
    var sh = SH(), i, k, ok, c;
    for (i = 0; i < ids.length; i++) {
      ok = validKeys(v, ids[i]);
      for (k in sh.imp) { if (k.indexOf(ids[i] + '|') === 0 && !ok[k]) { delete sh.imp[k]; delete sh.done[k]; } }
      for (k in sh.exp) { if (k.indexOf(ids[i] + '|') === 0 && !ok[k]) delete sh.exp[k]; }
      c = bcfg(ids[i]); c.rows = v.rows; c.on = v.on; c.un = v.un; c.hc = hcStr(v.hc || '') || 'BCE';
    }
    save(); render();
  }
  function editCells() {
    var c = bcfg(bay);
    if (!c) return;
    var v = { rows: c.rows, on: c.on, un: c.un, hc: hcStr(c.hc || '') || 'BCE', all: false };
    function line(lbl, key) {
      return '<div class="stp"><span>' + lbl + '</span><span><button type="button" data-step="' + key + ',-1">-</button><b id="sv_' + key + '">' + v[key] + '</b><button type="button" data-step="' + key + ',1">+</button></span></div>';
    }
    modal('Celdas de la bahía ' + bay,
      '<p>Filas: si el número es impar incluye la 00 (13 = 12 a 02, 00, 01 a 11; 14 = 14 a 02, 01 a 13). Pisos: sobre cubierta desde 82, bajo cubierta desde 02.</p>' +
      line('Filas', 'rows') + line('Pisos sobre cubierta', 'on') + line('Pisos bajo cubierta', 'un') +
      '<div class="lbl">Tapaderas de esta bahía</div><div class="tgs">' + ['B', 'C', 'E'].map(function (q) { return '<button type="button" class="tgb' + (v.hc.indexOf(q) >= 0 ? ' on' : '') + '" data-hc="' + q + '">' + HN[q] + '</button>'; }).join('') + '</div>' +
      '<div class="row"><span>Aplicar a todas las bahías</span><button type="button" class="sw" data-stepall="1"></button></div>', [
        { t: 'Cancelar' },
        { t: 'Guardar', cls: 'pri', fn: function () {
          var ids = [], b = SH().bays, i;
          if (v.all) { for (i = 0; i < b.length; i++) ids.push(b[i].id); } else ids = [bay];
          var n = lostCount(v, ids);
          if (n > 0) {
            sure('Quitar celdas', 'Se borrarán ' + n + ' celdas que tienen datos.', 'Quitar', function () { applyCfg(v, ids); });
            return false;
          }
          applyCfg(v, ids);
        } }
      ]);
    $('modal')._v = v;
  }
  function hex2hsl(hex) {
    var r = parseInt(hex.substr(1, 2), 16) / 255, g = parseInt(hex.substr(3, 2), 16) / 255, b = parseInt(hex.substr(5, 2), 16) / 255;
    var mx = Math.max(r, g, b), mn = Math.min(r, g, b), l = (mx + mn) / 2, d = mx - mn, h = 0, sa = 0;
    if (d) {
      sa = d / (1 - Math.abs(2 * l - 1));
      if (mx === r) h = ((g - b) / d) % 6; else if (mx === g) h = (b - r) / d + 2; else h = (r - g) / d + 4;
      h *= 60; if (h < 0) h += 360;
    }
    return [Math.round(h), Math.round(sa * 100), Math.round(l * 100)];
  }
  function hsl2hex(h, sa, l) {
    sa /= 100; l /= 100;
    var a = sa * Math.min(l, 1 - l);
    function f(n) {
      var k = (n + h / 30) % 12, c = l - a * Math.max(-1, Math.min(k - 3, 9 - k, 1));
      return ('0' + Math.round(255 * c).toString(16)).slice(-2);
    }
    return '#' + f(0) + f(8) + f(4);
  }
  function setColor(hex, src) {
    var m = $('modal');
    if (!m._v || !$('pv')) return;
    hex = hex.toLowerCase();
    m._v.color = hex;
    $('pv').style.background = hex;
    var hs = hex2hsl(hex);
    if (src !== 'sl') { $('ph').value = hs[0]; $('ps').value = hs[1]; $('pl').value = hs[2]; }
    if (src !== 'hex') $('px').value = hex;
    var H = $('ph').value, SA = $('ps').value, L = $('pl').value;
    $('ps').style.background = 'linear-gradient(to right,hsl(' + H + ',0%,' + L + '%),hsl(' + H + ',100%,' + L + '%))';
    $('pl').style.background = 'linear-gradient(to right,#000,hsl(' + H + ',' + SA + '%,50%),#fff)';
  }
  function codeUse(c) {
    var n = 0, i, k;
    for (i = 0; i < S.ships.length; i++) {
      for (k in S.ships[i].imp) { if (S.ships[i].imp[k] === c) n++; }
      for (k in S.ships[i].exp) { if (S.ships[i].exp[k] === c) n++; }
    }
    return n;
  }
  function renameCode(a, b) {
    var i, k, sh, l, z;
    for (i = 0; i < S.ships.length; i++) {
      sh = S.ships[i];
      for (k in sh.imp) { if (sh.imp[k] === a) sh.imp[k] = b; }
      for (k in sh.exp) { if (sh.exp[k] === a) sh.exp[k] = b; }
      l = sh.log || [];
      for (z = 0; z < l.length; z++) { if (l[z].c === a) l[z].c = b; }
    }
    if (sel === a) sel = b;
  }
  function codeModal(oldC) {
    var old = null, i;
    for (i = 0; i < S.codes.length; i++) { if (S.codes[i].c === oldC) old = S.codes[i]; }
    var isNA = !!old && old.c === NA;
    var start = old ? old.color : PRESET[0];
    var sw = '<div class="sws">';
    for (i = 0; i < PRESET.length; i++) sw += '<button type="button" style="background:' + PRESET[i] + '" data-sw="' + PRESET[i] + '"></button>';
    var btns = [{ t: 'Cancelar' }];
    if (old && !isNA) {
      btns.push({ t: 'Eliminar', cls: 'dan', fn: function () {
        var n = codeUse(old.c), reales = 0, j;
        for (j = 0; j < S.codes.length; j++) { if (S.codes[j].c !== NA) reales++; }
        if (reales < 2) { toast('Debe quedar al menos un código'); return false; }
        if (n > 0) { toast('Está en uso en ' + n + ' celdas. Cámbialo o quítalo del plano primero'); return false; }
        sure('Eliminar código', 'Se elimina el código ' + old.c + '.', 'Eliminar', function () {
          for (var q = 0; q < S.codes.length; q++) { if (S.codes[q].c === old.c) { S.codes.splice(q, 1); break; } }
          if (sel === old.c) sel = firstReal();
          save(); render();
        });
        return false;
      } });
    }
    btns.push({ t: 'Guardar', cls: 'pri', fn: function () {
      var raw = $('mi').value.toUpperCase().trim(), v = raw === NA ? NA : raw.replace(/[^A-Z0-9]/g, '');
      var chosen = $('modal')._v.color, j;
      if (isNA) v = NA;
      if (!v) { toast('Escribe un código'); return false; }
      if (old) {
        if (v !== old.c) {
          for (j = 0; j < S.codes.length; j++) { if (S.codes[j].c === v) { toast('Ese código ya existe'); return false; } }
          renameCode(old.c, v); old.c = v;
        }
        old.color = chosen;
      } else {
        var f = false;
        for (j = 0; j < S.codes.length; j++) { if (S.codes[j].c === v) { S.codes[j].color = chosen; f = true; } }
        if (!f) S.codes.push({ c: v, color: chosen });
        sel = v;
      }
      save(); render();
    } });
    modal(old ? 'Editar código' : 'Código de puerto', '<p>' + (isNA ? 'N/A es referencia: no cuenta como movimiento. Aquí solo puedes cambiar su color.' : 'Letras o números (máx. 4). Si ya existe, se cambia su color.') + '</p><input type="text" id="mi" maxlength="4" value="' + esc(old ? old.c : '') + '"' + (isNA ? ' readonly' : '') + '>' +
      '<div class="pv" id="pv"></div>' +
      '<label class="rl">Matiz<input type="range" id="ph" min="0" max="360" class="hue"></label>' +
      '<label class="rl">Saturación<input type="range" id="ps" min="0" max="100"></label>' +
      '<label class="rl">Luminosidad<input type="range" id="pl" min="0" max="100"></label>' +
      '<label class="rl">Color en hexadecimal<input type="text" id="px" maxlength="7"></label>' + sw + '</div>', btns);
    $('modal')._v = { color: start };
    setColor(start, 'init');
  }
  /* ---------- Cargar el plano desde una foto (todo se procesa en el teléfono) ---------- */
  // Colores de este formato de plano: fondo y tinta aproximados de cada código
  var PLCOD = [
    { c: 'ER', bg: [42, 193, 188], ink: [0, 57, 58] }, { c: 'VE', bg: [45, 172, 210], ink: [183, 252, 255] },
    { c: 'B', bg: [236, 230, 39], ink: [137, 141, 0] }, { c: 'B', bg: [8, 248, 15], ink: [0, 66, 0] },
    { c: 'SV', bg: [215, 105, 175], ink: [70, 0, 42] }, { c: 'SV', bg: [78, 196, 28], ink: [128, 92, 0] },
    { c: 'HN', bg: [190, 95, 45], ink: [72, 1, 0] }];
  var PLBAY = { '4,4,3': ['14', '10', '06', '02', '30', '26', '22', '18', '42', '38', '34'] };
  var pl = null;
  function plDist(a, b) { return Math.abs(a[0] - b[0]) + Math.abs(a[1] - b[1]) + Math.abs(a[2] - b[2]); }
  function plMem() { try { var m = JSON.parse(localStorage.getItem(P + 'plcod')); return Array.isArray(m) ? m.filter(function (x) { return x && typeof x.c === 'string' && Array.isArray(x.bg) && Array.isArray(x.ink); }) : []; } catch (e) { return []; } }
  function plSugerir(g) {
    var best = '', bs = 1e9;
    if (g.rara) return '';
    [plMem(), PLCOD].some(function (T) {
      T.forEach(function (x) { var a = plDist(x.bg, g.bg), b = plDist(x.ink, g.ink); if (a < 110 && b < 240 && a + b / 3 < bs) { bs = a + b / 3; best = x.c; } });
      return best;
    });
    return best;
  }
  function plModal() {
    modal('Cargar plano', '<p>El PDF original es lo más exacto. También sirve una captura del plano, completa y derecha. Se lee en tu teléfono, sin internet.</p>' +
      '<button type="button" class="btn blk pri" data-pl="pdf">Elegir PDF</button>' +
      '<button type="button" class="btn blk" data-pl="gal">Elegir imagen de la galería</button><button type="button" class="btn blk" data-pl="cam">Tomar foto</button>', [{ t: 'Cancelar' }]);
  }
  function plPick(modo) {
    var f = document.createElement('input');
    f.type = 'file'; f.accept = modo === 'pdf' ? 'application/pdf,.pdf' : 'image/*'; f.style.display = 'none'; f.id = 'plfile';
    if (modo === 'cam') f.setAttribute('capture', 'environment');
    f.addEventListener('change', function () {
      var file = f.files && f.files[0];
      if (f.parentNode) f.parentNode.removeChild(f);
      if (file) { if (file.type === 'application/pdf' || /\.pdf$/i.test(file.name || '')) plPdf(file); else plLeer(file); }
    });
    var old = $('plfile'); if (old) old.parentNode.removeChild(old);
    document.body.appendChild(f); f.click();
  }
  function plLienzo(w, h) { var k = document.createElement('canvas'); k.width = Math.round(w); k.height = Math.round(h); return k; }
  // Lee una imagen o página ya dibujada; prueba dos tamaños y, si no aparece nada, la endereza un poco
  function plAnalizar(src, sw, sh) {
    var W = Math.min(sw, 1600), H = sh * W / sw, best = null, x, d, b, n, k;
    [1, 0.75].forEach(function (z) {
      k = plLienzo(W * z, H * z);
      x = k.getContext('2d'); x.imageSmoothingQuality = 'high'; x.drawImage(src, 0, 0, k.width, k.height);
      try { d = x.getImageData(0, 0, k.width, k.height); b = window.Plano.leer(d); } catch (e) { return; }
      n = b.reduce(function (a, q) { return a + q.cells.filter(function (w) { return w.t === 'color' || w.t === 'blanco'; }).length; }, 0);
      if (b.length && (!best || n > best.n * 1.02)) best = { n: n, d: d, b: b, can: k, z: k.width / sw };
    });
    if (!best) [-0.5, 0.5, -1, 1, -1.5, 1.5, -2, 2, -3, 3].some(function (g) {
      k = plLienzo(W, H);
      x = k.getContext('2d'); x.fillStyle = '#fff'; x.fillRect(0, 0, k.width, k.height);
      x.translate(k.width / 2, k.height / 2); x.rotate(g * Math.PI / 180); x.imageSmoothingQuality = 'high';
      x.drawImage(src, -k.width / 2, -k.height / 2, k.width, k.height);
      try { d = x.getImageData(0, 0, k.width, k.height); b = window.Plano.leer(d); } catch (e) { return false; }
      if (b.length && (!best || b.length > best.n)) best = { n: b.length, d: d, b: b, can: k, z: 0 };
      return b.length >= 8;
    });
    return best;
  }
  function plHojas(r, textos) {
    var T = r.z ? (textos || []).map(function (t) { return { s: t.s, x: t.x * r.z, y: t.y * r.z }; }) : [];
    return window.Plano.hojas(r.b).map(function (h) { h.can = r.can; h.d = r.d; h.txt = T; return h; });
  }
  function plSeguir(hojas) {
    if (!hojas.length) { modal('No encontré las bahías', '<p>Usa el PDF original o una captura del plano digital, completa y derecha.</p>', [{ t: 'Cerrar' }, { t: 'Probar otro', cls: 'pri', fn: function () { plModal(); return false; } }]); return; }
    pl = { hojas: hojas };
    if (hojas.length > 1) plHoja(); else plRevisar(0);
  }
  function plLeer(file) {
    var url = URL.createObjectURL(file), img = new Image();
    modal('Leyendo el plano', '<p>Espera un momento…</p>', []);
    img.onerror = function () { URL.revokeObjectURL(url); closeModal(); toast('No se pudo abrir la imagen'); };
    img.onload = function () {
      setTimeout(function () {
        var r = plAnalizar(img, img.naturalWidth, img.naturalHeight);
        URL.revokeObjectURL(url);
        plSeguir(r ? plHojas(r) : []);
      }, 60);
    };
    img.src = url;
  }
  var pdfLib = null;
  function plPdfLib() {
    if (window.LectorPDF) return Promise.resolve();
    if (!pdfLib) pdfLib = new Promise(function (res, rej) {
      var e = document.createElement('script');
      e.src = './js/lector-pdf.js'; e.onload = res;
      e.onerror = function () { pdfLib = null; if (e.parentNode) e.parentNode.removeChild(e); rej(new Error('lib')); };
      document.head.appendChild(e);
    });
    return pdfLib;
  }
  function plPdf(file) {
    var doc = null, hojas = [], max;
    modal('Leyendo el PDF', '<p id="plav">Espera un momento…</p>', []);
    Promise.all([plPdfLib(), new Response(file).arrayBuffer()]).then(function (v) {
      return window.LectorPDF.abrir(new Uint8Array(v[1]));
    }).then(function (x) {
      doc = x; max = Math.min(doc.n, 12);
      function sig(i) {
        if (i > max) return null;
        if ($('plav')) $('plav').textContent = 'Página ' + i + ' de ' + max + '…';
        return doc.pagina(i, 1600).then(function (p) {
          var r = plAnalizar(p.can, p.can.width, p.can.height);
          if (r) hojas = hojas.concat(plHojas(r, p.textos).map(function (h) { h.pag = i; return h; }));
          return new Promise(function (ok) { setTimeout(ok, 10); });
        }).then(function () { return sig(i + 1); });
      }
      return sig(1);
    }).then(function () {
      var tot = doc.n; doc.cerrar(); plSeguir(hojas);
      if (tot > max) toast('Solo se leyeron las primeras ' + max + ' páginas');
    }).catch(function (e) {
      if (doc) doc.cerrar();
      closeModal();
      toast(e && e.name === 'PasswordException' ? 'El PDF tiene contraseña: ábrelo y guárdalo sin ella' : 'No se pudo leer el PDF');
    });
  }
  // Con un PDF de texto, el código sale escrito tal cual: agrupa por texto y color
  function plTexto(h) {
    var cel = [], ok = 0, g = [], y0;
    h.bahias.forEach(function (b, bi) {
      plColor(b).forEach(function (c) {
        var o = c.box, t = h.txt.filter(function (q) { return q.x > o[0] && q.x < o[2] && q.y > o[1] - 1 && q.y < o[3] + 1; }).map(function (q) { return q.s; }).join('').toUpperCase();
        if (!/^[A-Z0-9]{1,4}$/.test(t)) t = ''; else ok++;
        cel.push({ q: [bi, c], t: t, bg: c.bg });
      });
      y0 = b.y0 - b.rh * 4.5;
      h.txt.some(function (q) { var m = /^BAY\s*#?\s*(\d{1,3})\b/i.exec(q.s); if (m && q.x > b.x0 && q.x < b.x1 && q.y > y0 && q.y < b.y0) { b.num = m[1].length < 2 ? '0' + m[1] : m[1]; return true; } return false; });
    });
    if (!cel.length || ok < cel.length * 0.8) return null;
    return { cel: cel };
  }
  function plAgrupar(h) {
    var g = window.Plano.agrupar(h.d, h.bahias), t = plTexto(h), r = [];
    if (!t) return g;
    // Divide cada grupo de color según el texto real de sus casillas
    g.forEach(function (x) {
      var por = {};
      x.cells.forEach(function (q) {
        var k = t.cel.filter(function (c) { return c.q[1] === q[1]; })[0].t;
        (por['_' + k] = por['_' + k] || []).push(q);
      });
      Object.keys(por).forEach(function (k) {
        var c = k.slice(1), y = r.filter(function (z) { return z.cod === c && c && plDist(z.bg, x.bg) < 90; })[0];
        if (y) { y.cells = y.cells.concat(por[k]); y.n = y.cells.length; }
        else r.push({ bg: x.bg, ink: x.ink, n: por[k].length, cells: por[k], cod: c, rara: true });
      });
    });
    return r.sort(function (a, b) { return b.n - a.n; });
  }
  function plColor(b) { return b.cells.filter(function (c) { return c.t === 'color'; }); }
  function plHoja() {
    modal('¿Cuál es la importación?', '<p>Hay ' + pl.hojas.length + ' planos. Elige el de descarga.</p>' + pl.hojas.map(function (h, i) {
      return '<button type="button" class="btn blk" data-plh="' + i + '">Plano ' + (i + 1) + (h.pag ? ' (página ' + h.pag + ')' : '') + ': ' + h.bahias.reduce(function (a, b) { return a + plColor(b).length; }, 0) + ' contenedores de color</button>';
    }).join(''), [{ t: 'Cancelar' }]);
  }
  function plRec(x0, y0, x1, y1, w, h) {
    var c = document.createElement('canvas'); c.width = w; c.height = h;
    c.getContext('2d').drawImage(pl.h.can, x0, y0, x1 - x0, y1 - y0, 0, 0, w, h);
    return c.toDataURL('image/jpeg', 0.85);
  }
  function plRevisar(i) {
    var h = pl.hojas[i], names = PLBAY[h.filas.join(',')] || [], tot = 0, t;
    pl.h = h; pl.g = plAgrupar(h);
    h.bahias.forEach(function (b) { tot += plColor(b).length; });
    pl.tot = tot;
    t = '<div class="pltot"><b>' + tot + '</b> contenedores de descarga<br><small>Debe ser igual al total impreso en tu plano</small></div>' +
      '<div class="lbl">Buque</div><input class="pli" id="plname" maxlength="40" placeholder="Nombre del buque" autocomplete="off">' +
      '<div class="lbl">Códigos: confirma cada grupo</div>';
    pl.g.forEach(function (g, j) {
      t += '<div class="plg"><div class="pls">' + g.cells.slice(0, 6).map(function (q) { var o = q[1].box; return '<img alt="" src="' + plRec(o[0], o[1], o[2], o[3], 60, 40) + '">'; }).join('') +
        '</div><span>' + g.n + '</span><input class="pli plc" data-g="' + j + '" maxlength="4" value="' + esc(g.cod || plSugerir(g)) + '" autocomplete="off" autocapitalize="characters"></div>';
    });
    t += '<div class="lbl">Bahías: confirma el número</div>';
    h.bahias.forEach(function (b, j) {
      var y0 = Math.max(0, b.y0 - b.rh * 3.4), y1 = Math.min(h.can.height, b.y1 + 2), w = b.x1 - b.x0 + 4;
      t += '<div class="plb"><img alt="" src="' + plRec(Math.max(0, b.x0 - 2), y0, b.x1 + 2, y1, 560, Math.round(560 * (y1 - y0) / w)) + '"><div class="row"><span>Bahía</span><input class="pli plc" data-b="' + j + '" maxlength="8" value="' + esc(b.num || names[j] || '') +
        '" inputmode="numeric" autocomplete="off"><span>' + (plColor(b).length ? '<b>' + plColor(b).length + '</b> a descargar' : 'sin descarga') + '</span></div></div>';
    });
    t += '<label class="plk"><input type="checkbox" id="plna" checked> Marcar las blancas (MT, EL…) como N/A: siguen a bordo</label>';
    modal('Revisa el plano', t, [{ t: 'Cancelar', fn: function () { pl = null; } }, { t: 'Cargar', cls: 'pri', fn: plCargar }]);
  }
  function plCargar() {
    var m = $('modal'), name = $('plname').value.trim().slice(0, 40), na = $('plna').checked, gi = m.querySelectorAll('[data-g]'), bi = m.querySelectorAll('[data-b]'), i, v, ids = [], cod = [], bad = null, msg = '';
    function falla(el, t) { if (!bad) { bad = el; msg = t; } }
    if (!name) falla($('plname'), 'Escribe el nombre del buque');
    for (i = 0; i < gi.length; i++) { v = gi[i].value.trim().toUpperCase(); if (!/^[A-Z0-9]{1,4}$/.test(v)) falla(gi[i], 'Falta un código (1 a 4 letras o números)'); cod.push(v); }
    for (i = 0; i < bi.length; i++) {
      v = bi[i].value.trim().toUpperCase().replace(/[^A-Z0-9]/g, '');
      if (!v && plColor(pl.h.bahias[i]).length) falla(bi[i], 'Falta el número de una bahía');
      if (v && ids.indexOf(v) >= 0) falla(bi[i], 'La bahía ' + v + ' está repetida');
      ids.push(v);
    }
    if (bad) { toast(msg); bad.focus(); if (bad.scrollIntoView) bad.scrollIntoView({ block: 'center' }); return false; }
    var cur = SH(), k, vacio = !cur.bays.length && !(cur.hist || []).length, sh = vacio ? cur : mkShip(name), n = 0;
    for (k in cur.imp) vacio = false;
    if (!vacio && sh === cur) sh = mkShip(name);
    sh.name = name;
    function key(b, id, c) { return id + '|' + rowLabels(b.rows)[c.col] + '|' + pad(c.deck ? 82 + 2 * c.tier : 2 * (c.tier + 1)); }
    pl.h.bahias.forEach(function (b, j) {
      if (!ids[j] || (!na && !plColor(b).length)) return;
      sh.bays.push({ id: ids[j], rows: b.rows, on: Math.min(8, b.on), un: Math.min(10, b.un), hc: 'BCE' });
      if (na) b.cells.forEach(function (c) { if (c.t === 'blanco') sh.imp[key(b, ids[j], c)] = NA; });
    });
    pl.g.forEach(function (g, j) {
      g.cells.forEach(function (q) { sh.imp[key(pl.h.bahias[q[0]], ids[q[0]], q[1])] = cod[j]; n++; });
      if (!S.codes.some(function (x) { return x.c === cod[j]; })) S.codes.push({ c: cod[j], color: '#' + g.bg.map(function (z) { return ('0' + Math.round(z).toString(16)).slice(-2); }).join('') });
    });
    var mem = plMem();
    pl.g.forEach(function (g, j) {
      if (g.rara) return;
      mem = mem.filter(function (x) { return plDist(x.bg, g.bg) > 40 || plDist(x.ink, g.ink) > 90; });
      mem.unshift({ c: cod[j], bg: g.bg.map(Math.round), ink: g.ink.map(Math.round) });
    });
    try { localStorage.setItem(P + 'plcod', JSON.stringify(mem.slice(0, 60))); } catch (e) {}
    if (S.ships.indexOf(sh) < 0) S.ships.push(sh);
    S.cur = sh.id; sortBays(); bay = sh.bays.length ? sh.bays[0].id : null; tab = 'cap'; pl = null;
    save(); render(); toast(n + ' contenedores cargados en ' + sh.bays.length + ' bahías');
  }
  /* ---------- Buques ---------- */
  function shipInfo(sh) {
    var k, n = 0;
    for (k in sh.imp) { if (sh.imp[k] !== NA) n++; }
    return sh.bays.length + (sh.bays.length === 1 ? ' bahía' : ' bahías') + ' - ' + n + ' en plano';
  }
  function shipsModal() {
    var h = '<div class="lbl">Tus buques</div>', i, sh;
    for (i = 0; i < S.ships.length; i++) {
      sh = S.ships[i];
      h += '<button type="button" class="ship' + (sh.id === S.cur ? ' on' : '') + '" data-ship="' + esc(sh.id) + '"><span><span class="sn">' + esc(sh.name) + '</span><span class="sm">' + shipInfo(sh) + '</span></span><i class="ck"></i></button>';
    }
    h += '<div class="lbl">Buque actual: ' + esc(SH().name) + '</div><div class="sact">' +
      '<button type="button" class="mini" data-shipact="ren">Renombrar</button>' +
      '<button type="button" class="mini" data-shipact="dep">Depurar</button>' +
      '<button type="button" class="mini dng" data-shipact="del">Eliminar buque</button></div>';
    modal('Buques', h, [{ t: 'Cerrar' }, { t: 'Nuevo buque', cls: 'pri', fn: function () { newShip(); return false; } }]);
  }
  function depurar() {
    var sh = SH(), c = count(null);
    modal('Depurar ' + sh.name, '<p>Conserva el buque, sus bahías y la configuración de celdas. Operación actual: ' + c.p + ' en plano, ' + c.d + ' descargados, ' + c.l + ' cargados. Se archiva un resumen en el historial.</p>' +
      '<button type="button" class="btn blk" data-dep="all">Empezar de cero (borrar plano, descargas, cargas, marcas y cortes)</button>' +
      '<button type="button" class="btn blk" data-dep="keep">Dejar lo que sigue a bordo como plano nuevo (lo no descargado y lo cargado)</button>',
      [{ t: 'Cancelar' }]);
  }
  function archiveOp(w) {
    var sh = SH(), t = count(null), l = sh.log || [], i, from = 0, to = 0, by = {}, inc = [], hp = { B: 0, C: 0, E: 0 }, all, ts;
    if (!(t.d + t.l + (sh.hat || []).length + (sh.esp || []).length + (sh.inc || []).length)) return false;
    all = l.concat(sh.hat || [], sh.esp || [], sh.inc || []);
    for (i = 0; i < all.length; i++) { ts = all[i].t; if (ts > 0) { if (!from || ts < from) from = ts; if (ts > to) to = ts; } }
    for (i = 0; i < (sh.cuts || []).length; i++) { if (!from || sh.cuts[i].from < from) from = sh.cuts[i].from; if (sh.cuts[i].to > to) to = sh.cuts[i].to; }
    for (i = 0; i < (sh.inc || []).length; i++) { by[sh.inc[i].r] = (by[sh.inc[i].r] || 0) + 1; }
    for (i in by) inc.push({ r: i, n: by[i] });
    for (i = 0; i < (sh.hat || []).length; i++) { if (sh.hat[i].p) hp[sh.hat[i].p]++; }
    if (!sh.hist) sh.hist = [];
    sh.hist.unshift({
      t: Date.now(), from: from || Date.now(), to: to || Date.now(), plan: t.p, d: t.d, l: t.l, bays: sh.bays.length,
      hat: (sh.hat || []).length, hp: hp, esp: (sh.esp || []).length, inc: inc,
      cuts: (sh.cuts || []).slice(-100).map(function (c) { return { from: c.from, to: c.to, d: c.d, c: c.c, h: c.h || 0, e: c.e || 0 }; }),
      notes: sh.notes || ''
    });
    if (sh.hist.length > 60) sh.hist.length = 60;
    return true;
  }
  function histCard() {
    var h = SH().hist || [], i, e, s = '';
    if (!h.length) return '<div class="card"><h4>Historial de operaciones</h4><p class="hint">Al depurar el buque se archiva aquí un resumen de la operación: totales, cortes, tapaderas, zaperas, incidencias y notas.</p></div>';
    for (i = 0; i < h.length; i++) {
      e = h[i];
      s += '<button type="button" class="hrow" data-hist="' + i + '"><span class="hp">' + period(e.from, e.to) + '</span><span class="hs">Desc. ' + e.d + ' - Carg. ' + e.l + '</span><span class="hs">Tapaderas ' + e.hat + ' - Zaperas ' + e.esp + ' - Incid. ' + e.inc.reduce(function (a, q) { return a + q.n; }, 0) + '</span></button>';
    }
    return '<div class="card"><h4>Historial de operaciones</h4>' + s + '</div>';
  }
  function histModal(i) {
    var e = (SH().hist || [])[i], h, ct, cs, k, tot = 0;
    if (!e) return;
    h = '<p>' + period(e.from, e.to) + ' - ' + e.bays + (e.bays === 1 ? ' bahía' : ' bahías') + '</p><div class="big"><div><b>' + e.plan + '</b>Plan</div><div><b>' + e.d + '</b>Descargados</div><div><b>' + e.l + '</b>Cargados</div></div>';
    if (e.cuts.length) {
      ct = '<table class="t2"><tr><th>Periodo</th><th>Mov.</th><th>Desc.</th><th>Carg.</th><th>Tapa.</th><th>Zap.</th></tr>';
      for (k = 0; k < e.cuts.length; k++) { cs = e.cuts[k]; tot += cutN(cs); ct += '<tr><td>' + period(cs.from, cs.to) + '</td><td><b>' + cutN(cs) + '</b></td><td>' + cs.d + '</td><td>' + cs.c + '</td><td>' + cs.h + '</td><td>' + cs.e + '</td></tr>'; }
      h += '<div class="lbl">Cortes</div>' + ct + '</table>';
    }
    h += '<div class="lbl">Tapaderas</div><p>' + e.hat + ' (Babor ' + e.hp.B + ', Centro ' + e.hp.C + ', Estribor ' + e.hp.E + ')</p><div class="lbl">Zaperas</div><p>' + e.esp + '</p>';
    if (e.inc.length) h += '<div class="lbl">Incidencias</div><p>' + e.inc.map(function (q) { return esc(q.r) + ': ' + q.n; }).join(' - ') + '</p>';
    if (e.notes) h += '<div class="lbl">Notas del turno</div><p style="white-space:pre-wrap;color:var(--tx)">' + esc(e.notes) + '</p>';
    modal('Operación archivada', h, [{ t: 'Cerrar' }, { t: 'Eliminar', cls: 'dan', fn: function () {
      sure('Eliminar del historial', 'Se borra este registro archivado. No se puede deshacer.', 'Eliminar', function () { SH().hist.splice(i, 1); save(); render(); });
      return false;
    } }]);
  }
  function doDepurar(w) {
    var sh = SH(), k, ni = {}, nm = {}, n, arch = archiveOp(w);
    sh.notes = '';
    if (w === 'keep') {
      for (k in sh.imp) { if (sh.imp[k] === NA || !sh.done[k]) { ni[k] = sh.imp[k]; if (sh.mk[k]) nm[k] = sh.mk[k]; } }
      for (k in sh.exp) { ni[k] = sh.exp[k]; if (sh.mx[k]) nm[k] = sh.mx[k]; else delete nm[k]; }
    }
    sh.imp = ni; sh.mk = nm; sh.done = {}; sh.exp = {}; sh.mx = {}; sh.log = []; sh.cuts = []; sh.hat = []; sh.esp = []; sh.meta = 0; sh.inc = [];
    n = 0; for (k in ni) { if (ni[k] !== NA) n++; }
    tab = 'cap'; save(); render();
    toast((w === 'keep' ? 'Plano nuevo: ' + n + ' contenedores a bordo' : 'Buque listo para una operación nueva') + (arch ? '. Operación archivada en el historial' : ''));
  }
  function newShip() {
    ask('Nuevo buque', 'Nombre del buque', '', function (v) {
      if (!v) { toast('Escribe un nombre'); return false; }
      var sh = mkShip(v.slice(0, 40));
      S.ships.push(sh); S.cur = sh.id; bay = null; save(); render();
    });
  }
  function renameShip() {
    ask('Nombre del buque', 'Nombre', SH().name, function (v) {
      if (!v) return false;
      SH().name = v.slice(0, 40); save(); render();
    });
  }
  function delShip() {
    if (S.ships.length < 2) { toast('Debe quedar al menos un buque'); return; }
    sure('Eliminar buque', 'Se borra "' + SH().name + '" con todas sus bahías y datos.', 'Eliminar', function () {
      for (var i = 0; i < S.ships.length; i++) { if (S.ships[i].id === S.cur) { S.ships.splice(i, 1); break; } }
      S.cur = S.ships[0].id;
      bay = SH().bays.length ? SH().bays[0].id : null;
      save(); render();
    });
  }
  /* ---------- Archivos ---------- */
  function cssv(n, d) { var v = ''; try { v = getComputedStyle(document.body).getPropertyValue(n).trim(); } catch (e) {} return v || d; }
  function rr(c, x, y, w, h, r) {
    c.beginPath(); c.moveTo(x + r, y); c.arcTo(x + w, y, x + w, y + h, r); c.arcTo(x + w, y + h, x, y + h, r); c.arcTo(x, y + h, x, y, r); c.arcTo(x, y, x + w, y, r); c.closePath();
  }
  function imgLayout(cfg, W) {
    var cols = cfg.rows, labW = 60, gap = 6, cw = Math.min(76, Math.floor((W - 80 - labW) / cols)), rowsN = cfg.on + cfg.un;
    return { cols: cols, labW: labW, gap: gap, cw: cw, h: 70 + 66 + (cfg.on ? 44 : 0) + (cfg.un ? 44 : 0) + rowsN * (cw + gap) + 30 };
  }
  function drawBayImg(c, id, y, W, mode, C) {
    var cfg = bcfg(id), sh = SH(), L = imgLayout(cfg, W), R = rowLabels(cfg.rows), M = mode === 'exp' ? sh.mx : sh.mk, x0 = 40 + L.labW, i, j, s, k, v, T, x, yy, done, n = count(id), txt;
    c.textBaseline = 'middle';
    c.fillStyle = C.tx; c.font = 'bold 40px system-ui, sans-serif'; c.textAlign = 'left'; c.fillText('Bahía ' + id, 40, y + 30);
    txt = mode === 'exp' ? 'Cargados ' + n.l : 'Descargados ' + n.d + '/' + n.p + (n.p ? ' - ' + Math.round(n.d * 100 / n.p) + '%' : '');
    c.fillStyle = C.mu; c.font = '28px system-ui, sans-serif'; c.textAlign = 'right'; c.fillText(txt, W - 40, y + 30);
    c.fillStyle = C.bd; rr(c, 40, y + 56, W - 80, 10, 5); c.fill();
    if (mode !== 'exp' && n.p) { c.fillStyle = '#4cd97b'; rr(c, 40, y + 56, Math.max(10, (W - 80) * n.d / n.p), 10, 5); c.fill(); }
    yy = y + 88;
    c.font = '20px system-ui, sans-serif'; c.textAlign = 'center';
    for (i = 0; i < R.length; i++) { c.fillStyle = R[i] === '00' ? C.ac : C.mu; c.fillText(R[i], x0 + i * L.cw + L.cw / 2, yy + 22); }
    c.fillStyle = C.mu; c.font = 'bold 18px system-ui, sans-serif'; c.textAlign = 'left'; c.fillText('BABOR', x0, yy + 2); c.textAlign = 'right'; c.fillText('ESTRIBOR', x0 + R.length * L.cw, yy + 2);
    if (R.indexOf('00') >= 0) { c.fillStyle = C.ac; c.textAlign = 'center'; c.fillText('CRUJÍA', x0 + R.indexOf('00') * L.cw + L.cw / 2, yy + 2); }
    yy += 44;
    [['SOBRE CUBIERTA', tierLabels(true, cfg.on)], ['BAJO CUBIERTA', tierLabels(false, cfg.un)]].forEach(function (sec) {
      if (!sec[1].length) return;
      c.fillStyle = C.ac; c.font = 'bold 22px system-ui, sans-serif'; c.textAlign = 'left'; c.fillText(sec[0], 40, yy + 16); yy += 40;
      for (j = 0; j < sec[1].length; j++) {
        T = sec[1][j];
        c.fillStyle = C.mu; c.font = '20px system-ui, sans-serif'; c.textAlign = 'right'; c.fillText(T, 40 + L.labW - 12, yy + L.cw / 2);
        for (i = 0; i < R.length; i++) {
          k = id + '|' + R[i] + '|' + T; x = x0 + i * L.cw;
          v = mode === 'exp' ? sh.exp[k] : sh.imp[k]; done = mode !== 'exp' && sh.done[k];
          if (!v) {
            c.strokeStyle = C.bd; c.lineWidth = 2; rr(c, x + 1, yy + 1, L.cw - L.gap - 2, L.cw - L.gap - 2, 8); c.stroke();
            if (mode === 'exp' && sh.imp[k] && !sh.done[k]) { c.globalAlpha = 0.35; c.fillStyle = col(sh.imp[k]); rr(c, x + 1, yy + 1, L.cw - L.gap - 2, L.cw - L.gap - 2, 8); c.fill(); c.globalAlpha = 1; }
            continue;
          }
          s = L.cw - L.gap;
          if (done) {
            c.fillStyle = C.sf; rr(c, x + 1, yy + 1, s - 2, s - 2, 8); c.fill();
            c.strokeStyle = col(v); c.lineWidth = 4; rr(c, x + 2, yy + 2, s - 4, s - 4, 8); c.stroke();
            c.beginPath(); c.moveTo(x + s * 0.28, yy + s * 0.52); c.lineTo(x + s * 0.44, yy + s * 0.68); c.lineTo(x + s * 0.74, yy + s * 0.32); c.stroke();
          } else {
            c.fillStyle = col(v); rr(c, x + 1, yy + 1, s - 2, s - 2, 8); c.fill();
            c.fillStyle = ink(col(v)); c.font = 'bold ' + (v.length > 2 ? 20 : 24) + 'px system-ui, sans-serif'; c.textAlign = 'center'; c.fillText(v, x + s / 2, yy + s / 2 + 1);
          }
          if (M[k]) {
            var mt = M[k].t + (M[k].n ? '*' : '') + ((M[k].p && M[k].p.length) ? '•' : '');
            if (mt) { c.fillStyle = done ? col(v) : ink(col(v)); c.font = 'bold 15px system-ui, sans-serif'; c.textAlign = 'right'; c.fillText(mt, x + s - 5, yy + 12); }
          }
        }
        yy += L.cw + L.gap;
      }
    });
    return y + L.h;
  }
  function shareImage(all) {
    var sh = SH(), mode = tab === 'exp' ? 'exp' : 'imp', ids = [], i, W = 1080, C, cv, c, y, h, b = sh.bays, t = count(null), used = {}, k, legend = [], name;
    if (!b.length) { toast('Este buque no tiene bahías'); return; }
    if (all) { for (i = 0; i < b.length; i++) ids.push(b[i].id); } else if (bcfg(bay)) ids = [bay]; else { toast('Elige una bahía'); return; }
    C = { bg: cssv('--bg', '#0e1319'), sf: cssv('--sf', '#18212b'), tx: cssv('--tx', '#eef3f8'), mu: cssv('--mu', '#9fb0c0'), ac: cssv('--ac', '#f5b942'), bd: cssv('--bd', '#34465a') };
    h = 150;
    for (i = 0; i < ids.length; i++) h += imgLayout(bcfg(ids[i]), W).h + 10;
    for (k in (mode === 'exp' ? sh.exp : sh.imp)) { used[(mode === 'exp' ? sh.exp : sh.imp)[k]] = (used[(mode === 'exp' ? sh.exp : sh.imp)[k]] || 0) + 1; }
    for (k in used) legend.push(k);
    h += 70 + Math.ceil(legend.length / 4) * 56 + 60;
    cv = document.createElement('canvas'); cv.width = W; cv.height = h; c = cv.getContext('2d');
    c.fillStyle = C.bg; c.fillRect(0, 0, W, h);
    c.textBaseline = 'middle'; c.textAlign = 'left'; c.fillStyle = C.tx; c.font = 'bold 50px system-ui, sans-serif'; c.fillText(sh.name, 40, 52);
    c.fillStyle = C.mu; c.font = '26px system-ui, sans-serif';
    c.fillText((mode === 'exp' ? 'Carga ' + t.l : 'Descarga ' + t.d + '/' + t.p) + ' - ' + (function (d) { return pad(d.getDate()) + '/' + pad(d.getMonth() + 1) + '/' + d.getFullYear(); })(new Date()) + ' ' + hh(Date.now()), 40, 102);
    y = 150;
    for (i = 0; i < ids.length; i++) y = drawBayImg(c, ids[i], y, W, mode, C) + 10;
    c.fillStyle = C.mu; c.font = 'bold 22px system-ui, sans-serif'; c.textAlign = 'left'; c.fillText('CÓDIGOS', 40, y + 20);
    legend.forEach(function (code, ix) {
      var lx = 40 + (ix % 4) * 252, ly = y + 52 + Math.floor(ix / 4) * 56;
      c.fillStyle = col(code); rr(c, lx, ly, 56, 40, 8); c.fill();
      c.fillStyle = ink(col(code)); c.font = 'bold 20px system-ui, sans-serif'; c.textAlign = 'center'; c.fillText(code, lx + 28, ly + 21);
      c.fillStyle = C.tx; c.font = '24px system-ui, sans-serif'; c.textAlign = 'left'; c.fillText(String(used[code]), lx + 66, ly + 21);
    });
    c.fillStyle = C.mu; c.font = '20px system-ui, sans-serif'; c.textAlign = 'center'; c.fillText('Buque Checking', W / 2, h - 28);
    name = 'BuqueChecking_' + (all ? 'Bahias' : 'Bahia' + bay) + '_' + stamp() + '.png';
    try {
      if (window.NativeShare) { window.NativeShare(cv.toDataURL('image/png').split(',')[1], name).catch(function () { toast('No se pudo compartir la imagen'); }); }
      else cv.toBlob(function (bl) { if (bl) dl(bl, name); else toast('No se pudo crear la imagen'); }, 'image/png');
    } catch (e) { toast('No se pudo crear la imagen'); }
  }
  function imgModal() {
    if (!SH().bays.length) { toast('Este buque no tiene bahías'); return; }
    modal('Compartir imagen', '<p>' + (tab === 'exp' ? 'Se muestra lo cargado.' : 'Se muestra el plano con lo descargado.') + ' Se comparte como imagen (por ejemplo por WhatsApp).</p>', [
      { t: 'Cancelar' },
      { t: 'Esta bahía', fn: function () { shareImage(false); } },
      { t: 'Todas', cls: 'pri', fn: function () { shareImage(true); } }
    ]);
  }
  function stamp() { return new Date().toISOString().slice(0, 10); }
  function dl(blob, name) {
    var a = document.createElement('a');
    a.href = URL.createObjectURL(blob); a.download = name;
    document.body.appendChild(a); a.click();
    setTimeout(function () { document.body.removeChild(a); }, 500);
  }
  function backup() {
    var txt = JSON.stringify(S), name = 'BuqueChecking_' + stamp() + '.json';
    if (window.NativeSaveJSON) {
      window.NativeSaveJSON(txt, name).catch(function () { toast('No se pudo guardar el respaldo'); });
    } else dl(new Blob([txt], { type: 'application/json' }), name);
  }
  function restore(file) {
    var fr = new FileReader();
    fr.onload = function () {
      var o;
      try { o = JSON.parse(fr.result); } catch (e) { o = null; }
      if (!valid(o)) { toast('El archivo no es un respaldo válido'); return; }
      sure('Restaurar respaldo', 'Se reemplazarán todos los datos actuales.', 'Restaurar', function () {
        S = norm(o); bay = SH().bays.length ? SH().bays[0].id : null; sel = S.codes[0].c; save(); render(); toast('Respaldo restaurado');
      });
    };
    fr.readAsText(file);
  }
  function pdfT(x) { return x.replace(/<table[^>]*>/g, '<table style="width:100%;border-collapse:collapse;font-size:13px;text-align:center" border="1" cellpadding="4">'); }
  function pdfLog() {
    var st = stats();
    if (!st.n) return '';
    return '<h3>Bitácora</h3><p>Primer movimiento: ' + hh(st.first) + ' - Último: ' + hh(st.last) + (st.n > 1 ? ' - Duración: ' + dur(st.hrs) + ' - Movimientos por hora: ' + st.perH.toFixed(1) : '') + '</p>' + pdfT(hoursTable(st, 0));
  }
  function pdf() {
    if (!window.html2pdf) { toast('PDF disponible solo en la app instalada'); return; }
    var t = count(null), box = $('pdfbox');
    box.innerHTML = '<div style="background:#fff;color:#000;padding:20px;font-family:sans-serif"><h2 style="margin:0">' + esc(SH().name) + '</h2><p>Resumen de operación - ' + stamp() +
      '</p><p><b>Plan:</b> ' + t.p + ' &nbsp; <b>Descargados:</b> ' + t.d + ' &nbsp; <b>Pendientes:</b> ' + (t.p - t.d) + ' &nbsp; <b>Cargados:</b> ' + t.l + ' &nbsp; <b>Movimientos:</b> ' + (t.d + t.l) + '</p>' +
      pdfT(tabla()) + (SH().notes ? '<h3>Notas del turno</h3><p style="white-space:pre-wrap">' + esc(SH().notes) + '</p>' : '') + ((SH().cuts || []).length ? '<h3>Cortes de hora</h3>' + pdfT(cutsTable()) : '') + pdfHat() + pdfInc() + (marksHTML(0) ? '<h3>Marcas y notas</h3>' + pdfT(marksHTML(0)) : '') + '</div>';
    var name = 'BuqueChecking_' + stamp() + '.pdf';
    window.html2pdf().from(box.firstChild).set({ margin: 8, jsPDF: { unit: 'mm', format: 'a4' } }).outputPdf('datauristring').then(function (u) {
      var b64 = u.split(',')[1];
      if (window.NativeShare) return window.NativeShare(b64, name);
      var bin = atob(b64), arr = new Uint8Array(bin.length);
      for (var i = 0; i < bin.length; i++) arr[i] = bin.charCodeAt(i);
      dl(new Blob([arr], { type: 'application/pdf' }), name);
    }).catch(function () { toast('No se pudo crear el PDF'); });
  }
  function act(a) {
    if (a === 'awake') { S.awake = !S.awake; save(); applyAwake(); render(); toast(S.awake ? 'La pantalla se mantendrá encendida' : 'La pantalla vuelve a apagarse sola'); return; }
    if (a === 'img') { imgModal(); return; }
    if (a === 'plano') { plModal(); return; }
    if (a === 'cut') cutNow();
    else if (a === 'tap') hatModal();
    else if (a === 'inc') incModal();
    else if (a === 'uninc') incUndo();
    else if (a === 'theme') { S.theme = S.theme === 'light' ? 'dark' : 'light'; save(); render(); }
    else if (a === 'untap') hatUndo();
    else if (a === 'esp') espAdd();
    else if (a === 'unesp') espUndo();
    else if (a === 'uncut') {
      var cs = SH().cuts || [], u = cs[cs.length - 1];
      if (!u) return;
      sure('Eliminar último corte', 'Se elimina el corte ' + period(u.from, u.to) + ' (' + cutN(u) + ' movimientos).', 'Eliminar', function () { cs.pop(); save(); render(); });
    } else if (a === 'pdf') pdf();
    else if (a === 'bak') backup();
    else if (a === 'res') $('file').click();
    else if (a === 'vib') { S.vib = !S.vib; save(); render(); }
    else if (a === 'vtest') {
      if (!window.NativeHaptics) { toast('La vibración funciona solo en la app instalada'); return; }
      window.NativeHaptics('prueba').then(function (r) { toast(r === 'ok' ? 'Vibración enviada' : r); });
    } else if (a === 'ships') shipsModal();
    else if (a === 'name') renameShip();
    else if (a === 'meta') {
      ask('Meta de carga', 'Cuántos contenedores vas a cargar (déjalo vacío para quitar la meta)', SH().meta ? String(SH().meta) : '', function (v) {
        var n = parseInt(v.replace(/\D/g, ''), 10) || 0;
        SH().meta = Math.min(n, 99999); save(); render();
      });
    }
    else if (a === 'dep') depurar();
    else if (a === 'wipe') {
      sure('Borrar todo', 'Se borrarán todos los buques, bahías, planes y cargas. No se puede deshacer.', 'Borrar', function () {
        S = defaults(); bay = null; sel = S.codes[0].c; save(); render();
      });
    }
  }

  /* ---------- Eventos ---------- */
  function up(el, attr) {
    while (el && el !== document.body) {
      if (el.getAttribute && el.getAttribute(attr) !== null) return el;
      el = el.parentNode;
    }
    return null;
  }
  var lpT = null, lpF = false, lpX = 0, lpY = 0;
  function lpCancel() { clearTimeout(lpT); }
  function hlEnd() { clearTimeout(hlT); hlT = setTimeout(function () { hlK = null; hlOff(); }, 900); }
  document.addEventListener('pointerdown', function (e) {
    lpF = false; clearTimeout(lpT);
    var el = up(e.target, 'data-k');
    if (!el || !$('modal').hidden) return;
    var k = el.getAttribute('data-k');
    clearTimeout(hlT); hlOn(k);
    lpX = e.clientX; lpY = e.clientY;
    lpT = setTimeout(function () { lpF = true; vib('aviso'); cellDetails(k); }, 550);
  });
  document.addEventListener('pointermove', function (e) {
    if (lpT && (Math.abs(e.clientX - lpX) > 12 || Math.abs(e.clientY - lpY) > 12)) clearTimeout(lpT);
  });
  document.addEventListener('pointerup', function () { lpCancel(); if (hlK) hlEnd(); });
  document.addEventListener('pointercancel', function () { lpCancel(); if (hlK) hlEnd(); });
  document.addEventListener('scroll', lpCancel, true);
  document.addEventListener('contextmenu', function (e) {
    var t = e.target;
    if (!t || t.tagName !== 'INPUT') e.preventDefault();
  });
  document.addEventListener('focusout', function (e) { if (e.target && e.target.id === 'notes') { clearTimeout(nT); SH().notes = e.target.value.slice(0, 3000); save(); } });
  document.addEventListener('input', function (e) {
    var m = $('modal'), id = e.target.id;
    if (id === 'notes') { SH().notes = e.target.value.slice(0, 3000); clearTimeout(nT); nT = setTimeout(save, 400); return; }
    if (!m.hidden && id === 'qs' && $('pg')) { $('pg').innerHTML = findList(e.target.value); return; }
    if (m.hidden || !m._v || !m._v.color) return;
    if (id === 'ph' || id === 'ps' || id === 'pl') setColor(hsl2hex(+$('ph').value, +$('ps').value, +$('pl').value), 'sl');
    else if (id === 'px') {
      var v = e.target.value.trim();
      if (v.charAt(0) !== '#') v = '#' + v;
      if (/^#[0-9a-fA-F]{6}$/.test(v)) setColor(v, 'hex');
    }
  });
  /* ---------- Arrastrar códigos para ordenarlos ---------- */
  var dg = null, dgb = null, dgT = null, dgS = null, dgSup = false;
  function applyOrder(vis) {
    var inV = {}, byC = {}, out = [], i, k = 0, n = 0;
    vis.forEach(function (c) { inV[c] = 1; });
    S.codes.forEach(function (c) { byC[c.c] = c; if (inV[c.c]) n++; });
    if (n !== vis.length) return;
    for (i = 0; i < S.codes.length; i++) { out.push(inV[S.codes[i].c] ? byC[vis[k++]] : S.codes[i]); }
    S.codes = out; save(); render();
    if ($('pg') && !$('modal').hidden) $('pg').innerHTML = findList($('qs') ? $('qs').value : '');
  }
  function startDrag(chip, x, y) {
    var r = chip.getBoundingClientRect(), cl = chip.cloneNode(true);
    cl.removeAttribute('data-pick');
    cl.className = 'chip dragc';
    cl.style.left = r.left + 'px'; cl.style.top = r.top + 'px'; cl.style.width = r.width + 'px'; cl.style.height = r.height + 'px';
    document.body.appendChild(cl);
    chip.classList.add('ghost');
    dg = { chip: chip, cl: cl, ox: x - r.left, oy: y - r.top };
    vib('suave');
  }
  function moveDrag(x, y) {
    var pg = $('pg'), pr, chips, i, c, r, cx, cy, d, bd = 1e12, best = null, br = null;
    dg.cl.style.left = (x - dg.ox) + 'px'; dg.cl.style.top = (y - dg.oy) + 'px';
    if (!pg) return;
    pr = pg.getBoundingClientRect();
    if (y < pr.top + 26) pg.scrollTop -= 10; else if (y > pr.bottom - 26) pg.scrollTop += 10;
    chips = pg.querySelectorAll('[data-pick]');
    for (i = 0; i < chips.length; i++) {
      c = chips[i];
      if (c === dg.chip) continue;
      r = c.getBoundingClientRect(); cx = (r.left + r.right) / 2; cy = (r.top + r.bottom) / 2;
      d = (x - cx) * (x - cx) + (y - cy) * (y - cy);
      if (d < bd) { bd = d; best = c; br = r; }
    }
    if (!best) return;
    if (y > br.bottom || (y >= br.top && x > (br.left + br.right) / 2)) pg.insertBefore(dg.chip, best.nextSibling);
    else pg.insertBefore(dg.chip, best);
  }
  function endDrag() {
    var d = dg, pg = $('pg'), chips, order = [], i;
    dg = null;
    if (d.cl.parentNode) d.cl.parentNode.removeChild(d.cl);
    d.chip.classList.remove('ghost');
    dgSup = true; setTimeout(function () { dgSup = false; }, 400);
    if (!pg) return;
    chips = pg.querySelectorAll('[data-pick]');
    for (i = 0; i < chips.length; i++) order.push(chips[i].getAttribute('data-pick'));
    applyOrder(order);
    vib('exito');
  }
  function startBarDrag(chip, x, y) {
    var r = chip.getBoundingClientRect(), cl = chip.cloneNode(true);
    cl.className = 'chip dragc';
    cl.style.left = r.left + 'px'; cl.style.top = r.top + 'px'; cl.style.width = r.width + 'px'; cl.style.height = r.height + 'px';
    document.body.appendChild(cl);
    chip.classList.add('ghost');
    dgb = { chip: chip, cl: cl, ox: x - r.left, oy: y - r.top, x: x, y: y, iv: null };
    dgb.iv = setInterval(function () { if (dgb) moveBarDrag(dgb.x, dgb.y, true); }, 40);
    vib('suave');
  }
  function moveBarDrag(x, y, tick) {
    var pal = $('dock').querySelector('.pal'), pr, chips, i, c, r, ref = null, wrap;
    dgb.x = x; dgb.y = y;
    dgb.cl.style.left = (x - dgb.ox) + 'px'; dgb.cl.style.top = (y - dgb.oy) + 'px';
    if (!pal) return;
    pr = pal.getBoundingClientRect();
    wrap = window.getComputedStyle(pal).flexWrap !== 'nowrap';
    if (wrap) { if (y < pr.top + 40) pal.scrollTop -= 12; else if (y > pr.bottom - 40) pal.scrollTop += 12; }
    else if (x < pr.left + 40) pal.scrollLeft -= 12; else if (x > pr.right - 40) pal.scrollLeft += 12;
    chips = pal.querySelectorAll('[data-code]');
    for (i = 0; i < chips.length; i++) {
      c = chips[i];
      if (c === dgb.chip || !c.getAttribute('data-code')) continue;
      r = c.getBoundingClientRect();
      if (wrap ? (y < r.top || (y <= r.bottom && x < (r.left + r.right) / 2)) : x < (r.left + r.right) / 2) { ref = c; break; }
    }
    if (ref) { if (dgb.chip.nextSibling !== ref) pal.insertBefore(dgb.chip, ref); }
    else if (pal.lastChild !== dgb.chip) pal.appendChild(dgb.chip);
  }
  function endBarDrag() {
    var d = dgb, pal = $('dock').querySelector('.pal'), chips, order = [], i;
    dgb = null;
    clearInterval(d.iv);
    if (d.cl.parentNode) d.cl.parentNode.removeChild(d.cl);
    d.chip.classList.remove('ghost');
    dgSup = true; setTimeout(function () { dgSup = false; }, 400);
    if (!pal) return;
    chips = pal.querySelectorAll('[data-code]');
    for (i = 0; i < chips.length; i++) { if (chips[i].getAttribute('data-code')) order.push(chips[i].getAttribute('data-code')); }
    applyOrder(order);
    vib('exito');
  }
  document.addEventListener('touchstart', function (e) {
    clearTimeout(dgT); dgS = null;
    var m = $('modal'), el, t, pal;
    if (dg || dgb || !e.touches || e.touches.length !== 1) return;
    t = e.touches[0];
    if (m.hidden) {
      el = up(e.target, 'data-code');
      if (!el || !el.getAttribute('data-code') || tab === 'res') return;
      pal = $('dock').querySelector('.pal');
      if (!pal || !pal.contains(el)) return;
      dgS = { x: t.clientX, y: t.clientY, el: el, bar: true };
    } else {
      el = up(e.target, 'data-pick');
      if (!el || !$('pg') || !$('pg').contains(el)) return;
      if ($('qs') && $('qs').value) return;
      dgS = { x: t.clientX, y: t.clientY, el: el, bar: false };
    }
    dgT = setTimeout(function () {
      if (!dgS) return;
      var q = dgS; dgS = null;
      if (q.bar) startBarDrag(q.el, q.x, q.y); else startDrag(q.el, q.x, q.y);
    }, 380);
  }, { passive: true });
  document.addEventListener('touchmove', function (e) {
    var t = e.touches && e.touches[0];
    if (!t) return;
    if (dg) { if (e.cancelable) e.preventDefault(); moveDrag(t.clientX, t.clientY); return; }
    if (dgb) { if (e.cancelable) e.preventDefault(); moveBarDrag(t.clientX, t.clientY); return; }
    if (dgS && (Math.abs(t.clientX - dgS.x) > 10 || Math.abs(t.clientY - dgS.y) > 10)) { clearTimeout(dgT); dgS = null; }
  }, { passive: false });
  function endTouch(e) {
    clearTimeout(dgT); dgS = null;
    if (dg) { if (e.cancelable) e.preventDefault(); endDrag(); }
    else if (dgb) { if (e.cancelable) e.preventDefault(); endBarDrag(); }
  }
  document.addEventListener('touchend', endTouch, { passive: false });
  document.addEventListener('touchcancel', endTouch, { passive: false });
  var STEP = { rows: [1, 16], on: [0, 8], un: [0, 10] };
  document.addEventListener('click', function (e) {
    var el, m = $('modal');
    if (!m.hidden) {
      if ((el = up(e.target, 'data-sw'))) { setColor(el.getAttribute('data-sw'), 'sw'); return; }
      if ((el = up(e.target, 'data-tg')) && m._v) {
        var tc = el.getAttribute('data-tg'), on = m._v.t.indexOf(tc) < 0;
        m._v.t = on ? m._v.t + tc : m._v.t.replace(tc, '');
        el.className = 'tgb' + (on ? ' on' : ''); return;
      }
      if ((el = up(e.target, 'data-step')) && m._v) {
        var p = el.getAttribute('data-step').split(','), L = STEP[p[0]];
        m._v[p[0]] = Math.max(L[0], Math.min(L[1], m._v[p[0]] + parseInt(p[1], 10)));
        $('sv_' + p[0]).textContent = m._v[p[0]]; return;
      }
      if ((el = up(e.target, 'data-stepall')) && m._v) {
        m._v.all = !m._v.all; el.className = 'sw' + (m._v.all ? ' on' : ''); return;
      }
      if ((el = up(e.target, 'data-pl'))) { plPick(el.getAttribute('data-pl')); return; }
      if ((el = up(e.target, 'data-plh'))) { plRevisar(+el.getAttribute('data-plh')); return; }
      if ((el = up(e.target, 'data-ship'))) {
        S.cur = el.getAttribute('data-ship');
        bay = SH().bays.length ? SH().bays[0].id : null;
        save(); closeModal(); render(); return;
      }
      if ((el = up(e.target, 'data-pick'))) {
        if (dgSup) return;
        var pc = el.getAttribute('data-pick');
        closeModal();
        if (editC) codeModal(pc); else { sel = pc; render(); }
        return;
      }
      var phb = up(e.target, 'data-ph');
      if (phb) { pickPhoto(phb.getAttribute('data-ph') === 'cam'); return; }
      if ((el = up(e.target, 'data-ir'))) { if (incAdd(+el.getAttribute('data-ir')) !== false) closeModal(); return; }
      if ((el = up(e.target, 'data-hp'))) { var hp = el.getAttribute('data-hp'); closeModal(); hatAdd(hp); return; }
      if ((el = up(e.target, 'data-hc')) && m._v) {
        var hq2 = el.getAttribute('data-hc'), on3 = m._v.hc.indexOf(hq2) < 0, nv = on3 ? hcStr(m._v.hc + hq2) : m._v.hc.replace(hq2, '');
        if (!nv) { toast('Debe quedar al menos una tapadera'); return; }
        m._v.hc = nv; el.className = 'tgb' + (on3 ? ' on' : ''); return;
      }
      if ((el = up(e.target, 'data-dep'))) {
        var w = el.getAttribute('data-dep');
        sure(w === 'all' ? 'Empezar de cero' : 'Plano nuevo con lo que sigue a bordo',
          w === 'all' ? 'Se borran plano, descargas, cargas, marcas y cortes de este buque. Se conservan sus bahías y celdas.' : 'Lo no descargado y lo cargado pasa a ser el plano nuevo. Se reinician descargas, cargas, marcas anteriores y cortes. Se conservan las bahías.',
          'Aceptar', function () { doDepurar(w); });
        return;
      }
      if ((el = up(e.target, 'data-shipact'))) {
        var sa = el.getAttribute('data-shipact');
        if (sa === 'ren') renameShip(); else if (sa === 'dep') depurar(); else delShip();
        return;
      }
      if ((el = up(e.target, 'data-mb')) && m._b) {
        var b = m._b[+el.getAttribute('data-mb')];
        if (b.fn && b.fn() === false) return;
        closeModal();
      }
      return;
    }
    if (up(e.target, 'data-fab')) { fabOpen = !fabOpen; renderFab(); return; }
    var inFab = up(e.target, 'data-fabm');
    if (fabOpen) { fabOpen = false; renderFab(); }
    if (inFab && (el = up(e.target, 'data-act'))) { act(el.getAttribute('data-act')); return; }
    if ((el = up(e.target, 'data-k'))) { if (lpF) { lpF = false; return; } tapCell(el.getAttribute('data-k')); return; }
    if ((el = up(e.target, 'data-tab'))) {
      var nt = el.getAttribute('data-tab');
      if (nt !== tab) { tabPila.push(tab); if (tabPila.length > 8) tabPila.shift(); }
      irTab(nt); return;
    }
    if ((el = up(e.target, 'data-theme'))) { S.theme = (el.getAttribute('data-theme') === 'light' || el.getAttribute('data-theme') === 'oled') ? el.getAttribute('data-theme') : 'dark'; save(); render(); return; }
    if ((el = up(e.target, 'data-acc'))) { if (ACC[el.getAttribute('data-acc')]) { S.accent = el.getAttribute('data-acc'); save(); render(); } return; }
    if ((el = up(e.target, 'data-fs'))) { if (FS[el.getAttribute('data-fs')]) { S.fs = el.getAttribute('data-fs'); save(); render(); } return; }
    if ((el = up(e.target, 'data-bay'))) {
      bay = el.getAttribute('data-bay'); render();
      var onb = $('bays').querySelector('.bay.on');
      if (onb && onb.scrollIntoView) onb.scrollIntoView({ inline: 'center', block: 'nearest' });
      return;
    }
    if (up(e.target, 'data-addbay')) { addBay(); return; }
    if ((el = up(e.target, 'data-hist'))) { histModal(+el.getAttribute('data-hist')); return; }
    if (up(e.target, 'data-editcells')) { editCells(); return; }
    if ((el = up(e.target, 'data-code'))) {
      var cd = el.getAttribute('data-code');
      if (dgSup) return;
      if (editC) { if (cd) codeModal(cd); return; }
      sel = cd; render(); return;
    }
    if (up(e.target, 'data-addcode')) { codeModal(null); return; }
    if (up(e.target, 'data-find')) { findModal(); return; }
    if (up(e.target, 'data-editc')) { editC = !editC; render(); if (editC) toast('Toca un código para editarlo'); return; }
    if (up(e.target, 'data-delbay')) {
      sure('Eliminar bahía ' + bay, 'Se borra su plan y sus cargas.', 'Eliminar', function () {
        var sh = SH(), k, p = bay + '|';
        for (k in sh.imp) { if (k.indexOf(p) === 0) { delete sh.imp[k]; delete sh.done[k]; } }
        for (k in sh.exp) { if (k.indexOf(p) === 0) delete sh.exp[k]; }
        sh.bays.splice(sh.bays.indexOf(bcfg(bay)), 1);
        bay = sh.bays.length ? sh.bays[0].id : null; save(); render();
      });
      return;
    }
    if ((el = up(e.target, 'data-act'))) { act(el.getAttribute('data-act')); return; }
    if (up(e.target, 'id') && up(e.target, 'id').id === 'ttl') shipsModal();
  });
  $('file').addEventListener('change', function () {
    if (this.files && this.files[0]) restore(this.files[0]);
    this.value = '';
  });

  function goBay(d) {
    var b = SH().bays, i, n, on, g = $('grid');
    for (i = 0; i < b.length; i++) { if (b[i].id === bay) break; }
    n = i + d;
    if (!b.length || i >= b.length || n < 0 || n >= b.length) return;
    bay = b[n].id; vib('suave'); render();
    g.className = d > 0 ? 'slr' : 'sll';
    setTimeout(function () { g.className = ''; }, 240);
    on = $('bays').querySelector('.bay.on');
    if (on && on.scrollIntoView) on.scrollIntoView({ inline: 'center', block: 'nearest' });
  }
  function initSwipe() {
    var g = $('grid'), x0 = null, y0 = 0, t0 = 0;
    g.addEventListener('touchstart', function (e) {
      if (e.touches.length !== 1 || !$('modal').hidden || dg || dgb) { x0 = null; return; }
      x0 = e.touches[0].clientX; y0 = e.touches[0].clientY; t0 = Date.now();
    }, { passive: true });
    g.addEventListener('touchend', function (e) {
      if (x0 === null || !e.changedTouches.length) return;
      var dx = e.changedTouches[0].clientX - x0, dy = e.changedTouches[0].clientY - y0;
      x0 = null;
      if (Math.abs(dx) > 70 && Math.abs(dx) > Math.abs(dy) * 2 && Date.now() - t0 < 700) goBay(dx < 0 ? 1 : -1);
    }, { passive: true });
  }
  function decorateNav() {
    var I = {
      cap: '<path d="M4 4h7v7H4zM13 4h7v7h-7zM4 13h7v7H4zM13 13h7v7h-7z"/>',
      des: '<path d="M12 4v11M7 11l5 5 5-5M5 20h14"/>',
      exp: '<path d="M12 20V9M7 13l5-5 5 5M5 4h14"/>',
      res: '<path d="M5 20V10M12 20V4M19 20v-7"/>'
    }, L = { cap: 'Plano', des: 'Descarga', exp: 'Carga', res: 'Resumen' }, b = document.querySelectorAll('nav button'), i, t;
    for (i = 0; i < b.length; i++) {
      t = b[i].getAttribute('data-tab');
      if (I[t]) b[i].innerHTML = '<svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">' + I[t] + '</svg><span>' + L[t] + '</span>';
    }
  }
  load();
  applyAwake();
  document.addEventListener('visibilitychange', function () { if (!document.hidden && S.awake) applyAwake(); });
  decorateNav();
  buildChrome();
  showSplash();
  initSwipe();
  window.addEventListener('resize', function () { layoutVars(); });
  render();
  window.__atras = atras;
  window.__bc = { addPhoto: addPhoto };
  window.__appListo = true;
})();
