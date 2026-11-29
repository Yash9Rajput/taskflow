import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import api from '../api';
import { useAuth } from '../context/AuthContext';
import Icon from '../components/Icons';
import { Avatar } from '../components/UI';
import './orbit.css';

const DAY = 86400000;
const key = (d) => { const x = new Date(d); return `${x.getFullYear()}-${String(x.getMonth() + 1).padStart(2, '0')}-${String(x.getDate()).padStart(2, '0')}`; };
const startOfDay = (d) => { const x = new Date(d); x.setHours(0, 0, 0, 0); return x; };
const fmtTime = (iso) => new Date(iso).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' });
const linkOf = (code) => `${window.location.origin}/meet/${code}`;
const parseCode = (text) => {
  const m = String(text || '').toLowerCase().match(/([a-z]{3}-[a-z]{4}-[a-z]{3})/);
  return m ? m[1] : '';
};

async function copy(text) {
  try { await navigator.clipboard.writeText(text); return true; } catch {
    const t = document.createElement('textarea'); t.value = text; document.body.appendChild(t); t.select();
    let ok = false; try { ok = document.execCommand('copy'); } catch { /* ignore */ }
    document.body.removeChild(t); return ok;
  }
}

function CopyBtn({ text, label = 'Copy link' }) {
  const [done, setDone] = useState(false);
  return (
    <button type="button" className="ob-iconbtn" title={label} aria-label={label}
      onClick={async () => { if (await copy(text)) { setDone(true); setTimeout(() => setDone(false), 1500); } }}>
      <Icon name={done ? 'check' : 'copy'} size={17} />
    </button>
  );
}

function Illustration() {
  return (
    <svg width="230" height="150" viewBox="0 0 230 150" fill="none" aria-hidden="true">
      <ellipse cx="115" cy="75" rx="96" ry="34" stroke="var(--border-hi)" strokeWidth="1.5" strokeDasharray="4 6" />
      <circle cx="115" cy="75" r="40" fill="url(#og)" opacity=".95" />
      <rect x="95" y="62" width="32" height="26" rx="6" fill="#fff" opacity=".95" />
      <path d="m127 71 14-8v24l-14-8z" fill="#fff" opacity=".95" />
      <circle cx="211" cy="75" r="9" fill="#f59e0b" />
      <circle cx="30" cy="62" r="6" fill="#06b6d4" />
      <circle cx="168" cy="38" r="4" fill="#ec4899" />
      <defs><linearGradient id="og" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stopColor="#6366f1" /><stop offset="1" stopColor="#8b5cf6" /></linearGradient></defs>
    </svg>
  );
}

// ─────────────────────────── modals ───────────────────────────
function Modal({ title, onClose, children }) {
  useEffect(() => {
    const h = (e) => { if (e.key === 'Escape') onClose(); };
    window.addEventListener('keydown', h); return () => window.removeEventListener('keydown', h);
  }, [onClose]);
  return (
    <div className="ob-modal-bg" onMouseDown={(e) => { if (e.target === e.currentTarget) onClose(); }}>
      <div className="ob-modal" role="dialog" aria-modal="true" aria-label={title}>
        <div className="ob-modal-top">
          <h2>{title}</h2>
          <button type="button" className="ob-iconbtn" onClick={onClose} aria-label="Close"><Icon name="close" size={18} /></button>
        </div>
        {children}
      </div>
    </div>
  );
}

function LinkModal({ meeting, onClose, onJoin }) {
  const link = linkOf(meeting.code);
  return (
    <Modal title="Here’s your meeting link" onClose={onClose}>
      <p style={{ fontSize: 14, color: 'var(--text-2)', lineHeight: 1.6, marginBottom: 14 }}>
        Share this link with the people you want to meet with. It keeps working, so you can save it and use it whenever you like.
      </p>
      <div className="ob-linkbox"><span>{link.replace(/^https?:\/\//, '')}</span><CopyBtn text={link} /></div>
      <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 10, marginTop: 18 }}>
        <button type="button" className="btn" onClick={onClose}>Done</button>
        <button type="button" className="btn btn-primary" onClick={onJoin}>Join now</button>
      </div>
    </Modal>
  );
}

function ScheduleModal({ onClose, onCreated }) {
  const { user } = useAuth();
  const now = new Date();
  const next = new Date(Math.ceil((now.getTime() + 5 * 60000) / (30 * 60000)) * 30 * 60000);
  const [title, setTitle] = useState('');
  const [date, setDate] = useState(key(next));
  const [time, setTime] = useState(`${String(next.getHours()).padStart(2, '0')}:${String(next.getMinutes()).padStart(2, '0')}`);
  const [duration, setDuration] = useState(60);
  const [notes, setNotes] = useState('');
  const [people, setPeople] = useState([]);
  const [picked, setPicked] = useState([]);
  const [q, setQ] = useState('');
  const [err, setErr] = useState('');
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState(null);

  useEffect(() => { api.get('/users').then(r => { const a = r.data?.users || r.data; setPeople((Array.isArray(a) ? a : []).filter(u => u.id !== user?.id)); }).catch(() => {}); }, [user?.id]);

  const shown = useMemo(() => {
    const t = q.trim().toLowerCase();
    return people.filter(p => !picked.includes(p.id) && (!t || `${p.name} ${p.email}`.toLowerCase().includes(t))).slice(0, 30);
  }, [people, picked, q]);

  const save = async (e) => {
    e.preventDefault(); setErr('');
    if (!title.trim()) return setErr('Please add a title.');
    const start = new Date(`${date}T${time}`);
    if (isNaN(start)) return setErr('Please choose a date and time.');
    if (start.getTime() < Date.now() - 5 * 60000) return setErr('That time has already passed.');
    setBusy(true);
    try {
      const { data } = await api.post('/users/meetings', {
        kind: 'scheduled', title, start_at: start.toISOString(), duration_min: duration, guest_ids: picked, notes,
        when_text: start.toLocaleString([], { weekday: 'short', day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' }),
      });
      setDone(data.meeting); onCreated(data.meeting);
    } catch (e2) { setErr(e2?.response?.data?.error || 'Could not schedule the meeting.'); }
    finally { setBusy(false); }
  };

  if (done) {
    const link = linkOf(done.code);
    return (
      <Modal title="Meeting scheduled" onClose={onClose}>
        <div className="ob-ok">✓ “{done.title}” is set for {new Date(done.start_at).toLocaleString([], { weekday: 'long', day: 'numeric', month: 'long', hour: 'numeric', minute: '2-digit' })}.
          {picked.length > 0 && ` ${picked.length} teammate${picked.length > 1 ? 's were' : ' was'} notified.`}</div>
        <p style={{ fontSize: 13, color: 'var(--text-2)', marginBottom: 10 }}>Everyone invited will get a reminder in their notifications when it’s time. You can also share the link:</p>
        <div className="ob-linkbox"><span>{link.replace(/^https?:\/\//, '')}</span><CopyBtn text={link} /></div>
        <div style={{ display: 'flex', justifyContent: 'flex-end', marginTop: 18 }}><button type="button" className="btn btn-primary" onClick={onClose}>Done</button></div>
      </Modal>
    );
  }

  return (
    <Modal title="Schedule a meeting" onClose={onClose}>
      <form onSubmit={save}>
        {err && <div className="ob-err" role="alert">{err}</div>}
        <div className="ob-field">
          <label htmlFor="ob-title">Title</label>
          <input id="ob-title" value={title} onChange={e => setTitle(e.target.value.slice(0, 80))} placeholder="e.g. Sprint planning" autoFocus />
        </div>
        <div className="ob-row ob-field">
          <div><label htmlFor="ob-date">Date</label><input id="ob-date" type="date" value={date} min={key(now)} onChange={e => setDate(e.target.value)} /></div>
          <div><label htmlFor="ob-time">Starts</label><input id="ob-time" type="time" value={time} onChange={e => setTime(e.target.value)} /></div>
          <div><label htmlFor="ob-dur">Length</label>
            <select id="ob-dur" value={duration} onChange={e => setDuration(+e.target.value)}>
              {[15, 30, 45, 60, 90, 120, 180].map(m => <option key={m} value={m}>{m < 60 ? `${m} min` : `${m / 60} hr${m > 60 ? 's' : ''}`}</option>)}
            </select>
          </div>
        </div>
        <div className="ob-field">
          <label>Invite teammates <span style={{ fontWeight: 400, color: 'var(--text-3)' }}>(optional)</span></label>
          <div>{picked.map(id => { const p = people.find(x => x.id === id); return p && (
            <span key={id} className="ob-chip">{p.name}<button type="button" aria-label={`Remove ${p.name}`} onClick={() => setPicked(l => l.filter(x => x !== id))}><Icon name="close" size={13} /></button></span>
          ); })}</div>
          <input value={q} onChange={e => setQ(e.target.value)} placeholder={people.length ? 'Search your team…' : 'No teammates yet — add people to a project first'} disabled={!people.length} />
          {q && shown.length > 0 && (
            <div className="ob-people">
              {shown.map(p => (
                <div key={p.id} className="ob-person" onClick={() => { setPicked(l => [...l, p.id]); setQ(''); }}>
                  <Avatar user={p} size={26} /><span>{p.name}</span><small>{p.email}</small>
                </div>
              ))}
            </div>
          )}
        </div>
        <div className="ob-field">
          <label htmlFor="ob-notes">Notes <span style={{ fontWeight: 400, color: 'var(--text-3)' }}>(optional)</span></label>
          <textarea id="ob-notes" rows={2} value={notes} onChange={e => setNotes(e.target.value.slice(0, 500))} placeholder="Agenda or anything people should know" />
        </div>
        <p style={{ fontSize: 12, color: 'var(--text-3)', margin: '0 0 16px' }}>A meeting link is created automatically.</p>
        <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 10 }}>
          <button type="button" className="btn" onClick={onClose}>Cancel</button>
          <button type="submit" className="btn btn-primary" disabled={busy}>{busy ? 'Saving…' : 'Save'}</button>
        </div>
      </form>
    </Modal>
  );
}

// ─────────────────────────── page ───────────────────────────
export default function Orbit() {
  const navigate = useNavigate();
  const [meetings, setMeetings] = useState([]);
  const [links, setLinks] = useState([]);
  const [code, setCode] = useState('');
  const [joinErr, setJoinErr] = useState('');
  const [menu, setMenu] = useState(false);
  const [modal, setModal] = useState(null);       // {type:'link'|'schedule', meeting?}
  const [sel, setSel] = useState(startOfDay(new Date()));
  const [from, setFrom] = useState(startOfDay(new Date()));
  const [busy, setBusy] = useState(false);
  const [toast, setToast] = useState('');
  const menuRef = useRef(null);

  const load = useCallback(() => api.get('/users/meetings').then(r => { setMeetings(r.data.meetings || []); setLinks(r.data.links || []); }).catch(() => {}), []);
  useEffect(() => { load(); const id = setInterval(load, 60000); return () => clearInterval(id); }, [load]);
  useEffect(() => {
    const h = (e) => { if (menuRef.current && !menuRef.current.contains(e.target)) setMenu(false); };
    document.addEventListener('mousedown', h); return () => document.removeEventListener('mousedown', h);
  }, []);

  const days = useMemo(() => Array.from({ length: 7 }, (_, i) => new Date(from.getTime() + i * DAY)), [from]);
  const counts = useMemo(() => { const c = {}; meetings.forEach(m => { const k = key(m.start_at); c[k] = (c[k] || 0) + 1; }); return c; }, [meetings]);
  const dayList = meetings.filter(m => key(m.start_at) === key(sel));
  const isToday = key(sel) === key(new Date());

  const join = () => {
    const c = parseCode(code);
    if (!c) return setJoinErr('That doesn’t look like a meeting link or code. It should look like abc-defg-hij.');
    navigate(`/meet/${c}`);
  };
  const create = async (kind) => {
    setMenu(false); setBusy(true);
    try {
      const { data } = await api.post('/users/meetings', { kind });
      if (kind === 'instant') navigate(`/meet/${data.meeting.code}`, { state: { fresh: true } });
      else { setModal({ type: 'link', meeting: data.meeting }); load(); }
    } catch (e) { setToast(e?.response?.data?.error || 'Could not create the meeting.'); setTimeout(() => setToast(''), 4000); }
    finally { setBusy(false); }
  };
  const cancel = async (m) => {
    if (!window.confirm(`Cancel “${m.title || 'this meeting'}”? ${m.guests.length ? 'Invited teammates will be notified.' : ''}`)) return;
    setMeetings(l => l.filter(x => x.id !== m.id)); setLinks(l => l.filter(x => x.id !== m.id));
    try { await api.delete(`/users/meetings/${m.code}`); } catch { load(); }
  };

  return (
    <div className="ob-page au">
      <div className="ob-head">
        <div className="ob-mark"><Icon name="video" size={24} /></div>
        <div>
          <div className="ob-title">Orbit</div>
          <div className="ob-sub">Meetings for your team — start one now, schedule it, or join with a link.</div>
        </div>
      </div>

      <div className="ob-bar">
        <div className="ob-join">
          <span style={{ color: 'var(--text-3)', display: 'flex' }}><Icon name="keyboard" size={19} /></span>
          <input value={code} onChange={e => { setCode(e.target.value); setJoinErr(''); }} onKeyDown={e => { if (e.key === 'Enter' && code.trim()) join(); }}
            placeholder="Enter a code or link" aria-label="Meeting code or link" />
          <button type="button" onClick={join} disabled={!code.trim()}>Join</button>
        </div>
        <div className="ob-new" ref={menuRef}>
          <button type="button" className="btn btn-primary" style={{ padding: '11px 20px' }} onClick={() => setMenu(o => !o)} disabled={busy} aria-haspopup="menu" aria-expanded={menu}>
            <Icon name="plus" size={17} /> New meeting
          </button>
          {menu && (
            <div className="ob-menu" role="menu">
              <button type="button" role="menuitem" onClick={() => create('later')}><span className="ic"><Icon name="link" size={18} /></span>Create a meeting for later</button>
              <button type="button" role="menuitem" onClick={() => create('instant')}><span className="ic"><Icon name="plus" size={18} /></span>Start an instant meeting</button>
              <button type="button" role="menuitem" onClick={() => { setMenu(false); setModal({ type: 'schedule' }); }}><span className="ic"><Icon name="calendar" size={18} /></span>Schedule a meeting</button>
            </div>
          )}
        </div>
      </div>
      {joinErr && <div className="ob-err" style={{ marginTop: 10 }} role="alert">{joinErr}</div>}
      {toast && <div className="ob-err" style={{ marginTop: 10 }} role="alert">{toast}</div>}

      <div className="ob-days">
        <div className="ob-date">
          {sel.toLocaleDateString([], { weekday: 'short', month: 'short', day: 'numeric' })}
          <span style={{ color: 'var(--text-2)', display: 'flex' }}><Icon name="calendar" size={20} /></span>
          <input type="date" aria-label="Pick a date" value={key(sel)} onChange={e => { if (e.target.value) { const d = startOfDay(new Date(`${e.target.value}T00:00`)); setSel(d); setFrom(d); } }} />
        </div>
        <div className="ob-strip">
          <button type="button" className="ob-arrow" aria-label="Previous days" onClick={() => setFrom(f => new Date(f.getTime() - 7 * DAY))}><Icon name="chevron" size={18} style={{ transform: 'rotate(90deg)' }} /></button>
          {days.map(d => (
            <button type="button" key={key(d)} className={`ob-day${key(d) === key(sel) ? ' sel' : ''}`} onClick={() => setSel(d)}>
              <small>{d.toLocaleDateString([], { weekday: 'short' })}</small>
              <b>{d.getDate()}</b>
              <span className={`dot${counts[key(d)] ? '' : ' none'}`} />
            </button>
          ))}
          <button type="button" className="ob-arrow" aria-label="Next days" onClick={() => setFrom(f => new Date(f.getTime() + 7 * DAY))}><Icon name="chevron" size={18} style={{ transform: 'rotate(-90deg)' }} /></button>
        </div>
      </div>

      {dayList.length === 0 ? (
        <div className="ob-empty">
          <Illustration />
          <h3>No meetings scheduled {isToday ? 'for today' : 'for this day'}</h3>
          <p>Schedule a meeting or enjoy the free time.</p>
          <button type="button" className="btn btn-primary" onClick={() => setModal({ type: 'schedule' })}><Icon name="calendar" size={16} /> Schedule a meeting</button>
        </div>
      ) : dayList.map(m => {
        const end = new Date(new Date(m.start_at).getTime() + (m.duration_min || 60) * 60000);
        const live = Date.now() >= new Date(m.start_at).getTime() && Date.now() <= end.getTime();
        return (
          <div key={m.id} className="ob-card">
            <div className="ob-bar-accent" />
            <div className="ob-time"><b>{fmtTime(m.start_at)}</b>to {fmtTime(end)}</div>
            <div style={{ flex: 1, minWidth: 0 }}>
              <div style={{ fontFamily: 'var(--font-d)', fontWeight: 600, fontSize: 15.5, display: 'flex', gap: 8, alignItems: 'center', flexWrap: 'wrap' }}>
                {m.title}{live && <span className="badge" style={{ color: '#34d399' }}>● Live</span>}
              </div>
              <div style={{ fontSize: 12.5, color: 'var(--text-2)', marginTop: 3 }}>
                {m.is_host ? 'You’re hosting' : `Hosted by ${m.host_name}`}{m.guests.length ? ` · ${m.guests.length + 1} people` : ''}
              </div>
              {m.notes && <div style={{ fontSize: 12.5, color: 'var(--text-3)', marginTop: 4 }}>{m.notes}</div>}
            </div>
            <CopyBtn text={linkOf(m.code)} />
            {m.is_host && <button type="button" className="ob-iconbtn danger" title="Cancel meeting" aria-label="Cancel meeting" onClick={() => cancel(m)}><Icon name="trash" size={17} /></button>}
            <button type="button" className="btn btn-primary btn-sm" onClick={() => navigate(`/meet/${m.code}`)}>Join</button>
          </div>
        );
      })}

      {links.length > 0 && (
        <>
          <div className="ob-sec">Your meeting links</div>
          {links.map(m => (
            <div key={m.id} className="ob-link-row">
              <span style={{ color: 'var(--text-2)', display: 'flex' }}><Icon name="link" size={17} /></span>
              <span style={{ flex: 1, minWidth: 0, overflow: 'hidden', textOverflow: 'ellipsis' }}>{linkOf(m.code).replace(/^https?:\/\//, '')}</span>
              <CopyBtn text={linkOf(m.code)} />
              <button type="button" className="ob-iconbtn danger" title="Delete link" aria-label="Delete link" onClick={() => cancel(m)}><Icon name="trash" size={17} /></button>
              <button type="button" className="btn btn-sm" onClick={() => navigate(`/meet/${m.code}`)}>Join</button>
            </div>
          ))}
        </>
      )}

      {modal?.type === 'link' && <LinkModal meeting={modal.meeting} onClose={() => setModal(null)} onJoin={() => navigate(`/meet/${modal.meeting.code}`)} />}
      {modal?.type === 'schedule' && <ScheduleModal onClose={() => setModal(null)} onCreated={() => load()} />}
    </div>
  );
}
