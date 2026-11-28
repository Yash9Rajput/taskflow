// VoiceBox — feedback from signed-in users. Admins can read what was sent.
const express = require('express');
const crypto = require('crypto');
const { getDb } = require('../db/database');
const { authenticate } = require('../middleware/auth');
const router = express.Router();

const SUBJECTS = ['TaskFlow', 'Project Hub', 'Tasks Overview', 'Team Workspace', 'Activity Feed', 'FlowPilot', 'Profile & Account', 'Others'];
const recent = new Map();   // userId -> [timestamps]  (max 5 messages / hour)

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
    if (req.user.role !== 'admin') return res.status(403).json({ error: 'Admins only' });
    const rows = await getDb().prepare('SELECT id, name, email, subject, message, created_at FROM feedback ORDER BY created_at DESC LIMIT 50').all();
    res.json({ feedback: rows });
  } catch (err) {
    console.error('Feedback list error:', err);
    res.status(500).json({ error: 'Internal server error' });
  }
});

module.exports = router;
