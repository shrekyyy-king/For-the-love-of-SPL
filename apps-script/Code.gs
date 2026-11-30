// Google Apps Script: penerima feedback -> baris di Google Sheet.
// Pasang lewat Sheet: Extensions -> Apps Script (script terikat ke sheet).
const MAX_MSG = 1000, MAX_BODY = 4000;
const cell = v => { v = String(v == null ? '' : v).slice(0, MAX_MSG); return /^[=+\-@]/.test(v) ? "'" + v : v; }; // cegah formula injection
const out = ok => ContentService.createTextOutput(JSON.stringify({ ok })).setMimeType(ContentService.MimeType.JSON);

function doPost(e) {
  try {
    if (!e || !e.postData || e.postData.length > MAX_BODY) return out(false);
    const d = JSON.parse(e.postData.contents);          // dikirim sebagai text/plain
    if (d.hp) return out(false);                        // honeypot terisi = bot
    const msg = String(d.message || '');
    if (!msg.trim() || msg.length > MAX_MSG) return out(false);
    const lock = LockService.getScriptLock(); lock.waitLock(10000);
    try {
      const sh = SpreadsheetApp.getActiveSpreadsheet().getSheets()[0];
      if (sh.getLastRow() === 0) sh.appendRow(['Waktu', 'Slug', 'Nama', 'Pesan', 'Reaksi']);
      sh.appendRow([new Date(), cell(d.slug), cell(d.name), cell(msg), cell(d.reaction)]);
    } finally { lock.releaseLock(); }
    return out(true);
  } catch (err) { return out(false); }
}
