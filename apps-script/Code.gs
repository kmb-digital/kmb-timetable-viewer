/**
 * KMB Timetable Viewer — Apps Script (bound to its own Google Sheet)
 * Unit Digitalisasi KMB
 *
 * GET  ?action=jadual   → published timetable (teacher view)
 * GET  ?action=sumber   → data read from the aSc PDFs + settings (import page)
 * GET  ?action=arkib    → list of past timetables;  ?action=arkib&id=…  → one past timetable
 * POST {action:'terbit', key, published, source, archive}   archive:true keeps the current one in history first
 * POST {action:'simpanPdf', key, name, data(base64)} → saves an original aSc PDF in Drive, returns its view link
 * POST {action:'padamArkib', key, id}   {action:'namaArkib', key, id, label}   {action:'semak', key} (admin sign-in)
 *
 * The admin key is kept in Script Properties (ADMIN_KEY). Run tetapkanKunci() once.
 */
const CHUNK = 40000;
const DAYS = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday'];

function doGet(e) {
  try {
    const p = (e && e.parameter) || {};
    const action = p.action || 'jadual';
    const out = { ok: true };
    if (action === 'jadual') {
      out.published = readJson_('_TERBIT');
    } else if (action === 'arkib') {
      if (p.id) out.published = readJson_('_ARKIB_' + String(p.id).replace(/[^A-Za-z0-9]/g, ''));
      else out.list = listArchive_();
    } else if (action === 'sumber') {
      const s = readJson_('_SUMBER');
      out.at = s ? s.at : null;
      if (!p.meta) out.source = s ? s.source : null;
    } else {
      throw new Error('Unknown action: ' + action);
    }
    return json_(out);
  } catch (err) {
    return json_({ ok: false, error: String(err.message || err) });
  }
}

function doPost(e) {
  const lock = LockService.getScriptLock();
  try {
    lock.waitLock(20000);
    const b = JSON.parse(e.postData.contents);
    checkKey_(b.key);
    const at = new Date().toISOString();
    if (b.action === 'terbit') {
      if (!b.published || !b.published.T1) throw new Error('No timetable to publish.');
      if (b.archive) archiveCurrent_(b.archiveLabel);
      writeJson_('_TERBIT', Object.assign({}, b.published, { at: at }));
      writeJson_('_SUMBER', { source: b.source || null, at: at });
      ['T1', 'T2'].forEach(function (k) { writeLessons_('JADUAL_' + k, b.published[k]); });
    } else if (b.action === 'simpanPdf') {
      const blob = Utilities.newBlob(Utilities.base64Decode(String(b.data || '')), 'application/pdf', String(b.name || 'timetable.pdf'));
      const f = pdfFolder_().createFile(blob);
      let shared = true;
      try { f.setSharing(DriveApp.Access.ANYONE_WITH_LINK, DriveApp.Permission.VIEW); } catch (x) { shared = false; }
      return json_({ ok: true, at: at, id: f.getId(), url: 'https://drive.google.com/file/d/' + f.getId() + '/view', shared: shared });
    } else if (b.action === 'semak') {
      // key already checked above
    } else if (b.action === 'namaArkib') {
      const ix = hidden_('_ARKIB'), v = ix.getDataRange().getValues();
      for (let i = 0; i < v.length; i++) if (String(v[i][0]) === String(b.id)) ix.getRange(i + 1, 2).setValue(String(b.label || '').slice(0, 120));
    } else if (b.action === 'padamArkib') {
      const id = String(b.id || '').replace(/[^A-Za-z0-9]/g, '');
      const ss = SpreadsheetApp.getActive(), sh = ss.getSheetByName('_ARKIB_' + id);
      if (sh) ss.deleteSheet(sh);
      const ix = hidden_('_ARKIB'), v = ix.getDataRange().getValues();
      for (let i = v.length - 1; i >= 0; i--) if (String(v[i][0]) === id) ix.deleteRow(i + 1);
    } else {
      throw new Error('Unknown action: ' + b.action);
    }
    return json_({ ok: true, at: at, list: listArchive_() });
  } catch (err) {
    return json_({ ok: false, error: String(err.message || err) });
  } finally {
    try { lock.releaseLock(); } catch (x) {}
  }
}

/* ---------- helpers ---------- */
function json_(o) {
  return ContentService.createTextOutput(JSON.stringify(o)).setMimeType(ContentService.MimeType.JSON);
}
function checkKey_(key) {
  const k = PropertiesService.getScriptProperties().getProperty('ADMIN_KEY');
  if (!k) throw new Error('ADMIN_KEY is not set. Run tetapkanKunci() in the Apps Script editor.');
  if (String(key || '') !== k) throw new Error('Wrong admin key.');
}
function hidden_(name) {
  const ss = SpreadsheetApp.getActive();
  let sh = ss.getSheetByName(name);
  if (!sh) { sh = ss.insertSheet(name); sh.hideSheet(); }
  return sh;
}
function writeJson_(name, obj) {
  const sh = hidden_(name), s = JSON.stringify(obj), parts = [];
  for (let i = 0; i < s.length; i += CHUNK) parts.push([s.slice(i, i + CHUNK)]);
  sh.clearContents();
  sh.getRange(1, 1, parts.length, 1).setNumberFormat('@').setValues(parts);
}
function readJson_(name) {
  const sh = SpreadsheetApp.getActive().getSheetByName(name);
  if (!sh || sh.getLastRow() === 0) return null;
  const s = sh.getRange(1, 1, sh.getLastRow(), 1).getValues().map(function (r) { return r[0]; }).join('');
  return s ? JSON.parse(s) : null;
}
/* readable copy of the timetable (one row per lesson) — for checking or filtering in the Sheet */
function writeLessons_(name, T) {
  const ss = SpreadsheetApp.getActive();
  let sh = ss.getSheetByName(name);
  if (!T) { if (sh) sh.clearContents(); return; }
  if (!sh) sh = ss.insertSheet(name);
  const fmt = function (m) { return ('0' + Math.floor(m / 60)).slice(-2) + ':' + ('0' + (m % 60)).slice(-2); };
  const rows = [['Day', 'Start', 'End', 'Subject', 'Classes', 'Teachers', 'Room']];
  T.lessons.forEach(function (l) {
    l.rows.forEach(function (r) {
      rows.push([DAYS[l.d], fmt(l.s), fmt(l.e), r.subj, r.classes.join('/'), r.teachers.map(function (t) { return T.teachers[t] || t; }).join(' / '), r.room || '']);
    });
  });
  sh.clearContents();
  sh.getRange(1, 1, rows.length, rows[0].length).setNumberFormat('@').setValues(rows);
  sh.getRange(1, 1, 1, rows[0].length).setFontWeight('bold').setBackground('#0F2247').setFontColor('#FFFFFF');
  sh.setFrozenRows(1);
}

/* ---------- original PDFs (kept in a Drive folder, view-only link) ---------- */
function pdfFolder_() {
  const props = PropertiesService.getScriptProperties(), id = props.getProperty('PDF_FOLDER');
  if (id) { try { return DriveApp.getFolderById(id); } catch (x) {} }
  const f = DriveApp.createFolder('KMB Timetable Viewer — original PDFs');
  props.setProperty('PDF_FOLDER', f.getId());
  return f;
}
/** Run once after pasting this version: gives the script permission to save PDFs in Drive. */
function izinDrive() {
  Logger.log('Folder PDF: ' + pdfFolder_().getUrl());
}

/* ---------- history of past timetables ---------- */
function archiveCurrent_(label) {
  const cur = readJson_('_TERBIT');
  if (!cur || !cur.T1) return;
  const id = 'A' + Utilities.formatDate(new Date(), 'Asia/Kuala_Lumpur', 'yyyyMMddHHmmss');
  writeJson_('_ARKIB_' + id, cur);
  hidden_('_ARKIB').appendRow([id, label || cur.label || cur.T1.source || 'Timetable', cur.at || '', new Date().toISOString()]);
}
function listArchive_() {
  const sh = SpreadsheetApp.getActive().getSheetByName('_ARKIB');
  if (!sh || sh.getLastRow() === 0) return [];
  return sh.getDataRange().getDisplayValues().filter(function (r) { return r[0]; })
    .map(function (r) { return { id: r[0], label: r[1], publishedAt: r[2], archivedAt: r[3] }; }).reverse();
}

/** Run once from the editor: Run ▸ tetapkanKunci. The new key is shown in the Execution log. */
function tetapkanKunci() {
  const key = Utilities.getUuid().slice(0, 8).toUpperCase();
  PropertiesService.getScriptProperties().setProperty('ADMIN_KEY', key);
  Logger.log('Kunci admin baharu: ' + key + '  — simpan untuk halaman Import sahaja.');
}
