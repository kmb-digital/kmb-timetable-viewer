/* Class venues map — rendered inside the Timetable Viewer (index.html#venues) */
(function () {
'use strict';
const CSS = `.vbar{background:var(--white,#fff);border:1px solid var(--line);border-radius:16px;box-shadow:var(--shadow);padding:12px;display:flex;gap:10px;flex-wrap:wrap;align-items:center}
.vbar .search{flex:1 1 260px}
.vbar .search input{width:100%;height:44px;font-size:15px}
.chips{display:flex;gap:6px;flex-wrap:wrap}
.chip{appearance:none;font:inherit;font-size:13px;font-weight:700;border:1px solid var(--line2);background:#fff;border-radius:999px;padding:7px 12px 7px 9px;display:inline-flex;align-items:center;gap:7px;cursor:pointer;color:var(--ink2)}
.chip i{width:12px;height:12px;border-radius:4px;display:inline-block}
.chip[aria-pressed="true"]{border-color:var(--navy);box-shadow:0 0 0 2px rgba(15,34,71,.12);color:var(--ink)}
.bld{margin-top:18px;background:var(--white,#fff);border:1px solid var(--line);border-radius:18px;box-shadow:var(--shadow);padding:16px 18px 18px}
.bld h2{margin:0 0 12px;font-size:16px;font-weight:800;display:flex;align-items:center;gap:10px}
.bld h2 .tag{font-size:11px;font-weight:800;letter-spacing:.06em;text-transform:uppercase;background:var(--sand,#F4EFE6);color:#7A5A2B;border-radius:6px;padding:3px 8px}
.bld h2 small{margin-left:auto;font-size:12.5px;font-weight:600;color:var(--muted)}
.pscroll{overflow-x:auto;-webkit-overflow-scrolling:touch;padding-bottom:4px;scrollbar-width:thin}
.plan{display:grid;gap:6px}
.bld{min-width:0;max-width:100%}
.bld.ovf h2 small::after{content:' · swipe sideways ↔';color:var(--crimson,#B3222B)}
.fl{font-size:11px;font-weight:800;letter-spacing:.05em;text-transform:uppercase;color:var(--muted);display:flex;align-items:center;justify-content:flex-end;padding-right:4px;text-align:right;line-height:1.2}
.rm{position:relative;border-radius:10px;padding:8px 9px 7px;min-height:66px;display:flex;flex-direction:column;justify-content:space-between;border:1px solid transparent;text-decoration:none;color:inherit;transition:transform .12s,box-shadow .12s,opacity .15s}
.rm .lr{font-size:11px;font-weight:800;letter-spacing:.03em;opacity:.75}
.rm .cl{font-size:17px;font-weight:800;letter-spacing:-.01em;line-height:1.1}
.rm .sp{font-size:12.5px;font-weight:700;line-height:1.2}
.rm .n{font-size:11px;font-weight:700;opacity:.8}
a.rm:hover{transform:translateY(-2px);box-shadow:0 6px 16px -6px rgba(15,34,71,.35)}
.t-s25{background:#E6ECF8;border-color:#C4D1EC;color:#1B3A78}
.t-a25{background:#DFF3EE;border-color:#B5E0D4;color:#0E5E4C}
.t-s26{background:#FBE7E8;border-color:#F1C2C5;color:#8E1D27}
.t-a26{background:#FCEFD9;border-color:#F2D3A0;color:#7A4A09}
.t-sp{background:#EFEAE0;border-color:#DED5C4;color:#5B4A2E}
.t-big{background:#E9EDF4;border-color:#D3DAE6;color:#3A4A66;justify-content:center;align-items:center;text-align:center}
.t-big .sp{font-size:14px}
.t-empty{background:#fff;border:1.5px dashed #CBD3E1;color:#7C879B}
.t-x{background:repeating-linear-gradient(135deg,#FFF5F5 0 7px,#FDE7E7 7px 14px);border-color:#F2C4C4;color:#A12B2B}
.t-wc{background:#EAF3FB;border-color:#D2E4F4;color:#4D6E91;min-height:0;justify-content:center;align-items:center}
.t-wc .sp{font-size:11px}
.t-stair{background:repeating-linear-gradient(0deg,#E3E7EE 0 6px,#D7DCE5 6px 8px);border-radius:8px}
.t-hall{background:#EEF1F6;border-radius:8px}
.rm.hit{outline:3px solid var(--crimson,#B3222B);outline-offset:2px;z-index:2}
.plan.dim .rm:not(.hit):not(.t-stair):not(.t-hall){opacity:.28}
.plan.fdim .rm.off{opacity:.25}
.west{grid-template-columns:72px repeat(6,minmax(64px,1fr)) 54px 22px 54px repeat(6,minmax(64px,1fr))}
.east{grid-template-columns:72px repeat(6,minmax(80px,1fr)) 64px}
.cabin{grid-template-columns:repeat(4,minmax(120px,1fr))}
.cabin .rm{min-height:54px}
.plan>[style*="--g"]{grid-area:var(--g)}
.vnote{margin-top:14px;font-size:12.5px;color:var(--muted)}
@media (max-width:760px){
    .plan{grid-template-columns:repeat(3,1fr)!important}
  .plan>*{grid-area:auto!important}
  .fl{grid-column:1/-1!important;justify-content:flex-start;padding:8px 0 0;font-size:11.5px}
  .t-stair,.t-hall,.t-wc{display:none!important}
  .rm{min-height:60px}
  .bld{padding:14px 12px}
}
`;
window.KMBVenues = { render(root, opts) {
  opts = opts || {};
  if (!document.getElementById('venues-css')) { const st = document.createElement('style'); st.id = 'venues-css'; st.textContent = CSS; document.head.appendChild(st); }
  root.innerHTML = `<div class="vbar">
    <label class="search"><svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><circle cx="11" cy="11" r="7"/><path d="M20 20l-3.5-3.5"/></svg><input type="search" data-q placeholder="Find a class or room — e.g. S25F, LR34, library" aria-label="Find a class or room"></label>
    <div class="chips" data-chips></div></div>
    <div data-plans></div>
    <p class="vnote">Tap a class to open its timetable. Number = students in the class. Source: <i>Pelan Kedudukan Kelas Jun 2026 – Julai 2027</i>.</p>`;
  const q = s => root.querySelector(s), qa = s => [...root.querySelectorAll(s)];
/* rooms: [lr, kind, label, students, grid-area]   kind: class | sp (special room) | big | empty | x | wc | stair | hall */
const W = [
  ['2nd floor', 'fl', '', '', '1/1'],
  ['LR32', 'sp', 'Maths lab', '', '1/2'], ['LR31', 'class', 'S26A', '', '1/3'], ['LR30', 'class', 'S26B', '', '1/4'], ['LR29', 'class', 'S26C', '', '1/5'],
  ['LR28', 'class', 'S26D', '', '1/6'], ['LR27', 'class', 'A26B', '', '1/7'], ['', 'wc', 'Toilet (M)', '', '1/8'], ['', 'stair', '', '', '1/9/4/10'], ['', 'wc', 'Toilet (F)', '', '1/10'],
  ['LR26', 'class', 'A26C', '', '1/11'], ['LR25', 'class', 'A26D', '', '1/12'], ['LR24', 'class', 'A26E', '', '1/13'], ['', 'big', 'Lab (office)', '', '1/14/2/17'],
  ['1st floor', 'fl', '', '', '2/1'],
  ['', 'big', 'Library (LRC)', '', '2/2/4/6'], ['', 'big', "Teachers' lounge", '', '2/6/3/8'], ['', 'wc', 'Toilet (M)', '', '2/8'], ['', 'wc', 'Toilet (F)', '', '2/10'],
  ['LR23', 'sp', 'Socratic lab', '', '2/11'], ['LR22', 'x', 'Not in use', '', '2/12'], ['LR21', 'class', 'A26F', '', '2/13'], ['LR20', 'x', 'Not in use', '', '2/14'], ['LR19', 'class', 'S26E', '', '2/15'], ['', 'sp', 'Staff room', '', '2/16'],
  ['Ground', 'fl', '', '', '3/1'],
  ['', 'big', 'Ixora room', '', '3/6/4/8'], ['', 'wc', 'Toilet (M)', '', '3/8'], ['', 'wc', 'Toilet (F)', '', '3/10'], ['', 'big', 'LT1 & LT2', '', '3/11/4/16'], ['', 'sp', 'Utility room', '', '3/16']
];
const E = [
  ['2nd floor', 'fl', '', '', '1/1'],
  ['LR13', 'empty', '', '', '1/2'], ['LR14', 'empty', '', '', '1/3'], ['LR15', 'empty', '', '', '1/4'], ['LR16', 'empty', '', '', '1/5'], ['LR17', 'empty', '', '', '1/6'], ['LR18', 'empty', '', '', '1/7'], ['', 'wc', 'Toilet', '', '1/8'],
  ['1st floor', 'fl', '', '', '2/1'],
  ['LR7', 'class', 'S25A', 15, '2/2'], ['LR8', 'class', 'S25B', 10, '2/3'], ['LR9', 'class', 'S25C', 12, '2/4'], ['LR10', 'class', 'S25D', 9, '2/5'], ['LR11', 'class', 'S25E', 9, '2/6'], ['LR12', 'class', 'A25F', 13, '2/7'], ['', 'wc', 'Toilet', '', '2/8'],
  ['Ground', 'fl', '', '', '3/1'],
  ['LR1', 'class', 'A25B', 7, '3/2'], ['LR2', 'class', 'A25C', 14, '3/3'], ['LR3', 'class', 'A25D', 11, '3/4'], ['LR4', 'class', 'A25E', 11, '3/5'], ['LR5', 'empty', '', '', '3/6'], ['LR6', 'class', 'A25H', 13, '3/7'], ['', 'wc', 'Toilet', '', '3/8']
];
const C = [
  ['LR35', 'empty', '', '', '1/1'], ['LR36', 'sp', 'SCR', '', '1/2'], ['LR37', 'empty', '', '', '1/3'], ['LR38', 'class', 'A25G', 14, '1/4'],
  ['LR34', 'class', 'S25F', 13, '2/1'], ['', 'hall', '', '', '2/2/4/4'], ['LR39', 'class', 'S25J', 10, '2/4'],
  ['LR33', 'class', 'S25G', 11, '3/1'], ['LR40', 'class', 'S25H', 9, '3/4']
];
const GROUPS = [['s25', 'S25 · Sains', '#C4D1EC'], ['a25', 'A25 · Sains Ikhtisas', '#B5E0D4'], ['s26', 'S26 · Sains', '#F1C2C5'], ['a26', 'A26 · Sains Ikhtisas', '#F2D3A0'], ['sp', 'Labs & rooms', '#DED5C4'], ['empty', 'Free rooms', '#fff']];
const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

const grp = (k, lab) => k === 'class' ? lab.slice(0, 3).toLowerCase() : k === 'big' ? 'sp' : k === 'x' ? 'empty' : k;
function tile([lr, k, lab, n, g]) {
  const st = `style="--g:${g}"`;
  if (k === 'fl') return `<div class="fl" ${st}>${esc(lr)}</div>`;
  if (k === 'stair') return `<div class="rm t-stair" ${st} aria-hidden="true"></div>`;
  if (k === 'hall') return `<div class="rm t-hall" ${st} aria-hidden="true"></div>`;
  const find = (lr + ' ' + lab).toLowerCase(), G = grp(k, lab);
  if (k === 'class') return `<a class="rm t-${G}" ${st} href="./#kelas" data-cls="${esc(lab)}" data-find="${esc(find)}" data-grp="${G}" title="Open the ${esc(lab)} timetable"><span class="lr">${esc(lr)}</span><span class="cl">${esc(lab)}</span>${n ? `<span class="n">${n} students</span>` : ''}</a>`;
  const cls = { sp: 't-sp', big: 't-big', empty: 't-empty', x: 't-x', wc: 't-wc' }[k];
  return `<div class="rm ${cls}" ${st} data-find="${esc(find)}" data-grp="${G}">${lr ? `<span class="lr">${esc(lr)}</span>` : ''}${lab ? `<span class="sp">${esc(lab)}</span>` : k === 'empty' ? '<span class="sp">Free</span>' : ''}</div>`;
}
const count = rows => rows.filter(r => r[1] === 'class').length;
q('[data-plans]').innerHTML = [['West Wing', 'Block A', W, 'west'], ['East Wing', 'Block B', E, 'east'], ['Cabin', 'Block C', C, 'cabin']].map(([name, tag, rows, cl]) =>
  `<section class="bld"><h2>${name}<small>${count(rows)} classes</small></h2><div class="pscroll"><div class="plan ${cl}">${rows.map(tile).join('')}</div></div></section>`).join('');
const ovf = () => qa('.pscroll').forEach(e => e.parentNode.classList.toggle('ovf', e.scrollWidth > e.clientWidth + 2));
requestAnimationFrame(ovf); addEventListener('resize', ovf);
q('[data-chips]').innerHTML = GROUPS.map(([k, lab, c]) => `<button type="button" class="chip" data-g="${k}" aria-pressed="false"><i style="background:${c};border:1px solid rgba(0,0,0,.12)"></i>${lab}</button>`).join('');

let on = new Set();
function apply() {
  const v = q('[data-q]').value.trim().toLowerCase();
  qa('.plan').forEach(p => { p.classList.toggle('dim', !!v); p.classList.toggle('fdim', !v && on.size > 0); });
  qa('.rm').forEach(r => { r.classList.toggle('hit', !!v && (r.dataset.find || '').includes(v)); r.classList.toggle('off', on.size > 0 && !on.has(r.dataset.grp)); });
  if (v) { const h = q('.rm.hit'); if (h) h.scrollIntoView({ behavior: 'smooth', block: 'center', inline: 'center' }); }
}
q('[data-q]').oninput = apply;
qa('[data-g]').forEach(b => b.onclick = () => { const k = b.dataset.g; on.has(k) ? on.delete(k) : on.add(k); b.setAttribute('aria-pressed', String(on.has(k))); apply(); });
root.addEventListener('click', e => { const a = e.target.closest('[data-cls]'); if (!a) return; e.preventDefault(); opts.openClass && opts.openClass(a.dataset.cls); });
if (opts.q) { q('[data-q]').value = opts.q; apply(); }
} };
})();
