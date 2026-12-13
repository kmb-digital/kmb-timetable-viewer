/* T1/T2 week rotation — which timetable runs in a given week (shared by viewer and import page) */
(function (root) {
  'use strict';
  const P = s => { const [y, m, d] = String(s).split('-').map(Number); return new Date(y, m - 1, d); };
  const mondayOf = d => { const x = new Date(d.getFullYear(), d.getMonth(), d.getDate()); x.setDate(x.getDate() - (x.getDay() + 6) % 7); return x; };
  /* 'T1' | 'T2' | {break: name} | null (before the first T1 week) */
  function weekType(rot, date) {
    if (!rot || !rot.start) return 'T1';
    const breaks = (rot.breaks || []).filter(b => b.from && b.to);
    const mon = mondayOf(date), s0 = mondayOf(P(rot.start));
    const inBreak = m => { const f = new Date(m); f.setDate(f.getDate() + 4); return breaks.find(b => P(b.from) <= m && P(b.to) >= f); };
    const br = inBreak(mon); if (br) return { break: br.name || 'Break' };
    if (mon < s0) return null;
    let n = 0; for (let m = new Date(s0); m < mon; m.setDate(m.getDate() + 7)) if (!inBreak(m)) n++;
    return n % 2 === 0 ? 'T1' : 'T2';
  }
  const api = { weekType, mondayOf };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  root.KMBJ = Object.assign(root.KMBJ || {}, api);
})(typeof self !== 'undefined' ? self : this);
