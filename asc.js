/* aSc Timetables PDF reader — KMB Timetable Viewer
 * Reads the "Teachers" PDF (one page per teacher) and, optionally, the "Classes" PDF
 * (one page per class, used for rooms and class-only activities) exported by aSc,
 * and turns them into the published timetable format used by index.html.
 * Works in the browser (window.ASC, needs pdf.js) and in Node (module.exports).
 */
(function (root) {
  'use strict';
  const TOL = 1.5;
  const U = s => String(s == null ? '' : s).trim().toUpperCase();
  const nospace = s => U(s).replace(/\s+/g, '');
  const sk = s => nospace(s).replace(/[^A-Z0-9]/g, '');
  const DAYRE = [/^(MO|MON|MONDAY|IS|ISN|ISNIN)$/i, /^(TU|TUE|TUESDAY|SE|SEL|SELASA)$/i, /^(WE|WED|WEDNESDAY|RA|RAB|RABU)$/i, /^(TH|THU|THURSDAY|KH|KHA|KHAMIS)$/i, /^(FR|FRI|FRIDAY|JU|JUM|JUMAAT)$/i];
  const TIMERE = /^(\d{1,2})[:.](\d{2})\s*[-–]\s*(\d{1,2})[:.](\d{2})$/;

  /* ---------- 1. raw page: text items + stroked line segments ---------- */
  function mul(m, n) { return [m[0] * n[0] + m[2] * n[1], m[1] * n[0] + m[3] * n[1], m[0] * n[2] + m[2] * n[3], m[1] * n[2] + m[3] * n[3], m[0] * n[4] + m[2] * n[5] + m[4], m[1] * n[4] + m[3] * n[5] + m[5]]; }
  async function rawPage(page, OPS) {
    const vp = page.view, H = vp[3] - vp[1];
    const tc = await page.getTextContent();
    const items = [];
    for (const t of tc.items) {
      const str = (t.str || '').trim(); if (!str) continue;
      const [a, b, c, d, e, f] = t.transform, size = Math.hypot(c, d) || Math.abs(d);
      const base = H - (f - vp[1]);
      items.push({ t: str, x0: e - vp[0], x1: e - vp[0] + (t.width || size * str.length * 0.5), top: base - 0.8 * size, bottom: base + 0.2 * size, size: Math.round(size * 10) / 10 });
    }
    const ol = await page.getOperatorList();
    const segs = []; let ctm = [1, 0, 0, 1, 0, 0]; const stack = []; let pend = [];
    const P = (x, y) => [ctm[0] * x + ctm[2] * y + ctm[4] - vp[0], H - (ctm[1] * x + ctm[3] * y + ctm[5] - vp[1])];
    for (let i = 0; i < ol.fnArray.length; i++) {
      const fn = ol.fnArray[i], a = ol.argsArray[i];
      if (fn === OPS.save) stack.push(ctm.slice());
      else if (fn === OPS.restore) ctm = stack.pop() || [1, 0, 0, 1, 0, 0];
      else if (fn === OPS.transform) ctm = mul(ctm, a);
      else if (fn === OPS.constructPath) {
        const ops = a[0], args = a[1]; let k = 0, cur = null, start = null;
        for (const op of ops) {
          if (op === OPS.moveTo) { cur = start = P(args[k], args[k + 1]); k += 2; }
          else if (op === OPS.lineTo) { const p = P(args[k], args[k + 1]); k += 2; if (cur) pend.push([cur, p]); cur = p; }
          else if (op === OPS.rectangle) { const x = args[k], y = args[k + 1], w = args[k + 2], h = args[k + 3]; k += 4;
            const p1 = P(x, y), p2 = P(x + w, y), p3 = P(x + w, y + h), p4 = P(x, y + h); pend.push([p1, p2], [p2, p3], [p3, p4], [p4, p1]); cur = start = p1; }
          else if (op === OPS.closePath) { if (cur && start) pend.push([cur, start]); cur = start; }
          else if (op === OPS.curveTo) k += 6; else if (op === OPS.curveTo2 || op === OPS.curveTo3) k += 4;
        }
      }
      else if (fn === OPS.stroke || fn === OPS.closeStroke || fn === OPS.fillStroke || fn === OPS.eoFillStroke || fn === OPS.closeFillStroke || fn === OPS.closeEOFillStroke) { segs.push(...pend); pend = []; }
      else if (fn === OPS.fill || fn === OPS.eoFill || fn === OPS.endPath) pend = [];
    }
    const V = [], Hs = [];
    for (const [[x1, y1], [x2, y2]] of segs) {
      if (Math.abs(x1 - x2) < 0.6 && Math.abs(y1 - y2) > 0.6) V.push({ x: (x1 + x2) / 2, a: Math.min(y1, y2), b: Math.max(y1, y2) });
      else if (Math.abs(y1 - y2) < 0.6 && Math.abs(x1 - x2) > 0.6) Hs.push({ y: (y1 + y2) / 2, a: Math.min(x1, x2), b: Math.max(x1, x2) });
    }
    return { W: vp[2] - vp[0], H, items, V: mergeSegs(V, 'x'), Hs: mergeSegs(Hs, 'y') };
  }
  // join collinear touching segments so "is there a line from a to b" checks are simple
  function mergeSegs(list, k) {
    list.sort((p, q) => p[k] - q[k] || p.a - q.a);
    const out = [];
    for (const s of list) {
      const o = out.find(o => Math.abs(o[k] - s[k]) < 0.6 && s.a <= o.b + TOL && s.b >= o.a - TOL);
      if (o) { o.a = Math.min(o.a, s.a); o.b = Math.max(o.b, s.b); } else out.push(Object.assign({}, s));
    }
    return out;
  }
  const cluster = (vals, tol) => { vals = vals.slice().sort((a, b) => a - b); const out = []; for (const v of vals) { if (out.length && v - out[out.length - 1].v <= tol) { const o = out[out.length - 1]; o.n++; o.sum += v; o.v = o.sum / o.n; } else out.push({ v, n: 1, sum: v }); } return out.map(o => o.v); };

  /* ---------- 2. grid → cells ---------- */
  function parseTime(str) {
    const m = String(str).replace(/\s+/g, '').match(TIMERE); if (!m) return null;
    let h1 = +m[1], h2 = +m[3];
    if (h1 < 7) h1 += 12; if (h2 < 7) h2 += 12; if (h2 < h1) h2 += 12;   // aSc prints 12-hour times without AM/PM
    return { s: h1 * 60 + +m[2], e: h2 * 60 + +m[4] };
  }
  function grid(pg) {
    const heads = pg.items.filter(it => parseTime(it.t)).map(it => ({ it, tm: parseTime(it.t), cx: (it.x0 + it.x1) / 2, cy: (it.top + it.bottom) / 2 }));
    if (heads.length < 3) return null;
    // keep the header row (most common y)
    const rowY = cluster(heads.map(h => h.cy), 6).map(y => ({ y, n: heads.filter(h => Math.abs(h.cy - y) < 6).length })).sort((a, b) => b.n - a.n)[0].y;
    const hd = heads.filter(h => Math.abs(h.cy - rowY) < 6).sort((a, b) => a.cx - b.cx);
    const xs = cluster(pg.V.map(v => v.x), 1.2);
    const cols = [];
    for (const h of hd) {
      const L = Math.max(...xs.filter(x => x < h.cx - 2)), R = Math.min(...xs.filter(x => x > h.cx + 2));
      if (!isFinite(L) || !isFinite(R)) continue;
      if (cols.length && Math.abs(cols[cols.length - 1].x1 - L) > TOL) {
        // header gap: label sits across several grid lines — fall back to nearest lines
      }
      cols.push({ x0: L, x1: R, label: h.it.t.replace(/\s+/g, ''), tm: h.tm });
    }
    if (cols.length < 3) return null;
    const X0 = cols[0].x0, X1 = cols[cols.length - 1].x1, width = X1 - X0;
    // day labels
    const days = [];
    for (const it of pg.items) { const di = DAYRE.findIndex(r => r.test(it.t.replace(/[^A-Za-z]/g, ''))); if (di >= 0 && it.x1 <= X0 + 4 && it.top > rowY) days.push({ di, cy: (it.top + it.bottom) / 2 }); }
    // band boundaries = long horizontal lines inside the table
    // (a full-height BREAK column can cut these lines into pieces, so add up the pieces at each height)
    const longY = cluster(pg.Hs.filter(h => h.y > rowY).map(h => h.y), 1.2).filter(y =>
      pg.Hs.filter(h => Math.abs(h.y - y) < 1.5).reduce((t, h) => t + Math.max(0, Math.min(h.b, X1) - Math.max(h.a, X0)), 0) > width * 0.6);
    const bands = [];
    for (const dl of days.sort((a, b) => a.cy - b.cy)) {
      const y0 = Math.max(...longY.filter(y => y < dl.cy)), y1 = Math.min(...longY.filter(y => y > dl.cy));
      if (isFinite(y0) && isFinite(y1) && !bands.some(b => b.di === dl.di)) bands.push({ di: dl.di, y0, y1 });
    }
    return { cols, bands, X0, X1 };
  }
  function cellsOf(pg, G) {
    const hasV = (x, ya, yb) => pg.V.some(l => Math.abs(l.x - x) < TOL && l.a <= ya + TOL && l.b >= yb - TOL);
    const hasH = (y, xa, xb) => pg.Hs.some(l => Math.abs(l.y - y) < TOL && l.a <= xa + TOL && l.b >= xb - TOL);
    const C = G.cols.length, out = [];
    for (const bd of G.bands) {
      const inner = cluster(pg.Hs.filter(l => l.y > bd.y0 + 2 && l.y < bd.y1 - 2 && l.a < G.X1 && l.b > G.X0).map(l => l.y), 1.2);
      const strips = [bd.y0, ...inner, bd.y1], S = strips.length - 1;
      const par = {}; const id = (c, s) => c * 100 + s;
      const find = a => { while (par[a] !== a) { par[a] = par[par[a]]; a = par[a]; } return a; };
      for (let c = 0; c < C; c++) for (let s = 0; s < S; s++) par[id(c, s)] = id(c, s);
      for (let c = 0; c < C; c++) for (let s = 0; s < S; s++) {
        const ya = strips[s], yb = strips[s + 1];
        if (c < C - 1 && !hasV(G.cols[c].x1, ya, yb)) par[find(id(c, s))] = find(id(c + 1, s));
        if (s < S - 1 && !hasH(strips[s + 1], G.cols[c].x0, G.cols[c].x1)) par[find(id(c, s))] = find(id(c, s + 1));
      }
      const comps = {};
      for (const k in par) (comps[find(+k)] = comps[find(+k)] || []).push(+k);
      for (const pieces of Object.values(comps)) {
        const cs = [...new Set(pieces.map(p => Math.floor(p / 100)))].sort((a, b) => a - b);
        const ss = [...new Set(pieces.map(p => p % 100))].sort((a, b) => a - b);
        const box = [G.cols[cs[0]].x0, strips[ss[0]], G.cols[cs[cs.length - 1]].x1, strips[ss[ss.length - 1] + 1]];
        const ws = pg.items.filter(w => { const cx = (w.x0 + w.x1) / 2, cy = (w.top + w.bottom) / 2; return cx >= box[0] && cx <= box[2] && cy >= box[1] && cy <= box[3]; });
        if (!ws.length) continue;
        out.push({ d: bd.di, cols: cs, part: ss[0] / S, frac: (ss[ss.length - 1] + 1 - ss[0]) / S, box, words: ws.sort((a, b) => a.top - b.top || a.x0 - b.x0) });
      }
    }
    return out;
  }
  function pageTitle(pg) {
    const big = pg.items.filter(it => it.size > 25 && it.top < pg.H * 0.15);
    return big.sort((a, b) => a.x0 - b.x0).map(it => it.t).join(' ').replace(/\s+/g, ' ').trim();
  }
  function subtitle(pg) {
    const mid = pg.items.filter(it => it.size > 12 && it.size <= 25 && it.top < pg.H * 0.08);
    return mid.sort((a, b) => a.x0 - b.x0).map(it => it.t).join(' ').trim();
  }

  /* ---------- 3. text in a cell ---------- */
  function lines(ws) {
    const out = [];
    for (const w of ws.slice().sort((a, b) => a.top - b.top || a.x0 - b.x0)) {
      const L = out.find(l => Math.abs(l.top - w.top) < 2.5 && l.size === w.size);
      if (L) L.ws.push(w); else out.push({ top: w.top, size: w.size, ws: [w] });
    }
    out.forEach(l => l.ws.sort((a, b) => a.x0 - b.x0));
    return out.sort((a, b) => a.top - b.top);
  }
  function canonSubject(raw) {
    const s = nospace(raw);
    const m = s.match(/^(.*?)(HL|SL)?(REMEDIAL)?$/);
    let base = m[1], lvl = m[2], rem = m[3];
    if (!base && lvl) { base = lvl; lvl = ''; }
    return (base + (lvl ? ' ' + lvl : '') + (rem ? ' REMEDIAL' : '')).trim();
  }
  const splitClasses = s => nospace(s).split('/').map(x => x.trim()).filter(Boolean);

  /* join wrapped lines of class codes: "A25" "B/A2" "5G" → "A25B/A25G"; "S25A/S25B" "S25C" → "S25A/S25B/S25C" */
  function joinCodes(ls) {
    let out = '';
    for (const l of ls) { const t = nospace(l); if (!t) continue;
      out += out && !out.endsWith('/') && /[A-Z]+\d+[A-Z]+$/.test(out) && /^[A-Z]+\d+[A-Z]+/.test(t) ? '/' + t : t; }
    return out;
  }
  /* teacher page cell. aSc layout (small font): first line = subject (left) + room (right);
     a second small line right under the subject continues it (e.g. "REMEDIAL"); big text = class code(s);
     other small lines = notes (e.g. "Seluruh kelas", group name) */
  function teacherCell(c) {
    const sizes = [...new Set(c.words.map(w => w.size))].sort((a, b) => a - b);
    const CODE = /^([A-Z]+\d+[A-Z]+\/?)+$/;
    let small = c.words.filter(w => w.size === sizes[0]);
    let big = c.words.filter(w => w.size !== sizes[0]);
    if (!big.length) { big = small.filter(w => CODE.test(nospace(w.t))); small = small.filter(w => !big.includes(w)); }
    if (!small.length) return { subj: '', classes: splitClasses(joinCodes(lines(big).map(l => l.ws.map(w => w.t).join('')))), room: '' };
    const t0 = Math.min(...small.map(w => w.top));
    const first = small.filter(w => w.top - t0 < 2).sort((a, b) => a.x0 - b.x0);
    const subjW = first[0];
    const next = small.filter(w => w.top - t0 >= 6 && w.top - t0 < 14);
    const cont = next.filter(w => Math.abs(w.x0 - subjW.x0) < 4);
    const roomW = first.slice(1), rcont = roomW.length ? next.filter(w => !cont.includes(w) && w.x0 > subjW.x0 + 4) : [];
    const subj = canonSubject(subjW.t + cont.map(w => w.t).join(''));
    const room = roomW.concat(rcont).map(w => w.t).join(' ').replace(/\s+/g, ' ').trim();
    const notes = small.filter(w => !first.includes(w) && !cont.includes(w) && !rcont.includes(w)).map(w => w.t).join(' ');
    if (!big.length) return { subj: canonSubject(c.words.map(w => w.t).join('')), classes: [], room: '', raw: c.words.map(w => w.t).join(' ') };
    const txt = joinCodes(lines(big).map(l => l.ws.map(w => w.t).join('')));
    const looksClass = /^[A-Z0-9]+(\/[A-Z0-9]+)*\/?$/.test(txt);
    return looksClass ? { subj, room, notes, classes: splitClasses(txt) } : { subj, room, notes, classes: [], extra: txt };
  }
  /* class page cell: biggest font = subject; small top-right = label; the rest = room + teacher short names */
  function classCell(c) {
    const mx = Math.max(...c.words.map(w => w.size));
    const big = c.words.filter(w => w.size >= mx - 0.5);
    const small = c.words.filter(w => w.size < mx - 0.5);
    const bigTop = Math.min(...big.map(w => w.top)), mid = (c.box[1] + c.box[3]) / 2;
    const label = small.filter(w => w.top <= bigTop + 2 && w.top < mid);   // small text on the first line = aSc label
    const rest = small.filter(w => !label.includes(w));
    const tk = ws => { const o = []; for (const l of lines(ws)) for (const w of l.ws) for (const p of w.t.split(/\s+/)) if (p) o.push(p); return o; };
    const toks = tk(rest), lab = tk(label).join(' ');
    return { subj: canonSubject(lines(big).map(l => l.ws.map(w => w.t).join('')).join('')), toks, lab };
  }
  // remove teacher names (space-insensitive, token sequences) from a token list; what is left is the room
  function stripNames(toks, names) {
    const keys = [...new Set(names.map(nospace).filter(Boolean))].sort((a, b) => b.length - a.length);
    const out = []; let i = 0;
    outer: while (i < toks.length) {
      if (/^[\/,;]+$/.test(toks[i])) { i++; continue; }
      for (let j = Math.min(toks.length, i + 6); j > i; j--) {
        const s = nospace(toks.slice(i, j).join(''));
        if (keys.includes(s.replace(/^\/|\/$/g, ''))) { i = j; continue outer; }
      }
      out.push(toks[i]); i++;
    }
    return out.join(' ').replace(/\s*\/\s*/g, '/').replace(/^\/|\/$/g, '').trim();
  }

  /* ---------- 4. whole document ---------- */
  async function readDoc(doc, OPS, onPage) {
    const pages = [];
    for (let i = 1; i <= doc.numPages; i++) {
      const pg = await rawPage(await doc.getPage(i), OPS);
      const G = grid(pg);
      pages.push({ n: i, title: pageTitle(pg), sub: subtitle(pg), G, cells: G ? cellsOf(pg, G) : [] });
      onPage && onPage(i, doc.numPages);
    }
    return pages;
  }
  const stripPrefix = (t, re) => t.replace(re, '').trim();

  /* teachers + (optional) classes pages → one timetable */
  function build(tPages, cPages, opt) {
    opt = opt || {};
    const warn = [], first = tPages.find(p => p.G) || (cPages || []).find(p => p.G);
    if (!first) throw new Error('No timetable grid was found in this PDF. Export it from aSc as "Teachers" (one teacher per page).');
    const cols = first.G.cols.map(c => ({ label: c.label, s: c.tm.s, e: c.tm.e }));
    // pages can print a different set of columns (e.g. class pages show the break as "9:40-10:10"):
    // match each page column to the main grid by its clock time
    const remap = G => G.cols.map(c => { let k = cols.findIndex(g => g.s === c.tm.s);
      if (k < 0) k = cols.findIndex(g => Math.min(g.e, c.tm.e) - Math.max(g.s, c.tm.s) >= (c.tm.e - c.tm.s) / 2); return k; });
    const mapCols = (m, cs) => [...new Set(cs.map(i => m[i]).filter(i => i >= 0))];
    const ev = [];
    const teacherNames = [];
    for (const p of tPages) {
      if (!p.G) { if (p.title) warn.push(`Page ${p.n} (${p.title}): no timetable grid found — skipped`); continue; }
      const name = stripPrefix(p.title, /^(guru|teacher|pensyarah|lecturer)\s+/i) || ('Page ' + p.n);
      teacherNames.push(name);
      const m = remap(p.G);
      for (const c0 of p.cells) {
        const c = Object.assign({}, c0, { cols: mapCols(m, c0.cols) }); if (!c.cols.length) continue;
        const x = teacherCell(c);
        if (!x.classes.length && x.extra) warn.push(`${name}: ${['Mon', 'Tue', 'Wed', 'Thu', 'Fri'][c.d]} ${cols[c.cols[0]].label} — could not read "${x.extra}"`);
        ev.push({ teacher: name, d: c.d, cols: c.cols, part: c.part, frac: c.frac, subj: x.subj, classes: x.classes, room: x.room || '' });
      }
    }
    // class pages: rooms + lessons with no teacher page
    const cev = [];
    for (const p of cPages || []) {
      if (!p.G) continue;
      const cls = nospace(stripPrefix(p.title, /^(kelas|class)\s+/i));
      const m = remap(p.G);
      for (const c of p.cells) { const cc = mapCols(m, c.cols); if (!cc.length) continue; const x = classCell(c); cev.push({ cls, d: c.d, cols: cc, subj: x.subj, toks: x.toks, lab: x.lab, used: false }); }
    }
    const allClassCodes = new Set(ev.flatMap(e => e.classes));
    cev.forEach(c => allClassCodes.add(c.cls));
    const overlap = (a, b) => a.some(x => b.includes(x));
    // overlapping text can garble a subject on one page ("DSSLREMEDIALDGS/SELURUH"); if a co-teacher's page shows the same
    // lesson (same day, time and classes) with a subject seen elsewhere, use that one
    const seen = {}; ev.forEach(e => seen[sk(e.subj)] = (seen[sk(e.subj)] || 0) + 1);
    for (const e of ev) {
      if (seen[sk(e.subj)] > 1 && !/SELURUH/.test(e.subj)) continue;
      const cl = e.classes.slice().sort().join('/');
      const o = ev.find(x => x !== e && x.d === e.d && x.cols.join() === e.cols.join() && x.classes.slice().sort().join('/') === cl && seen[sk(x.subj)] > 1 && !/SELURUH/.test(x.subj));
      if (o) e.subj = o.subj; else e.subj = e.subj.replace(/\/?SELURUH.*$/, '');
    }
    // group teacher events into lessons: same day, columns, subject, classes
    const key = e => [e.d, e.cols.join(','), nospace(e.subj), e.classes.slice().sort().join('/')].join('|');
    const G = {};
    for (const e of ev) { const k = key(e); (G[k] = G[k] || Object.assign({}, e, { teachers: [] })).teachers.includes(e.teacher) || G[k].teachers.push(e.teacher); }
    const rows = Object.values(G);
    // match each lesson to its cells on the class pages
    for (const r of rows) {
      r.cc = [];
      if (!cPages || !cPages.length || !r.classes.length) continue;
      const cand = cev.filter(c => r.classes.includes(c.cls) && c.d === r.d && overlap(c.cols, r.cols));
      const same = cand.filter(c => sk(c.subj) === sk(r.subj));
      r.cc = same.length ? same : cand.length === 1 ? cand : [];
      r.cc.forEach(c => c.used = true);
    }
    // learn the short name each teacher has on the class pages (e.g. page "SURYANI SULONG" → "YANIE"):
    // the word(s) found in most of that teacher's class cells and in few other teachers' cells
    const short = {};
    const common = (a, b) => { a = a.replace(/[^A-Z]/g, ''); b = b.replace(/[^A-Z]/g, ''); let best = 0;   // longest shared run of letters, as a share of the shorter name
      for (let i = 0; i < a.length; i++) for (let j = 0; j < b.length; j++) { let k = 0; while (a[i + k] && a[i + k] === b[j + k]) k++; if (k > best) best = k; }
      return best >= 4 ? best / Math.min(a.length, b.length) : 0; };
    if (cev.length) {
      const grams = toks => { const s = new Set(); if (toks.length > 25) return s;
        for (let i = 0; i < toks.length; i++) for (let j = i + 1; j <= Math.min(toks.length, i + 3); j++) { const g = toks.slice(i, j); if (g.some(t => /^[\/,;]+$/.test(t))) break; s.add(nospace(g.join(''))); } return s; };
      const byT = {}, df = {};
      for (const r of rows) for (const t of r.teachers) for (const c of r.cc) { const g = grams(c.toks); if (g.size) (byT[t] = byT[t] || []).push(g); }
      for (const list of Object.values(byT)) { const seen = new Set(); list.forEach(s => s.forEach(g => seen.add(g))); seen.forEach(g => df[g] = (df[g] || 0) + 1); }
      const nT = Object.keys(byT).length, cands = [];
      for (const [t, list] of Object.entries(byT)) {
        const cnt = {}; list.forEach(s => s.forEach(g => cnt[g] = (cnt[g] || 0) + 1));
        for (const [g, n] of Object.entries(cnt)) {
          const cov = n / list.length; if (cov < 0.5 || g.length < 2 || /^\d+$/.test(g)) continue;
          cands.push({ t, g, sc: cov * Math.log(1 + nT / df[g]) + g.length * 0.01 + 2 * common(g, nospace(t)) });
        }
      }
      cands.sort((a, b) => b.sc - a.sc);
      const taken = new Set();
      for (const c of cands) if (!short[c.t] && !taken.has(c.g)) { short[c.t] = c.g; taken.add(c.g); }
    }
    const subjNames = [...new Set(ev.map(e => e.subj).concat(cev.map(c => c.subj)))];
    const shortNames = Object.values(short);
    const TITLES = /^(DR.?|UST|USTAZ|USTAZAH|TS|PN|EN|CIKGU|PUAN|ENCIK)$/i;
    const roomOf = toks => stripNames(toks, shortNames.concat(teacherNames)).split(' ').filter(w => !TITLES.test(w)).join(' ');
    // rooms printed in the label line instead of the bottom line: accept the label if it is a known room
    const roomSet = new Set(cev.map(c => nospace(roomOf(c.toks))).filter(Boolean));
    const roomOfCell = c => roomOf(c.toks) || (c.lab && roomSet.has(nospace(c.lab)) ? c.lab : '');
    for (const r of rows) { if (r.room) continue; const rooms = new Set(); for (const c of r.cc) { const rm = roomOfCell(c); if (rm) rooms.add(rm); } r.room = [...rooms].join('/'); }
    // class-page lessons not on any teacher page (activities, untimetabled teachers)
    const extra = {};
    for (const c of cev) {
      if (c.used) continue;
      if (rows.some(r => r.classes.includes(c.cls) && r.d === c.d && overlap(r.cols, c.cols) && sk(r.subj) === sk(c.subj))) continue;
      const k = [c.d, c.cols.join(','), nospace(c.subj)].join('|');
      const x = extra[k] = extra[k] || { d: c.d, cols: c.cols, subj: c.subj, classes: [], teachers: [], room: roomOfCell(c) };
      x.classes.push(c.cls);
    }
    const all = rows.concat(Object.values(extra)).map(r => ({ d: r.d, cols: r.cols, subj: r.subj, classes: r.classes, teachers: r.teachers.slice().sort(), room: r.room || '' }));
    const title = (tPages.find(p => p.sub) || {}).sub || '';
    return { title, cols, rows: all, names: teacherNames, shorts: Object.values(short), warnings: warn,
      stats: { pages: tPages.length, teachers: teacherNames.length, rows: all.length, rooms: new Set(all.map(r => r.room).filter(Boolean)).size, noRoom: rows.filter(r => r.classes.length && !r.room).length, extra: Object.keys(extra).length } };
  }

  /* extracted rows + settings → published timetable (same format the viewer reads) */
  /* room text → clean room name: drop notes ("Seluruh kelas/") and teacher names read as rooms, then apply the admin's renames */
  function roomCleaner(ex, map) {
    map = map || {};
    const names = new Set(), words = new Set();
    for (const n of ex.names || []) { names.add(sk(n)); for (const w of U(n).split(/[\s.()]+/)) if (w.length >= 4) words.add(w); }
    for (const n of ex.shorts || []) names.add(sk(n));
    // a room has a number or a room word (LAB, LT1, HALL…); names written after it (e.g. "PHYLAB1 ZINIE") are dropped,
    // and a part with no room word at all (a list of teacher names) is not a room — unless the admin renamed it
    const ROOMW = /\d|LAB|^LT|HALL|DEWAN|BILIK|ROOM|MAKMAL|LIBRARY|PERPUS|STUDIO|GYM|SURAU|AUDITORIUM|KELAS/;
    const roomPart = p => { if (Object.prototype.hasOwnProperty.call(map, p)) return p; const w = p.split(/\s+/); let last = -1; w.forEach((x, i) => { if (ROOMW.test(x)) last = i; }); return last < 0 ? '' : w.slice(0, last + 1).join(' '); };
    const clean = r => String(r || '').split('/').map(p => p.trim()).filter(p => p && !/[a-z]/.test(p) && !names.has(sk(p)) && !words.has(U(p))).map(roomPart).filter(Boolean);
    return r => [...new Set(clean(r).map(p => Object.prototype.hasOwnProperty.call(map, p) ? map[p] : p).filter(Boolean))].join('/');
  }
  function roomList(ex, map) {   // [{raw, n}] after the automatic clean, before renames
    const c = roomCleaner(ex, {}), n = {};
    for (const r of ex.rows) for (const p of c(r.room).split('/').filter(Boolean)) n[p] = (n[p] || 0) + 1;
    return n;
  }
  function assemble(ex, opt) {
    opt = opt || {};
    const roomOf = roomCleaner(ex, opt.roomMap);
    const cols = ex.cols, overlap = (a, b) => a.some(x => b.includes(x));
    const groups = (opt.groups || []).map(g => Object.assign({}, g, { pre: String(g.match || '').toUpperCase().split(/[\s,;]+/).filter(Boolean) }));
    const groupOf = code => groups.find(g => g.pre.some(p => code.startsWith(p)));
    const timeOf = (g, ci) => { const o = g && g.times && g.times[ci]; const t = o && parseTime(String(o).replace(/BREAK|REHAT/i, '').trim()); return t || cols[ci]; };
    const slot = {};
    for (const r0 of ex.rows) {
      const g = r0.classes.length ? groupOf(r0.classes[0]) : null;
      const s = timeOf(g, r0.cols[0]).s, e = timeOf(g, r0.cols[r0.cols.length - 1]).e;
      const k = r0.d + '|' + s + '|' + e;
      (slot[k] = slot[k] || []).push(Object.assign({}, r0, { s, e, g }));
    }
    const lessons = [];
    for (const list of Object.values(slot)) {
      const used = new Set();
      for (let i = 0; i < list.length; i++) {
        if (used.has(i)) continue; used.add(i);
        const grp = [list[i]];
        for (let j = i + 1; j < list.length; j++) if (!used.has(j) && grp.some(x => x.classes.length && overlap(x.classes, list[j].classes))) { used.add(j); grp.push(list[j]); }
        const L = grp[0];
        lessons.push({ d: L.d, s: L.s, e: L.e, codes: L.cols.map(String), rows: grp.map(r => ({ classes: r.classes, subj: r.subj, teachers: r.teachers, room: roomOf(r.room), prog: r.g ? r.g.prog : '', yr: r.g ? r.g.yr : '' })) });
      }
    }
    lessons.sort((a, b) => a.d - b.d || a.s - b.s);
    const bells = {};
    for (const g of groups) {
      const day = cols.map((c, i) => { const raw = (g.times && g.times[i]) || ''; const t = timeOf(g, i); return { s: t.s, e: t.e, type: /BREAK|REHAT/i.test(raw) ? 'REHAT' : 'KELAS', code: c.label }; });
      bells[(g.prog || '') + '|' + (g.yr || '')] = [0, 1, 2, 3, 4].map(() => day);
    }
    const classes = {};
    for (const c of [...new Set(ex.rows.flatMap(r => r.classes))].sort()) { const g = groupOf(c); classes[c] = { prog: g ? g.prog : '', yr: g ? g.yr : '' }; }
    const full = opt.fullNames || {}, teachers = {};
    for (const n of [...new Set(ex.names.concat(ex.rows.flatMap(r => r.teachers)))].sort()) teachers[n] = (full[n] || '').trim() || n;
    const dm = opt.dept || {}, dept = {};
    for (const n of Object.keys(teachers)) if (dm[n]) dept[n] = dm[n];
    return { source: ex.title, lessons, fixed: [], bells, teachers, dept, classes };
  }

  /* default year groups for KMB (editable on the import page) */
  function defaultGroups(cols) {
    const T = cols.map(c => c.label);
    const y1 = T.slice(), y2 = T.slice();
    const i = cols.findIndex(c => c.s === 9 * 60 + 40);   // old layout: a 9:40 column (Y2 break)
    if (i >= 0) { y2[i] = T[i] + ' BREAK'; y1[i] = '9:40-10:30'; if (cols[i + 1]) y1[i + 1] = '10:30-11:00 BREAK'; }
    else { const j = cols.findIndex(c => c.s === 10 * 60 + 10);   // new layout: BREAK column, period 3 printed as 10:10-11:00
      if (j >= 0) y1[j] = '9:40-10:30'; }
    return [{ prog: 'IB', yr: 'Y1', match: 'S26 A26', times: y1 }, { prog: 'IB', yr: 'Y2', match: 'S25 A25', times: y2 }];
  }

  /* "DR.MELOR" → "Dr Melor", "TS DR FAZILA" → "Ts Dr Fazila", "FARA AI'NI" → "Fara Ai'ni", "YANIE (KJ)" → "Yanie (KJ)" */
  const TITLE = { DR: 'Dr', TS: 'Ts', IR: 'Ir', PROF: 'Prof', UST: 'Ust.', USTAZ: 'Ustaz', USTAZAH: 'Ustazah', PN: 'Pn.', EN: 'En.', CIK: 'Cik', HJ: 'Hj.', HAJI: 'Haji', HJH: 'Hjh.', HAJAH: 'Hajah' };
  const LOWER = { BIN: 'bin', BINTI: 'binti', BT: 'bt.', 'B.': 'b.', 'BTE': 'bte' };
  function tidyName(n) {
    return String(n || '').toUpperCase().replace(/\./g, '. ').replace(/\s+/g, ' ').trim().split(' ').map(w => {
      const k = w.replace(/\.$/, '');
      if (/^\(.*\)$/.test(w)) return w;                                    // (KJ) stays as it is
      if (TITLE[k]) return TITLE[k];
      if (LOWER[w] || LOWER[k]) return LOWER[w] || LOWER[k];
      return w.toLowerCase().replace(/(^|-)(\p{L})/gu, (m, a, b) => a + b.toUpperCase());
    }).join(' ').replace(/\s+\./g, '.').trim();
  }

  const api = { roomList, tidyName, rawPage, grid, cellsOf, readDoc, build, assemble, parseTime, canonSubject, stripNames, defaultGroups };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  root.ASC = api;
})(typeof self !== 'undefined' ? self : this);
