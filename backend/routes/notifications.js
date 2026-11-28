// Notifications are worked out from existing data (no changes to the tasks/projects routes needed):
//   • a task assigned to you is overdue
//   • a task assigned to you is due within 2 days
//   • someone else assigned you a task in the last 7 days
// "Read" state is stored per user, so the red badge only counts what you have not seen.
const express = require('express');
const { getDb } = require('../db/database');
const { authenticate } = require('../middleware/auth');
const router = express.Router();

const DAY = 86400000;
const iso = (d) => new Date(d).toISOString().slice(0, 10);

async function build(userId) {
  const db = getDb();
  const rows = await db.prepare(
    `SELECT t.id, t.title, t.due_date, t.priority, t.created_by, t.created_at, p.name AS project_name, u.name AS creator_name
       FROM tasks t
       LEFT JOIN projects p ON p.id = t.project_id
       LEFT JOIN users u ON u.id = t.created_by
      WHERE t.assignee_id = ? AND t.status != 'done'`
  ).all(userId);

  const now = Date.now();
  const today = iso(now), soon = iso(now + 2 * DAY);
  const items = [];
  for (const t of rows) {
    const where = t.project_name ? ` in ${t.project_name}` : '';
    const created = new Date(t.created_at).getTime() || 0;
    if (t.due_date && t.due_date < today) {
      items.push({ key: `overdue:${t.id}:${t.due_date}`, type: 'overdue', title: 'Task overdue', text: `“${t.title}”${where} was due on ${t.due_date}.`, link: '/tasks', time: new Date(t.due_date).getTime(), rank: 0 });
    } else if (t.due_date && t.due_date <= soon) {
      items.push({ key: `due:${t.id}:${t.due_date}`, type: 'due', title: t.due_date === today ? 'Due today' : 'Due soon', text: `“${t.title}”${where} is due ${t.due_date === today ? 'today' : 'on ' + t.due_date}.`, link: '/tasks', time: new Date(t.due_date).getTime(), rank: 1 });
    }
    if (t.created_by && t.created_by !== userId && now - created < 7 * DAY) {
      items.push({ key: `assigned:${t.id}`, type: 'assigned', title: 'New task assigned', text: `${t.creator_name || 'Someone'} assigned you “${t.title}”${where}.`, link: '/tasks', time: created, rank: 2 });
    }
  }
  items.sort((a, b) => a.rank - b.rank || b.time - a.time);
  return items.slice(0, 30);
}

router.get('/', authenticate, async (req, res) => {
  try {
    const items = await build(req.user.id);
    const reads = await getDb().prepare('SELECT nkey FROM notification_reads WHERE user_id = ?').all(req.user.id);
    const seen = new Set(reads.map(r => r.nkey));
    const out = items.map(i => ({ ...i, read: seen.has(i.key) }));
    res.json({ items: out, unread: out.filter(i => !i.read).length });
  } catch (err) {
    console.error('Notifications error:', err);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// POST /api/users/notifications/read   { keys: [...] }  or  { all: true }
router.post('/read', authenticate, async (req, res) => {
  try {
    const db = getDb();
    let keys = Array.isArray(req.body?.keys) ? req.body.keys.map(String) : [];
    if (req.body?.all) keys = (await build(req.user.id)).map(i => i.key);
    for (const k of keys.slice(0, 100)) {
      await db.prepare('INSERT INTO notification_reads (user_id, nkey) VALUES (?, ?) ON CONFLICT (user_id, nkey) DO NOTHING').run(req.user.id, k.slice(0, 200));
    }
    res.json({ ok: true });
  } catch (err) {
    console.error('Notifications read error:', err);
    res.status(500).json({ error: 'Internal server error' });
  }
});

module.exports = router;
