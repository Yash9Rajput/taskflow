import React, { useEffect, useState } from 'react';
import api from '../api';
import { useAuth } from '../context/AuthContext';
import Icon from '../components/Icons';
import { isDevEmail } from '../devs';

const SUBJECTS = ['TaskFlow', 'Project Hub', 'Tasks Overview', 'Team Workspace', 'Activity Feed', 'FlowPilot', 'Profile & Account', 'Others'];
const MAX = 1500;

const Label = ({ children }) => (
  <label style={{ display: 'block', fontSize: 12, fontWeight: 600, color: 'var(--text-2)', marginBottom: 6 }}>{children}</label>
);

export default function Feedback() {
  const { user } = useAuth();
  const isDev = isDevEmail(user?.email);
  const [subject, setSubject] = useState('');
  const [message, setMessage] = useState('');
  const [busy, setBusy] = useState(false);
  const [note, setNote] = useState(null);
  const [inbox, setInbox] = useState(null);      // admins only
  const [openId, setOpenId] = useState(null);
  const [draft, setDraft] = useState('');
  const [sending, setSending] = useState(false);
  const [rnote, setRnote] = useState(null);

  useEffect(() => {
    if (!isDev) return;
    api.get('/users/feedback').then(r => setInbox(r.data.feedback || [])).catch(() => setInbox([]));
  }, [isDev, note]);

  const reload = () => api.get('/users/feedback').then(r => setInbox(r.data.feedback || [])).catch(() => {});
  const remove = async (id) => {
    setInbox(l => (l || []).filter(x => x.id !== id));
    try { await api.delete(`/users/feedback/${id}`); } catch { reload(); }
  };
  const clearAll = async () => {
    if (!window.confirm('Delete all received feedback? This cannot be undone.')) return;
    setInbox([]);
    try { await api.delete('/users/feedback'); } catch { reload(); }
  };
  const toggle = (id) => { setOpenId(o => (o === id ? null : id)); setDraft(''); setRnote(null); };
  const sendReply = async (f) => {
    if (draft.trim().length < 2) return setRnote({ type: 'err', text: 'Please write a reply first.' });
    setSending(true); setRnote(null);
    try {
      const { data } = await api.post(`/users/feedback/${f.id}/reply`, { message: draft });
      setInbox(l => l.map(x => x.id === f.id ? { ...x, reply: draft.trim(), replied_at: data.replied_at } : x));
      setDraft(''); setRnote({ type: 'ok', text: `Reply emailed to ${f.email}.` });
    } catch (err) {
      setRnote({ type: 'err', text: err?.response?.data?.error || 'Could not send the reply.' });
    } finally { setSending(false); }
  };

  const submit = async (e) => {
    e.preventDefault(); setNote(null);
    if (!subject) return setNote({ type: 'err', text: 'Please choose a subject.' });
    if (message.trim().length < 10) return setNote({ type: 'err', text: 'Please write at least 10 characters.' });
    setBusy(true);
    try {
      await api.post('/users/feedback', { subject, message });
      setSubject(''); setMessage('');
      setNote({ type: 'ok', text: 'Thank you! Your message has been sent.' });
    } catch (err) {
      setNote({ type: 'err', text: err?.response?.data?.error || 'Could not send your message. Please try again.' });
    } finally { setBusy(false); }
  };

  return (
    <div className="tf-page au" style={{ maxWidth: 680 }}>
      <div className="tf-page-head">
        <h1>Voice<span className="tf-grad-text">Box</span></h1>
        <p>Tell us what works, what does not and what you would love to see next.</p>
      </div>

      <form onSubmit={submit} className="card" style={{ padding: '1.75rem' }}>
        <div className="grid-2" style={{ gap: 14, marginBottom: 14 }}>
          <div><Label>Name</Label><input value={user?.name || ''} readOnly style={{ opacity: 0.75 }} /></div>
          <div><Label>Email address</Label><input value={user?.email || ''} readOnly style={{ opacity: 0.75 }} /></div>
        </div>

        <div style={{ marginBottom: 14 }}>
          <Label>Subject</Label>
          <select value={subject} onChange={e => setSubject(e.target.value)} aria-label="Subject">
            <option value="">Select subject</option>
            {SUBJECTS.map(s => <option key={s} value={s}>{s}</option>)}
          </select>
        </div>

        <div style={{ marginBottom: 6 }}>
          <Label>Message</Label>
          <textarea value={message} onChange={e => setMessage(e.target.value.slice(0, MAX))} rows={6} aria-label="Message"
            placeholder="Write your feedback, idea or question…" style={{ resize: 'vertical', minHeight: 130 }} />
        </div>
        <div style={{ textAlign: 'right', fontSize: 11, color: 'var(--text-3)', marginBottom: 14 }}>{message.length}/{MAX}</div>

        {note && (
          <div role={note.type === 'err' ? 'alert' : 'status'} style={{ marginBottom: 14, padding: '10px 14px', borderRadius: 'var(--r-sm)', fontSize: 13,
            background: note.type === 'ok' ? 'rgba(16,185,129,0.1)' : 'rgba(239,68,68,0.1)',
            border: `1px solid ${note.type === 'ok' ? 'rgba(16,185,129,0.3)' : 'rgba(239,68,68,0.3)'}`,
            color: note.type === 'ok' ? '#34d399' : '#fca5a5' }}>{note.type === 'ok' ? '✓ ' : '⚠ '}{note.text}</div>
        )}

        <div style={{ display: 'flex', justifyContent: 'flex-end' }}>
          <button className="btn btn-primary" type="submit" disabled={busy}><Icon name="send" size={15} /> {busy ? 'Sending…' : 'Submit'}</button>
        </div>
      </form>

      {isDev && (
        <div style={{ marginTop: '2rem' }}>
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 12 }}>
            <div className="section-title" style={{ margin: 0 }}>Received feedback {inbox ? `(${inbox.length})` : ''}</div>
            {inbox && inbox.length > 0 && <button type="button" className="tf-link-btn" onClick={clearAll}>Clear all</button>}
          </div>
          {inbox && inbox.length === 0 && <div className="card" style={{ padding: '1.25rem', color: 'var(--text-2)', fontSize: 13.5 }}>Nothing yet.</div>}
          {(inbox || []).map(f => {
            const open = openId === f.id;
            return (
              <div key={f.id} className="card tf-fb-card" style={{ padding: '1rem 1.25rem', marginBottom: 10 }} onClick={() => toggle(f.id)}>
                <div style={{ display: 'flex', gap: 8, alignItems: 'center', flexWrap: 'wrap', marginBottom: 6 }}>
                  <span className="badge">{f.subject}</span>
                  <span style={{ fontSize: 13, fontWeight: 600 }}>{f.name}</span>
                  <span style={{ fontSize: 12, color: 'var(--text-3)' }}>{f.email}</span>
                  {f.reply && <span className="badge" style={{ color: '#34d399' }}>✓ Replied</span>}
                  <span style={{ fontSize: 11, color: 'var(--text-3)', marginLeft: 'auto' }}>{new Date(f.created_at).toLocaleString()}</span>
                  <button type="button" className="tf-x" aria-label="Delete feedback" title="Delete"
                    onClick={(e) => { e.stopPropagation(); remove(f.id); }}><Icon name="close" size={14} /></button>
                </div>
                <div style={{ fontSize: 13.5, color: 'var(--text-2)', lineHeight: 1.65, whiteSpace: 'pre-line', wordBreak: 'break-word' }}>{f.message}</div>

                {open && (
                  <div onClick={(e) => e.stopPropagation()} style={{ marginTop: 14, paddingTop: 14, borderTop: '1px solid var(--border)' }}>
                    {f.reply && (
                      <div style={{ marginBottom: 12, padding: '10px 14px', borderRadius: 'var(--r-sm)', background: 'rgba(16,185,129,0.08)', border: '1px solid rgba(16,185,129,0.25)', fontSize: 13, color: 'var(--text-2)', whiteSpace: 'pre-line' }}>
                        <div style={{ fontSize: 11, color: '#34d399', marginBottom: 4 }}>Your reply{f.replied_at ? ` · ${new Date(f.replied_at).toLocaleString()}` : ''}</div>
                        {f.reply}
                      </div>
                    )}
                    <Label>{f.reply ? 'Send another reply' : `Reply to ${f.name || 'sender'}`} — sent from taskflow.invite@gmail.com</Label>
                    <textarea value={draft} onChange={e => setDraft(e.target.value.slice(0, 3000))} rows={4} placeholder="Write your reply…" style={{ resize: 'vertical', minHeight: 90 }} />
                    {rnote && <div role="status" style={{ marginTop: 8, fontSize: 12.5, color: rnote.type === 'ok' ? '#34d399' : '#fca5a5' }}>{rnote.type === 'ok' ? '✓ ' : '⚠ '}{rnote.text}</div>}
                    <div style={{ display: 'flex', justifyContent: 'flex-end', marginTop: 10 }}>
                      <button type="button" className="btn btn-primary btn-sm" disabled={sending} onClick={() => sendReply(f)}><Icon name="send" size={14} /> {sending ? 'Sending…' : 'Send reply'}</button>
                    </div>
                  </div>
                )}
                {!open && <div style={{ marginTop: 8, fontSize: 11.5, color: 'var(--text-3)' }}>Click to reply</div>}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
