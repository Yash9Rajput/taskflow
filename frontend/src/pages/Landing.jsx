import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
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
    { n: 'To do', c: '#94a3b8', cards: [['Design onboarding', 'High', '#f43f5e', 'A', '#6366f1'], ['Write API docs', 'Low', '#10b981', 'R', '#3b82f6']] },
    { n: 'In progress', c: '#f59e0b', cards: [['Build meeting room', 'High', '#f43f5e', 'Y', '#4f46e5'], ['Fix login bug', 'Med', '#f59e0b', 'S', '#06b6d4'], ['Sprint planning', 'Med', '#f59e0b', 'A', '#6366f1']] },
    { n: 'Done', c: '#10b981', cards: [['Set up database', 'Low', '#10b981', 'Y', '#4f46e5'], ['Launch beta', 'High', '#f43f5e', 'R', '#3b82f6']] },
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
          <div className="mk-ring"><svg viewBox="0 0 36 36"><circle cx="18" cy="18" r="15.5" fill="none" stroke="rgba(255,255,255,.1)" strokeWidth="3.4" /><circle cx="18" cy="18" r="15.5" fill="none" stroke="url(#lg1)" strokeWidth="3.4" strokeLinecap="round" strokeDasharray="97.4" strokeDashoffset="28" transform="rotate(-90 18 18)" /><defs><linearGradient id="lg1"><stop offset="0" stopColor="#6366f1" /><stop offset="1" stopColor="#60a5fa" /></linearGradient></defs></svg><b>71%</b></div>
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
  const t = [['Yash', '#6366f1'], ['Aarav', '#3b82f6'], ['Riya', '#10b981'], ['Sam', '#f59e0b']];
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
        {[['Yash', 'Owner', '#4f46e5', 88], ['Aarav', 'Member', '#3b82f6', 64], ['Riya', 'Member', '#10b981', 47], ['Sam', 'Member', '#f59e0b', 72]].map((m, i) => (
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
      {[['Sprint ideas', 'Voice notes, shared boards, dark mode…', '#6366f1'], ['Meeting notes', 'Action items agreed with the team', '#3b82f6'], ['Launch checklist', 'Domain · SSL · analytics · announce', '#10b981'], ['Research', 'Competitor features to review', '#f59e0b']].map((n, i) => (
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

/* ───────────── decorative backgrounds ───────────── */

// drifting network of connected dots — "a team working together"
function Constellation({ density = 15000, hue = 'rgba(129,140,248,' }) {
  const ref = useRef(null);
  useEffect(() => {
    const cv = ref.current; if (!cv) return undefined;
    const ctx = cv.getContext('2d');
    const reduce = typeof matchMedia !== 'undefined' && matchMedia('(prefers-reduced-motion: reduce)').matches;
    let w = 0, h = 0, nodes = [], raf = 0, visible = true;
    const mouse = { x: -999, y: -999 };
    const size = () => {
      const r = cv.parentElement.getBoundingClientRect(), dpr = Math.min(2, window.devicePixelRatio || 1);
      w = r.width; h = r.height; cv.width = w * dpr; cv.height = h * dpr; ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      const n = Math.min(80, Math.round((w * h) / density));
      nodes = Array.from({ length: n }, () => ({ x: Math.random() * w, y: Math.random() * h, vx: (Math.random() - .5) * .32, vy: (Math.random() - .5) * .32, r: Math.random() * 1.8 + .8, c: Math.random() < .25 }));
    };
    const draw = () => {
      ctx.clearRect(0, 0, w, h);
      nodes.forEach(n => {
        if (!reduce) { n.x += n.vx; n.y += n.vy; if (n.x < 0 || n.x > w) n.vx *= -1; if (n.y < 0 || n.y > h) n.vy *= -1; }
        const dx = n.x - mouse.x, dy = n.y - mouse.y, d = Math.hypot(dx, dy);
        if (d < 120 && !reduce) { n.x += dx / d * .6; n.y += dy / d * .6; }
      });
      for (let i = 0; i < nodes.length; i++) {
        for (let j = i + 1; j < nodes.length; j++) {
          const a = nodes[i], b = nodes[j], d = Math.hypot(a.x - b.x, a.y - b.y);
          if (d < 150) { ctx.strokeStyle = `${hue}${(1 - d / 150) * .35})`; ctx.lineWidth = .8; ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); ctx.stroke(); }
        }
      }
      nodes.forEach(n => { ctx.fillStyle = n.c ? 'rgba(103,232,249,.9)' : `${hue}.85)`; ctx.beginPath(); ctx.arc(n.x, n.y, n.r, 0, 6.283); ctx.fill(); });
      if (!reduce && visible) raf = requestAnimationFrame(draw);
    };
    size(); draw();
    const io = new IntersectionObserver(([e]) => { visible = e.isIntersecting; if (visible && !reduce) { cancelAnimationFrame(raf); raf = requestAnimationFrame(draw); } });
    io.observe(cv);
    const mv = (e) => { const r = cv.getBoundingClientRect(); mouse.x = e.clientX - r.left; mouse.y = e.clientY - r.top; };
    window.addEventListener('resize', size); window.addEventListener('pointermove', mv, { passive: true });
    return () => { cancelAnimationFrame(raf); io.disconnect(); window.removeEventListener('resize', size); window.removeEventListener('pointermove', mv); };
  }, [density, hue]);
  return <canvas ref={ref} className="lp-canvas" aria-hidden="true" />;
}

// little glass bubbles with TaskFlow icons that float upwards
const FLOATS = [['tasks', 8, 14, 0], ['bell', 20, 19, 3], ['video', 34, 16, 6], ['chat', 48, 21, 1], ['sparkle', 62, 15, 4], ['hand', 76, 20, 7], ['smile', 88, 17, 2], ['check', 14, 23, 9], ['team', 70, 24, 5]];
function FloatIcons() {
  return (
    <div className="lp-floaties" aria-hidden="true">
      {FLOATS.map(([n, x, d, dl], i) => <span key={i} style={{ left: `${x}%`, animationDuration: `${d}s`, animationDelay: `-${dl}s` }}><Icon name={n} size={18} /></span>)}
    </div>
  );
}

const Wave = ({ flip, fill }) => (
  <svg className={`lp-wave${flip ? ' flip' : ''}`} viewBox="0 0 1440 90" preserveAspectRatio="none" aria-hidden="true"><path fill={fill} d="M0,50 C180,100 360,0 560,40 C760,80 960,10 1160,45 C1280,66 1370,52 1440,36 L1440,90 L0,90 Z" /></svg>
);

/* ───────────── slideshow (auto-rotates, swipe / drag / arrows / keys / dots) ───────────── */
const SLIDES = [
  { k: 'Dashboard', t: <>Everything <em>at a glance</em></>, d: 'Open TaskFlow and instantly see what is due, what is overdue and how your week is going.', m: <DashMock /> },
  { k: 'Tasks', t: <>Boards your team <em>actually gets</em></>, d: 'Move work from To do to Done with priorities, owners and due dates on every card.', m: <BoardMock /> },
  { k: 'AI', t: <>An assistant that <em>plans with you</em></>, d: 'Describe a goal and get a ready-to-use task list — add it to your project in one click.', m: <AIMock /> },
  { k: 'Orbit', t: <>Meet your team, <em>inside TaskFlow</em></>, d: 'Video meetings with screen sharing, reactions, raise-hand and polished backgrounds.', m: <MeetMock /> },
  { k: 'Teams', t: <>Stay in sync, <em>skip the chasing</em></>, d: 'Invite teammates to projects and get live notifications when work moves forward.', m: <TeamMock /> },
];
const SLIDE_MS = 5000;

function Slideshow() {
  const [i, setI] = useState(0);
  const [drag, setDrag] = useState(false);
  const n = SLIDES.length;
  const start = useRef(null), lastWheel = useRef(0), box = useRef(null);
  const go = useCallback((k) => setI(((k % n) + n) % n), [n]);

  // keeps turning by itself; every click/swipe restarts the countdown
  useEffect(() => {
    if (drag) return undefined;
    const id = setTimeout(() => { if (!document.hidden) setI(v => (v + 1) % n); else setI(v => v); }, SLIDE_MS);
    return () => clearTimeout(id);
  }, [i, drag, n]);

  const down = (e) => { start.current = e.clientX; setDrag(true); };
  const up = (e) => {
    if (start.current == null) return;
    const dx = e.clientX - start.current; start.current = null; setDrag(false);
    if (Math.abs(dx) > 45) go(i + (dx < 0 ? 1 : -1));
  };
  const wheel = (e) => {
    if (Math.abs(e.deltaX) > Math.abs(e.deltaY) && Math.abs(e.deltaX) > 24 && Date.now() - lastWheel.current > 700) { lastWheel.current = Date.now(); go(i + (e.deltaX > 0 ? 1 : -1)); }
  };
  const key = (e) => { if (e.key === 'ArrowRight') go(i + 1); else if (e.key === 'ArrowLeft') go(i - 1); };

  return (
    <div className="lp-show" aria-roledescription="carousel" aria-label="TaskFlow in action" tabIndex={0} onKeyDown={key}>
      <div className="lp-show-tabs" role="tablist">
        {SLIDES.map((s, k) => <button key={s.k} type="button" role="tab" aria-selected={k === i} className={k === i ? 'on' : ''} onClick={() => go(k)}>{s.k}</button>)}
      </div>
      <div className={`lp-show-stage${drag ? ' drag' : ''}`} ref={box} onPointerDown={down} onPointerUp={up} onPointerCancel={up} onPointerLeave={(e) => { if (start.current != null) up(e); }} onWheel={wheel}>
        {SLIDES.map((s, k) => (
          <div key={s.k} className={`lp-slide ${k === i ? 'on' : k < i ? 'before' : 'after'}`} aria-hidden={k !== i}>
            <div className="lp-slide-copy"><span className="lp-kicker">{String(k + 1).padStart(2, '0')} / {String(n).padStart(2, '0')}</span><h3>{s.t}</h3><p>{s.d}</p></div>
            <Frame>{s.m}</Frame>
          </div>
        ))}
      </div>
      <div className="lp-show-ctl">
        <button type="button" className="lp-arrow" onClick={() => go(i - 1)} aria-label="Previous slide"><span style={{ transform: 'rotate(90deg)', display: 'flex' }}><Icon name="chevron" size={20} /></span></button>
        <div className="lp-dots">{SLIDES.map((s, k) => (
          <button key={s.k} type="button" className={k === i ? 'on' : ''} onClick={() => go(k)} aria-label={`Show ${s.k}`}>{k === i ? <i key={`${i}-${drag}`} style={{ animationDuration: `${SLIDE_MS}ms`, animationPlayState: drag ? 'paused' : 'running' }} /> : null}</button>
        ))}</div>
        <button type="button" className="lp-arrow" onClick={() => go(i + 1)} aria-label="Next slide"><span style={{ transform: 'rotate(-90deg)', display: 'flex' }}><Icon name="chevron" size={20} /></span></button>
      </div>
      <p className="lp-show-hint">Swipe, drag or use the arrows — it also turns by itself</p>
    </div>
  );
}

/* ───────────── content ───────────── */
const FEATURES = [
  ['folder', 'Projects', 'Organise work into projects, invite teammates and keep everything for a goal in one place.', '#818cf8'],
  ['tasks', 'Smart tasks', 'Statuses, priorities, due dates and owners. See what is on your plate in a click.', '#818cf8'],
  ['sparkle', 'AI assistant', 'Turn an idea into a plan. Let AI draft tasks, summarise and suggest next steps.', '#38bdf8'],
  ['video', 'Orbit meetings', 'Instant or scheduled video calls with screen share, reactions and raise hand.', '#22d3ee'],
  ['bell', 'Live notifications', 'Know the moment a task is assigned, completed or a meeting starts.', '#fbbf24'],
  ['notes', 'Notes', 'Capture ideas and meeting notes next to the work they belong to.', '#34d399'],
  ['team', 'Teams', 'See who is working on what, with roles and progress at a glance.', '#fb7185'],
  ['voice', 'VoiceBox', 'Share feedback straight with the developer and get a reply back in the app.', '#60a5fa'],
];

function StepArt({ k }) {
  if (k === 0) return (
    <div className="st-art"><div className="st-form"><i /><i /><i className="s" /><span>Create account</span></div></div>
  );
  if (k === 1) return (
    <div className="st-art"><div className="st-list">
      {['Design the homepage', 'Write launch email', 'Invite the team'].map((t, i) => <div key={t} style={{ animationDelay: `${i * .25}s` }}><u><Icon name="check" size={11} /></u>{t}</div>)}
    </div></div>
  );
  return (
    <div className="st-art"><div className="st-meet">
      <div className="st-avs">{['#6366f1', '#3b82f6', '#10b981', '#f59e0b'].map((c, i) => <b key={c} style={{ background: c }}>{'YARS'[i]}</b>)}</div>
      <div className="st-bub">Looks great — shipping today! 🎉</div>
    </div></div>
  );
}

const STEPS = [
  ['01', 'user', <>Create your <em>account</em></>, 'Sign up in seconds with email or Google. No credit card, nothing to install.'],
  ['02', 'folder', <>Set up a <em>project</em></>, 'Add tasks, set priorities and due dates, and invite the people you work with.'],
  ['03', 'team', <>Work <em>together</em></>, 'Chat, meet in Orbit, get notified and watch your progress grow.'],
];

const NUMS = [
  { to: 8, pre: '', suf: '', label: 'tools in one workspace', c: '#818cf8', art: 'grid' },
  { to: 8, pre: '', suf: '', label: 'people per Orbit meeting', c: '#38bdf8', art: 'faces' },
  { to: 0, pre: '$', suf: '', label: 'to get started', c: '#34d399', art: 'shine' },
  { to: 24, pre: '', suf: '/7', label: 'access from any device', c: '#22d3ee', art: 'clock' },
];
function NumArt({ k, c }) {
  if (k === 'grid') return <div className="nm-grid">{Array.from({ length: 8 }).map((_, i) => <i key={i} style={{ animationDelay: `${i * .15}s`, background: c }} />)}</div>;
  if (k === 'faces') return <div className="nm-faces">{['#6366f1', '#3b82f6', '#10b981', '#f59e0b', '#06b6d4'].map((x, i) => <b key={x} style={{ background: x, animationDelay: `${i * .2}s` }}>{'YARSK'[i]}</b>)}<b className="more">+3</b></div>;
  if (k === 'shine') return <div className="nm-free"><span>FREE</span></div>;
  return <div className="nm-clock"><svg viewBox="0 0 40 40"><circle cx="20" cy="20" r="17" fill="none" stroke="rgba(255,255,255,.12)" strokeWidth="3" /><circle cx="20" cy="20" r="17" fill="none" stroke={c} strokeWidth="3" strokeLinecap="round" strokeDasharray="30 77" /></svg><i /></div>;
}


/* ───────────── hero: data-flow circuit board background + a floating 3D (isometric) stack of the TaskFlow tools ───────────── */
function mulberry(seed) { let t = seed; return () => { t += 0x6D2B79F5; let r = Math.imul(t ^ (t >>> 15), 1 | t); r ^= r + Math.imul(r ^ (r >>> 7), 61 | r); return ((r ^ (r >>> 14)) >>> 0) / 4294967296; }; }
const TRACE_COLORS = ['#f472b6', '#a78bfa', '#fb923c', '#34d399'];

function HeroCircuit() {
  const traces = useMemo(() => {
    const rnd = mulberry(7);
    return Array.from({ length: 22 }, (_, i) => {
      let x = Math.round(rnd() * 1440), y = Math.round(rnd() * 900), horiz = rnd() < 0.5;
      let d = `M${x} ${y}`;
      for (let k = 0; k < 5; k++) {
        const len = Math.round((90 + rnd() * 240) * (rnd() < 0.5 ? -1 : 1));
        if (horiz) { x += len; d += `H${x}`; } else { y += len; d += `V${y}`; }
        horiz = !horiz;
      }
      return { d, x, y, c: TRACE_COLORS[i % 4], dur: 6 + rnd() * 7, delay: -rnd() * 10 };
    });
  }, []);
  return (
    <div className="hb" aria-hidden="true">
      <div className="hb-fog" />
      <svg className="hb-circuit" viewBox="0 0 1440 900" preserveAspectRatio="xMidYMid slice">
        {traces.map((t, i) => (
          <g key={i}>
            <path d={t.d} className="tr" />
            <path d={t.d} pathLength="1000" className="tr-pulse" style={{ stroke: t.c, color: t.c, animationDuration: `${t.dur}s`, animationDelay: `${t.delay}s` }} />
            <circle cx={t.x} cy={t.y} r="3.6" className="tr-node" style={{ fill: t.c, animationDelay: `${t.delay}s` }} />
          </g>
        ))}
      </svg>
      <div className="hb-vig" />
      <div className="hb-grain" />
    </div>
  );
}

const ISO = 'matrix(0.866 0.5 -0.866 0.5 0 0)';
const SLABS = [
  { y: 120, c: '#f472b6', label: 'AI assistant', art: 'ai' },
  { y: 240, c: '#a78bfa', label: 'Projects', art: 'proj' },
  { y: 360, c: '#fb923c', label: 'Tasks', art: 'task' },
  { y: 480, c: '#34d399', label: 'Orbit meetings', art: 'meet' },
];
function SlabArt({ k, c }) {
  if (k === 'ai') return (
    <g>
      <circle r="62" fill="none" stroke={c} strokeOpacity=".5" strokeDasharray="5 7"><animateTransform attributeName="transform" type="rotate" from="0" to="360" dur="14s" repeatCount="indefinite" /></circle>
      <circle r="38" fill="none" stroke={c} strokeOpacity=".35" />
      <path d="M0 -42 Q4 -6 42 0 Q4 6 0 42 Q-4 6 -42 0 Q-4 -6 0 -42Z" fill={c} />
    </g>
  );
  if (k === 'proj') return (
    <g fill={c}>{[-56, -10, 36].map((x, i) => <g key={x}>{[0, 1, 2].slice(0, i === 1 ? 3 : 2).map(j => <rect key={j} x={x} y={-58 + j * 40} width="40" height="30" rx="6" fillOpacity={0.35 + j * 0.2} />)}</g>)}</g>
  );
  if (k === 'task') return (
    <g>{[-50, -17, 16, 49].map((y, i) => <g key={y}><rect x="-66" y={y - 9} width="18" height="18" rx="5" fill={c} fillOpacity={i < 2 ? 0.95 : 0.3} /><rect x="-38" y={y - 5} width={[100, 76, 90, 58][i]} height="10" rx="5" fill={c} fillOpacity=".4" /></g>)}</g>
  );
  return (
    <g>{[[-58, -52], [4, -52], [-58, 6], [4, 6]].map(([x, y], i) => <g key={i}><rect x={x} y={y} width="54" height="46" rx="8" fill={c} fillOpacity=".28" stroke={c} strokeOpacity=".7" /><circle cx={x + 27} cy={y + 18} r="9" fill={c} /><rect x={x + 14} y={y + 31} width="26" height="6" rx="3" fill={c} fillOpacity=".7" /></g>)}</g>
  );
}

function IsoStack() {
  return (
    <svg className="iso" viewBox="0 0 660 620" role="img" aria-label="TaskFlow tools stacked together: AI assistant, projects, tasks and meetings">
      <defs>
        <radialGradient id="isoFloor" cx="50%" cy="50%" r="50%"><stop offset="0" stopColor="#fb923c" stopOpacity=".7" /><stop offset=".55" stopColor="#db2777" stopOpacity=".3" /><stop offset="1" stopColor="#7c3aed" stopOpacity="0" /></radialGradient>
        <linearGradient id="isoPillar" x1="0" x2="0" y1="0" y2="1"><stop offset="0" stopColor="#f472b6" /><stop offset=".5" stopColor="#a78bfa" /><stop offset="1" stopColor="#34d399" /></linearGradient>
        <filter id="isoGlow" x="-30%" y="-30%" width="160%" height="160%"><feGaussianBlur stdDeviation="5" result="b" /><feMerge><feMergeNode in="b" /><feMergeNode in="SourceGraphic" /></feMerge></filter>
      </defs>
      <ellipse cx="220" cy="575" rx="250" ry="46" fill="url(#isoFloor)" className="iso-floor" />
      <ellipse cx="220" cy="330" rx="235" ry="78" fill="none" stroke="rgba(216,180,254,.28)" strokeDasharray="3 8" />
      <circle r="5" fill="#fff" filter="url(#isoGlow)"><animateMotion dur="9s" repeatCount="indefinite" path="M-15 330 A235 78 0 1 0 455 330 A235 78 0 1 0 -15 330" /></circle>
      <line x1="220" y1="120" x2="220" y2="490" stroke="url(#isoPillar)" strokeWidth="3" strokeOpacity=".7" filter="url(#isoGlow)" />
      {[...SLABS].reverse().map((s, ri) => {
        const i = SLABS.length - 1 - ri;
        return (
          <g key={s.label} transform={`translate(220 ${s.y})`}>
            <g className="iso-float" style={{ animationDelay: `${-i * 1.1}s` }}>
              {[7, 6, 5, 4, 3, 2, 1].map(k => <g key={k} transform={`translate(0 ${k * 2.6})`}><g transform={ISO}><rect x="-85" y="-85" width="170" height="170" rx="14" fill="#120a24" stroke={s.c} strokeOpacity=".55" /></g></g>)}
              <g transform={ISO}>
                <rect x="-85" y="-85" width="170" height="170" rx="14" fill={s.c} fillOpacity=".16" stroke={s.c} strokeWidth="2" style={{ filter: `drop-shadow(0 0 10px ${s.c})` }} />
                <rect x="-85" y="-85" width="170" height="170" rx="14" fill="rgba(14,8,30,.55)" />
                <SlabArt k={s.art} c={s.c} />
              </g>
              <line x1="370" y1="0" x2="402" y2="0" stroke={s.c} strokeOpacity=".8" />
              <circle cx="370" cy="0" r="3.5" fill={s.c} />
              <text x="410" y="5" fill={s.c} fontSize="16" fontWeight="700" style={{ fontFamily: 'inherit' }}>{s.label}</text>
            </g>
          </g>
        );
      })}
      {[0, 1.5, 3].map(b => (
        <circle key={b} r="4.5" fill="#fff" filter="url(#isoGlow)"><animateMotion dur="4.5s" begin={`${b}s`} repeatCount="indefinite" path="M220 490 L220 118" /><animate attributeName="opacity" values="0;1;1;0" dur="4.5s" begin={`${b}s`} repeatCount="indefinite" /></circle>
      ))}
    </svg>
  );
}

/* ───────────── demo video ─────────────
   By default the demo is a scripted walkthrough drawn live in the page (no video file needed).
   To use a real recording instead, put its address here: '/demo.mp4' (file in your public folder),
   or a YouTube link such as 'https://www.youtube.com/watch?v=XXXXXXXXXXX'.                      */
const DEMO_VIDEO = '';

const SCENES = [
  { k: 'Dashboard', cap: 'Open TaskFlow and see your whole day at a glance', ms: 5000 },
  { k: 'Tasks', cap: 'Drag work across the board — To do, In progress, Done', ms: 7000 },
  { k: 'AI', cap: 'Describe a goal and let the AI build your task list', ms: 6000 },
  { k: 'Meetings', cap: 'Jump into an Orbit video meeting with one click', ms: 6000 },
  { k: 'Teams', cap: 'Everyone stays in sync with live notifications', ms: 5000 },
];
const TOTAL = SCENES.reduce((a, s) => a + s.ms, 0);
const starts = SCENES.reduce((arr, s, i) => { arr.push(i ? arr[i - 1] + SCENES[i - 1].ms : 0); return arr; }, []);

function DemoBoard({ p }) {
  const col = p < 0.28 ? 0 : p < 0.6 ? 1 : 2;
  const mv = <div key={col} className="mk-card mv"><div className="mk-card-t">Build meeting room</div><div className="mk-card-f"><span className="mk-tag" style={{ color: '#f43f5e', background: '#f43f5e22' }}>High</span><Av c="#4f46e5" t="Y" /></div></div>;
  const card = (t, tag, c, a, ac) => <div key={t} className="mk-card" style={{ animation: 'none' }}><div className="mk-card-t">{t}</div><div className="mk-card-f"><span className="mk-tag" style={{ color: c, background: `${c}22` }}>{tag}</span><Av c={ac} t={a} /></div></div>;
  const cols = [
    ['To do', '#94a3b8', [card('Write API docs', 'Low', '#10b981', 'R', '#3b82f6'), card('Design onboarding', 'High', '#f43f5e', 'A', '#6366f1')]],
    ['In progress', '#f59e0b', [card('Fix login bug', 'Med', '#f59e0b', 'S', '#06b6d4')]],
    ['Done', '#10b981', [card('Set up database', 'Low', '#10b981', 'Y', '#4f46e5')]],
  ];
  return (
    <div className="mk-board dpb">
      {cols.map(([n, c, cards], i) => (
        <div key={n} className="mk-col"><div className="mk-col-h"><i style={{ background: c }} />{n}<b>{cards.length + (col === i ? 1 : 0)}</b></div>{col === i && mv}{cards}</div>
      ))}
      <svg className="dp-cursor" style={{ left: `${[14, 47, 80][col]}%` }} width="22" height="22" viewBox="0 0 24 24"><path d="M5 3l14 8-6 2-3 6z" fill="#fff" stroke="#1e1b4b" strokeWidth="1.5" strokeLinejoin="round" /></svg>
      {p > 0.66 && <div className="dp-toast">🎉 Task completed</div>}
    </div>
  );
}

function DemoPlayer({ playKey, onStart }) {
  const [t, setT] = useState(0);
  const [playing, setPlaying] = useState(false);
  const [started, setStarted] = useState(false);
  const [ended, setEnded] = useState(false);

  useEffect(() => {
    if (!playing) return undefined;
    let last = performance.now();
    const id = setInterval(() => { const n = performance.now(), dt = n - last; last = n; setT(v => Math.min(TOTAL, v + dt)); }, 100);
    return () => clearInterval(id);
  }, [playing]);
  useEffect(() => { if (t >= TOTAL && playing) { setPlaying(false); setEnded(true); } }, [t, playing]);
  useEffect(() => { if (playKey > 0) { setT(0); setEnded(false); setStarted(true); setPlaying(true); } }, [playKey]);

  if (DEMO_VIDEO) {
    const yt = DEMO_VIDEO.match(/(?:youtu\.be\/|v=)([\w-]{11})/);
    return (
      <div className="lp-frame dp"><div className="lp-frame-bar"><i /><i /><i /><span>taskflow.app · demo</span></div>
        <div className="dp-stage real">{yt
          ? <iframe title="TaskFlow demo" src={`https://www.youtube.com/embed/${yt[1]}?rel=0`} allow="accelerometer; autoplay; encrypted-media; picture-in-picture; fullscreen" allowFullScreen />
          : <video src={DEMO_VIDEO} controls playsInline preload="metadata" />}</div></div>
    );
  }

  const idx = Math.min(SCENES.length - 1, starts.findIndex((st, i) => t < st + SCENES[i].ms) < 0 ? SCENES.length - 1 : starts.findIndex((st, i) => t < st + SCENES[i].ms));
  const p = Math.min(1, (t - starts[idx]) / SCENES[idx].ms);
  const scene = [<DashMock />, <DemoBoard p={p} />, <AIMock />, <MeetMock />, <TeamMock />][idx];
  const seek = (ms, play = true) => { setT(ms); setEnded(false); setStarted(true); if (play) setPlaying(true); };
  const fmt = (ms) => `0:${String(Math.floor(ms / 1000)).padStart(2, '0')}`;
  const toggle = () => { if (ended) seek(0); else { setStarted(true); setPlaying(v => !v); } };

  return (
    <div className="lp-frame dp">
      <div className="lp-frame-bar"><i /><i /><i /><span>taskflow.app · demo</span></div>
      <div className="dp-stage" onClick={started && !ended ? toggle : undefined}>
        <div key={idx} className="dp-scene">{scene}</div>
        <div className="dp-cap" key={`c${idx}`}>{SCENES[idx].cap}</div>
        {!started && (
          <div className="dp-over">
            <button type="button" className="dp-play" onClick={toggle} aria-label="Play demo"><svg width="34" height="34" viewBox="0 0 24 24" fill="currentColor"><path d="M8 5.5v13a1 1 0 001.5.86l10.5-6.5a1 1 0 000-1.72L9.5 4.64A1 1 0 008 5.5z" /></svg></button>
            <b>Watch the 30-second demo</b><small>Dashboard · Tasks · AI · Meetings · Teams</small>
          </div>
        )}
        {ended && (
          <div className="dp-over">
            <b>Ready to try it yourself?</b>
            <div className="dp-over-btns"><button type="button" className="lp-btn" onClick={onStart}>Get started</button><button type="button" className="lp-btn ghost" onClick={toggle}>↺ Replay</button></div>
          </div>
        )}
      </div>
      <div className="dp-ctl">
        <button type="button" className="dp-pp" onClick={toggle} aria-label={playing ? 'Pause' : 'Play'}>
          {playing ? <svg width="18" height="18" viewBox="0 0 24 24" fill="currentColor"><rect x="6" y="5" width="4" height="14" rx="1" /><rect x="14" y="5" width="4" height="14" rx="1" /></svg> : <svg width="18" height="18" viewBox="0 0 24 24" fill="currentColor"><path d="M8 5.5v13a1 1 0 001.5.86l10.5-6.5a1 1 0 000-1.72L9.5 4.64A1 1 0 008 5.5z" /></svg>}
        </button>
        <div className="dp-track" role="slider" aria-label="Demo progress" aria-valuemin={0} aria-valuemax={TOTAL} aria-valuenow={Math.round(t)} onClick={(e) => { const r = e.currentTarget.getBoundingClientRect(); seek(((e.clientX - r.left) / r.width) * TOTAL, playing || !started ? true : false); }}>
          <i style={{ width: `${(t / TOTAL) * 100}%` }} />
          {starts.slice(1).map(st => <u key={st} style={{ left: `${(st / TOTAL) * 100}%` }} />)}
        </div>
        <span className="dp-time">{fmt(t)} / {fmt(TOTAL)}</span>
      </div>
      <div className="dp-chap">{SCENES.map((sc, i) => <button key={sc.k} type="button" className={i === idx && started ? 'on' : ''} onClick={() => seek(starts[i])}>{sc.k}</button>)}</div>
    </div>
  );
}

/* ───────────── page ───────────── */
export default function Landing() {
  const navigate = useNavigate();
  const root = useRef(null);
  const [scrolled, setScrolled] = useState(false);
  const [demoKey, setDemoKey] = useState(0);
  useReveal(root);
  useEffect(() => {
    let raf = 0;
    const f = () => {
      raf = 0;
      setScrolled(window.scrollY > 12);
      if (root.current) root.current.style.setProperty('--sy', String(Math.round(window.scrollY)));
    };
    const on = () => { if (!raf) raf = requestAnimationFrame(f); };
    f(); window.addEventListener('scroll', on, { passive: true });
    return () => { window.removeEventListener('scroll', on); cancelAnimationFrame(raf); };
  }, []);
  const start = () => navigate('/login');
  const viewDemo = () => {
    const el = document.querySelector('.dp-wrap');
    if (el) el.scrollIntoView({ behavior: 'smooth', block: 'center' });
    setTimeout(() => setDemoKey(k => k + 1), 700);
  };

  return (
    <div className="lp" ref={root}>
      <header className={`lp-nav${scrolled ? ' solid' : ''}`}>
        <a className="lp-brand" href="/" onClick={(e) => { e.preventDefault(); window.scrollTo({ top: 0, behavior: 'smooth' }); }} aria-label="TaskFlow">
          <BrandLogo size={32} /><span>TaskFlow</span>
        </a>
        <nav className="lp-nav-r" aria-label="Main">
          <button type="button" className="lp-link" onClick={() => goTo('features')}>Features</button>
          <button type="button" className="lp-btn sm" onClick={start}>Get started</button>
        </nav>
      </header>

      {/* hero */}
      <section className="lp-hero bg-hero th-iris" onPointerMove={(e) => { const r = e.currentTarget.getBoundingClientRect(); e.currentTarget.style.setProperty('--mx', `${e.clientX - r.left}px`); e.currentTarget.style.setProperty('--my', `${e.clientY - r.top}px`); }}>
        <HeroCircuit />
        <div className="lp-hero-in">
          <div className="lp-hero-copy">
            <span className="lp-pill rv"><b>TASKFLOW</b>Tasks · Teams · AI · Meetings in one place</span>
            <h1 className="rv d1"><span className="hg">One workspace to</span> <RotatingWord /> <span className="hl">your team’s work.</span></h1>
            <p className="rv d2">TaskFlow brings projects, tasks, notes, AI planning and video meetings together, so your team spends less time juggling tools and more time getting things done.</p>
            <div className="lp-cta rv d3">
              <button type="button" className="lp-btn" onClick={start}>Get started <span className="lp-arr"><Icon name="chevron" size={16} /></span></button>
              <button type="button" className="lp-btn ghost" onClick={viewDemo}><span className="lp-playic"><svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="#fff" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"><rect x="2.5" y="4" width="19" height="12.5" rx="3" /><path d="M8 20.5h8M12 16.5v4" /><path d="M12 7.2l1.2 2.6 2.6 1.2-2.6 1.2L12 14.8l-1.2-2.6L8.2 11l2.6-1.2z" fill="#fff" stroke="none" /></svg></span>View demo</button>
            </div>
            <div className="lp-hero-note rv d4"><span><Icon name="check" size={15} /> Free to use</span><span><Icon name="check" size={15} /> No installation</span><span><Icon name="check" size={15} /> Works on any device</span></div>
          </div>
          <div className="lp-hero-vis rv d2">
            <IsoStack />
            <div className="lp-float f1"><span className="ic g"><Icon name="check" size={15} /></span><div><b>Task completed</b><small>Launch beta · Riya</small></div></div>
            <div className="lp-float f2"><span className="ic v"><Icon name="video" size={15} /></span><div><b>Team meeting is live</b><small>4 people joined</small></div></div>
            <div className="lp-float f3"><span className="ic p"><Icon name="sparkle" size={15} /></span><div><b>AI suggested 5 tasks</b><small>Add to project</small></div></div>
          </div>
        </div>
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
      <section className="lp-sec bg-show th-teal" id="showcase">
        <div className="bg-floor" /><div className="bg-dots" />
        <div className="lp-head rv"><span className="lp-kicker">See it in action</span><h2><span className="hg">Built for the way</span> <em>teams really work</em></h2><p>A quick tour of what you get the moment you sign in.</p></div>
        <div className="rv d1"><Slideshow /></div>
      </section>

      {/* features */}
      <section className="lp-sec bg-feat th-rose" id="features">
        <div className="bg-mesh" /><div className="lp-rings" aria-hidden="true"><i /><i /><i /></div><FloatIcons />
        <div className="lp-head rv"><span className="lp-kicker">Features</span><h2><span className="hg">Everything your team needs,</span> <em>nothing it doesn’t</em></h2><p>Simple tools that work together — so there is one place to plan, talk and finish.</p></div>
        <div className="lp-fgrid">
          {FEATURES.map((f, i) => (
            <article key={f[1]} className={`lp-fcard rv d${(i % 4) + 1}`} style={{ '--c': f[3] }}>
              <span className="lp-ficon"><Icon name={f[0]} size={22} /></span>
              <h3>{f[1]}</h3><p>{f[2]}</p>
            </article>
          ))}
        </div>
      </section>

      {/* demo video */}
      <section className="lp-sec bg-demo th-amethyst" id="demo">
        <div className="demo-aurora" /><div className="demo-beam" /><div className="demo-glow" /><div className="bg-dots" />
        <div className="bokeh" aria-hidden="true">{Array.from({ length: 16 }).map((_, i) => <i key={i} style={{ left: `${(i * 37 + 8) % 96}%`, width: `${6 + (i * 7) % 16}px`, height: `${6 + (i * 7) % 16}px`, animationDuration: `${12 + (i * 5) % 14}s`, animationDelay: `-${(i * 3) % 14}s` }} />)}</div>
        <div className="demo-chip c1"><Icon name="tasks" size={16} />Tasks</div><div className="demo-chip c2"><Icon name="sparkle" size={16} />AI plans</div>
        <div className="demo-chip c3"><Icon name="video" size={16} />Meetings</div><div className="demo-chip c4"><Icon name="bell" size={16} />Live alerts</div>
        <div className="lp-head rv"><span className="lp-kicker">Product demo</span><h2><span className="hg">Press play and see</span> <em>how it flows</em></h2><p>A 30-second walkthrough — from your dashboard to a finished task and a live meeting.</p></div>
        <div className="dp-wrap rv rv-z d1"><div className="dp-ring"><DemoPlayer playKey={demoKey} onStart={start} /></div></div>
      </section>

      {/* deep dives */}
      <section className="lp-sec bg-dive1 th-emerald">
        <div className="wm" aria-hidden="true">PLAN</div><div className="blob b1" /><div className="blob b2" />
        <div className="lp-dive">
          <div className="lp-dive-copy rv rv-l"><span className="lp-kicker">Tasks &amp; projects</span><h2><span className="hg">Clarity on who does what,</span> <em>and by when</em></h2>
            <ul><li><Icon name="check" size={16} />Priorities, statuses and due dates on every task</li><li><Icon name="check" size={16} />Overdue and due-soon alerts so nothing slips</li><li><Icon name="check" size={16} />Invite teammates to a project in seconds</li></ul>
            <button type="button" className="lp-btn" onClick={start}>Start organising</button></div>
          <div className="lp-dive-vis rv rv-r d2"><Frame><BoardMock /></Frame></div>
        </div>
      </section>
      <section className="lp-sec bg-dive2 th-fuchsia">
        <div className="wm r" aria-hidden="true">AI</div><div className="blob b3" /><div className="blob b4" />
        <div className="lp-dive rev">
          <div className="lp-dive-copy rv rv-r"><span className="lp-kicker">AI planning</span><h2><span className="hg">Go from a blank page</span> <em>to a plan</em></h2>
            <ul><li><Icon name="check" size={16} />Describe a goal in plain words</li><li><Icon name="check" size={16} />Get a ready task list you can edit</li><li><Icon name="check" size={16} />Save hours of planning every week</li></ul>
            <button type="button" className="lp-btn" onClick={start}>Try the AI assistant</button></div>
          <div className="lp-dive-vis rv rv-l d2"><Frame title="taskflow.app/ai"><AIMock /></Frame></div>
        </div>
      </section>
      <section className="lp-sec bg-dive3 th-amber">
        <div className="wm" aria-hidden="true">MEET</div><div className="blob b5" /><div className="blob b6" />
        <div className="lp-dive">
          <div className="lp-dive-copy rv rv-l"><span className="lp-kicker">Orbit meetings</span><h2><span className="hg">Talk it through,</span> <em>face to face</em></h2>
            <ul><li><Icon name="check" size={16} />Instant, scheduled or link-based meetings</li><li><Icon name="check" size={16} />Share your screen, raise a hand, send reactions</li><li><Icon name="check" size={16} />Pick a background and look your best</li></ul>
            <button type="button" className="lp-btn" onClick={start}>Host a meeting</button></div>
          <div className="lp-dive-vis rv rv-r d2"><Frame title="taskflow.app/orbit"><MeetMock /></Frame></div>
        </div>
      </section>

      {/* how it works */}
      <section className="lp-sec bg-steps th-ocean">
        <Wave fill="#07070d" />
        <div className="bg-aurora" /><div className="bg-dots" />
        <div className="lp-head rv"><span className="lp-kicker">How it works</span><h2><span className="hg">Up and running</span> <em>in three steps</em></h2><p>From sign-up to your first finished task in a few minutes.</p></div>
        <div className="lp-steps">
          <svg className="lp-path" viewBox="0 0 1000 60" preserveAspectRatio="none" aria-hidden="true">
            <defs><linearGradient id="pg" x1="0" x2="1"><stop offset="0" stopColor="#818cf8" /><stop offset=".5" stopColor="#38bdf8" /><stop offset="1" stopColor="#22d3ee" /></linearGradient></defs>
            <path id="stp" d="M20,30 C200,-10 300,70 500,30 S800,-10 980,30" fill="none" stroke="url(#pg)" strokeWidth="2.5" strokeDasharray="7 9" />
            <circle r="6" fill="#fff"><animateMotion dur="6s" repeatCount="indefinite"><mpath href="#stp" /></animateMotion></circle>
          </svg>
          {STEPS.map((s, i) => (
            <div key={s[0]} className={`lp-step rv rv-z d${i + 1}`}>
              <span className="lp-step-bg">{s[0]}</span>
              <span className="lp-step-ic"><Icon name={s[1]} size={26} /></span>
              <h3>{s[2]}</h3><p>{s[3]}</p>
              <StepArt k={i} />
            </div>
          ))}
        </div>
      </section>

      {/* numbers */}
      <section className="lp-sec bg-nums th-lilac">
        <div className="bg-rays" />
        <div className="lp-head rv"><span className="lp-kicker">Why TaskFlow</span><h2><span className="hg">Small on effort,</span> <em>big on results</em></h2></div>
        <div className="lp-nums">
          {NUMS.map((m, i) => (
            <div key={m.label} className={`lp-num rv rv-z d${i + 1}`} style={{ '--c': m.c }}>
              <NumArt k={m.art} c={m.c} />
              <b><Counter to={m.to} suffix={m.suf} prefix={m.pre} /></b>
              <span>{m.label}</span>
            </div>
          ))}
        </div>
      </section>

      {/* final call to action */}
      <section className="lp-sec bg-final th-sunrise">
        <div className="lp-final rv rv-z">
          <div className="fin-bg" /><Constellation density={9000} hue="rgba(255,255,255," /><FloatIcons />
          <div className="fin-card c1"><span className="ic g"><Icon name="check" size={15} /></span><div><b>Task completed</b><small>just now</small></div></div>
          <div className="fin-card c2"><span className="ic v"><Icon name="video" size={15} /></span><div><b>Orbit meeting</b><small>3 joined</small></div></div>
          <span className="lp-kicker light">Your team is waiting</span>
          <h2><span className="hg2">Ready to bring your team</span> <em>together?</em></h2>
          <p>Create your free account and run your first project in minutes.</p>
          <button type="button" className="lp-btn big shine" onClick={start}>Get started free <span className="lp-arr"><Icon name="chevron" size={18} /></span></button>
        </div>
      </section>

      <Footer logo />
    </div>
  );
}
