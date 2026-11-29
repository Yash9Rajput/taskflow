// Notifications for the bell.
//
// Two kinds of items:
//  1. DERIVED (worked out from tasks every time): overdue, due within 2 days, newly assigned to you.
//  2. STORED EVENTS (saved in `notifications`): changes inside the projects you belong to —
//     you were added to / removed from a project, a project was edited or deleted, a teammate joined or left,
//     a task was added, changed, completed or deleted.
//     Events are found by comparing what is in the database now with a per-user snapshot (`notif_snap`),
//     so no other route has to be changed.
//
// The user decides what stays: any item can be dismissed, or everything can be cleared.
const express = require('express');
const crypto = require('crypto');
const { getDb } = require('../db/database');
const { authenticate } = require('../middleware/auth');
const router = express.Router();

const DAY = 86400000;
const iso = (d) => new Date(d).toISOString().slice(0, 10);
const nice = (s) => { const t = String(s || '').replace(/[_-]/g, ' ').trim(); return t ? t.charAt(0).toUpperCase() + t.slice(1) : 'None'; };
const MAX_EVENTS = 100;

// ───────────────────────── derived items ─────────────────────────
async function derived(userId) {
  const db = getDb();
  const rows = await db.prepare(
    `SELECT t.id, t.title, t.due_date, t.created_by, t.created_at, p.name AS project_name, u.name AS creator_name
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

  // scheduled meetings (Orbit): reminders the same day, shortly before, and while live
  try {
    const since = new Date(now - 8 * 3600000).toISOString();
    const ms = await db.prepare(
      `SELECT id, code, title, start_at, duration_min FROM meetings
        WHERE kind = 'scheduled' AND start_at >= ?
          AND (host_id = ? OR id IN (SELECT meeting_id FROM meeting_guests WHERE user_id = ?))`
    ).all(since, userId, userId);
    const left = (ms_) => { const m = Math.max(1, Math.round(ms_ / 60000)); return m >= 60 ? `${Math.floor(m / 60)} h${m % 60 ? ` ${m % 60} min` : ''}` : `${m} min`; };
    for (const m of ms) {
      const start = Date.parse(m.start_at), end = start + (m.duration_min || 60) * 60000, diff = start - now;
      if (!start || now > end) continue;
      const link = `/meet/${m.code}`, t = m.title || 'Meeting';
      if (diff > 15 * 60000 && diff <= 12 * 3600000) items.push({ key: `meet:${m.id}:today`, type: 'meeting', title: 'Meeting today', text: `“${t}” starts in ${left(diff)}.`, link, time: start, rank: 1 });
      else if (diff > 0 && diff <= 15 * 60000) items.push({ key: `meet:${m.id}:soon`, type: 'meeting', title: 'Meeting starting soon', text: `“${t}” starts in ${left(diff)}. Tap to join.`, link, time: start, rank: 0 });
      else if (diff <= 0) items.push({ key: `meet:${m.id}:live`, type: 'meeting', title: 'Meeting is live', text: `“${t}” is happening now. Tap to join.`, link, time: start, rank: 0 });
    }
  } catch (e) { /* meetings table not ready yet */ }
  return items;
}

// ───────────────────────── change detection ─────────────────────────
const locks = new Map();                       // one sync per user at a time
function withLock(userId, fn) {
  const prev = locks.get(userId) || Promise.resolve();
  const next = prev.catch(() => {}).then(fn);
  locks.set(userId, next);
  next.finally(() => { if (locks.get(userId) === next) locks.delete(userId); }).catch(() => {});
  return next;
}

async function currentState(db, userId) {
  const projects = await db.prepare(
    `SELECT DISTINCT p.id, p.name, p.description, p.created_by, cu.name AS creator_name
       FROM projects p
       LEFT JOIN users cu ON cu.id = p.created_by
      WHERE p.created_by = ? OR p.id IN (SELECT project_id FROM project_members WHERE user_id = ?)`
  ).all(userId, userId);
  const ids = projects.map(p => p.id);
  let members = [], tasks = [];
  if (ids.length) {
    const ph = ids.map(() => '?').join(',');
    members = await db.prepare(
      `SELECT pm.project_id, pm.user_id, u.name FROM project_members pm LEFT JOIN users u ON u.id = pm.user_id WHERE pm.project_id IN (${ph})`
    ).all(...ids);
    tasks = await db.prepare(
      `SELECT t.id, t.project_id, t.title, t.status, t.priority, t.assignee_id, t.due_date, a.name AS assignee_name
         FROM tasks t LEFT JOIN users a ON a.id = t.assignee_id WHERE t.project_id IN (${ph})`
    ).all(...ids);
  }
  // tasks assigned to me outside those projects (so changes to them are noticed too)
  const mine = await db.prepare(
    `SELECT t.id, t.project_id, t.title, t.status, t.priority, t.assignee_id, t.due_date, a.name AS assignee_name
       FROM tasks t LEFT JOIN users a ON a.id = t.assignee_id WHERE t.assignee_id = ?`
  ).all(userId);
  const seen = new Set(tasks.map(t => t.id));
  for (const t of mine) if (!seen.has(t.id)) tasks.push(t);
  return { projects, members, tasks };
}

async function syncUser(userId, { silent = false } = {}) {
  return withLock(userId, async () => {
    const db = getDb();
    const snapRows = await db.prepare('SELECT kind, ref, sig, label FROM notif_snap WHERE user_id = ?').all(userId);
    const snap = { proj: new Map(), mem: new Map(), task: new Map() };
    let initialised = false;
    for (const r of snapRows) {
      if (r.kind === 'init') initialised = true;
      else if (snap[r.kind]) snap[r.kind].set(r.ref, r);
    }
    const cur = await currentState(db, userId);
    const events = [];
    const add = (type, title, text, link) => events.push({ type, title, text, link });

    if (initialised && !silent) {
      const projName = new Map(cur.projects.map(p => [p.id, p.name]));
      const curProj = new Map(cur.projects.map(p => [p.id, p]));
      const newProjects = new Set();

      // projects
      for (const p of cur.projects) {
        const old = snap.proj.get(p.id);
        if (!old) {
          newProjects.add(p.id);
          if (p.created_by !== userId) add('project', 'Added to a project', `You were added to “${p.name}”${p.creator_name ? ` (created by ${p.creator_name})` : ''}.`, '/projects');
        } else if (old.sig !== `${p.name}|${p.description || ''}`) {
          const renamed = old.label && old.label !== p.name;
          add('project', 'Project updated', renamed ? `“${old.label}” was renamed to “${p.name}”.` : `Details of “${p.name}” were changed.`, '/projects');
        }
      }
      for (const [pid, old] of snap.proj) {
        if (curProj.has(pid)) continue;
        const still = await db.prepare('SELECT id FROM projects WHERE id = ?').get(pid);
        if (still) add('project', 'Removed from a project', `You are no longer a member of “${old.label || 'a project'}”.`, '/projects');
        else add('project', 'Project deleted', `“${old.label || 'A project'}” was deleted.`, '/projects');
      }

      // teammates
      const curMem = new Map(cur.members.map(m => [`${m.project_id}:${m.user_id}`, m]));
      for (const [k, m] of curMem) {
        if (m.user_id === userId || snap.mem.has(k) || newProjects.has(m.project_id)) continue;
        add('team', 'Team updated', `${m.name || 'A teammate'} joined “${projName.get(m.project_id) || 'your project'}”.`, '/team');
      }
      for (const [k, old] of snap.mem) {
        if (curMem.has(k)) continue;
        const pid = k.split(':')[0];
        if (!curProj.has(pid) || old.label === '__me__') continue;
        add('team', 'Team updated', `${old.label || 'A teammate'} is no longer in “${projName.get(pid) || 'your project'}”.`, '/team');
      }

      // tasks
      const curTask = new Map(cur.tasks.map(t => [t.id, t]));
      for (const t of cur.tasks) {
        const old = snap.task.get(t.id);
        const where = projName.get(t.project_id) ? ` in ${projName.get(t.project_id)}` : '';
        if (!old) {
          if (newProjects.has(t.project_id) || t.assignee_id === userId) continue;   // covered by other notices
          add('task', 'New task', `“${t.title}” was added${where}.`, '/tasks');
          continue;
        }
        const sig = JSON.stringify([t.title, t.status, t.priority, t.assignee_id || '', t.due_date || '']);
        if (old.sig === sig) continue;
        const before = JSON.parse(old.sig || '[]');
        const bits = [];
        if (before[1] !== t.status) bits.push(`status ${nice(before[1])} → ${nice(t.status)}`);
        if (before[2] !== t.priority) bits.push(`priority ${nice(before[2])} → ${nice(t.priority)}`);
        if ((before[3] || '') !== (t.assignee_id || '')) bits.push(t.assignee_id === userId ? 'now assigned to you' : t.assignee_id ? `assigned to ${t.assignee_name || 'someone'}` : 'unassigned');
        if ((before[4] || '') !== (t.due_date || '')) bits.push(t.due_date ? `due ${t.due_date}` : 'due date removed');
        if (before[0] !== t.title) bits.push(`renamed from “${before[0]}”`);
        const done = before[1] !== 'done' && t.status === 'done';
        add('task', done ? 'Task completed' : 'Task updated', `“${t.title}”${where}: ${bits.join(', ') || 'details changed'}.`, '/tasks');
      }
      for (const [tid, old] of snap.task) {
        if (curTask.has(tid)) continue;
        const gone = await db.prepare('SELECT id FROM tasks WHERE id = ?').get(tid);
        if (!gone) add('task', 'Task deleted', `“${old.label || 'A task'}” was deleted.`, '/tasks');
      }
    }

    // store events
    for (const e of events) {
      await db.prepare('INSERT INTO notifications (id, user_id, type, title, body, link) VALUES (?, ?, ?, ?, ?, ?)')
        .run(crypto.randomUUID(), userId, e.type, e.title, e.text, e.link);
    }
    if (events.length) {
      await db.prepare(
        `DELETE FROM notifications WHERE user_id = ? AND id NOT IN (SELECT id FROM notifications WHERE user_id = ? ORDER BY created_at DESC LIMIT ${MAX_EVENTS})`
      ).run(userId, userId);
    }

    // refresh snapshot
    await db.prepare('DELETE FROM notif_snap WHERE user_id = ?').run(userId);
    const ins = db.prepare('INSERT INTO notif_snap (user_id, kind, ref, sig, label) VALUES (?, ?, ?, ?, ?)');
    await ins.run(userId, 'init', '1', '1', '');
    for (const p of cur.projects) await ins.run(userId, 'proj', p.id, `${p.name}|${p.description || ''}`, p.name);
    for (const m of cur.members) await ins.run(userId, 'mem', `${m.project_id}:${m.user_id}`, '1', m.user_id === userId ? '__me__' : (m.name || ''));
    for (const t of cur.tasks) await ins.run(userId, 'task', t.id, JSON.stringify([t.title, t.status, t.priority, t.assignee_id || '', t.due_date || '']), t.title);
    return events.length;
  });
}

// ───────────────────────── list ─────────────────────────
async function list(userId) {
  const db = getDb();
  const dismissed = new Set((await db.prepare('SELECT nkey FROM notification_dismissed WHERE user_id = ?').all(userId)).map(r => r.nkey));
  const reads = new Set((await db.prepare('SELECT nkey FROM notification_reads WHERE user_id = ?').all(userId)).map(r => r.nkey));
  const d = (await derived(userId)).filter(i => !dismissed.has(i.key)).map(i => ({ ...i, read: reads.has(i.key) }));
  const stored = (await db.prepare('SELECT id, type, title, body, link, is_read, created_at FROM notifications WHERE user_id = ? ORDER BY created_at DESC LIMIT 50').all(userId))
    .map(r => ({ key: `e:${r.id}`, type: r.type, title: r.title, text: r.body, link: r.link || '/tasks', time: new Date(r.created_at).getTime() || 0, rank: 2, read: !!r.is_read }));
  const items = [...d, ...stored].sort((a, b) => a.rank - b.rank || b.time - a.time).slice(0, 60);
  return { items, unread: items.filter(i => !i.read).length, derivedKeys: d.map(i => i.key) };
}

router.get('/', authenticate, async (req, res) => {
  try {
    try { await syncUser(req.user.id); } catch (e) { console.error('Notification sync error:', e.message); }
    const { items, unread } = await list(req.user.id);
    res.json({ items, unread });
  } catch (err) {
    console.error('Notifications error:', err);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// Called by the app right after the user's OWN change, so it is not reported back to them.
router.post('/sync', authenticate, async (req, res) => {
  try { await syncUser(req.user.id, { silent: true }); res.json({ ok: true }); }
  catch (err) { console.error('Notification silent sync error:', err); res.status(500).json({ error: 'Internal server error' }); }
});

const split = (keys) => ({
  events: keys.filter(k => k.startsWith('e:')).map(k => k.slice(2)),
  other: keys.filter(k => !k.startsWith('e:')),
});

// POST /read  { keys: [...] } | { all: true }
router.post('/read', authenticate, async (req, res) => {
  try {
    const db = getDb(), uid = req.user.id;
    if (req.body?.all) {
      await db.prepare('UPDATE notifications SET is_read = 1 WHERE user_id = ?').run(uid);
      for (const k of (await list(uid)).derivedKeys) {
        await db.prepare('INSERT INTO notification_reads (user_id, nkey) VALUES (?, ?) ON CONFLICT (user_id, nkey) DO NOTHING').run(uid, k);
      }
    } else {
      const keys = Array.isArray(req.body?.keys) ? req.body.keys.map(String).slice(0, 100) : [];
      const { events, other } = split(keys);
      for (const id of events) await db.prepare('UPDATE notifications SET is_read = 1 WHERE user_id = ? AND id = ?').run(uid, id);
      for (const k of other) await db.prepare('INSERT INTO notification_reads (user_id, nkey) VALUES (?, ?) ON CONFLICT (user_id, nkey) DO NOTHING').run(uid, k.slice(0, 200));
    }
    res.json({ ok: true });
  } catch (err) {
    console.error('Notifications read error:', err);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// POST /dismiss  { keys: [...] } | { all: true }   — removes notifications for this user only
router.post('/dismiss', authenticate, async (req, res) => {
  try {
    const db = getDb(), uid = req.user.id;
    const hide = (k) => db.prepare('INSERT INTO notification_dismissed (user_id, nkey) VALUES (?, ?) ON CONFLICT (user_id, nkey) DO NOTHING').run(uid, k.slice(0, 200));
    if (req.body?.all) {
      await db.prepare('DELETE FROM notifications WHERE user_id = ?').run(uid);
      for (const k of (await list(uid)).derivedKeys) await hide(k);
    } else {
      const keys = Array.isArray(req.body?.keys) ? req.body.keys.map(String).slice(0, 100) : [];
      const { events, other } = split(keys);
      for (const id of events) await db.prepare('DELETE FROM notifications WHERE user_id = ? AND id = ?').run(uid, id);
      for (const k of other) await hide(k);
    }
    res.json({ ok: true });
  } catch (err) {
    console.error('Notifications dismiss error:', err);
    res.status(500).json({ error: 'Internal server error' });
  }
});

module.exports = router;
module.exports.addNotification = async (userId, { type = 'info', title, text, link = '/' }) => {
  await getDb().prepare('INSERT INTO notifications (id, user_id, type, title, body, link) VALUES (?, ?, ?, ?, ?, ?)')
    .run(crypto.randomUUID(), userId, type, title, text, link);
};
