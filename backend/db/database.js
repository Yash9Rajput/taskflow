const path = require('path');
const fs   = require('fs');
const DB_PATH = path.join(__dirname, '..', 'taskflow.db');
let _proxy = null;

function getDb() {
  if (!_proxy) throw new Error('DB not ready');
  return _proxy;
}

async function initDb() {
  if (process.env.DATABASE_URL) {
    await initPostgres();
  } else {
    await initSqlite();
  }
}

async function initPostgres() {
  const { Pool } = require('pg');
  const pool = new Pool({ connectionString: process.env.DATABASE_URL, ssl: { rejectUnauthorized: false } });
  await pool.query('SELECT 1');
  _proxy = {
    prepare: (sql) => ({
      async get(...p) { const r = await pool.query(sql.replace(/\?/g,(_,i)=>`$${i+1}`), p.flat()); return r.rows[0]; },
      async all(...p) { const r = await pool.query(sql.replace(/\?/g,(_,i)=>`$${i+1}`), p.flat()); return r.rows; },
      async run(...p) { await pool.query(sql.replace(/\?/g,(_,i)=>`$${i+1}`), p.flat()); return {changes:1}; },
    }),
    async exec(sql) { await pool.query(sql); },
  };
  // Fix placeholder conversion
  _proxy.prepare = (sql) => {
    let i=0; const pg = sql.replace(/\?/g,()=>`$${++i}`);
    return {
      async get(...p)  { const r=await pool.query(pg,p.flat()); return r.rows[0]; },
      async all(...p)  { const r=await pool.query(pg,p.flat()); return r.rows; },
      async run(...p)  { await pool.query(pg,p.flat()); return {changes:1}; },
    };
  };
  await pool.query(`
    CREATE TABLE IF NOT EXISTS users (id TEXT PRIMARY KEY,name TEXT NOT NULL,email TEXT UNIQUE NOT NULL,password TEXT NOT NULL,role TEXT NOT NULL DEFAULT 'member',created_at TIMESTAMPTZ NOT NULL DEFAULT NOW());
    CREATE TABLE IF NOT EXISTS projects (id TEXT PRIMARY KEY,name TEXT NOT NULL,description TEXT DEFAULT '',created_by TEXT NOT NULL,created_at TIMESTAMPTZ NOT NULL DEFAULT NOW());
    CREATE TABLE IF NOT EXISTS project_members (project_id TEXT NOT NULL,user_id TEXT NOT NULL,PRIMARY KEY(project_id,user_id));
    CREATE TABLE IF NOT EXISTS tasks (id TEXT PRIMARY KEY,project_id TEXT,title TEXT NOT NULL,description TEXT DEFAULT '',status TEXT NOT NULL DEFAULT 'todo',priority TEXT NOT NULL DEFAULT 'medium',assignee_id TEXT,due_date TEXT,created_by TEXT NOT NULL,created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW());
  `);
  // Migration: drop NOT NULL on project_id for already-deployed DBs
  try { await pool.query('ALTER TABLE tasks ALTER COLUMN project_id DROP NOT NULL'); console.log('Migration: project_id nullable'); } catch(e) { /* already nullable or fresh DB */ }
  // ── Profile columns (safe to run on every start) ───────────────────────────
  const PROFILE_COLS = ['handle TEXT','bio TEXT','country TEXT','college TEXT','degree TEXT','branch TEXT','grad_year TEXT','github TEXT','linkedin TEXT','website TEXT','skills TEXT','avatar TEXT','card_public INTEGER DEFAULT 0','cover_color TEXT','cover_image TEXT'];
  for (const c of PROFILE_COLS) {
    try { await pool.query(`ALTER TABLE users ADD COLUMN IF NOT EXISTS ${c}`); }
    catch (e) { console.error('Profile column migration failed:', c, e.message); }
  }
  try { await pool.query('CREATE UNIQUE INDEX IF NOT EXISTS users_handle_uq ON users (LOWER(handle)) WHERE handle IS NOT NULL'); } catch (e) { console.error('handle index:', e.message); }
  // Google sign-in users have no password
  try { await pool.query('ALTER TABLE users ALTER COLUMN password DROP NOT NULL'); } catch (e) { /* already nullable */ }
  // Fingerprint / passkey login credentials
  await pool.query(`CREATE TABLE IF NOT EXISTS webauthn_credentials (id TEXT PRIMARY KEY, user_id TEXT NOT NULL, public_key TEXT NOT NULL, counter BIGINT NOT NULL DEFAULT 0, transports TEXT, name TEXT, created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(), last_used_at TIMESTAMPTZ)`);
  try { await pool.query('CREATE INDEX IF NOT EXISTS webauthn_user_idx ON webauthn_credentials (user_id)'); } catch (e) { /* ignore */ }
  // Clean up membership rows that point to projects which no longer exist (they inflated the project count)
  try { await pool.query('DELETE FROM project_members WHERE project_id NOT IN (SELECT id FROM projects)'); } catch (e) { console.error('orphan cleanup:', e.message); }
  // VoiceBox feedback + notification read-state
  await pool.query(`CREATE TABLE IF NOT EXISTS feedback (id TEXT PRIMARY KEY, user_id TEXT, name TEXT, email TEXT, subject TEXT NOT NULL, message TEXT NOT NULL, created_at TIMESTAMPTZ NOT NULL DEFAULT NOW())`);
  await pool.query(`CREATE TABLE IF NOT EXISTS notification_reads (user_id TEXT NOT NULL, nkey TEXT NOT NULL, PRIMARY KEY (user_id, nkey))`);
  await pool.query(`CREATE TABLE IF NOT EXISTS notifications (id TEXT PRIMARY KEY, user_id TEXT NOT NULL, type TEXT NOT NULL, title TEXT NOT NULL, body TEXT NOT NULL, link TEXT, is_read INTEGER NOT NULL DEFAULT 0, created_at TIMESTAMPTZ NOT NULL DEFAULT NOW())`);
  try { await pool.query('CREATE INDEX IF NOT EXISTS notifications_user_idx ON notifications (user_id, created_at)'); } catch (e) { /* ignore */ }
  await pool.query(`CREATE TABLE IF NOT EXISTS notification_dismissed (user_id TEXT NOT NULL, nkey TEXT NOT NULL, PRIMARY KEY (user_id, nkey))`);
  await pool.query(`CREATE TABLE IF NOT EXISTS notif_snap (user_id TEXT NOT NULL, kind TEXT NOT NULL, ref TEXT NOT NULL, sig TEXT, label TEXT, PRIMARY KEY (user_id, kind, ref))`);
  for (const c of ['reply TEXT', 'replied_at TIMESTAMPTZ', 'replied_by TEXT', 'archived INTEGER NOT NULL DEFAULT 0']) {
    try { await pool.query(`ALTER TABLE feedback ADD COLUMN IF NOT EXISTS ${c}`); } catch (e) { /* ignore */ }
  }
  await pool.query(`CREATE TABLE IF NOT EXISTS meetings (id TEXT PRIMARY KEY, code TEXT UNIQUE NOT NULL, title TEXT, host_id TEXT NOT NULL, kind TEXT NOT NULL, start_at TEXT, duration_min INTEGER, notes TEXT, created_at TIMESTAMPTZ NOT NULL DEFAULT NOW())`);
  await pool.query(`CREATE TABLE IF NOT EXISTS meeting_guests (meeting_id TEXT NOT NULL, user_id TEXT NOT NULL, PRIMARY KEY (meeting_id, user_id))`);
  // Official developer accounts always have the admin role
  try { await pool.query("UPDATE users SET role = 'admin' WHERE LOWER(email) IN ('ry1555530@gmail.com', 'taskflow.invite@gmail.com', 'taskflowinvite@gmail.com')"); } catch (e) { console.error('dev role:', e.message); }
  console.log('PostgreSQL ready');
}

async function initSqlite() {
  const initSqlJs = require('sql.js');
  const SQL = await initSqlJs();
  const rawDb = fs.existsSync(DB_PATH) ? new SQL.Database(fs.readFileSync(DB_PATH)) : new SQL.Database();
  const persist = () => fs.writeFileSync(DB_PATH, Buffer.from(rawDb.export()));
  _proxy = {
    prepare: (sql) => {
      const isWrite = /^\s*(INSERT|UPDATE|DELETE)/i.test(sql);
      return {
        get(...p) { const r=rawDb.exec(sql,p.flat()); if(!r.length||!r[0].values.length)return undefined; const{columns,values}=r[0]; return Object.fromEntries(columns.map((c,i)=>[c,values[0][i]])); },
        all(...p) { const r=rawDb.exec(sql,p.flat()); if(!r.length)return[]; const{columns,values}=r[0]; return values.map(row=>Object.fromEntries(columns.map((c,i)=>[c,row[i]]))); },
        run(...p) { rawDb.run(sql,p.flat()); if(isWrite)persist(); return{changes:rawDb.getRowsModified()}; },
      };
    },
    exec(sql) { rawDb.run(sql); persist(); },
  };
  rawDb.run(`CREATE TABLE IF NOT EXISTS users(id TEXT PRIMARY KEY,name TEXT NOT NULL,email TEXT UNIQUE NOT NULL,password TEXT NOT NULL,role TEXT NOT NULL DEFAULT 'member',created_at TEXT NOT NULL DEFAULT(datetime('now')));CREATE TABLE IF NOT EXISTS projects(id TEXT PRIMARY KEY,name TEXT NOT NULL,description TEXT DEFAULT'',created_by TEXT NOT NULL,created_at TEXT NOT NULL DEFAULT(datetime('now')));CREATE TABLE IF NOT EXISTS project_members(project_id TEXT NOT NULL,user_id TEXT NOT NULL,PRIMARY KEY(project_id,user_id));CREATE TABLE IF NOT EXISTS tasks(id TEXT PRIMARY KEY,project_id TEXT,title TEXT NOT NULL,description TEXT DEFAULT'',status TEXT NOT NULL DEFAULT'todo',priority TEXT NOT NULL DEFAULT'medium',assignee_id TEXT,due_date TEXT,created_by TEXT NOT NULL,created_at TEXT NOT NULL DEFAULT(datetime('now')),updated_at TEXT NOT NULL DEFAULT(datetime('now')));`);
  for (const c of ['handle TEXT','bio TEXT','country TEXT','college TEXT','degree TEXT','branch TEXT','grad_year TEXT','github TEXT','linkedin TEXT','website TEXT','skills TEXT','avatar TEXT','card_public INTEGER DEFAULT 0','cover_color TEXT','cover_image TEXT']) {
    try { rawDb.run(`ALTER TABLE users ADD COLUMN ${c}`); } catch (e) { /* column exists */ }
  }
  rawDb.run(`CREATE TABLE IF NOT EXISTS webauthn_credentials(id TEXT PRIMARY KEY,user_id TEXT NOT NULL,public_key TEXT NOT NULL,counter INTEGER NOT NULL DEFAULT 0,transports TEXT,name TEXT,created_at TEXT NOT NULL DEFAULT(datetime('now')),last_used_at TEXT)`);
  try { rawDb.run('DELETE FROM project_members WHERE project_id NOT IN (SELECT id FROM projects)'); } catch (e) { /* ignore */ }
  rawDb.run(`CREATE TABLE IF NOT EXISTS feedback(id TEXT PRIMARY KEY,user_id TEXT,name TEXT,email TEXT,subject TEXT NOT NULL,message TEXT NOT NULL,created_at TEXT NOT NULL DEFAULT(datetime('now')))`);
  rawDb.run(`CREATE TABLE IF NOT EXISTS notification_reads(user_id TEXT NOT NULL,nkey TEXT NOT NULL,PRIMARY KEY(user_id,nkey))`);
  rawDb.run(`CREATE TABLE IF NOT EXISTS notifications(id TEXT PRIMARY KEY,user_id TEXT NOT NULL,type TEXT NOT NULL,title TEXT NOT NULL,body TEXT NOT NULL,link TEXT,is_read INTEGER NOT NULL DEFAULT 0,created_at TEXT NOT NULL DEFAULT(datetime('now')))`);
  rawDb.run(`CREATE TABLE IF NOT EXISTS notification_dismissed(user_id TEXT NOT NULL,nkey TEXT NOT NULL,PRIMARY KEY(user_id,nkey))`);
  rawDb.run(`CREATE TABLE IF NOT EXISTS notif_snap(user_id TEXT NOT NULL,kind TEXT NOT NULL,ref TEXT NOT NULL,sig TEXT,label TEXT,PRIMARY KEY(user_id,kind,ref))`);
  for (const c of ['reply TEXT', 'replied_at TEXT', 'replied_by TEXT', 'archived INTEGER NOT NULL DEFAULT 0']) {
    try { rawDb.run(`ALTER TABLE feedback ADD COLUMN ${c}`); } catch (e) { /* column exists */ }
  }
  rawDb.run(`CREATE TABLE IF NOT EXISTS meetings(id TEXT PRIMARY KEY,code TEXT UNIQUE NOT NULL,title TEXT,host_id TEXT NOT NULL,kind TEXT NOT NULL,start_at TEXT,duration_min INTEGER,notes TEXT,created_at TEXT NOT NULL DEFAULT(datetime('now')))`);
  rawDb.run(`CREATE TABLE IF NOT EXISTS meeting_guests(meeting_id TEXT NOT NULL,user_id TEXT NOT NULL,PRIMARY KEY(meeting_id,user_id))`);
  try { rawDb.run("UPDATE users SET role = 'admin' WHERE LOWER(email) IN ('ry1555530@gmail.com', 'taskflow.invite@gmail.com', 'taskflowinvite@gmail.com')"); } catch (e) { /* ignore */ }
  persist();
  console.log('SQLite ready (sql.js)');
}

module.exports = { getDb, initDb };
