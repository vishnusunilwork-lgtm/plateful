/**
 * SimpleMeal → Google Sheets backup.
 * Paste into Extensions → Apps Script of your Google Sheet, then
 * Deploy → New deployment → Web app → Execute as: Me, Who has access: Anyone.
 * Copy the web app URL into config.js → sheetsEndpoint.
 */
const SHEET_NAME = 'Profiles';
const HEADERS = ['Time','Event','Name','Email','Age','Body profile','Height (cm)','Weight (kg)','Goal weight (kg)','Goal','Activity','Food pattern','Diet style','Target kcal','Protein g','Food DNA code','App version','Device'];

function doPost(e) {
  const lock = LockService.getScriptLock();
  lock.waitLock(10000);
  try {
    const d = JSON.parse(e.postData.contents || '{}');
    const ss = SpreadsheetApp.getActiveSpreadsheet();
    let sh = ss.getSheetByName(SHEET_NAME);
    if (!sh) { sh = ss.insertSheet(SHEET_NAME); }
    if (sh.getLastRow() === 0) { sh.appendRow(HEADERS); sh.setFrozenRows(1); sh.getRange(1,1,1,HEADERS.length).setFontWeight('bold'); }
    const clean = v => String(v == null ? '' : v).replace(/^[=+\-@]/, "'$&").slice(0, 200);
    sh.appendRow([d.time ? new Date(d.time) : new Date(), d.event, d.name, d.email, d.age, d.sex, d.heightCm, d.weightKg, d.goalKg, d.goal, d.activity, d.pattern, d.style, d.targetKcal, d.proteinG, d.dnaCode, d.version, d.device].map((v, i) => i === 0 ? v : clean(v)));
    return ContentService.createTextOutput(JSON.stringify({ ok: true })).setMimeType(ContentService.MimeType.JSON);
  } catch (err) {
    return ContentService.createTextOutput(JSON.stringify({ ok: false, error: String(err) })).setMimeType(ContentService.MimeType.JSON);
  } finally { lock.releaseLock(); }
}
