import React from 'react';
import { BrowserRouter, Routes, Route, Navigate, Outlet, useLocation } from 'react-router-dom';
import { AuthProvider, useAuth } from './context/AuthContext';
import { ThemeProvider } from './context/ThemeContext';
import CursorGlow      from './components/CursorGlow';
import AppShell, { GuestShell } from './components/AppShell';

// Auth pages
import Login           from './pages/Login';
import Signup          from './pages/Signup';
import ForgotPassword  from './pages/ForgotPassword';
import ResetPassword   from './pages/ResetPassword';
import GoogleCallback  from './pages/GoogleCallback';

// App pages
import Dashboard       from './pages/Dashboard';
import Projects        from './pages/Projects';
import Tasks           from './pages/Tasks';
import Team            from './pages/Team';
import Notes           from './pages/Notes';
import AI              from './pages/AI';
import Profile         from './pages/Profile';
import EditProfile     from './pages/EditProfile';
import ProfileCard     from './pages/ProfileCard';
import PublicCard      from './pages/PublicCard';

// Static pages
import AboutTaskFlow   from './pages/AboutTaskFlow';
import AboutDeveloper  from './pages/AboutDeveloper';
import PrivacyPolicy   from './pages/PrivacyPolicy';
import FAQ             from './pages/FAQ';
import Contact         from './pages/Contact';
import Timeline        from './pages/Timeline';
import Feedback        from './pages/Feedback';
import Orbit           from './pages/Orbit';
import MeetingRoom     from './pages/MeetingRoom';
import Landing         from './pages/Landing';

import './index.css';

export const DEVELOPER_EMAIL = 'rajput.kyar@gmail.com';

// ── Layouts ───────────────────────────────────────────────────────────────────

function AppLayout() {
  const { user, loading } = useAuth();
  const { pathname } = useLocation();
  if (loading) return null;
  // visitors who open the bare website link first see the introduction page; every other private page still goes to login
  if (!user) return pathname === '/' ? <Landing /> : <Navigate to="/login" replace />;
  return <AppShell />;
}

function PublicLayout({ children }) {
  return (
    <div style={{minHeight:'100vh',background:'var(--bg)'}}>
      <CursorGlow/>
      {children}
    </div>
  );
}

// Static pages (FAQ, Privacy…) are public: signed-in users get the sidebar layout, visitors a simple header.
function StaticLayout() {
  const { user, loading } = useAuth();
  if (loading) return null;
  return user ? <AppShell /> : <GuestShell />;
}

// Full-screen pages for signed-in users (the meeting room has no sidebar)
function RequireAuth({ children }) {
  const { user, loading } = useAuth();
  if (loading) return null;
  return user ? children : <Navigate to="/login" replace />;
}

// Redirect already-logged-in users away from auth pages
function GuestOnly({ children }) {
  const { user, loading } = useAuth();
  if (loading) return null;
  if (user) return <Navigate to="/" replace />;
  return children;
}

// ── App ───────────────────────────────────────────────────────────────────────

export default function App() {
  return (
    <ThemeProvider>
      <AuthProvider>
        <BrowserRouter>
          <Routes>

            {/* ── Guest-only auth pages ───────────────────────────────────── */}
            <Route path="/login"
              element={<GuestOnly><PublicLayout><Login/></PublicLayout></GuestOnly>} />
            <Route path="/signup"
              element={<GuestOnly><PublicLayout><Signup/></PublicLayout></GuestOnly>} />
            <Route path="/forgot-password"
              element={<GuestOnly><PublicLayout><ForgotPassword/></PublicLayout></GuestOnly>} />

            {/* Reset password — accessible without login (user may not be logged in) */}
            <Route path="/reset-password"
              element={<PublicLayout><ResetPassword/></PublicLayout>} />

            {/* Google OAuth callback — no auth check needed, handled inside the component */}
            <Route path="/auth/callback"
              element={<PublicLayout><GoogleCallback/></PublicLayout>} />

            {/* Public shareable profile card — no login needed */}
            <Route path="/u/:handle"
              element={<PublicLayout><PublicCard/></PublicLayout>} />

            {/* ── Static public pages ─────────────────────────────────────── */}
            <Route element={<StaticLayout/>}>
              <Route path="/about"     element={<AboutTaskFlow/>}  />
              <Route path="/developer" element={<AboutDeveloper/>} />
              <Route path="/privacy"   element={<PrivacyPolicy/>}  />
              <Route path="/faq"       element={<FAQ/>}            />
              <Route path="/contact"   element={<Contact/>}        />
              <Route path="/timeline"  element={<Timeline/>}       />
            </Route>

            {/* ── Authenticated app ───────────────────────────────────────── */}
            <Route element={<AppLayout/>}>
              <Route path="/"         element={<Dashboard/>}  />
              <Route path="/projects" element={<Projects/>}   />
              <Route path="/tasks"    element={<Tasks/>}      />
              <Route path="/team"     element={<Team/>}       />
              <Route path="/notes"    element={<Notes/>}      />
              <Route path="/ai"       element={<AI/>}         />
              <Route path="/feedback" element={<Feedback/>}   />
              <Route path="/orbit"    element={<Orbit/>}      />
              <Route path="/profile"      element={<Profile/>}      />
              <Route path="/profile/edit" element={<EditProfile/>}  />
              <Route path="/profile/card" element={<ProfileCard/>}  />
            </Route>

            {/* Live meeting room — full screen, signed-in users only */}
            <Route path="/meet/:code" element={<RequireAuth><MeetingRoom/></RequireAuth>} />

            <Route path="*" element={<Navigate to="/" replace />} />
          </Routes>
        </BrowserRouter>
      </AuthProvider>
    </ThemeProvider>
  );
}
