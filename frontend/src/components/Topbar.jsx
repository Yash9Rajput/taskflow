import React, { useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { useTheme } from '../context/ThemeContext';
import { Avatar } from './UI';
import Icon from './Icons';
import NotificationBell from './NotificationBell';

const DEV_EMAILS = ['ry1555530@gmail.com', 'rajput.kyar@gmail.com'];

export default function Topbar({ onToggle, mobile }) {
  const { user, logout } = useAuth();
  const { theme, cycle } = useTheme();
  const navigate = useNavigate();
  const [open, setOpen] = useState(false);
  const ref = useRef(null);
  const isDev = DEV_EMAILS.includes(user?.email);

  useEffect(() => {
    const h = (e) => { if (ref.current && !ref.current.contains(e.target)) setOpen(false); };
    document.addEventListener('mousedown', h); return () => document.removeEventListener('mousedown', h);
  }, []);

  const go = (to) => { setOpen(false); navigate(to); };

  return (
    <header className="tf-topbar">
      <button type="button" className="tf-icon-btn" onClick={onToggle} aria-label={mobile ? 'Open menu' : 'Collapse or expand sidebar'} title="Toggle sidebar">
        <Icon name={mobile ? 'menu' : 'panel'} size={18} />
      </button>

      <div style={{ marginLeft: 'auto', display: 'flex', alignItems: 'center', gap: 8 }}>
        <div className="tf-live" title="Live data">
          <span className="pulse-dot" style={{ background: '#10b981' }} /><span>Live</span>
        </div>

        <NotificationBell />

        <button type="button" className="tf-icon-btn" onClick={cycle} title={`Theme: ${theme.name}`} aria-label="Change theme" style={{ fontSize: 16 }}>
          {theme.icon}
        </button>

        <div ref={ref} style={{ position: 'relative' }}>
          <button type="button" className="tf-avatar-btn" onClick={() => setOpen(o => !o)} aria-label="Account menu" aria-expanded={open}>
            <Avatar user={user} size={32} />
          </button>

          {open && (
            <div className="tf-pop tf-profile-pop">
              <div onClick={() => go('/profile')} style={{ padding: '1.1rem', background: 'linear-gradient(135deg,rgba(99,102,241,0.12),rgba(139,92,246,0.08))', borderBottom: '1px solid var(--border)', cursor: 'pointer' }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
                  <Avatar user={user} size={44} />
                  <div style={{ flex: 1, minWidth: 0 }}>
                    <div style={{ fontWeight: 600, fontSize: 14, color: 'var(--text)' }}>{user?.name}</div>
                    <div style={{ fontSize: 11, color: 'var(--text-2)', marginTop: 2, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{user?.email}</div>
                    <div style={{ display: 'flex', gap: 6, marginTop: 5, flexWrap: 'wrap' }}>
                      <span style={{ padding: '2px 8px', borderRadius: 999, fontSize: 10, fontWeight: 700, background: user?.role === 'admin' ? 'rgba(139,92,246,0.2)' : 'rgba(6,182,212,0.15)', color: user?.role === 'admin' ? '#c4b5fd' : '#67e8f9' }}>
                        {user?.role === 'admin' ? '👑' : '👤'} {user?.role?.toUpperCase()}
                      </span>
                      {isDev && <span style={{ padding: '2px 8px', borderRadius: 999, fontSize: 10, fontWeight: 700, background: 'rgba(16,185,129,0.15)', color: '#34d399' }}>⚡ DEV</span>}
                    </div>
                  </div>
                </div>
              </div>
              <div style={{ padding: '8px 1rem 4px', fontSize: 10, fontWeight: 700, color: 'var(--text-3)', textTransform: 'uppercase', letterSpacing: '0.1em' }}>My Account</div>
              {[
                { icon: '👤', label: 'Profile',      sub: 'View your profile',           to: '/profile' },
                { icon: '✎',  label: 'Edit Profile', sub: 'Update your photo & details', to: '/profile/edit' },
                { icon: '🪪', label: 'Profile Card', sub: 'Share your TaskFlow card',    to: '/profile/card' },
              ].map(item => (
                <div key={item.label} className="tf-menu-item" onClick={() => go(item.to)}>
                  <span style={{ fontSize: 14, width: 20, textAlign: 'center', flexShrink: 0 }}>{item.icon}</span>
                  <div style={{ flex: 1, minWidth: 0 }}>
                    <div style={{ fontSize: 13, color: 'var(--text)' }}>{item.label}</div>
                    <div style={{ fontSize: 10, color: 'var(--text-3)', marginTop: 1 }}>{item.sub}</div>
                  </div>
                </div>
              ))}
              <div style={{ borderTop: '1px solid var(--border)', padding: '0.5rem' }}>
                <div className="tf-menu-item danger" onClick={() => { setOpen(false); logout(); navigate('/login'); }}>
                  <Icon name="logout" size={16} /> Sign out
                </div>
              </div>
            </div>
          )}
        </div>
      </div>
    </header>
  );
}
