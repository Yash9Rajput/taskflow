import React, { useCallback, useEffect, useRef, useState } from 'react';
import { useLocation, useNavigate, useParams } from 'react-router-dom';
import api from '../api';
import { useAuth } from '../context/AuthContext';
import Icon from '../components/Icons';
import { BACKGROUNDS, STYLES, DEFAULT_FX, bgUrl, fxActive, createProcessor } from '../components/videoFx';
import './orbit.css';

// Public STUN servers help browsers find each other. For networks that block direct connections you can add a TURN
// server by setting REACT_APP_TURN_URL / REACT_APP_TURN_USER / REACT_APP_TURN_PASS in Vercel.
const ICE = [
  { urls: ['stun:stun.l.google.com:19302', 'stun:stun1.l.google.com:19302'] },
  ...(process.env.REACT_APP_TURN_URL ? [{ urls: process.env.REACT_APP_TURN_URL.split(','), username: process.env.REACT_APP_TURN_USER, credential: process.env.REACT_APP_TURN_PASS }] : []),
];
const CODE_RE = /^[a-z]{3}-[a-z]{4}-[a-z]{3}$/;
const initials = (n) => String(n || '?').trim().split(/\s+/).slice(0, 2).map(w => w[0]?.toUpperCase()).join('') || '?';
const gum = (c) => navigator.mediaDevices.getUserMedia(c);

// ───────────── your own microphone, camera, effects and screen ─────────────
const REACTIONS = ['💖', '👍', '🎉', '👏', '😂', '😮', '😢', '🤔', '👎'];
const CAN_SHARE = typeof navigator !== 'undefined' && !!navigator.mediaDevices?.getDisplayMedia;

function useMedia() {
  const audio = useRef(null), raw = useRef(null), video = useRef(null), proc = useRef(null);
  const sVideo = useRef(null), sAudio = useRef(null);
  const fxRef = useRef(DEFAULT_FX);
  const [mic, setMic] = useState(true), [cam, setCam] = useState(true);
  const [perm, setPerm] = useState('pending');            // pending | ok | denied
  const [ver, setVer] = useState(0);                      // bumps whenever the outgoing tracks change
  const [preview, setPreview] = useState(null);
  const [fx, setFxState] = useState(DEFAULT_FX);
  const [fxStatus, setFxStatus] = useState({ state: 'idle' });
  const [sharing, setSharing] = useState(false);
  const [screenStream, setScreenStream] = useState(null);

  const bump = () => {
    setVer(v => v + 1);
    setPreview(video.current ? new MediaStream([video.current]) : null);
  };
  // decide what is sent: the plain camera, or the processed picture when a background/effect is on
  const syncVideo = () => {
    const f = fxRef.current;
    if (!raw.current) { if (proc.current) { proc.current.stop(); proc.current = null; } video.current = null; return; }
    if (fxActive(f)) {
      if (!proc.current) proc.current = createProcessor(raw.current, f, (state, message) => setFxStatus({ state, message }));
      else proc.current.setFx(f);
      video.current = proc.current.track;
    } else {
      if (proc.current) { proc.current.stop(); proc.current = null; }
      video.current = raw.current;
    }
  };
  const setFx = (next) => { fxRef.current = next; setFxState(next); if (!fxActive(next)) setFxStatus({ state: 'idle' }); syncVideo(); bump(); };

  const request = useCallback(async () => {
    if (!navigator.mediaDevices?.getUserMedia) { setPerm('denied'); setMic(false); setCam(false); return; }
    let got = false;
    try {
      const st = await gum({ audio: true, video: true });
      audio.current = st.getAudioTracks()[0] || null; raw.current = st.getVideoTracks()[0] || null; got = true;
    } catch {
      try { const st = await gum({ audio: true }); audio.current = st.getAudioTracks()[0] || null; got = true; } catch { /* no mic */ }
      try { const st = await gum({ video: true }); raw.current = st.getVideoTracks()[0] || null; got = true; } catch { /* no camera */ }
    }
    syncVideo();
    setPerm(got ? 'ok' : 'denied'); setMic(!!audio.current); setCam(!!raw.current); bump();
    // eslint-disable-next-line
  }, []);

  const toggleMic = async () => {
    if (!audio.current) {
      try { const st = await gum({ audio: true }); audio.current = st.getAudioTracks()[0]; setMic(true); setPerm('ok'); bump(); } catch { /* denied */ }
      return;
    }
    audio.current.enabled = !audio.current.enabled; setMic(audio.current.enabled);
  };
  const toggleCam = async () => {
    if (raw.current) { raw.current.stop(); raw.current = null; syncVideo(); setCam(false); bump(); return; }
    try { const st = await gum({ video: true }); raw.current = st.getVideoTracks()[0]; syncVideo(); setCam(true); setPerm('ok'); bump(); } catch { /* denied */ }
  };

  const stopShare = () => {
    [sVideo, sAudio].forEach(r => { try { r.current?.stop(); } catch { /* ignore */ } r.current = null; });
    setScreenStream(null); setSharing(false); bump();
  };
  const startShare = async () => {
    if (!CAN_SHARE) return;
    try {
      const st = await navigator.mediaDevices.getDisplayMedia({ video: true, audio: true });   // the browser shows its own "tab / window / screen" picker
      sVideo.current = st.getVideoTracks()[0]; sAudio.current = st.getAudioTracks()[0] || null;
      sVideo.current.addEventListener('ended', stopShare);                                       // browser's own "Stop sharing" button
      setScreenStream(new MediaStream([sVideo.current])); setSharing(true); bump();
    } catch { /* cancelled */ }
  };

  const stop = useCallback(() => {
    [audio.current, raw.current, sVideo.current, sAudio.current].forEach(t => { try { t?.stop(); } catch { /* ignore */ } });
    try { proc.current?.stop(); } catch { /* ignore */ }
    audio.current = raw.current = video.current = proc.current = sVideo.current = sAudio.current = null;
  }, []);
  const tracks = useCallback(() => ({ audio: audio.current, video: video.current, sVideo: sVideo.current, sAudio: sAudio.current }), []);
  return { mic, cam, perm, ver, preview, fx, fxStatus, sharing, screenStream, request, toggleMic, toggleCam, setFx, startShare, stopShare, stop, tracks };
}

function VideoEl({ stream, muted, mirror }) {
  const ref = useRef(null);
  useEffect(() => { if (ref.current && ref.current.srcObject !== stream) ref.current.srcObject = stream || null; }, [stream]);
  return <video ref={ref} autoPlay playsInline muted={muted} style={mirror ? { transform: 'scaleX(-1)' } : undefined} />;
}

function Tile({ name, stream, cam, mic, me, label, hand }) {
  return (
    <div className={`mr-tile${me ? ' me' : ''}`}>
      {stream && cam && <VideoEl stream={stream} muted={me} />}
      {/* keep audio playing even when the picture is off */}
      {stream && !cam && !me && <div style={{ position: 'absolute', width: 1, height: 1, opacity: 0, overflow: 'hidden' }}><VideoEl stream={stream} muted={false} /></div>}
      {!cam && <div className="mr-avatar"><span>{initials(name)}</span></div>}
      {hand && <div className="mr-hand" title="Hand raised">✋</div>}
      {!mic && <div className="mr-muted" title="Microphone off"><Icon name="micoff" size={16} /></div>}
      <div className="mr-name">{label || name}</div>
    </div>
  );
}

function InviteModal({ code, onClose }) {
  const { user } = useAuth();
  const [people, setPeople] = useState([]);
  const [picked, setPicked] = useState([]);
  const [msg, setMsg] = useState('');
  const [busy, setBusy] = useState(false);
  useEffect(() => { api.get('/users').then(r => { const a = r.data?.users || r.data; setPeople((Array.isArray(a) ? a : []).filter(u => u.id !== user?.id)); }).catch(() => {}); }, [user?.id]);
  const send = async () => {
    setBusy(true);
    try { const { data } = await api.post(`/users/meetings/${code}/invite`, { user_ids: picked }); setMsg(`Invitation sent to ${data.sent} teammate${data.sent === 1 ? '' : 's'}.`); setPicked([]); }
    catch (e) { setMsg(e?.response?.data?.error || 'Could not send invitations.'); }
    finally { setBusy(false); }
  };
  return (
    <div className="ob-modal-bg" style={{ zIndex: 200 }} onMouseDown={(e) => { if (e.target === e.currentTarget) onClose(); }}>
      <div className="ob-modal" style={{ maxWidth: 440 }}>
        <div className="ob-modal-top"><h2>Add others</h2><button type="button" className="ob-iconbtn" onClick={onClose} aria-label="Close"><Icon name="close" size={18} /></button></div>
        <p style={{ fontSize: 13, color: 'var(--text-2)', margin: '0 0 12px' }}>Pick teammates — they’ll get a notification with a link to join right now.</p>
        {msg && <div className="ob-ok">{msg}</div>}
        <div className="ob-people" style={{ maxHeight: 260, marginTop: 0 }}>
          {people.length === 0 && <div style={{ padding: 14, fontSize: 13, color: 'var(--text-3)' }}>No teammates yet. Share the meeting link instead.</div>}
          {people.map(p => (
            <label key={p.id} className="ob-person">
              <input type="checkbox" checked={picked.includes(p.id)} onChange={() => setPicked(l => l.includes(p.id) ? l.filter(x => x !== p.id) : [...l, p.id])} style={{ width: 'auto' }} />
              <span>{p.name}</span><small>{p.email}</small>
            </label>
          ))}
        </div>
        <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 10, marginTop: 16 }}>
          <button type="button" className="btn" onClick={onClose}>Close</button>
          <button type="button" className="btn btn-primary" disabled={!picked.length || busy} onClick={send}>{busy ? 'Sending…' : `Send invite${picked.length > 1 ? 's' : ''}`}</button>
        </div>
      </div>
    </div>
  );
}


// ───────────── backgrounds & effects panel (used in the lobby and in the room) ─────────────
function EffectsPanel({ fx, setFx, status, onClose, embedded }) {
  const set = (patch) => setFx({ ...fx, ...patch });
  const bgs = [{ id: 'none', name: 'No effect' }, { id: 'blur-light', name: 'Slight blur' }, { id: 'blur', name: 'Blur' }, ...BACKGROUNDS];
  return (
    <aside className={embedded ? 'fxp embedded' : 'mr-side fxp'} aria-label="Backgrounds and effects">
      <div className="mr-side-h">Backgrounds and effects{onClose && <button type="button" className="ob-iconbtn" style={{ color: '#ddd' }} onClick={onClose} aria-label="Close"><Icon name="close" size={19} /></button>}</div>
      <div className="fxp-body">
        {status.state === 'loading' && <div className="fxp-note">Loading background model… your normal video keeps playing meanwhile.</div>}
        {status.state === 'error' && <div className="fxp-note err">{String(status.message || 'Backgrounds are not available in this browser').replace(/\.?\s*$/, '.')} Colour effects still work.</div>}
        <h5>Backgrounds</h5>
        <div className="fxp-grid">
          {bgs.map(b => (
            <button key={b.id} type="button" className={`fxp-bg${fx.bg === b.id ? ' on' : ''}`} onClick={() => set({ bg: b.id })} title={b.name} aria-label={b.name} aria-pressed={fx.bg === b.id}>
              {b.svg ? <img src={bgUrl(b)} alt="" /> : <span className={`fxp-ico ${b.id}`}>{b.id === 'none' ? <Icon name="blocked" size={20} /> : 'Blur'}</span>}
            </button>
          ))}
        </div>
        <h5>Look &amp; lighting</h5>
        <div className="fxp-toggles">
          <button type="button" className={`fxp-chip${fx.light ? ' on' : ''}`} onClick={() => set({ light: !fx.light })} aria-pressed={!!fx.light}>☀ Adjust video lighting</button>
          <button type="button" className={`fxp-chip${fx.soft ? ' on' : ''}`} onClick={() => set({ soft: !fx.soft })} aria-pressed={!!fx.soft}>✨ Soft skin glow</button>
          <button type="button" className={`fxp-chip${fx.glow ? ' on' : ''}`} onClick={() => set({ glow: !fx.glow })} aria-pressed={!!fx.glow}>💜 Glowing edge</button>
        </div>
        <h5>Filters</h5>
        <div className="fxp-toggles">
          {STYLES.map(st => <button key={st.id} type="button" className={`fxp-chip${fx.style === st.id ? ' on' : ''}`} onClick={() => set({ style: st.id })} aria-pressed={fx.style === st.id}>{st.name}</button>)}
        </div>
        {fxActive(fx) && <button type="button" className="fxp-reset" onClick={() => setFx(DEFAULT_FX)}>Reset all effects</button>}
      </div>
    </aside>
  );
}

// ───────────── somebody's shared screen, with zoom + full screen ─────────────
function ScreenTile({ name, stream, me, onStop }) {
  const box = useRef(null);
  const [zoom, setZoom] = useState(1);
  const [full, setFull] = useState(false);
  useEffect(() => {
    const f = () => setFull(document.fullscreenElement === box.current);
    document.addEventListener('fullscreenchange', f);
    return () => document.removeEventListener('fullscreenchange', f);
  }, []);
  const toggleFull = () => {
    try { if (document.fullscreenElement) document.exitFullscreen(); else box.current?.requestFullscreen?.(); } catch { /* ignore */ }
  };
  const z = (d) => setZoom(v => Math.min(4, Math.max(1, Math.round((v + d) * 10) / 10)));
  return (
    <div className="mr-screen" ref={box} data-testid="screen-tile">
      <div className="mr-screen-view" onWheel={(e) => { if (e.ctrlKey || e.metaKey) { e.preventDefault(); z(e.deltaY < 0 ? 0.25 : -0.25); } }}>
        <div className="mr-screen-inner" style={{ width: `${zoom * 100}%`, height: `${zoom * 100}%` }}><VideoEl stream={stream} muted={!!me} /></div>
      </div>
      <div className="mr-screen-name">{me ? 'You are presenting' : `${name} is presenting`}</div>
      <div className="mr-screen-tools">
        <button type="button" onClick={() => z(-0.5)} disabled={zoom <= 1} aria-label="Zoom out" title="Zoom out"><Icon name="minus" size={18} /></button>
        <span>{Math.round(zoom * 100)}%</span>
        <button type="button" onClick={() => z(0.5)} disabled={zoom >= 4} aria-label="Zoom in" title="Zoom in"><Icon name="plus" size={18} /></button>
        <button type="button" onClick={toggleFull} aria-label={full ? 'Exit full screen' : 'Full screen'} title={full ? 'Exit full screen' : 'Full screen'}>
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">{full ? <path d="M9 4v5H4M15 4v5h5M9 20v-5H4M15 20v-5h5" /> : <path d="M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5" />}</svg>
        </button>
        {me && <button type="button" className="stop" onClick={onStop}>Stop presenting</button>}
      </div>
    </div>
  );
}

// ───────────── page ─────────────
export default function MeetingRoom() {
  const params = useParams();
  const code = String(params.code || '').toLowerCase();
  const { state: navState } = useLocation();
  const navigate = useNavigate();
  const { user } = useAuth();
  const media = useMedia();

  const [phase, setPhase] = useState('loading');            // loading | error | lobby | room | ended
  const [meeting, setMeeting] = useState(null);
  const [error, setError] = useState('');
  const [peers, setPeers] = useState([]);
  const [messages, setMessages] = useState([]);
  const [panel, setPanel] = useState(null);                 // null | chat | people | fx
  const [lobbyFx, setLobbyFx] = useState(false);
  const [unread, setUnread] = useState(0);
  const [draft, setDraft] = useState('');
  const [query, setQuery] = useState('');
  const [hand, setHand] = useState(false);
  const [reactBar, setReactBar] = useState(false);
  const [floats, setFloats] = useState([]);
  const [pinned, setPinned] = useState(null);
  const [showReady, setShowReady] = useState(!!navState?.fresh);
  const [invite, setInvite] = useState(false);
  const [copied, setCopied] = useState(false);
  const [clock, setClock] = useState(new Date());

  const cid = useRef(`${Date.now().toString(36)}${Math.random().toString(36).slice(2, 10)}`);
  const pcs = useRef(new Map());
  const panelRef = useRef(null);
  const msgsEnd = useRef(null);
  panelRef.current = panel;

  // 1) look the meeting up and ask for mic/camera
  useEffect(() => {
    if (!CODE_RE.test(code)) { setError('That meeting link doesn’t look right.'); setPhase('error'); return; }
    let live = true;
    api.get(`/users/meetings/${code}`).then(r => { if (!live) return; setMeeting(r.data.meeting); setPhase('lobby'); media.request(); })
      .catch(e => { if (!live) return; setError(e?.response?.data?.error || 'Could not open this meeting.'); setPhase('error'); });
    return () => { live = false; };
  }, [code]);
  useEffect(() => () => media.stop(), [media.stop]);                      // leaving the page turns camera/mic off
  useEffect(() => { const id = setInterval(() => setClock(new Date()), 20000); return () => clearInterval(id); }, []);

  // 2) keep every connection using the current tracks. Slots: 0 mic · 1 camera · 2 screen picture · 3 screen sound
  const attach = useCallback((pc) => {
    const t = media.tracks();
    const slots = [t.audio, t.video, t.sVideo, t.sAudio];
    pc.getTransceivers().forEach((tr, i) => {
      try { tr.sender.replaceTrack(slots[i] || null); } catch { /* ignore */ }
    });
  }, [media]);
  useEffect(() => { pcs.current.forEach(e => attach(e.pc)); }, [media.ver, attach]);

  // 3) tell the others when you mute / switch the camera / raise a hand / share
  useEffect(() => {
    if (phase !== 'room') return;
    api.post(`/users/meetings/${code}/state`, { cid: cid.current, mic: media.mic, cam: media.cam, hand, sharing: media.sharing }).catch(() => {});
  }, [media.mic, media.cam, media.sharing, hand, phase, code]);

  // 4) the live room
  useEffect(() => {
    if (phase !== 'room') return undefined;
    const ac = new AbortController();
    const early = new Map();                                   // ICE candidates that arrived before their offer
    const map = pcs.current;
    const signal = (to, data) => api.post(`/users/meetings/${code}/signal`, { cid: cid.current, to, data }).catch(() => {});

    const flush = async (e) => {
      while (e.pending.length) { try { await e.pc.addIceCandidate(e.pending.shift()); } catch { /* ignore */ } }
    };
    const createPc = (id) => {
      const pc = new RTCPeerConnection({ iceServers: ICE });
      const e = { pc, pending: early.get(id) || [], stream: new MediaStream(), screen: new MediaStream() };
      early.delete(id); map.set(id, e);
      pc.onicecandidate = (ev) => { if (ev.candidate) signal(id, { candidate: ev.candidate }); };
      pc.ontrack = (ev) => {
        const idx = pc.getTransceivers().indexOf(ev.transceiver);
        (idx >= 2 ? e.screen : e.stream).addTrack(ev.track);
        setPeers(l => l.map(p => p.id === id ? { ...p, stream: e.stream, screen: e.screen } : p));
      };
      return e;
    };
    const makeOffer = async (id) => {
      const e = createPc(id);
      ['audio', 'video', 'video', 'audio'].forEach(k => e.pc.addTransceiver(k, { direction: 'sendrecv' }));
      attach(e.pc);
      await e.pc.setLocalDescription(await e.pc.createOffer());
      signal(id, { sdp: e.pc.localDescription });
    };
    const onSignal = async (from, data) => {
      let e = map.get(from);
      if (data?.sdp) {
        if (data.sdp.type === 'offer') {
          if (e) { try { e.pc.close(); } catch { /* ignore */ } map.delete(from); }
          e = createPc(from);
          await e.pc.setRemoteDescription(data.sdp);
          e.pc.getTransceivers().forEach(tr => { tr.direction = 'sendrecv'; });
          attach(e.pc);
          await e.pc.setLocalDescription(await e.pc.createAnswer());
          signal(from, { sdp: e.pc.localDescription });
          flush(e);
        } else if (e) { await e.pc.setRemoteDescription(data.sdp); flush(e); }
      } else if (data?.candidate) {
        if (!e) { early.set(from, [...(early.get(from) || []), data.candidate]); return; }
        if (e.pc.remoteDescription) { try { await e.pc.addIceCandidate(data.candidate); } catch { /* ignore */ } } else e.pending.push(data.candidate);
      }
    };

    const handle = (event, d) => {
      if (event === 'welcome') {
        setPeers(d.peers.map(p => ({ ...p, stream: null, screen: null })));
        d.peers.forEach(p => makeOffer(p.id).catch(() => {}));
      } else if (event === 'peer-joined') {
        setPeers(l => l.some(p => p.id === d.id) ? l : [...l, { ...d, stream: null, screen: null }]);
        setShowReady(false);
      } else if (event === 'peer-left') {
        const e = map.get(d.id); if (e) { try { e.pc.close(); } catch { /* ignore */ } map.delete(d.id); }
        setPeers(l => l.filter(p => p.id !== d.id));
      } else if (event === 'signal') {
        onSignal(d.from, d.data).catch(() => {});
      } else if (event === 'state') {
        setPeers(l => l.map(p => p.id === d.id ? { ...p, mic: d.mic, cam: d.cam, hand: !!d.hand, sharing: !!d.sharing } : p));
      } else if (event === 'reaction') {
        const key = `${d.id}-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
        setFloats(l => [...l.slice(-30), { key, emoji: d.emoji, id: d.id, x: 8 + Math.random() * 78 }]);
        setTimeout(() => setFloats(l => l.filter(f => f.key !== key)), 3800);
      } else if (event === 'chat') {
        setMessages(l => [...l, d]);
        if (panelRef.current !== 'chat' && d.from !== cid.current) setUnread(n => n + 1);
      }
    };

    (async () => {
      const t = media.tracks();
      const token = sessionStorage.getItem('tf_token') || '';
      const base = String(api.defaults.baseURL || '/api').replace(/\/$/, '');
      const url = `${base}/users/meetings/${code}/events?cid=${cid.current}&mic=${t.audio?.enabled ? 1 : 0}&cam=${t.video ? 1 : 0}`;
      let res;
      try { res = await fetch(url, { headers: { Authorization: `Bearer ${token}`, Accept: 'text/event-stream' }, signal: ac.signal }); }
      catch { if (!ac.signal.aborted) setPhase('ended'); return; }
      if (!res.ok) {
        let msg = 'Could not join this meeting.'; try { msg = (await res.json()).error || msg; } catch { /* ignore */ }
        setError(msg); setPhase('error'); return;
      }
      const reader = res.body.getReader(), dec = new TextDecoder();
      let buf = '';
      try {
        for (;;) {
          const { value, done } = await reader.read();
          if (done) break;
          buf += dec.decode(value, { stream: true });
          let i;
          while ((i = buf.indexOf('\n\n')) >= 0) {
            const block = buf.slice(0, i); buf = buf.slice(i + 2);
            let ev = 'message', data = '';
            block.split('\n').forEach(l => { if (l.startsWith('event:')) ev = l.slice(6).trim(); else if (l.startsWith('data:')) data += l.slice(5).trim(); });
            if (data) { try { handle(ev, JSON.parse(data)); } catch { /* ignore */ } }
          }
        }
      } catch { /* aborted or dropped */ }
      if (!ac.signal.aborted) setPhase('ended');
    })();

    return () => {
      ac.abort();
      map.forEach(e => { try { e.pc.close(); } catch { /* ignore */ } });
      map.clear(); setPeers([]);
    };
  }, [phase, code]);

  useEffect(() => { if (panel === 'chat') { setUnread(0); msgsEnd.current?.scrollIntoView({ block: 'end' }); } }, [panel, messages]);
  useEffect(() => { if (panel !== 'people') setQuery(''); }, [panel]);

  const joinNow = () => { setMessages([]); setPeers([]); setHand(false); setPanel(null); setLobbyFx(false); setPhase('room'); };
  const leave = () => { media.stop(); setPhase('left'); navigate('/orbit', { replace: true }); };
  const sendChat = (e) => {
    e.preventDefault();
    const text = draft.trim(); if (!text) return;
    setDraft('');
    api.post(`/users/meetings/${code}/chat`, { cid: cid.current, text }).catch(() => {});
  };
  const react = (emoji) => api.post(`/users/meetings/${code}/reaction`, { cid: cid.current, emoji }).catch(() => {});
  const togglePanel = (name) => setPanel(p => p === name ? null : name);
  const link = `${window.location.origin}/meet/${code}`;
  const copyLink = async () => { try { await navigator.clipboard.writeText(link); setCopied(true); setTimeout(() => setCopied(false), 1500); } catch { /* ignore */ } };

  // ───────── screens ─────────
  if (phase === 'loading') return <div className="mr"><div className="lb"><div style={{ color: '#b4b4c2' }}>Opening meeting…</div></div></div>;

  if (phase === 'error' || phase === 'ended') {
    return (
      <div className="mr"><div className="lb"><div className="lb-side">
        <h2>{phase === 'ended' ? 'You lost connection' : 'Can’t join'}</h2>
        <p>{phase === 'ended' ? 'The connection to the meeting dropped.' : error}</p>
        {phase === 'ended' && <button type="button" className="lb-join" onClick={() => { setPhase('lobby'); }}>Rejoin</button>}
        <button type="button" className="lb-back" onClick={() => { media.stop(); navigate('/orbit'); }}>Back to Orbit</button>
      </div></div></div>
    );
  }

  if (phase === 'lobby') {
    const others = meeting?.people || 0;
    return (
      <div className="mr">
        <div className="mr-top"><span style={{ fontWeight: 600 }}>Orbit</span><span className="mr-pill">{meeting?.title || 'Meeting'}</span></div>
        <div className="lb">
          <div className="lb-preview">
            {media.preview && media.cam ? <VideoEl stream={media.preview} muted mirror /> : (
              <div className="lb-center">
                {media.perm === 'denied' ? (
                  <>
                    <h3>Do you want people to see and hear you in the meeting?</h3>
                    <button type="button" className="mr-perm" onClick={media.request}>Allow microphone and camera</button>
                    <span style={{ fontSize: 12.5, color: '#9a9aa8' }}>You can still join without them.</span>
                  </>
                ) : <div className="mr-avatar" style={{ position: 'static' }}><span>{initials(user?.name)}</span></div>}
              </div>
            )}
            <div style={{ position: 'absolute', left: 16, top: 14, fontWeight: 600, textShadow: '0 1px 6px rgba(0,0,0,.6)' }}>{user?.name}</div>
            <div className="lb-btns">
              <button type="button" className={`mr-ctl${media.mic ? '' : ' off'}`} onClick={media.toggleMic} aria-label={media.mic ? 'Turn off microphone' : 'Turn on microphone'} title={media.mic ? 'Turn off microphone' : 'Turn on microphone'}><Icon name={media.mic ? 'mic' : 'micoff'} size={22} /></button>
              <button type="button" className={`mr-ctl${media.cam ? '' : ' off'}`} onClick={media.toggleCam} aria-label={media.cam ? 'Turn off camera' : 'Turn on camera'} title={media.cam ? 'Turn off camera' : 'Turn on camera'}><Icon name={media.cam ? 'video' : 'videooff'} size={22} /></button>
              <button type="button" className={`mr-ctl${lobbyFx || fxActive(media.fx) ? ' on' : ''}`} onClick={() => setLobbyFx(o => !o)} aria-label="Backgrounds and effects" title="Backgrounds and effects"><Icon name="sparkle" size={21} /></button>
            </div>
          </div>
          <div className="lb-side">
            {lobbyFx ? (
              media.cam
                ? <EffectsPanel embedded fx={media.fx} setFx={media.setFx} status={media.fxStatus} onClose={() => setLobbyFx(false)} />
                : <div className="fxp-note" style={{ marginBottom: 16 }}>Turn your camera on to choose a background or effect.</div>
            ) : null}
            <h2>Ready to join?</h2>
            <p>{others ? `${others} ${others === 1 ? 'person is' : 'people are'} in the meeting` : 'No one else is here'}{meeting?.host_name ? ` · hosted by ${meeting.host_name}` : ''}</p>
            <button type="button" className="lb-join" onClick={joinNow}>Join now</button>
            <button type="button" className="lb-back" onClick={() => { media.stop(); navigate('/orbit'); }}>Back to Orbit</button>
          </div>
        </div>
      </div>
    );
  }

  // room
  const n = peers.length + 1;
  const hh = clock.toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' });
  const nameOf = (id) => id === cid.current ? 'You' : (peers.find(p => p.id === id)?.name || '');
  const shares = [];
  if (media.sharing && media.screenStream) shares.push({ id: cid.current, name: user?.name, stream: media.screenStream, me: true });
  peers.forEach(p => { if (p.sharing && p.screen) shares.push({ id: p.id, name: p.name, stream: p.screen }); });
  const main = shares.find(s => s.id === pinned) || shares[0];
  const cols = main ? 1 : n <= 1 ? 1 : n <= 4 ? 2 : n <= 6 ? 3 : 4;
  const q = query.trim().toLowerCase();
  const everyone = [{ id: cid.current, name: user?.name, me: true, mic: media.mic, hand, sharing: media.sharing }, ...peers];
  const listed = everyone.filter(p => !q || String(p.name || '').toLowerCase().includes(q));
  const handsUp = everyone.filter(p => p.hand).length;
  const tiles = (
    <>
      <Tile me name={user?.name} label="You" stream={media.preview} cam={media.cam && !!media.preview} mic={media.mic} hand={hand} />
      {peers.map(p => <Tile key={p.id} name={p.name} stream={p.stream} cam={p.cam} mic={p.mic} hand={p.hand} />)}
    </>
  );
  return (
    <div className="mr">
      <div className="mr-top">
        <div><span>{hh}</span><span className="sep">|</span><span style={{ fontWeight: 600 }}>{code}</span>{meeting?.title ? <span style={{ marginLeft: 12, color: '#9a9aa8' }}>{meeting.title}</span> : null}</div>
        <button type="button" className={`mr-pill btn${panel === 'people' ? ' on' : ''}`} onClick={() => togglePanel('people')} aria-label="Show everyone" aria-expanded={panel === 'people'} title="Show everyone"><Icon name="team" size={16} />{n}</button>
      </div>

      <div className="mr-main">
        {main ? (
          <div className="mr-stage">
            <ScreenTile key={main.id} name={main.name} stream={main.stream} me={main.me} onStop={media.stopShare} />
            {shares.length > 1 && (
              <div className="mr-share-pick">{shares.map(s => <button key={s.id} type="button" className={s.id === main.id ? 'on' : ''} onClick={() => setPinned(s.id)}>{s.me ? 'Your screen' : `${s.name}’s screen`}</button>)}</div>
            )}
            <div className="mr-strip">{tiles}</div>
          </div>
        ) : (
          <div className="mr-grid" style={{ gridTemplateColumns: `repeat(${cols}, minmax(0, 1fr))`, maxWidth: n === 1 ? 900 : 'none', margin: '0 auto', width: '100%' }}>{tiles}</div>
        )}

        {panel === 'chat' && (
          <aside className="mr-side" aria-label="In-call messages">
            <div className="mr-side-h">In-call messages<button type="button" className="ob-iconbtn" style={{ color: '#ddd' }} onClick={() => setPanel(null)} aria-label="Close chat"><Icon name="close" size={19} /></button></div>
            <div className="mr-note">Messages are only visible to people in the meeting and are deleted when the meeting ends.</div>
            <div className="mr-msgs">
              {messages.map(m => (
                <div key={m.id} className="mr-msg">
                  <div><b>{m.from === cid.current ? 'You' : m.name}</b><small>{new Date(m.ts).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' })}</small></div>
                  <p>{m.text}</p>
                </div>
              ))}
              <div ref={msgsEnd} />
            </div>
            <form className="mr-send" onSubmit={sendChat}>
              <input value={draft} onChange={e => setDraft(e.target.value.slice(0, 600))} placeholder="Send a message" aria-label="Message" />
              <button type="submit" disabled={!draft.trim()} aria-label="Send"><Icon name="send" size={18} /></button>
            </form>
          </aside>
        )}

        {panel === 'people' && (
          <aside className="mr-side" aria-label="People">
            <div className="mr-side-h">People ({n})<button type="button" className="ob-iconbtn" style={{ color: '#ddd' }} onClick={() => setPanel(null)} aria-label="Close people"><Icon name="close" size={19} /></button></div>
            <div className="pp-search"><Icon name="search" size={17} /><input value={query} onChange={e => setQuery(e.target.value)} placeholder="Search for people" aria-label="Search for people" /></div>
            <div className="pp-h">In the meeting{handsUp ? ` · ${handsUp} hand${handsUp > 1 ? 's' : ''} raised` : ''}</div>
            <div className="pp-list">
              {listed.length === 0 && <div className="pp-empty">No one matches “{query}”.</div>}
              {listed.map(p => (
                <div key={p.id} className="pp-row">
                  <span className="pp-av">{initials(p.name)}</span>
                  <span className="pp-name">{p.name}{p.me ? ' (You)' : ''}</span>
                  {p.sharing && <span className="pp-tag" title="Presenting"><Icon name="present" size={16} /></span>}
                  {p.hand && <span className="pp-tag hand" title="Hand raised">✋</span>}
                  {!p.mic && <span className="pp-tag mute" title="Muted"><Icon name="micoff" size={15} /></span>}
                </div>
              ))}
            </div>
          </aside>
        )}

        {panel === 'fx' && (
          media.cam
            ? <EffectsPanel fx={media.fx} setFx={media.setFx} status={media.fxStatus} onClose={() => setPanel(null)} />
            : <aside className="mr-side"><div className="mr-side-h">Backgrounds and effects<button type="button" className="ob-iconbtn" style={{ color: '#ddd' }} onClick={() => setPanel(null)} aria-label="Close"><Icon name="close" size={19} /></button></div><div className="fxp-note" style={{ margin: 14 }}>Turn your camera on to choose a background or effect.</div></aside>
        )}
      </div>

      <div className="mr-floats" aria-hidden="true">
        {floats.map(f => <div key={f.key} className="mr-float" style={{ left: `${f.x}%` }}><span>{f.emoji}</span><small>{nameOf(f.id)}</small></div>)}
      </div>

      {showReady && (
        <div className="mr-ready" role="dialog" aria-label="Your meeting is ready">
          <h4>Your meeting’s ready<button type="button" onClick={() => setShowReady(false)} aria-label="Close"><Icon name="close" size={20} /></button></h4>
          <button type="button" className="add" onClick={() => setInvite(true)}><Icon name="userplus" size={18} /> Add others</button>
          <p>Or share this meeting link with others you want in the meeting</p>
          <div className="box"><span>{link.replace(/^https?:\/\//, '')}</span><button type="button" onClick={copyLink} aria-label="Copy link"><Icon name={copied ? 'check' : 'copy'} size={18} /></button></div>
          <small>Anyone signed in to TaskFlow with this link can join.</small>
        </div>
      )}

      {reactBar && (
        <div className="mr-reactbar" role="toolbar" aria-label="Send a reaction">
          {REACTIONS.map(e => <button key={e} type="button" onClick={() => react(e)} aria-label={`React ${e}`}>{e}</button>)}
        </div>
      )}

      <div className="mr-controls">
        <button type="button" className={`mr-ctl${media.mic ? '' : ' off'}`} onClick={media.toggleMic} aria-label={media.mic ? 'Turn off microphone' : 'Turn on microphone'} title={media.mic ? 'Turn off microphone' : 'Turn on microphone'}><Icon name={media.mic ? 'mic' : 'micoff'} size={22} /></button>
        <button type="button" className={`mr-ctl${media.cam ? '' : ' off'}`} onClick={media.toggleCam} aria-label={media.cam ? 'Turn off camera' : 'Turn on camera'} title={media.cam ? 'Turn off camera' : 'Turn on camera'}><Icon name={media.cam ? 'video' : 'videooff'} size={22} /></button>
        <button type="button" className={`mr-ctl${reactBar ? ' on' : ''}`} onClick={() => setReactBar(o => !o)} aria-label="Send a reaction" title="Send a reaction"><Icon name="smile" size={22} /></button>
        {CAN_SHARE && (
          <button type="button" className={`mr-ctl${media.sharing ? ' on' : ''}`} onClick={media.sharing ? media.stopShare : media.startShare} aria-label={media.sharing ? 'Stop presenting' : 'Present now'} title={media.sharing ? 'Stop presenting' : 'Present now'}><Icon name="present" size={22} /></button>
        )}
        <button type="button" className={`mr-ctl${hand ? ' on' : ''}`} onClick={() => setHand(h => !h)} aria-label={hand ? 'Lower hand' : 'Raise hand'} aria-pressed={hand} title={hand ? 'Lower hand' : 'Raise hand'}><Icon name="hand" size={22} /></button>
        <button type="button" className={`mr-ctl${panel === 'fx' || fxActive(media.fx) ? ' on' : ''}`} onClick={() => togglePanel('fx')} aria-label="Backgrounds and effects" title="Backgrounds and effects"><Icon name="sparkle" size={21} /></button>
        <button type="button" className={`mr-ctl${panel === 'chat' ? ' on' : ''}`} onClick={() => togglePanel('chat')} aria-label="Chat" title="Chat with everyone">
          <Icon name="chat" size={21} />{unread > 0 && <span className="mr-badge">{unread}</span>}
        </button>
        <button type="button" className="mr-ctl leave" onClick={leave} aria-label="Leave meeting" title="Leave meeting"><Icon name="hangup" size={24} /></button>
      </div>

      {invite && <InviteModal code={code} onClose={() => setInvite(false)} />}
    </div>
  );
}
