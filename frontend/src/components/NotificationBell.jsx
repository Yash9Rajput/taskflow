import React, { useCallback, useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import api from '../api';
import Icon from './Icons';

const META = {
  overdue:  { icon: 'alert',  color: '#f87171', bg: 'rgba(239,68,68,0.14)' },
  due:      { icon: 'clock',  color: '#fbbf24', bg: 'rgba(245,158,11,0.14)' },
  assigned: { icon: 'tasks',  color: '#a5b4fc', bg: 'rgba(99,102,241,0.16)' },
  task:     { icon: 'tasks',  color: '#a5b4fc', bg: 'rgba(99,102,241,0.16)' },
  project:  { icon: 'folder', color: '#67e8f9', bg: 'rgba(6,182,212,0.14)' },
  team:     { icon: 'team',   color: '#34d399', bg: 'rgba(16,185,129,0.14)' },
  meeting:  { icon: 'video',  color: '#f472b6', bg: 'rgba(236,72,153,0.14)' },
  feedback: { icon: 'mail',   color: '#fbbf24', bg: 'rgba(245,158,11,0.14)' },
};

export default function NotificationBell() {
  const navigate = useNavigate();
  const [open, setOpen] = useState(false);
  const [items, setItems] = useState([]);
  const [unread, setUnread] = useState(0);
  const [loaded, setLoaded] = useState(false);
  const ref = useRef(null);

  const load = useCallback(async () => {
    try {
      const { data } = await api.get('/users/notifications');
      setItems(data.items || []); setUnread(data.unread || 0);
    } catch { /* keep what we have */ }
    finally { setLoaded(true); }
  }, []);

  useEffect(() => {
    load();
    const id = setInterval(load, 60000);
    const onFocus = () => load();
    window.addEventListener('focus', onFocus);
    // When the user changes something themselves, record it as already seen so it is not reported back to them.
    const ic = api.interceptors.response.use((res) => {
      const m = (res.config?.method || 'get').toLowerCase(), u = res.config?.url || '';
      if (m !== 'get' && /(^|\/)(tasks|projects)(\/|$|\?)/.test(u) && !u.includes('notifications')) {
        api.post('/users/notifications/sync').then(load).catch(() => {});
      }
      return res;
    });
    return () => { clearInterval(id); window.removeEventListener('focus', onFocus); api.interceptors.response.eject(ic); };
  }, [load]);
  useEffect(() => {
    const h = (e) => { if (ref.current && !ref.current.contains(e.target)) setOpen(false); };
    document.addEventListener('mousedown', h); return () => document.removeEventListener('mousedown', h);
  }, []);

  const markRead = async (keys) => {
    setItems(list => list.map(i => (keys === 'all' || keys.includes(i.key)) ? { ...i, read: true } : i));
    setUnread(u => keys === 'all' ? 0 : Math.max(0, u - keys.length));
    try { await api.post('/users/notifications/read', keys === 'all' ? { all: true } : { keys }); } catch { /* ignore */ }
  };

  const dismiss = async (keys) => {
    const set = keys === 'all' ? null : new Set(keys);
    const gone = items.filter(i => !set || set.has(i.key));
    setItems(list => list.filter(i => set && !set.has(i.key)));
    setUnread(u => Math.max(0, u - gone.filter(i => !i.read).length));
    try { await api.post('/users/notifications/dismiss', keys === 'all' ? { all: true } : { keys }); } catch { load(); }
  };

  const go = (n) => { if (!n.read) markRead([n.key]); setOpen(false); navigate(n.link || '/tasks'); };

  return (
    <div ref={ref} style={{ position: 'relative' }}>
      <button type="button" className="tf-icon-btn" aria-label={`Notifications${unread ? `, ${unread} unread` : ''}`} title="Notifications"
        onClick={() => { setOpen(o => !o); if (!open) load(); }}>
        <Icon name="bell" size={18} />
        {unread > 0 && <span className="tf-badge">{unread > 9 ? '9+' : unread}</span>}
      </button>

      {open && (
        <div className="tf-pop tf-notif" role="dialog" aria-label="Notifications">
          <div className="tf-notif-head">
            <div style={{ fontFamily: 'var(--font-d)', fontWeight: 600, fontSize: 15 }}>Notifications</div>
            <div style={{ display: 'flex', gap: 14 }}>
              {unread > 0 && <button type="button" className="tf-link-btn" onClick={() => markRead('all')}>Mark all as read</button>}
              {items.length > 0 && <button type="button" className="tf-link-btn" onClick={() => dismiss('all')}>Clear all</button>}
            </div>
          </div>
          <div className="tf-notif-list">
            {!loaded && <div className="tf-notif-empty">Loading…</div>}
            {loaded && items.length === 0 && (
              <div className="tf-notif-empty">
                <Icon name="check" size={22} style={{ color: '#34d399', marginBottom: 6 }} />
                <div>You're all caught up</div>
                <div style={{ fontSize: 12, color: 'var(--text-3)', marginTop: 3 }}>Project, task and team updates will show here.</div>
              </div>
            )}
            {items.map(n => {
              const m = META[n.type] || META.assigned;
              return (
                <div key={n.key} role="button" tabIndex={0} className={`tf-notif-item${n.read ? '' : ' unread'}`} onClick={() => go(n)}
                  onKeyDown={(e) => { if (e.key === 'Enter') go(n); }}>
                  <span className="tf-notif-ico" style={{ background: m.bg, color: m.color }}><Icon name={m.icon} size={16} /></span>
                  <span style={{ flex: 1, minWidth: 0, textAlign: 'left' }}>
                    <span style={{ display: 'block', fontSize: 13, fontWeight: 600, color: 'var(--text)' }}>{n.title}</span>
                    <span style={{ display: 'block', fontSize: 12, color: 'var(--text-2)', lineHeight: 1.45, marginTop: 2 }}>{n.text}</span>
                  </span>
                  {!n.read && <span className="tf-dot" />}
                  <button type="button" className="tf-x" aria-label="Dismiss notification" title="Dismiss"
                    onClick={(e) => { e.stopPropagation(); dismiss([n.key]); }}><Icon name="close" size={14} /></button>
                </div>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}
