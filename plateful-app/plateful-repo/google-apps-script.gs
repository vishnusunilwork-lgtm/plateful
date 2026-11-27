/**
 * SimpleMeal backend (Google Apps Script)
 *  1. Saves profile backups to this Google Sheet.
 *  2. Checks meal photos with Claude (AI) and returns foods + nutrition.
 *
 * Setup
 *  - Project Settings → Script properties → add:
 *      ANTHROPIC_API_KEY   your key from console.anthropic.com   (needed for photo checks)
 *      DAILY_PHOTO_LIMIT   e.g. 200                              (optional, default 200)
 *      MODEL               optional, default claude-sonnet-5-5
 *  - Deploy → New deployment → Web app → Execute as: Me → Who has access: Anyone
 *  - Put the web app URL in config.js → sheetsEndpoint
 */
const SHEET_NAME = 'Profiles';
const HEADERS = ['Time','Event','Name','Email','Age','Body profile','Height (cm)','Weight (kg)','Goal weight (kg)','Goal','Activity','Food pattern','Diet style','Target kcal','Protein g','Food DNA code','App version','Device'];

function doPost(e) {
  let d = {};
  try { d = JSON.parse((e && e.postData && e.postData.contents) || '{}'); } catch (err) { return out({ ok: false, error: 'bad_json' }); }
  if (d.action === 'analyze') return out(analyze(d));
  return out(backup(d));
}

function doGet() { return out({ ok: true, app: 'SimpleMeal' }); }

function out(obj) { return ContentService.createTextOutput(JSON.stringify(obj)).setMimeType(ContentService.MimeType.JSON); }

/* ---------- Sheet backup ---------- */
function backup(d) {
  const lock = LockService.getScriptLock();
  lock.waitLock(10000);
  try {
    const ss = SpreadsheetApp.getActiveSpreadsheet();
    let sh = ss.getSheetByName(SHEET_NAME) || ss.insertSheet(SHEET_NAME);
    if (sh.getLastRow() === 0) { sh.appendRow(HEADERS); sh.setFrozenRows(1); sh.getRange(1, 1, 1, HEADERS.length).setFontWeight('bold'); }
    const clean = v => String(v == null ? '' : v).replace(/^[=+\-@]/, "'$&").slice(0, 200);
    const row = [d.event, d.name, d.email, d.age, d.sex, d.heightCm, d.weightKg, d.goalKg, d.goal, d.activity, d.pattern, d.style, d.targetKcal, d.proteinG, d.dnaCode, d.version, d.device].map(clean);
    sh.appendRow([new Date()].concat(row));
    return { ok: true };
  } catch (err) { return { ok: false, error: 'sheet' }; }
  finally { lock.releaseLock(); }
}

/* ---------- AI photo check ---------- */
function analyze(d) {
  const props = PropertiesService.getScriptProperties();
  const key = props.getProperty('ANTHROPIC_API_KEY');
  if (!key) return { off: true };
  if (!d.image || d.image.length > 2000000) return { error: 'image' };

  // Daily limit protects your API credits.
  const limit = Number(props.getProperty('DAILY_PHOTO_LIMIT') || 200);
  const cache = CacheService.getScriptCache();
  const dayKey = 'n_' + Utilities.formatDate(new Date(), 'UTC', 'yyyyMMdd');
  const used = Number(cache.get(dayKey) || 0);
  if (used >= limit) return { error: 'limit' };
  cache.put(dayKey, String(used + 1), 21600);

  const prompt = 'You are a nutrition assistant. Identify every distinct food or drink visible in this meal photo. ' +
    'Estimate a realistic portion for each and its nutrition for that portion. Consider Indian and international dishes. ' +
    'Respond with ONLY a JSON object, no other text, in this shape: ' +
    '{"items":[{"name":"short food name","portion":"e.g. 1 cup / 150 g","grams":150,"kcal":200,"protein":5,"carbs":30,"fat":6,"fiber":3,"confidence":0.8}]}. ' +
    'If there is no food in the photo, return {"items":[]}.';

  const body = {
    model: props.getProperty('MODEL') || 'claude-sonnet-5-5',
    max_tokens: 800,
    messages: [{ role: 'user', content: [
      { type: 'image', source: { type: 'base64', media_type: d.mediaType || 'image/jpeg', data: d.image } },
      { type: 'text', text: prompt }
    ] }]
  };
  try {
    const res = UrlFetchApp.fetch('https://api.anthropic.com/v1/messages', {
      method: 'post', contentType: 'application/json', muteHttpExceptions: true,
      headers: { 'x-api-key': key, 'anthropic-version': '2023-06-01' },
      payload: JSON.stringify(body)
    });
    if (res.getResponseCode() !== 200) return { error: 'ai', status: res.getResponseCode() };
    const j = JSON.parse(res.getContentText());
    const text = (j.content || []).filter(c => c.type === 'text').map(c => c.text).join('');
    const m = text.match(/\{[\s\S]*\}/);
    const parsed = m ? JSON.parse(m[0]) : { items: [] };
    const items = (parsed.items || []).slice(0, 8).map(it => ({
      name: String(it.name || 'Food').slice(0, 40), portion: String(it.portion || '').slice(0, 30),
      kcal: Math.max(0, Math.round(+it.kcal || 0)), protein: Math.round(+it.protein || 0), carbs: Math.round(+it.carbs || 0),
      fat: Math.round(+it.fat || 0), fiber: Math.round(+it.fiber || 0), confidence: +it.confidence || 0
    }));
    return { items: items };
  } catch (err) { return { error: 'ai' }; }
}
