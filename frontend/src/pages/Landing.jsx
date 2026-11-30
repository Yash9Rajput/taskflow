import React, { useCallback, useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import BrandLogo from '../components/BrandLogo';
import Footer from '../components/Footer';
import Icon from '../components/Icons';
import './landing.css';

/* ───────────── small helpers ───────────── */

// fades/slides elements in the first time they scroll into view
function useReveal(root) {
  useEffect(() => {
    const els = root.current ? root.current.querySelectorAll('.rv') : [];
    if (typeof IntersectionObserver === 'undefined') { els.forEach(e => e.classList.add('in')); return undefined; }
    const io = new IntersectionObserver((list) => {
      list.forEach(en => { if (en.isIntersecting) { en.target.classList.add('in'); io.unobserve(en.target); } });
    }, { threshold: 0.12, rootMargin: '0px 0px -6% 0px' });
    els.forEach(e => io.observe(e));
    return () => io.disconnect();
  }, [root]);
}

function Counter({ to, suffix = '', prefix = '' }) {
  const ref = useRef(null);
  const [v, setV] = useState(0);
  useEffect(() => {
    const el = ref.current; if (!el) return undefined;
    let raf, started = false;
    const run = () => {
      const t0 = performance.now(), dur = 1400;
      const step = (t) => { const k = Math.min(1, (t - t0) / dur); setV(Math.round(to * (1 - Math.pow(1 - k, 3)))); if (k < 1) raf = requestAnimationFrame(step); };
      raf = requestAnimationFrame(step);
    };
    if (typeof IntersectionObserver === 'undefined') { setV(to); return undefined; }
    const io = new IntersectionObserver(([en]) => { if (en.isIntersecting && !started) { started = true; run(); io.disconnect(); } }, { threshold: 0.5 });
    io.observe(el);
    return () => { io.disconnect(); cancelAnimationFrame(raf); };
  }, [to]);
  return <span ref={ref}>{prefix}{v}{suffix}</span>;
}

const WORDS = ['plan', 'track', 'ship', 'meet', 'collaborate'];
function RotatingWord() {
  const [i, setI] = useState(0);
  useEffect(() => { const id = setInterval(() => setI(n => (n + 1) % WORDS.length), 2200); return () => clearInterval(id); }, []);
  return <span className="lp-rot" aria-live="polite"><span key={i} className="lp-rot-word">{WORDS[i]}</span></span>;
}

const goTo = (id) => { const el = document.getElementById(id); if (el) el.scrollIntoView({ behavior: 'smooth', block: 'start' }); };

/* ───────────── product mock-ups (pure HTML/CSS, so they never go out of date or fail to load) ───────────── */

const Av = ({ c, t }) => <span className="mk-av" style={{ background: c }}>{t}</span>;

function BoardMock() {
  const cols = [
    { n: 'To do', c: '#94a3b8', cards: [['Design onboarding', 'High', '#f43f5e', 'A', '#6366f1'], ['Write API docs', 'Low', '#10b981', 'R', '#ec4899']] },
    { n: 'In progress', c: '#f59e0b', cards: [['Build meeting room', 'High', '#f43f5e', 'Y', '#8b5cf6'], ['Fix login bug', 'Med', '#f59e0b', 'S', '#06b6d4'], ['Sprint planning', 'Med', '#f59e0b', 'A', '#6366f1']] },
    { n: 'Done', c: '#10b981', cards: [['Set up database', 'Low', '#10b981', 'Y', '#8b5cf6'], ['Launch beta', 'High', '#f43f5e', 'R', '#ec4899']] },
  ];
  return (
    <div className="mk-board">
      {cols.map((col, ci) => (
        <div key={col.n} className="mk-col">
          <div className="mk-col-h"><i style={{ background: col.c }} />{col.n}<b>{col.cards.length}</b></div>
          {col.cards.map((cd, i) => (
            <div key={cd[0]} className="mk-card" style={{ animationDelay: `${(ci * 3 + i) * 0.35}s` }}>
              <div className="mk-card-t">{cd[0]}</div>
              <div className="mk-card-f"><span className="mk-tag" style={{ color: cd[2], background: `${cd[2]}22` }}>{cd[1]}</span><Av c={cd[4]} t={cd[3]} /></div>
            </div>
          ))}
        </div>
      ))}
    </div>
  );
}

function DashMock() {
  return (
    <div className="mk-dash">
      <div className="mk-stats">
        {[['Tasks', '24', '#6366f1'], ['Done', '17', '#10b981'], ['Overdue', '2', '#f43f5e'], ['Projects', '5', '#f59e0b']].map(s => (
          <div key={s[0]} className="mk-stat"><small>{s[0]}</small><b style={{ color: s[2] }}>{s[1]}</b></div>
        ))}
      </div>
      <div className="mk-dash-row">
        <div className="mk-panel">
          <div className="mk-panel-h">Weekly progress</div>
          <div className="mk-bars">{[40, 62, 48, 80, 66, 92, 74].map((h, i) => <span key={i} style={{ height: `${h}%`, animationDelay: `${i * 0.1}s` }} />)}</div>
        </div>
        <div className="mk-panel mk-ring-p">
          <div className="mk-ring"><svg viewBox="0 0 36 36"><circle cx="18" cy="18" r="15.5" fill="none" stroke="rgba(255,255,255,.1)" strokeWidth="3.4" /><circle cx="18" cy="18" r="15.5" fill="none" stroke="url(#lg1)" strokeWidth="3.4" strokeLinecap="round" strokeDasharray="97.4" strokeDashoffset="28" transform="rotate(-90 18 18)" /><defs><linearGradient id="lg1"><stop offset="0" stopColor="#6366f1" /><stop offset="1" stopColor="#c084fc" /></linearGradient></defs></svg><b>71%</b></div>
          <small>Completed</small>
        </div>
      </div>
      <div className="mk-panel">
        <div className="mk-panel-h">Due soon</div>
        {[['Prepare demo', 'Today', '#f43f5e'], ['Review pull request', 'Tomorrow', '#f59e0b'], ['Team retro', 'Friday', '#6366f1']].map(r => (
          <div key={r[0]} className="mk-line"><i style={{ background: r[2] }} />{r[0]}<em>{r[1]}</em></div>
        ))}
      </div>
    </div>
  );
}

function AIMock() {
  return (
    <div className="mk-chat">
      <div className="mk-bub me">Break “Launch the new website” into tasks for my team</div>
      <div className="mk-bub ai">
        <div className="mk-ai-h"><Icon name="sparkle" size={14} /> TaskFlow AI</div>
        {['Finalise homepage copy', 'Design hero & feature sections', 'Set up hosting and domain', 'QA on mobile and desktop', 'Announce to the team'].map((t, i) => (
          <div key={t} className="mk-ai-row" style={{ animationDelay: `${0.6 + i * 0.45}s` }}><Icon name="check" size={13} />{t}</div>
        ))}
        <div className="mk-ai-btn">Add all to project</div>
      </div>
      <div className="mk-typing"><span /><span /><span /></div>
    </div>
  );
}

function MeetMock() {
  const t = [['Yash', '#6366f1'], ['Aarav', '#ec4899'], ['Riya', '#10b981'], ['Sam', '#f59e0b']];
  return (
    <div className="mk-meet">
      <div className="mk-tiles">
        {t.map((p, i) => (
          <div key={p[0]} className="mk-tile" style={{ background: `linear-gradient(150deg, ${p[1]}55, #14141e)` }}>
            <span className="mk-big" style={{ background: p[1] }}>{p[0][0]}</span>
            <small>{p[0]}</small>
            {i === 1 && <span className="mk-hand">✋</span>}
          </div>
        ))}
        <span className="mk-react r1">🎉</span><span className="mk-react r2">👏</span><span className="mk-react r3">💖</span>
      </div>
      <div className="mk-ctrls">{['mic', 'video', 'smile', 'present', 'hand', 'chat'].map(n => <span key={n}><Icon name={n} size={16} /></span>)}<span className="end"><Icon name="hangup" size={16} /></span></div>
    </div>
  );
}

function TeamMock() {
  return (
    <div className="mk-team">
      <div className="mk-panel">
        <div className="mk-panel-h">Project · Website launch</div>
        {[['Yash', 'Owner', '#8b5cf6', 88], ['Aarav', 'Member', '#ec4899', 64], ['Riya', 'Member', '#10b981', 47], ['Sam', 'Member', '#f59e0b', 72]].map((m, i) => (
          <div key={m[0]} className="mk-member"><Av c={m[2]} t={m[0][0]} /><span>{m[0]}<small>{m[1]}</small></span>
            <div className="mk-meter"><i style={{ width: `${m[3]}%`, animationDelay: `${i * 0.15}s` }} /></div></div>
        ))}
      </div>
      <div className="mk-toast"><span><Icon name="bell" size={15} /></span><div><b>Riya completed a task</b><small>“Design hero section” · just now</small></div></div>
    </div>
  );
}

function NotesMock() {
  return (
    <div className="mk-notes">
      {[['Sprint ideas', 'Voice notes, shared boards, dark mode…', '#6366f1'], ['Meeting notes', 'Action items agreed with the team', '#ec4899'], ['Launch checklist', 'Domain · SSL · analytics · announce', '#10b981'], ['Research', 'Competitor features to review', '#f59e0b']].map((n, i) => (
        <div key={n[0]} className="mk-note" style={{ borderTopColor: n[2], animationDelay: `${i * 0.2}s` }}><b>{n[0]}</b><span>{n[1]}</span></div>
      ))}
    </div>
  );
}

function Frame({ children, title = 'taskflow.app' }) {
  return (
    <div className="lp-frame">
      <div className="lp-frame-bar"><i /><i /><i /><span>{title}</span></div>
      <div className="lp-frame-body">{children}</div>
    </div>
  );
}

/* ───────────── slideshow ───────────── */
const SLIDES = [
  { k: 'Dashboard', t: 'Everything at a glance', d: 'Open TaskFlow and instantly see what is due, what is overdue and how your week is going.', m: <DashMock /> },
  { k: 'Tasks', t: 'Boards your whole team understands', d: 'Move work from To do to Done with priorities, owners and due dates on every card.', m: <BoardMock /> },
  { k: 'AI', t: 'An AI assistant that plans with you', d: 'Describe a goal and get a ready-to-use task list — add it to your project in one click.', m: <AIMock /> },
  { k: 'Orbit', t: 'Meet your team, right inside TaskFlow', d: 'Video meetings with screen sharing, reactions, raise-hand and polished backgrounds.', m: <MeetMock /> },
  { k: 'Teams', t: 'Stay in sync without the chasing', d: 'Invite teammates to projects and get live notifications when work moves forward.', m: <TeamMock /> },
];

function Slideshow() {
  const [i, setI] = useState(0);
  const [hold, setHold] = useState(false);
  const n = SLIDES.length;
  const go = useCallback((k) => setI(((k % n) + n) % n), [n]);
  useEffect(() => {
    if (hold) return undefined;
    const id = setInterval(() => setI(v => (v + 1) % n), 5200);
    return () => clearInterval(id);
  }, [hold, i, n]);
  return (
    <div className="lp-show" onMouseEnter={() => setHold(true)} onMouseLeave={() => setHold(false)} aria-roledescription="carousel" aria-label="TaskFlow in action">
      <div className="lp-show-tabs" role="tablist">
        {SLIDES.map((s, k) => (
          <button key={s.k} type="button" role="tab" aria-selected={k === i} className={k === i ? 'on' : ''} onClick={() => go(k)}>{s.k}</button>
        ))}
      </div>
      <div className="lp-show-stage">
        {SLIDES.map((s, k) => (
          <div key={s.k} className={`lp-slide${k === i ? ' on' : k === (i - 1 + n) % n ? ' prev' : ''}`} aria-hidden={k !== i}>
            <div className="lp-slide-copy"><span className="lp-kicker">{String(k + 1).padStart(2, '0')} / {String(n).padStart(2, '0')}</span><h3>{s.t}</h3><p>{s.d}</p></div>
            <Frame>{s.m}</Frame>
          </div>
        ))}
      </div>
      <div className="lp-show-ctl">
        <button type="button" onClick={() => go(i - 1)} aria-label="Previous slide"><span style={{ transform: 'rotate(180deg)', display: 'flex' }}><Icon name="chevron" size={18} /></span></button>
        <div className="lp-dots">{SLIDES.map((s, k) => <button key={s.k} type="button" className={k === i ? 'on' : ''} onClick={() => go(k)} aria-label={`Go to slide ${k + 1}`}>{k === i && !hold ? <i key={i} /> : null}</button>)}</div>
        <button type="button" onClick={() => go(i + 1)} aria-label="Next slide"><Icon name="chevron" size={18} /></button>
      </div>
    </div>
  );
}

/* ───────────── content ───────────── */
const FEATURES = [
  ['folder', 'Projects', 'Organise work into projects, invite teammates and keep everything for a goal in one place.', '#6366f1'],
  ['tasks', 'Smart tasks', 'Statuses, priorities, due dates and owners. See what is on your plate in a click.', '#8b5cf6'],
  ['sparkle', 'AI assistant', 'Turn an idea into a plan. Let AI draft tasks, summarise and suggest next steps.', '#ec4899'],
  ['video', 'Orbit meetings', 'Instant or scheduled video calls with screen share, reactions and raise hand.', '#06b6d4'],
  ['bell', 'Live notifications', 'Know the moment a task is assigned, completed or a meeting starts.', '#f59e0b'],
  ['notes', 'Notes', 'Capture ideas and meeting notes next to the work they belong to.', '#10b981'],
  ['team', 'Teams', 'See who is working on what, with roles and progress at a glance.', '#f43f5e'],
  ['voice', 'VoiceBox', 'Share feedback straight with the developer and get a reply back in the app.', '#a78bfa'],
];

const STEPS = [
  ['01', 'Create your account', 'Sign up in seconds with email or Google. No credit card, nothing to install.'],
  ['02', 'Set up a project', 'Add tasks, set priorities and due dates, and invite the people you work with.'],
  ['03', 'Work together', 'Chat, meet in Orbit, get notified and watch your progress grow.'],
];

/* ───────────── page ───────────── */
export default function Landing() {
  const navigate = useNavigate();
  const root = useRef(null);
  const [scrolled, setScrolled] = useState(false);
  useReveal(root);
  useEffect(() => {
    const f = () => setScrolled(window.scrollY > 12);
    f(); window.addEventListener('scroll', f, { passive: true });
    return () => window.removeEventListener('scroll', f);
  }, []);
  const start = () => navigate('/login');

  return (
    <div className="lp" ref={root}>
      <header className={`lp-nav${scrolled ? ' solid' : ''}`}>
        <a className="lp-brand" href="/" onClick={(e) => { e.preventDefault(); window.scrollTo({ top: 0, behavior: 'smooth' }); }} aria-label="TaskFlow">
          <BrandLogo size={30} /><span>TaskFlow</span>
        </a>
        <nav className="lp-nav-r" aria-label="Main">
          <button type="button" className="lp-link" onClick={() => goTo('features')}>Features</button>
          <button type="button" className="lp-btn sm" onClick={start}>Get started</button>
        </nav>
      </header>

      {/* hero */}
      <section className="lp-hero">
        <div className="lp-orb o1" /><div className="lp-orb o2" /><div className="lp-orb o3" /><div className="lp-grid" />
        <div className="lp-hero-in">
          <div className="lp-hero-copy">
            <span className="lp-pill rv"><i />Tasks · Teams · AI · Meetings — all in one place</span>
            <h1 className="rv d1">One workspace to <RotatingWord /> your team’s work</h1>
            <p className="rv d2">TaskFlow brings projects, tasks, notes, AI planning and video meetings together, so your team spends less time juggling tools and more time getting things done.</p>
            <div className="lp-cta rv d3">
              <button type="button" className="lp-btn" onClick={start}>Get started <span className="lp-arr"><Icon name="chevron" size={16} /></span></button>
              <button type="button" className="lp-btn ghost" onClick={() => goTo('features')}>See features</button>
            </div>
            <div className="lp-hero-note rv d4"><Icon name="check" size={15} /> Free to use <Icon name="check" size={15} /> No installation <Icon name="check" size={15} /> Works on any device</div>
          </div>
          <div className="lp-hero-vis rv d2">
            <Frame><BoardMock /></Frame>
            <div className="lp-float f1"><span className="ic g"><Icon name="check" size={15} /></span><div><b>Task completed</b><small>Launch beta · Riya</small></div></div>
            <div className="lp-float f2"><span className="ic v"><Icon name="video" size={15} /></span><div><b>Team meeting is live</b><small>4 people joined</small></div></div>
            <div className="lp-float f3"><span className="ic p"><Icon name="sparkle" size={15} /></span><div><b>AI suggested 5 tasks</b><small>Add to project</small></div></div>
          </div>
        </div>
        <button type="button" className="lp-scroll" onClick={() => goTo('showcase')} aria-label="Scroll down"><span /></button>
      </section>

      {/* marquee */}
      <div className="lp-marq" aria-hidden="true">
        <div className="lp-marq-track">
          {[0, 1].map(k => (
            <div key={k} className="lp-marq-set">
              {['Projects', 'Tasks', 'Teams', 'Notes', 'AI assistant', 'Orbit meetings', 'Screen sharing', 'Notifications', 'Profile cards', 'VoiceBox'].map(w => <span key={w}><Icon name="sparkle" size={13} />{w}</span>)}
            </div>
          ))}
        </div>
      </div>

      {/* slideshow */}
      <section className="lp-sec" id="showcase">
        <div className="lp-head rv"><span className="lp-kicker">See it in action</span><h2>Built for the way teams really work</h2><p>A quick tour of what you get the moment you sign in.</p></div>
        <div className="rv d1"><Slideshow /></div>
      </section>

      {/* features */}
      <section className="lp-sec alt" id="features">
        <div className="lp-head rv"><span className="lp-kicker">Features</span><h2>Everything your team needs, nothing it doesn’t</h2><p>Simple tools that work together — so there is one place to plan, talk and finish.</p></div>
        <div className="lp-fgrid">
          {FEATURES.map((f, i) => (
            <article key={f[1]} className={`lp-fcard rv d${(i % 4) + 1}`} style={{ '--c': f[3] }}>
              <span className="lp-ficon"><Icon name={f[0]} size={22} /></span>
              <h3>{f[1]}</h3><p>{f[2]}</p>
            </article>
          ))}
        </div>
      </section>

      {/* deep dives */}
      <section className="lp-sec">
        <div className="lp-dive">
          <div className="lp-dive-copy rv"><span className="lp-kicker">Tasks &amp; projects</span><h2>Clarity on who does what, and by when</h2>
            <ul><li><Icon name="check" size={16} />Priorities, statuses and due dates on every task</li><li><Icon name="check" size={16} />Overdue and due-soon alerts so nothing slips</li><li><Icon name="check" size={16} />Invite teammates to a project in seconds</li></ul>
            <button type="button" className="lp-btn" onClick={start}>Start organising</button></div>
          <div className="lp-dive-vis rv d2"><Frame><BoardMock /></Frame></div>
        </div>
        <div className="lp-dive rev">
          <div className="lp-dive-copy rv"><span className="lp-kicker">AI planning</span><h2>Go from a blank page to a plan</h2>
            <ul><li><Icon name="check" size={16} />Describe a goal in plain words</li><li><Icon name="check" size={16} />Get a ready task list you can edit</li><li><Icon name="check" size={16} />Save hours of planning every week</li></ul>
            <button type="button" className="lp-btn" onClick={start}>Try the AI assistant</button></div>
          <div className="lp-dive-vis rv d2"><Frame title="taskflow.app/ai"><AIMock /></Frame></div>
        </div>
        <div className="lp-dive">
          <div className="lp-dive-copy rv"><span className="lp-kicker">Orbit meetings</span><h2>Talk it through, face to face</h2>
            <ul><li><Icon name="check" size={16} />Instant, scheduled or link-based meetings</li><li><Icon name="check" size={16} />Share your screen, raise a hand, send reactions</li><li><Icon name="check" size={16} />Pick a background and look your best</li></ul>
            <button type="button" className="lp-btn" onClick={start}>Host a meeting</button></div>
          <div className="lp-dive-vis rv d2"><Frame title="taskflow.app/orbit"><MeetMock /></Frame></div>
        </div>
      </section>

      {/* steps */}
      <section className="lp-sec alt">
        <div className="lp-head rv"><span className="lp-kicker">How it works</span><h2>Up and running in three steps</h2></div>
        <div className="lp-steps">
          {STEPS.map((s, i) => (
            <div key={s[0]} className={`lp-step rv d${i + 1}`}><span className="lp-step-n">{s[0]}</span><h3>{s[1]}</h3><p>{s[2]}</p></div>
          ))}
        </div>
      </section>

      {/* numbers */}
      <section className="lp-sec">
        <div className="lp-nums rv">
          <div><b><Counter to={8} /></b><span>tools in one workspace</span></div>
          <div><b><Counter to={8} suffix="" /></b><span>people per Orbit meeting</span></div>
          <div><b><Counter to={0} prefix="$" /></b><span>to get started</span></div>
          <div><b><Counter to={24} suffix="/7" /></b><span>access from any device</span></div>
        </div>
      </section>

      {/* final call to action */}
      <section className="lp-sec">
        <div className="lp-final rv">
          <div className="lp-orb o1" /><div className="lp-orb o2" />
          <h2>Ready to bring your team together?</h2>
          <p>Create your free account and run your first project in minutes.</p>
          <button type="button" className="lp-btn big" onClick={start}>Get started <span className="lp-arr"><Icon name="chevron" size={18} /></span></button>
        </div>
      </section>

      <Footer logo />
    </div>
  );
}
