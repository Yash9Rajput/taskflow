import React from 'react';
import { NavLink, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import BrandLogo from './BrandLogo';
import Icon from './Icons';

// Group label (small, faded) → page. Dashboard sits at the top with no label.
const SECTIONS = [
  { label: null,              to: '/',         text: 'Dashboard', icon: 'home' },
  { label: 'Project Hub',     to: '/projects', text: 'Projects',  icon: 'folder' },
  { label: 'Tasks Overview',  to: '/tasks',    text: 'Tasks',     icon: 'tasks' },
  { label: 'Team Workspace',  to: '/team',     text: 'Team',      icon: 'team' },
  { label: 'FlowSphere',      to: '/orbit',    text: 'Syncora',   icon: 'video' },
  { label: 'Activity Feed',   to: '/notes',    text: 'Notes',     icon: 'notes' },
  { label: 'FlowPilot',       to: '/ai',       text: 'TaskFlow AI', icon: 'sparkle' },
  { label: 'VoiceBox',        to: '/feedback', text: 'Feedback',  icon: 'voice' },
];

export default function Sidebar({ collapsed, mobile, open, onClose }) {
  const { logout } = useAuth();
  const navigate = useNavigate();
  const slim = collapsed && !mobile;            // icon-only mode (desktop)

  const signOut = () => { onClose?.(); logout(); navigate('/login'); };

  return (
    <>
      {mobile && open && <div className="tf-backdrop" onClick={onClose} />}
      <aside className={`tf-sidebar${slim ? ' slim' : ''}${mobile ? ' mobile' : ''}${mobile && open ? ' open' : ''}`} aria-label="Main navigation">
        <NavLink to="/" className="tf-side-brand" onClick={onClose} title="TaskFlow">
          <BrandLogo size={slim ? 26 : 30} />
          {!slim && <span className="tf-side-brand-text">TaskFlow</span>}
        </NavLink>

        <nav className="tf-side-nav">
          {SECTIONS.map(s => (
            <div key={s.to} className="tf-side-group">
              {s.label && (slim ? <div className="tf-side-rule" /> : <div className="tf-side-label"><span>{s.label}</span><i /></div>)}
              <NavLink to={s.to} end={s.to === '/'} onClick={onClose} title={s.text}
                className={({ isActive }) => `tf-side-link${isActive ? ' active' : ''}`}>
                <Icon name={s.icon} size={19} />
                {!slim && <span>{s.text}</span>}
              </NavLink>
            </div>
          ))}
        </nav>

        <div className="tf-side-foot">
          <button type="button" className="tf-side-link danger" onClick={signOut} title="Sign out">
            <Icon name="logout" size={19} />
            {!slim && <span>Sign out</span>}
          </button>
        </div>
      </aside>
    </>
  );
}
