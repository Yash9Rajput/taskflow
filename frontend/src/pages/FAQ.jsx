import React, { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import Icon from '../components/Icons';

const GROUPS = [
  { id: 'start', icon: '🚀', title: 'Getting Started', sub: 'Basics about TaskFlow and your account', items: [
    ['Is TaskFlow free to use?', 'Yes. You can create an account and use every feature at no cost.'],
    ['How do I sign in?', 'Use your email and password, continue with Google, or — once you turn it on in Edit Profile → Accounts — sign in with your fingerprint, face or screen lock.'],
    ['I forgot my password. What now?', 'Choose “Forgot password?” on the login page. We will send a reset link to your email.'],
    ['Can I use TaskFlow on mobile?', 'Yes. The layout adapts to phones and tablets, and the sidebar turns into a menu you open with the button in the top bar.'],
  ]},
  { id: 'work', icon: '📋', title: 'Projects & Tasks', sub: 'Organising and tracking work', items: [
    ['How do projects and tasks fit together?', 'A project is a workspace for a goal. Tasks live inside projects, each with a priority, due date, status and an assignee. The Dashboard summarises all of it.'],
    ['What do the notifications tell me?', 'The bell in the top bar shows tasks assigned to you, tasks due within two days and tasks that are overdue. Open one to jump to your tasks, or use “Mark all as read”.'],
    ['What does “Overdue” mean?', 'A task is overdue when its due date has passed and it is not marked as done.'],
  ]},
  { id: 'team', icon: '👥', title: 'Team & Roles', sub: 'Who can do what', items: [
    ['What is the difference between Admin and Member?', 'Admins create, edit and delete projects and tasks and manage team roles. Members work inside the projects they belong to and update the tasks assigned to them.'],
    ['What is the Developer badge?', 'It marks the people who build and maintain TaskFlow. It does not change what you can do in your own workspace.'],
  ]},
  { id: 'ai', icon: '✦', title: 'Notes & FlowPilot AI', sub: 'Writing things down and getting help', items: [
    ['Where are my notes stored?', 'Notes, including their attachments, are saved in your browser on the device you use. That keeps them private and fast, but they do not follow you to another device or browser.'],
    ['How does FlowPilot (the AI assistant) work?', 'You chat with it like a teammate: ask for study plans, task breakdowns, code help or summaries. You can also attach an image and ask about it. It runs on open AI models served through Groq.'],
    ['Are my AI chats saved?', 'Chats are kept in your browser for your account so you can come back to them. Clearing your browser data removes them.'],
    ['Why does the AI sometimes ask me to wait?', 'The free AI service has a per-minute limit. If you hit it, wait a few seconds and send your message again.'],
  ]},
  { id: 'profile', icon: '🪪', title: 'Profile & Account', sub: 'Your photo, banner and security', items: [
    ['How do I change my photo or banner?', 'Open your profile menu (top right) → Edit Profile. Basic Info has your photo with a crop tool; the Banner tab lets you pick a colour or upload your own wallpaper.'],
    ['What is the Profile Card?', 'A shareable card with your photo, username and stats. Download it as an image or turn on the public link in Visibility so others can open it.'],
    ['How do I add fingerprint sign-in?', 'Edit Profile → Accounts → Fingerprint Login → Enable. It works on devices that have a fingerprint sensor, face unlock or screen lock.'],
    ['Can I delete my account?', 'Yes, from Edit Profile → Accounts → Delete Account. It is permanent: your projects, tasks and data are erased. Your email can later be used to sign up again, but the new account starts empty.'],
  ]},
  { id: 'safe', icon: '🔒', title: 'Privacy & Security', sub: 'How your information is handled', items: [
    ['Is my data safe?', 'Passwords are stored only as secure hashes, connections use HTTPS and sessions use signed tokens. Fingerprint data never leaves your device. See the Privacy page for details.'],
    ['Who can see my profile?', 'Only you, unless you turn on the public card link in Visibility. You can switch it off again at any time.'],
  ]},
];

export default function FAQ() {
  const [openGroup, setOpenGroup] = useState('start');
  const [openQ, setOpenQ] = useState(null);
  const [term, setTerm] = useState('');

  const filtered = useMemo(() => {
    const t = term.trim().toLowerCase();
    if (!t) return GROUPS;
    return GROUPS.map(g => ({ ...g, items: g.items.filter(([q, a]) => (q + ' ' + a).toLowerCase().includes(t)) })).filter(g => g.items.length);
  }, [term]);
  const searching = term.trim().length > 0;

  return (
    <div className="tf-page au">
      <div className="tf-page-head">
        <h1>Frequently asked <span className="tf-grad-text">questions</span></h1>
        <p>Quick answers about projects, tasks, notes, FlowPilot and your account.</p>
      </div>

      <div style={{ position: 'relative', maxWidth: 520, margin: '0 auto 1.75rem' }}>
        <Icon name="search" size={17} style={{ position: 'absolute', left: 14, top: '50%', transform: 'translateY(-50%)', color: 'var(--text-3)' }} />
        <input value={term} onChange={e => setTerm(e.target.value)} placeholder="Search questions…" aria-label="Search questions"
          style={{ paddingLeft: 42, borderRadius: 999, width: '100%', boxSizing: 'border-box' }} />
      </div>

      {filtered.length === 0 && (
        <div className="card" style={{ padding: '2rem', textAlign: 'center', color: 'var(--text-2)' }}>
          No answers match “{term}”. Try another word, or <Link to="/contact" style={{ color: '#a5b4fc' }}>contact us</Link>.
        </div>
      )}

      {filtered.map(g => {
        const isOpen = searching || openGroup === g.id;
        return (
          <div key={g.id} className={`tf-acc${isOpen ? ' open' : ''}`}>
            <button type="button" className="tf-acc-head" onClick={() => setOpenGroup(isOpen && !searching ? null : g.id)} aria-expanded={isOpen}>
              <span className="tf-acc-ico">{g.icon}</span>
              <span style={{ flex: 1 }}>
                <span style={{ display: 'block', fontFamily: 'var(--font-d)', fontSize: 16, fontWeight: 600 }}>{g.title}</span>
                <span style={{ display: 'block', fontSize: 12.5, color: 'var(--text-2)', marginTop: 2 }}>{g.sub}</span>
              </span>
              <Icon name={isOpen ? 'minus' : 'plus'} size={18} style={{ color: 'var(--text-3)' }} />
            </button>
            {isOpen && (
              <div className="tf-acc-body">
                {g.items.map(([q, a]) => {
                  const id = g.id + q; const on = searching || openQ === id;
                  return (
                    <div className="tf-q" key={id}>
                      <button type="button" onClick={() => setOpenQ(on && !searching ? null : id)} aria-expanded={on}>
                        {q}<Icon name={on ? 'minus' : 'plus'} size={15} style={{ color: 'var(--text-3)' }} />
                      </button>
                      {on && <p>{a}</p>}
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        );
      })}

      <div className="card" style={{ padding: '1.5rem', textAlign: 'center', marginTop: '1.5rem' }}>
        <div style={{ fontFamily: 'var(--font-d)', fontSize: 17, fontWeight: 600, marginBottom: 4 }}>Still have a question?</div>
        <div style={{ fontSize: 13.5, color: 'var(--text-2)', marginBottom: 14 }}>We are happy to help.</div>
        <Link to="/contact" className="btn btn-primary" style={{ textDecoration: 'none' }}>Contact us</Link>
      </div>
    </div>
  );
}
