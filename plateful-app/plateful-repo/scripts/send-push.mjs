// Sends push notifications to your phone. Run by GitHub Actions.
//   node scripts/send-push.mjs reminders  -> reminders due in the last window
//   node scripts/send-push.mjs update     -> "Plateful was updated"
//   node scripts/send-push.mjs test       -> a test message
import webpush from 'web-push';
import fs from 'node:fs';

const mode = process.argv[2] || 'reminders';
const { VAPID_PUBLIC_KEY, VAPID_PRIVATE_KEY, VAPID_SUBJECT, PUSH_SUBSCRIPTION, UPDATE_NOTE } = process.env;

if (!VAPID_PUBLIC_KEY || !VAPID_PRIVATE_KEY || !PUSH_SUBSCRIPTION) {
  console.log('Push is not set up yet (missing VAPID keys or PUSH_SUBSCRIPTION secret). Skipping.');
  process.exit(0);
}
webpush.setVapidDetails(VAPID_SUBJECT || 'mailto:plateful@example.com', VAPID_PUBLIC_KEY, VAPID_PRIVATE_KEY);

let subs;
try { subs = JSON.parse(PUSH_SUBSCRIPTION); } catch { console.error('PUSH_SUBSCRIPTION is not valid JSON. Copy it again from the app.'); process.exit(1); }
if (!Array.isArray(subs)) subs = [subs];

function localNow(tz) {
  const f = new Intl.DateTimeFormat('en-US', { timeZone: tz, hour12: false, hour: '2-digit', minute: '2-digit', weekday: 'short' });
  const o = {}; for (const p of f.formatToParts(new Date())) o[p.type] = p.value;
  const h = Number(o.hour) % 24;
  return { mins: h * 60 + Number(o.minute), day: o.weekday };
}

let messages = [];
if (mode === 'update') {
  const note = (UPDATE_NOTE || '').split('\n')[0].trim();
  messages = [{ title: 'SimpleMeal was updated', body: (note ? note + '. ' : '') + 'Open the app to get the latest version.', tag: 'update', url: './' }];
} else if (mode === 'test') {
  messages = [{ title: 'SimpleMeal test from GitHub', body: 'Automatic reminders are working.', tag: 'test', url: './' }];
} else {
  const cfg = JSON.parse(fs.readFileSync('reminders.json', 'utf8'));
  let now;
  try { now = localNow(cfg.timezone || 'UTC'); } catch { console.error(`Unknown timezone "${cfg.timezone}". Use one like "Asia/Kolkata" or "Europe/London".`); process.exit(1); }
  const win = cfg.windowMinutes || 30;
  messages = (cfg.reminders || []).filter(r => {
    const [h, m] = r.time.split(':').map(Number);
    let diff = now.mins - (h * 60 + m); if (diff < 0) diff += 1440;
    const dayOk = !r.days || r.days.includes(now.day) ||
      (diff > now.mins && r.days.includes(new Date(Date.now() - 864e5).toLocaleDateString('en-US', { weekday: 'short', timeZone: cfg.timezone })));
    return diff >= 0 && diff < win && dayOk;
  });
  console.log(`Local time ${String(Math.floor(now.mins / 60)).padStart(2, '0')}:${String(now.mins % 60).padStart(2, '0')} (${cfg.timezone}). ${messages.length} reminder(s) due.`);
}

let failed = 0;
for (const msg of messages) {
  for (const sub of subs) {
    try {
      await webpush.sendNotification(sub, JSON.stringify(msg), { TTL: 3600 });
      console.log(`Sent: ${msg.title}`);
    } catch (err) {
      failed++;
      if (err.statusCode === 404 || err.statusCode === 410) console.error('This device code has expired. Turn notifications on again in the app and update the PUSH_SUBSCRIPTION secret.');
      else console.error(`Failed (${err.statusCode || ''}): ${err.body || err.message}`);
    }
  }
}
if (failed && failed === messages.length * subs.length) process.exit(1);
