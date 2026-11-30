// Orbit — team meetings (links, instant, scheduled) and the live room.
//
// Live room = real-time messages over Server-Sent Events (SSE) + plain POSTs, so no extra npm package is needed.
// Audio/video go directly between browsers (WebRTC); this server only relays the "hello, here is how to reach me"
// signals and the in-meeting chat. Chat is only held in memory while people are connected and is never written
// to the database, so it disappears when the meeting ends.
const express = require('express');
const crypto = require('crypto');
const { getDb } = require('../db/database');
const { authenticate } = require('../middleware/auth');
const { addNotification } = require('./notifications');
const router = express.Router();

const MAX_PEOPLE = 8;                    // video mesh works best for small teams
const KINDS = ['later', 'instant', 'scheduled'];
const rooms = new Map();                 // code -> Map(clientId -> peer)

// ───────────── helpers ─────────────
const LETTERS = 'abcdefghijkmnpqrstuvwxyz';
const part = (n) => Array.from({ length: n }, () => LETTERS[crypto.randomInt(LETTERS.length)]).join('');
const newCode = () => `${part(3)}-${part(4)}-${part(3)}`;
const cleanCode = (c) => String(c || '').toLowerCase().replace(/[^a-z-]/g, '').slice(0, 20);
const str = (v, n) => String(v ?? '').replace(/\s+/g, ' ').trim().slice(0, n);

async function guestsOf(db, id) {
  return db.prepare('SELECT u.id, u.name FROM meeting_guests g JOIN users u ON u.id = g.user_id WHERE g.meeting_id = ?').all(id);
}
async function view(db, m, me) {
  const host = await db.prepare('SELECT name FROM users WHERE id = ?').get(m.host_id);
  return {
    id: m.id, code: m.code, title: m.title || '', kind: m.kind, start_at: m.start_at || null,
    duration_min: m.duration_min || null, notes: m.notes || '', host_id: m.host_id,
    host_name: host?.name || 'Someone', is_host: me ? m.host_id === me : undefined,
    guests: await guestsOf(db, m.id),
  };
}
const byCode = (db, code) => db.prepare('SELECT * FROM meetings WHERE code = ?').get(code);

// ───────────── create / list ─────────────
// POST /  { kind: 'later'|'instant'|'scheduled', title?, start_at?, duration_min?, guest_ids?, notes?, when_text? }
router.post('/', authenticate, async (req, res) => {
  try {
    const db = getDb(), b = req.body || {};
    const kind = KINDS.includes(b.kind) ? b.kind : 'instant';
    let start = null, duration = null, title = str(b.title, 80);
    if (kind === 'scheduled') {
      const t = new Date(b.start_at);
      if (!b.start_at || isNaN(t)) return res.status(422).json({ error: 'Please choose a date and time' });
      if (t.getTime() < Date.now() - 5 * 60000) return res.status(422).json({ error: 'That time has already passed' });
      start = t.toISOString();
      duration = Math.min(480, Math.max(5, parseInt(b.duration_min, 10) || 60));
      if (!title) return res.status(422).json({ error: 'Please add a title' });
    } else if (!title) {
      title = kind === 'instant' ? 'Instant meeting' : 'Meeting';
    }

    let code = newCode();
    for (let i = 0; i < 5 && await byCode(db, code); i++) code = newCode();
    const id = crypto.randomUUID();
    await db.prepare('INSERT INTO meetings (id, code, title, host_id, kind, start_at, duration_min, notes) VALUES (?, ?, ?, ?, ?, ?, ?, ?)')
      .run(id, code, title, req.user.id, kind, start, duration, str(b.notes, 500));

    if (kind === 'scheduled' && Array.isArray(b.guest_ids)) {
      const when = str(b.when_text, 60);
      for (const gid of [...new Set(b.guest_ids.map(String))].slice(0, 50)) {
        if (gid === req.user.id) continue;
        const u = await db.prepare('SELECT id FROM users WHERE id = ?').get(gid);
        if (!u) continue;
        await db.prepare('INSERT INTO meeting_guests (meeting_id, user_id) VALUES (?, ?)').run(id, gid);
        try {
          await addNotification(gid, { type: 'meeting', title: 'Meeting invitation', text: `${req.user.name} invited you to “${title}”${when ? ` — ${when}` : ''}.`, link: `/meet/${code}` });
        } catch (e) { /* optional */ }
      }
    }
    res.status(201).json({ meeting: await view(db, await byCode(db, code), req.user.id) });
  } catch (err) {
    console.error('Create meeting error:', err);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// GET /  — my scheduled meetings (host or invited) and my meeting links
router.get('/', authenticate, async (req, res) => {
  try {
    const db = getDb(), me = req.user.id;
    const from = new Date(Date.now() - 2 * 86400000).toISOString();
    const rows = await db.prepare(
      `SELECT * FROM meetings WHERE kind = 'scheduled' AND start_at >= ?
          AND (host_id = ? OR id IN (SELECT meeting_id FROM meeting_guests WHERE user_id = ?))
        ORDER BY start_at ASC LIMIT 200`
    ).all(from, me, me);
    const links = await db.prepare(`SELECT * FROM meetings WHERE kind = 'later' AND host_id = ? ORDER BY created_at DESC LIMIT 8`).all(me);
    res.json({
      meetings: await Promise.all(rows.map(m => view(db, m, me))),
      links: await Promise.all(links.map(m => view(db, m, me))),
    });
  } catch (err) {
    console.error('List meetings error:', err);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// GET /:code — what the join screen shows
router.get('/:code', authenticate, async (req, res) => {
  try {
    const db = getDb();
    const m = await byCode(db, cleanCode(req.params.code));
    if (!m) return res.status(404).json({ error: 'Meeting not found. Check the link or code and try again.' });
    const v = await view(db, m, req.user.id);
    v.people = rooms.get(m.code)?.size || 0;
    res.json({ meeting: v });
  } catch (err) {
    console.error('Get meeting error:', err);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// DELETE /:code — host removes a meeting (invited people are told)
router.delete('/:code', authenticate, async (req, res) => {
  try {
    const db = getDb();
    const m = await byCode(db, cleanCode(req.params.code));
    if (!m) return res.status(404).json({ error: 'Meeting not found' });
    if (m.host_id !== req.user.id) return res.status(403).json({ error: 'Only the host can cancel this meeting' });
    if (m.kind === 'scheduled') {
      for (const g of await guestsOf(db, m.id)) {
        try { await addNotification(g.id, { type: 'meeting', title: 'Meeting cancelled', text: `${req.user.name} cancelled “${m.title}”.`, link: '/orbit' }); } catch (e) { /* optional */ }
      }
    }
    await db.prepare('DELETE FROM meeting_guests WHERE meeting_id = ?').run(m.id);
    await db.prepare('DELETE FROM meetings WHERE id = ?').run(m.id);
    res.json({ ok: true });
  } catch (err) {
    console.error('Delete meeting error:', err);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// ───────────── live room ─────────────
const pub = (p) => ({ id: p.cid, userId: p.userId, name: p.name, mic: p.mic, cam: p.cam, hand: !!p.hand, sharing: !!p.sharing });
const REACTIONS = ['💖', '👍', '🎉', '👏', '😂', '😮', '😢', '🤔', '👎'];
const send = (p, event, data) => { try { p.res.write(`event: ${event}\ndata: ${JSON.stringify(data)}\n\n`); } catch (e) { /* closed */ } };
const broadcast = (room, event, data, exceptCid) => { for (const p of room.values()) if (p.cid !== exceptCid) send(p, event, data); };

// GET /:code/events?cid=…&mic=1&cam=0 — long-lived stream of room events
router.get('/:code/events', authenticate, async (req, res) => {
  const db = getDb();
  const code = cleanCode(req.params.code);
  let m;
  try { m = await byCode(db, code); } catch (e) { return res.status(500).json({ error: 'Internal server error' }); }
  if (!m) return res.status(404).json({ error: 'Meeting not found' });

  const cid = str(req.query.cid, 40).replace(/[^\w-]/g, '') || crypto.randomUUID();
  let room = rooms.get(code);
  if (!room) { room = new Map(); rooms.set(code, room); }
  if (room.size >= MAX_PEOPLE && !room.has(cid)) return res.status(409).json({ error: `This meeting is full (${MAX_PEOPLE} people).` });
  const old = room.get(cid);
  if (old) { try { old.res.end(); } catch (e) { /* ignore */ } room.delete(cid); }

  res.writeHead(200, { 'Content-Type': 'text/event-stream', 'Cache-Control': 'no-cache, no-transform', Connection: 'keep-alive', 'X-Accel-Buffering': 'no' });
  res.flushHeaders?.();
  res.write(':ok\n\n');

  const me = { cid, userId: req.user.id, name: req.user.name, res, mic: req.query.mic !== '0', cam: req.query.cam === '1', hand: false, sharing: false, lastReact: 0 };
  send(me, 'welcome', { id: cid, peers: [...room.values()].map(pub) });
  broadcast(room, 'peer-joined', pub(me), cid);
  room.set(cid, me);

  const hb = setInterval(() => { try { res.write(':hb\n\n'); } catch (e) { /* closed */ } }, 20000);
  req.on('close', () => {
    clearInterval(hb);
    if (room.get(cid) === me) {
      room.delete(cid);
      broadcast(room, 'peer-left', { id: cid });
    }
    if (room.size === 0 && rooms.get(code) === room) rooms.delete(code);   // everyone left: chat is gone for good
  });
});

const mine = (req) => {
  const room = rooms.get(cleanCode(req.params.code));
  const p = room?.get(str(req.body?.cid, 40));
  return p && p.userId === req.user.id ? { room, p } : {};
};

// POST /:code/signal { cid, to, data } — pass connection details to one other person
router.post('/:code/signal', authenticate, (req, res) => {
  const { room, p } = mine(req);
  if (!p) return res.status(404).json({ error: 'Not in this meeting' });
  const target = room.get(str(req.body.to, 40));
  if (target) send(target, 'signal', { from: p.cid, data: req.body.data });
  res.json({ ok: true });
});

// POST /:code/state { cid, mic?, cam?, hand?, sharing? } — only the fields sent are changed
router.post('/:code/state', authenticate, (req, res) => {
  const { room, p } = mine(req);
  if (!p) return res.status(404).json({ error: 'Not in this meeting' });
  for (const k of ['mic', 'cam', 'hand', 'sharing']) if (typeof req.body[k] === 'boolean') p[k] = req.body[k];
  broadcast(room, 'state', pub(p), p.cid);
  res.json({ ok: true });
});

// POST /:code/reaction { cid, emoji } — shown to everyone (including the sender)
router.post('/:code/reaction', authenticate, (req, res) => {
  const { room, p } = mine(req);
  if (!p) return res.status(404).json({ error: 'Not in this meeting' });
  if (!REACTIONS.includes(req.body.emoji)) return res.status(422).json({ error: 'Unknown reaction' });
  const now = Date.now();
  if (now - p.lastReact < 250) return res.json({ ok: true });      // light flood protection
  p.lastReact = now;
  broadcast(room, 'reaction', { id: p.cid, emoji: req.body.emoji });
  res.json({ ok: true });
});

// POST /:code/chat { cid, text } — live chat, never stored
router.post('/:code/chat', authenticate, (req, res) => {
  const { room, p } = mine(req);
  if (!p) return res.status(404).json({ error: 'Not in this meeting' });
  const text = String(req.body.text || '').replace(/\r\n?/g, '\n').trim().slice(0, 600);
  if (!text) return res.status(422).json({ error: 'Empty message' });
  broadcast(room, 'chat', { id: crypto.randomUUID(), from: p.cid, userId: p.userId, name: p.name, text, ts: Date.now() });
  res.json({ ok: true });
});

// POST /:code/invite { user_ids } — notify teammates so they can join this meeting
router.post('/:code/invite', authenticate, async (req, res) => {
  try {
    const db = getDb();
    const code = cleanCode(req.params.code);
    const m = await byCode(db, code);
    if (!m) return res.status(404).json({ error: 'Meeting not found' });
    const inRoom = [...(rooms.get(code)?.values() || [])].some(p => p.userId === req.user.id);
    const guest = await db.prepare('SELECT 1 AS ok FROM meeting_guests WHERE meeting_id = ? AND user_id = ?').get(m.id, req.user.id);
    if (m.host_id !== req.user.id && !inRoom && !guest) return res.status(403).json({ error: 'Join the meeting first to invite people' });
    const ids = [...new Set((Array.isArray(req.body?.user_ids) ? req.body.user_ids : []).map(String))].slice(0, 30);
    let sent = 0;
    for (const id of ids) {
      if (id === req.user.id) continue;
      const u = await db.prepare('SELECT id FROM users WHERE id = ?').get(id);
      if (!u) continue;
      await addNotification(id, { type: 'meeting', title: 'Join the meeting', text: `${req.user.name} invited you to “${m.title || 'a meeting'}” — it's happening now.`, link: `/meet/${code}` });
      sent++;
    }
    res.json({ ok: true, sent });
  } catch (err) {
    console.error('Invite error:', err);
    res.status(500).json({ error: 'Internal server error' });
  }
});

module.exports = router;
