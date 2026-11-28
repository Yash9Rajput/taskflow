import React, { useEffect, useState } from 'react';
import { Link, Outlet, useLocation } from 'react-router-dom';
import Sidebar from './Sidebar';
import Topbar from './Topbar';
import Footer from './Footer';
import CursorGlow from './CursorGlow';
import BrandLogo from './BrandLogo';
import './layout.css';

const KEY = 'tf_sidebar_collapsed';
const MOBILE_AT = 900;

// Signed-in layout: sidebar on the left, top bar + page + footer filling the rest.
export default function AppShell() {
  const [collapsed, setCollapsed] = useState(() => { try { return localStorage.getItem(KEY) === '1'; } catch { return false; } });
  const [mobile, setMobile] = useState(typeof window !== 'undefined' && window.innerWidth <= MOBILE_AT);
  const [open, setOpen] = useState(false);
  const { pathname } = useLocation();

  useEffect(() => {
    const on = () => { const m = window.innerWidth <= MOBILE_AT; setMobile(m); if (!m) setOpen(false); };
    window.addEventListener('resize', on); return () => window.removeEventListener('resize', on);
  }, []);
  useEffect(() => { setOpen(false); window.scrollTo(0, 0); }, [pathname]);

  const toggle = () => {
    if (mobile) { setOpen(o => !o); return; }
    setCollapsed(c => { const n = !c; try { localStorage.setItem(KEY, n ? '1' : '0'); } catch { /* ignore */ } return n; });
  };

  return (
    <div className="tf-shell">
      <CursorGlow />
      <Sidebar collapsed={collapsed} mobile={mobile} open={open} onClose={() => setOpen(false)} />
      <div className="tf-main">
        <Topbar onToggle={toggle} mobile={mobile} />
        <main className="tf-content"><Outlet /></main>
        <Footer />
      </div>
    </div>
  );
}

// Visitors who are not signed in (e.g. opening the FAQ or Privacy link): simple header, same footer.
export function GuestShell() {
  return (
    <div className="tf-guest">
      <CursorGlow />
      <header className="tf-guest-head">
        <Link to="/login" className="tf-side-brand" style={{ padding: 0, height: 'auto' }}>
          <BrandLogo size={28} /><span className="tf-side-brand-text">TaskFlow</span>
        </Link>
        <div style={{ marginLeft: 'auto', display: 'flex', gap: 8 }}>
          <Link to="/login" className="btn btn-sm" style={{ textDecoration: 'none' }}>Sign in</Link>
          <Link to="/signup" className="btn btn-primary btn-sm" style={{ textDecoration: 'none' }}>Create account</Link>
        </div>
      </header>
      <main className="tf-content" style={{ flex: 1 }}><Outlet /></main>
      <Footer />
    </div>
  );
}
