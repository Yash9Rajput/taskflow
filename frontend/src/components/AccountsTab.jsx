import React, { useCallback, useEffect, useState } from 'react';
import api from '../api';
import { useAuth } from '../context/AuthContext';
import { passkeySupported, registerPasskey, passkeyErrorText } from './passkey';

const Label = ({ children }) => (
  <label style={{ display: 'block', fontSize: 11, fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.08em', color: 'var(--text-3)', marginBottom: 6 }}>{children}</label>
);
const Section = ({ title, hint, children, danger }) => (
  <div style={{ padding: '1.25rem 0', borderTop: '1px solid var(--border)' }}>
    <div style={{ fontFamily: 'var(--font-d)', fontSize: 17, fontWeight: 600, color: danger ? '#f87171' : 'var(--text)' }}>{title}</div>
    {hint && <div style={{ fontSize: 13, color: 'var(--text-2)', margin: '4px 0 1rem', lineHeight: 1.6 }}>{hint}</div>}
    {!hint && <div style={{ height: 12 }} />}
    {children}
  </div>
);
const Note = ({ n }) => n ? (
  <div role={n.type === 'err' ? 'alert' : 'status'} style={{ marginTop: 12, padding: '10px 14px', borderRadius: 'var(--r-sm)', fontSize: 13,
    background: n.type === 'ok' ? 'rgba(16,185,129,0.1)' : 'rgba(239,68,68,0.1)',
    border: `1px solid ${n.type === 'ok' ? 'rgba(16,185,129,0.3)' : 'rgba(239,68,68,0.3)'}`,
    color: n.type === 'ok' ? '#34d399' : '#fca5a5' }}>{n.type === 'ok' ? '✓ ' : '⚠ '}{n.text}</div>
) : null;

function PasswordInput({ value, onChange, placeholder, label, autoComplete, id }) {
  const [show, setShow] = useState(false);
  return (
    <div className="field">
      <Label>{label}</Label>
      <div style={{ position: 'relative' }}>
        <input id={id} type={show ? 'text' : 'password'} value={value} onChange={e => onChange(e.target.value)} placeholder={placeholder}
          autoComplete={autoComplete} maxLength={100} style={{ paddingRight: 44 }} />
        <button type="button" onClick={() => setShow(s => !s)} aria-label={show ? 'Hide password' : 'Show password'}
          style={{ position: 'absolute', right: 6, top: '50%', transform: 'translateY(-50%)', border: 'none', background: 'none', cursor: 'pointer', fontSize: 16, color: 'var(--text-3)', padding: 6 }}>
          {show ? '🙈' : '👁'}
        </button>
      </div>
    </div>
  );
}

// remove this user's notes + AI chats stored in this browser
async function wipeLocalData(userId) {
  try { localStorage.removeItem(`tf_ai_chats_${userId}`); localStorage.removeItem(`tf-notes-v2-${userId}`); localStorage.removeItem(`tf-notes-migrated-${userId}`); } catch { /* ignore */ }
  try {
    if (typeof indexedDB === 'undefined') return;
    await new Promise((resolve) => {
      const req = indexedDB.open('tf-notes-db', 1);
      req.onupgradeneeded = () => { req.transaction.abort(); resolve(); };   // DB never existed
      req.onerror = () => resolve();
      req.onsuccess = () => {
        const db = req.result;
        try {
          const tx = db.transaction('notes', 'readwrite');
          const cur = tx.objectStore('notes').index('userId').openCursor(IDBKeyRange.only(userId));
          cur.onsuccess = () => { const c = cur.result; if (c) { c.delete(); c.continue(); } };
          tx.oncomplete = () => { db.close(); resolve(); };
          tx.onerror = tx.onabort = () => { db.close(); resolve(); };
        } catch { db.close(); resolve(); }
      };
    });
  } catch { /* ignore */ }
}

export default function AccountsTab({ profile, onEditUsername }) {
  const { user, logout } = useAuth();
  const [sec, setSec] = useState(null);          // { has_password, passkeys }
  const [keys, setKeys] = useState([]);
  const [canBio, setCanBio] = useState(false);

  // password
  const [cur, setCur] = useState(''); const [nw, setNw] = useState(''); const [cf, setCf] = useState('');
  const [pwBusy, setPwBusy] = useState(false); const [pwNote, setPwNote] = useState(null);
  // biometric
  const [bioBusy, setBioBusy] = useState(false); const [bioNote, setBioNote] = useState(null);
  // delete
  const [delOpen, setDelOpen] = useState(false);
  const [delText, setDelText] = useState(''); const [delPw, setDelPw] = useState('');
  const [delBusy, setDelBusy] = useState(false); const [delErr, setDelErr] = useState('');

  const errText = (e, d) => e?.response?.data?.errors?.[0]?.msg || e?.response?.data?.error || e?.message || d;

  const loadSecurity = useCallback(async () => {
    try {
      const [s, k] = await Promise.all([api.get('/users/me/security'), api.get('/users/webauthn/credentials')]);
      setSec(s.data); setKeys(k.data.credentials || []);
    } catch { setSec({ has_password: true, passkeys: 0 }); }
  }, []);
  useEffect(() => { loadSecurity(); }, [loadSecurity]);
  useEffect(() => {
    let live = true;
    (async () => {
      if (!passkeySupported()) return;
      try { const ok = await window.PublicKeyCredential.isUserVerifyingPlatformAuthenticatorAvailable?.(); if (live) setCanBio(ok !== false); }
      catch { if (live) setCanBio(true); }
    })();
    return () => { live = false; };
  }, []);

  const hasPw = sec ? sec.has_password : true;

  const changePassword = async (e) => {
    e.preventDefault(); setPwNote(null);
    if (hasPw && !cur) return setPwNote({ type: 'err', text: 'Enter your original password.' });
    if (nw.length < 6) return setPwNote({ type: 'err', text: 'New password must be at least 6 characters.' });
    if (nw !== cf) return setPwNote({ type: 'err', text: 'New password and confirm password do not match.' });
    setPwBusy(true);
    try {
      await api.put('/users/me/password', { current_password: hasPw ? cur : undefined, new_password: nw });
      setCur(''); setNw(''); setCf('');
      setPwNote({ type: 'ok', text: hasPw ? 'Password updated.' : 'Password set. You can now log in with your email and password too.' });
      loadSecurity();
    } catch (err) { setPwNote({ type: 'err', text: errText(err, 'Could not update the password.') }); }
    finally { setPwBusy(false); }
  };

  const addBiometric = async () => {
    setBioBusy(true); setBioNote(null);
    try {
      const ua = navigator.userAgent;
      const name = /Android/i.test(ua) ? 'Android device' : /iPhone|iPad/i.test(ua) ? 'iPhone / iPad' : /Mac/i.test(ua) ? 'Mac' : /Windows/i.test(ua) ? 'Windows PC' : 'This device';
      await registerPasskey(name);
      setBioNote({ type: 'ok', text: 'Fingerprint login is on for this device. Next time, choose “Sign in with fingerprint” on the login page.' });
      loadSecurity();
    } catch (err) { setBioNote({ type: 'err', text: passkeyErrorText(err) }); }
    finally { setBioBusy(false); }
  };
  const removeKey = async (id) => {
    setBioBusy(true); setBioNote(null);
    try { await api.delete(`/users/webauthn/credentials/${encodeURIComponent(id)}`); setBioNote({ type: 'ok', text: 'Device removed.' }); await loadSecurity(); }
    catch (err) { setBioNote({ type: 'err', text: errText(err, 'Could not remove that device.') }); }
    finally { setBioBusy(false); }
  };

  const confirmOk = delText === profile.handle && (!hasPw || delPw.length > 0);
  const doDelete = async () => {
    setDelBusy(true); setDelErr('');
    try {
      await api.delete('/users/me', { data: { confirm: delText, password: hasPw ? delPw : undefined } });
      await wipeLocalData(user?.id);
      logout();                          // clears the session and returns to the login page
    } catch (err) { setDelErr(errText(err, 'Could not delete the account.')); setDelBusy(false); }
  };

  return (
    <>
      <h2 style={{ fontFamily: 'var(--font-d)', fontSize: 22, fontWeight: 700 }}>Accounts</h2>
      <p style={{ fontSize: 13, color: 'var(--text-2)', marginBottom: '1rem' }}>Manage your sign-in details and account.</p>

      <Section title="Account Information">
        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12 }} className="ep-two">
          <div className="field">
            <Label>Username</Label>
            <div style={{ display: 'flex', gap: 8 }}>
              <input value={profile.handle} readOnly style={{ opacity: 0.75 }} />
              <button type="button" className="btn" onClick={onEditUsername}>Edit</button>
            </div>
          </div>
          <div className="field"><Label>Email</Label><input value={profile.email} readOnly style={{ opacity: 0.6, cursor: 'not-allowed' }} /></div>
        </div>
      </Section>

      <Section title={hasPw ? 'Update Password' : 'Set a Password'}
        hint={hasPw ? 'Use at least 6 characters. Pick something you do not use anywhere else.' : 'Your account signs in with Google. You can also add a password to log in with your email.'}>
        <form onSubmit={changePassword} style={{ maxWidth: 440 }}>
          {hasPw && <PasswordInput id="pw-cur" label="Original Password" value={cur} onChange={setCur} placeholder="Enter your original password" autoComplete="current-password" />}
          <PasswordInput id="pw-new" label="New Password" value={nw} onChange={setNw} placeholder="Enter a new password" autoComplete="new-password" />
          <PasswordInput id="pw-cf" label="Confirm Password" value={cf} onChange={setCf} placeholder="Re-enter the new password" autoComplete="new-password" />
          <button className="btn btn-primary" type="submit" disabled={pwBusy}>{pwBusy ? 'Updating…' : hasPw ? 'Update Password' : 'Set Password'}</button>
          <Note n={pwNote} />
        </form>
      </Section>

      <Section title="Fingerprint Login"
        hint="Sign in by touching the fingerprint sensor (or using face / screen lock) on this device — no password to type. Your fingerprint never leaves your device.">
        {!passkeySupported() ? (
          <div style={{ fontSize: 13, color: 'var(--text-3)' }}>This browser does not support fingerprint sign-in. Try a recent Chrome, Edge, Safari or Firefox.</div>
        ) : (
          <>
            {keys.length > 0 && (
              <div style={{ display: 'flex', flexDirection: 'column', gap: 8, marginBottom: 14, maxWidth: 520 }}>
                {keys.map(k => (
                  <div key={k.id} style={{ display: 'flex', alignItems: 'center', gap: 12, padding: '10px 14px', borderRadius: 'var(--r-md)', border: '1px solid var(--border)', background: 'rgba(255,255,255,0.03)' }}>
                    <span style={{ fontSize: 20 }}>👆</span>
                    <div style={{ flex: 1, minWidth: 0 }}>
                      <div style={{ fontSize: 14, fontWeight: 600 }}>{k.name || 'Device'}</div>
                      <div style={{ fontSize: 12, color: 'var(--text-3)' }}>
                        Added {new Date(k.created_at).toLocaleDateString()}{k.last_used_at ? ` · last used ${new Date(k.last_used_at).toLocaleDateString()}` : ''}
                      </div>
                    </div>
                    <button type="button" className="btn btn-sm" disabled={bioBusy} onClick={() => removeKey(k.id)}>Remove</button>
                  </div>
                ))}
              </div>
            )}
            <button type="button" className="btn btn-primary" disabled={bioBusy || !canBio} onClick={addBiometric}>
              👆 {bioBusy ? 'Waiting for your fingerprint…' : keys.length ? 'Add another device' : 'Enable fingerprint login'}
            </button>
            {!canBio && <div style={{ fontSize: 12, color: '#fcd34d', marginTop: 8 }}>No fingerprint sensor or screen lock was found on this device.</div>}
            <Note n={bioNote} />
          </>
        )}
      </Section>

      <Section title="Delete Account" danger
        hint="Permanently remove your TaskFlow account. This cannot be undone.">
        <button type="button" className="btn" onClick={() => { setDelOpen(true); setDelText(''); setDelPw(''); setDelErr(''); }}
          style={{ borderColor: 'rgba(239,68,68,0.5)', color: '#f87171' }}>🗑 Delete Account</button>
      </Section>

      {delOpen && (
        <div className="modal-overlay" onClick={e => { if (e.target === e.currentTarget && !delBusy) setDelOpen(false); }}>
          <div className="modal-box" role="dialog" aria-modal="true" aria-label="Delete account" style={{ width: 460, maxWidth: '94vw' }}>
            <div style={{ fontFamily: 'var(--font-d)', fontSize: 19, fontWeight: 700, color: '#f87171', marginBottom: 10 }}>Delete your account?</div>
            <div style={{ fontSize: 13.5, color: 'var(--text-2)', lineHeight: 1.7, marginBottom: 14 }}>
              <strong style={{ color: 'var(--text)' }}>This is permanent.</strong> Your projects, tasks, notes and chats are erased and cannot be recovered.
              Your name and email become available again, so you can sign up afresh with them — but the new account starts empty, with nothing from this one.
            </div>
            <div className="field">
              <Label>Type your username <span style={{ color: '#f87171', textTransform: 'none', letterSpacing: 0 }}>{profile.handle}</span> to confirm</Label>
              <input value={delText} onChange={e => setDelText(e.target.value)} placeholder={profile.handle} autoComplete="off" autoFocus aria-label="Confirmation text" />
            </div>
            {hasPw && <PasswordInput id="del-pw" label="Your password" value={delPw} onChange={setDelPw} placeholder="Enter your password" autoComplete="current-password" />}
            {delErr && <div role="alert" style={{ fontSize: 13, color: '#fca5a5', marginBottom: 10 }}>⚠ {delErr}</div>}
            <div style={{ display: 'flex', gap: 10, justifyContent: 'flex-end', marginTop: 6 }}>
              <button className="btn" onClick={() => setDelOpen(false)} disabled={delBusy}>Cancel</button>
              <button className="btn" onClick={doDelete} disabled={!confirmOk || delBusy}
                style={{ background: confirmOk ? '#dc2626' : undefined, borderColor: '#dc2626', color: '#fff', opacity: confirmOk ? 1 : 0.45, cursor: confirmOk ? 'pointer' : 'not-allowed' }}>
                {delBusy ? 'Deleting…' : 'Permanently Delete'}
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
