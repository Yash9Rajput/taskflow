// VoiceBox — feedback from signed-in users. Only the official developer accounts (backend/devs.js) can read and answer it.
const express = require('express');
const https = require('https');
const crypto = require('crypto');
const { getDb } = require('../db/database');
const { authenticate } = require('../middleware/auth');
const { addNotification } = require('./notifications');
const { isDev } = require('../devs');
const router = express.Router();

const SUBJECTS = ['TaskFlow', 'Project Hub', 'Tasks Overview', 'Team Workspace', 'Activity Feed', 'FlowPilot', 'Profile & Account', 'Others'];
const recent = new Map();   // userId -> [timestamps]  (max 5 messages / hour)


const esc = (t) => String(t).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/\n/g, '<br>');

// Sends from the official TaskFlow address through Brevo (same setup as the invite and reset emails).
function sendMail({ to, toName, replyTo, replyToName, subject, html }) {
  return new Promise((resolve, reject) => {
    if (!process.env.BREVO_API_KEY) return reject(Object.assign(new Error('Email is not configured (BREVO_API_KEY missing on the server).'), { code: 'NO_KEY' }));
    const payload = JSON.stringify({
      sender: { name: 'TaskFlow', email: 'taskflow.invite@gmail.com' },
      to: [{ email: to, name: toName || to }],
      replyTo: { email: replyTo, name: replyToName || 'TaskFlow' },
      subject, htmlContent: html,
    });
    const r = https.request({
      hostname: 'api.brevo.com', path: '/v3/smtp/email', method: 'POST',
      headers: { 'Content-Type': 'application/json', Accept: 'application/json', 'api-key': process.env.BREVO_API_KEY, 'Content-Length': Buffer.byteLength(payload) },
    }, (resp) => {
      let data = '';
      resp.on('data', c => data += c);
      resp.on('end', () => (resp.statusCode >= 200 && resp.statusCode < 300) ? resolve() : reject(new Error(`Brevo ${resp.statusCode}: ${data}`)));
    });
    r.on('error', reject); r.write(payload); r.end();
  });
}

function replyHtml({ name, subject, original, reply, from }) {
  return `<!DOCTYPE html><html><body style="margin:0;padding:24px 12px;background:#0f0f18;font-family:-apple-system,Segoe UI,Roboto,sans-serif;color:#e2e8f0">
  <div style="max-width:540px;margin:0 auto;background:#1a1a2e;border:1px solid #2d2d44;border-radius:18px;overflow:hidden">
    <div style="background:linear-gradient(135deg,#6366f1,#8b5cf6);padding:26px 28px;text-align:center">
      <div style="font-size:22px;font-weight:800;color:#fff">TaskFlow</div>
      <div style="font-size:13px;color:rgba(255,255,255,.85);margin-top:4px">A reply to your feedback</div>
    </div>
    <div style="padding:28px">
      <div style="font-size:18px;font-weight:700;margin-bottom:12px">Hello, ${esc(name || 'there')}!</div>
      <div style="font-size:14px;line-height:1.75;color:#cbd5e1">${esc(reply)}</div>
      <div style="margin-top:12px;font-size:13px;color:#94a3b8">— ${esc(from)}, TaskFlow</div>
      <div style="margin-top:24px;padding:14px 16px;background:#0d0d1a;border:1px solid #2d2d44;border-radius:10px">
        <div style="font-size:11px;letter-spacing:.08em;text-transform:uppercase;color:#64748b;margin-bottom:6px">Your message · ${esc(subject)}</div>
        <div style="font-size:12.5px;line-height:1.65;color:#94a3b8">${esc(original)}</div>
      </div>
    </div>
    <div style="padding:16px 28px;background:#111120;text-align:center;font-size:11px;color:#475569">You can reply to this email to reach us directly.</div>
  </div></body></html>`;
}

router.get('/subjects', (req, res) => res.json({ subjects: SUBJECTS }));

router.post('/', authenticate, async (req, res) => {
  try {
    const subject = String(req.body?.subject || '');
    const message = String(req.body?.message || '').replace(/\r\n?/g, '\n').trim();
    if (!SUBJECTS.includes(subject)) return res.status(422).json({ error: 'Please choose a subject' });
    if (message.length < 10) return res.status(422).json({ error: 'Please write at least 10 characters' });
    if (message.length > 1500) return res.status(422).json({ error: 'Message can be at most 1500 characters' });

    const now = Date.now();
    const list = (recent.get(req.user.id) || []).filter(t => now - t < 3600000);
    if (list.length >= 5) return res.status(429).json({ error: 'You have sent a few messages already. Please try again in a while.' });
    list.push(now); recent.set(req.user.id, list);

    await getDb().prepare('INSERT INTO feedback (id, user_id, name, email, subject, message) VALUES (?, ?, ?, ?, ?, ?)')
      .run(crypto.randomUUID(), req.user.id, req.user.name, req.user.email, subject, message);
    res.status(201).json({ ok: true });
  } catch (err) {
    console.error('Feedback error:', err);
    res.status(500).json({ error: 'Internal server error' });
  }
});

router.get('/', authenticate, async (req, res) => {
  try {
    if (!isDev(req.user.email)) return res.status(403).json({ error: 'Developers only' });
    const rows = await getDb().prepare('SELECT id, name, email, subject, message, created_at, reply, replied_at, archived FROM feedback ORDER BY created_at DESC LIMIT 200').all();
    res.json({ feedback: rows });
  } catch (err) {
    console.error('Feedback list error:', err);
    res.status(500).json({ error: 'Internal server error' });
  }
});

const adminOnly = (req, res, next) => (isDev(req.user.email) ? next() : res.status(403).json({ error: 'Developers only' }));

// DELETE /api/users/feedback/:id  — remove one message
router.delete('/:id', authenticate, adminOnly, async (req, res) => {
  try {
    await getDb().prepare('DELETE FROM feedback WHERE id = ?').run(req.params.id);
    res.json({ ok: true });
  } catch (err) { console.error('Feedback delete error:', err); res.status(500).json({ error: 'Internal server error' }); }
});

// POST /api/users/feedback/archive  { id } | { all: true } — move to Feedback history (Received → History)
router.post('/archive', authenticate, adminOnly, async (req, res) => {
  try {
    const db = getDb();
    if (req.body?.all) await db.prepare('UPDATE feedback SET archived = 1 WHERE archived = 0').run();
    else await db.prepare('UPDATE feedback SET archived = 1 WHERE id = ?').run(String(req.body?.id || ''));
    res.json({ ok: true });
  } catch (err) { console.error('Feedback archive error:', err); res.status(500).json({ error: 'Internal server error' }); }
});

// DELETE /api/users/feedback  — permanently clear the whole Feedback history
router.delete('/', authenticate, adminOnly, async (req, res) => {
  try {
    await getDb().prepare('DELETE FROM feedback WHERE archived = 1').run();
    res.json({ ok: true });
  } catch (err) { console.error('Feedback clear error:', err); res.status(500).json({ error: 'Internal server error' }); }
});

// POST /api/users/feedback/:id/reply  { message } — emails the sender from taskflow.invite@gmail.com
router.post('/:id/reply', authenticate, adminOnly, async (req, res) => {
  try {
    const message = String(req.body?.message || '').replace(/\r\n?/g, '\n').trim();
    if (message.length < 2) return res.status(422).json({ error: 'Please write a reply first' });
    if (message.length > 3000) return res.status(422).json({ error: 'Reply can be at most 3000 characters' });
    const db = getDb();
    const f = await db.prepare('SELECT id, user_id, name, email, subject, message FROM feedback WHERE id = ?').get(req.params.id);
    if (!f) return res.status(404).json({ error: 'That feedback was not found (it may have been cleared)' });
    if (!f.email) return res.status(422).json({ error: 'This message has no email address' });

    try {
      await sendMail({
        to: f.email, toName: f.name,
        replyTo: req.user.email, replyToName: req.user.name,
        subject: `Re: your TaskFlow feedback — ${f.subject}`,
        html: replyHtml({ name: f.name, subject: f.subject, original: f.message, reply: message, from: req.user.name }),
      });
    } catch (e) {
      console.error('Feedback reply mail error:', e.message);
      return res.status(e.code === 'NO_KEY' ? 503 : 502).json({ error: e.code === 'NO_KEY' ? e.message : 'The email could not be sent. Please try again in a moment.' });
    }

    await db.prepare('UPDATE feedback SET reply = ?, replied_at = CURRENT_TIMESTAMP, replied_by = ?, archived = 1 WHERE id = ?').run(message, req.user.name, f.id);
    if (f.user_id) { try { await addNotification(f.user_id, { type: 'feedback', title: 'Reply to your feedback', text: `${req.user.name} replied to your message about ${f.subject}. Check your email.`, link: '/feedback' }); } catch (e) { /* optional */ } }
    res.json({ ok: true, replied_at: new Date().toISOString() });
  } catch (err) {
    console.error('Feedback reply error:', err);
    res.status(500).json({ error: 'Internal server error' });
  }
});

module.exports = router;
