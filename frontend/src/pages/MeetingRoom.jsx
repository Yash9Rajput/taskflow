import React, { useCallback, useEffect, useRef, useState } from 'react';
import { useLocation, useNavigate, useParams } from 'react-router-dom';
import api from '../api';
import { useAuth } from '../context/AuthContext';
import Icon from '../components/Icons';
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

// ───────────── your own microphone & camera ─────────────
function useMedia() {
  const audio = useRef(null), video = useRef(null);
  const [mic, setMic] = useState(true), [cam, setCam] = useState(true);
  const [perm, setPerm] = useState('pending');            // pending | ok | denied
  const [ver, setVer] = useState(0);                      // bumps whenever the tracks change
  const [preview, setPreview] = useState(null);

  const bump = () => {
    setVer(v => v + 1);
    setPreview(video.current ? new MediaStream([video.current]) : null);
  };
  const request = useCallback(async () => {
    if (!navigator.mediaDevices?.getUserMedia) { setPerm('denied'); setMic(false); setCam(false); return; }
    let got = false;
    try {
      const s = await gum({ audio: true, video: true });
      audio.current = s.getAudioTracks()[0] || null; video.current = s.getVideoTracks()[0] || null; got = true;
    } catch {
      try { const s = await gum({ audio: true }); audio.current = s.getAudioTracks()[0] || null; got = true; } catch { /* no mic */ }
      try { const s = await gum({ video: true }); video.current = s.getVideoTracks()[0] || null; got = true; } catch { /* no camera */ }
    }
    setPerm(got ? 'ok' : 'denied'); setMic(!!audio.current); setCam(!!video.current); bump();
  }, []);

  const toggleMic = async () => {
    if (!audio.current) {
      try { const s = await gum({ audio: true }); audio.current = s.getAudioTracks()[0]; setMic(true); setPerm('ok'); bump(); } catch { /* denied */ }
      return;
    }
    audio.current.enabled = !audio.current.enabled; setMic(audio.current.enabled);
  };
  const toggleCam = async () => {
    if (video.current) { video.current.stop(); video.current = null; setCam(false); bump(); return; }
    try { const s = await gum({ video: true }); video.current = s.getVideoTracks()[0]; setCam(true); setPerm('ok'); bump(); } catch { /* denied */ }
  };
  const stop = useCallback(() => {
    [audio.current, video.current].forEach(t => { try { t?.stop(); } catch { /* ignore */ } });
    audio.current = null; video.current = null;
  }, []);
  const tracks = useCallback(() => ({ audio: audio.current, video: video.current }), []);
  return { mic, cam, perm, ver, preview, request, toggleMic, toggleCam, stop, tracks };
}

function VideoEl({ stream, muted, mirror }) {
  const ref = useRef(null);
  useEffect(() => { if (ref.current && ref.current.srcObject !== stream) ref.current.srcObject = stream || null; }, [stream]);
  return <video ref={ref} autoPlay playsInline muted={muted} style={mirror ? { transform: 'scaleX(-1)' } : undefined} />;
}

function Tile({ name, stream, cam, mic, me, label }) {
  return (
    <div className={`mr-tile${me ? ' me' : ''}`}>
      {stream && cam && <VideoEl stream={stream} muted={me} />}
      {/* keep audio playing even when the picture is off */}
      {stream && !cam && !me && <div style={{ position: 'absolute', width: 1, height: 1, opacity: 0, overflow: 'hidden' }}><VideoEl stream={stream} muted={false} /></div>}
      {!cam && <div className="mr-avatar"><span>{initials(name)}</span></div>}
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
  const [chatOpen, setChatOpen] = useState(false);
  const [unread, setUnread] = useState(0);
  const [draft, setDraft] = useState('');
  const [showReady, setShowReady] = useState(!!navState?.fresh);
  const [invite, setInvite] = useState(false);
  const [copied, setCopied] = useState(false);
  const [clock, setClock] = useState(new Date());

  const cid = useRef(`${Date.now().toString(36)}${Math.random().toString(36).slice(2, 10)}`);
  const pcs = useRef(new Map());
  const chatOpenRef = useRef(false);
  const msgsEnd = useRef(null);
  chatOpenRef.current = chatOpen;

  // 1) look the meeting up and ask for mic/camera
  useEffect(() => {
    if (!CODE_RE.test(code)) { setError('That meeting link doesn’t look right.'); setPhase('error'); return; }
    let live = true;
    api.get(`/users/meetings/${code}`).then(r => { if (!live) return; setMeeting(r.data.meeting); setPhase('lobby'); media.request(); })
      .catch(e => { if (!live) return; setError(e?.response?.data?.error || 'Could not open this meeting.'); setPhase('error'); });
    return () => { live = false; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [code]);
  useEffect(() => () => media.stop(), [media.stop]);                      // leaving the page turns camera/mic off
  useEffect(() => { const id = setInterval(() => setClock(new Date()), 20000); return () => clearInterval(id); }, []);

  // 2) keep every connection using the current mic/camera tracks
  const attach = useCallback((pc) => {
    const t = media.tracks();
    pc.getTransceivers().forEach(tr => {
      const kind = tr.receiver?.track?.kind;
      const track = kind === 'audio' ? t.audio : kind === 'video' ? t.video : null;
      try { tr.sender.replaceTrack(track || null); } catch { /* ignore */ }
    });
  }, [media]);
  useEffect(() => { pcs.current.forEach(e => attach(e.pc)); }, [media.ver, attach]);

  // 3) tell the others when you mute / switch the camera
  useEffect(() => {
    if (phase !== 'room') return;
    api.post(`/users/meetings/${code}/state`, { cid: cid.current, mic: media.mic, cam: media.cam }).catch(() => {});
  }, [media.mic, media.cam, phase, code]);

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
      const e = { pc, pending: early.get(id) || [], stream: new MediaStream() };
      early.delete(id); map.set(id, e);
      pc.onicecandidate = (ev) => { if (ev.candidate) signal(id, { candidate: ev.candidate }); };
      pc.ontrack = (ev) => {
        e.stream.addTrack(ev.track);
        setPeers(l => l.map(p => p.id === id ? { ...p, stream: e.stream } : p));
      };
      return e;
    };
    const makeOffer = async (id) => {
      const e = createPc(id);
      e.pc.addTransceiver('audio', { direction: 'sendrecv' });
      e.pc.addTransceiver('video', { direction: 'sendrecv' });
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
        setPeers(d.peers.map(p => ({ ...p, stream: null })));
        d.peers.forEach(p => makeOffer(p.id).catch(() => {}));
      } else if (event === 'peer-joined') {
        setPeers(l => l.some(p => p.id === d.id) ? l : [...l, { ...d, stream: null }]);
        setShowReady(false);
      } else if (event === 'peer-left') {
        const e = map.get(d.id); if (e) { try { e.pc.close(); } catch { /* ignore */ } map.delete(d.id); }
        setPeers(l => l.filter(p => p.id !== d.id));
      } else if (event === 'signal') {
        onSignal(d.from, d.data).catch(() => {});
      } else if (event === 'state') {
        setPeers(l => l.map(p => p.id === d.id ? { ...p, mic: d.mic, cam: d.cam } : p));
      } else if (event === 'chat') {
        setMessages(l => [...l, d]);
        if (!chatOpenRef.current && d.from !== cid.current) setUnread(n => n + 1);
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
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [phase, code]);

  useEffect(() => { if (chatOpen) { setUnread(0); msgsEnd.current?.scrollIntoView({ block: 'end' }); } }, [chatOpen, messages]);

  const joinNow = () => { setMessages([]); setPeers([]); setPhase('room'); };
  const leave = () => { media.stop(); setPhase('left'); navigate('/orbit', { replace: true }); };
  const sendChat = (e) => {
    e.preventDefault();
    const text = draft.trim(); if (!text) return;
    setDraft('');
    api.post(`/users/meetings/${code}/chat`, { cid: cid.current, text }).catch(() => {});
  };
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
            </div>
          </div>
          <div className="lb-side">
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
  const cols = n <= 1 ? 1 : n <= 4 ? 2 : n <= 6 ? 3 : 4;
  const hh = clock.toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' });
  return (
    <div className="mr">
      <div className="mr-top">
        <div><span>{hh}</span><span className="sep">|</span><span style={{ fontWeight: 600 }}>{code}</span>{meeting?.title ? <span style={{ marginLeft: 12, color: '#9a9aa8' }}>{meeting.title}</span> : null}</div>
        <span className="mr-pill"><Icon name="team" size={16} />{n}</span>
      </div>

      <div className="mr-main">
        <div className="mr-grid" style={{ gridTemplateColumns: `repeat(${cols}, minmax(0, 1fr))`, maxWidth: n === 1 ? 900 : 'none', margin: '0 auto', width: '100%' }}>
          <Tile me name={user?.name} label="You" stream={media.preview} cam={media.cam && !!media.preview} mic={media.mic} />
          {peers.map(p => <Tile key={p.id} name={p.name} stream={p.stream} cam={p.cam} mic={p.mic} />)}
        </div>

        {chatOpen && (
          <aside className="mr-side" aria-label="In-call messages">
            <div className="mr-side-h">In-call messages<button type="button" className="ob-iconbtn" style={{ color: '#ddd' }} onClick={() => setChatOpen(false)} aria-label="Close chat"><Icon name="close" size={19} /></button></div>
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

      <div className="mr-controls">
        <button type="button" className={`mr-ctl${media.mic ? '' : ' off'}`} onClick={media.toggleMic} aria-label={media.mic ? 'Turn off microphone' : 'Turn on microphone'} title={media.mic ? 'Turn off microphone' : 'Turn on microphone'}><Icon name={media.mic ? 'mic' : 'micoff'} size={22} /></button>
        <button type="button" className={`mr-ctl${media.cam ? '' : ' off'}`} onClick={media.toggleCam} aria-label={media.cam ? 'Turn off camera' : 'Turn on camera'} title={media.cam ? 'Turn off camera' : 'Turn on camera'}><Icon name={media.cam ? 'video' : 'videooff'} size={22} /></button>
        <button type="button" className={`mr-ctl${chatOpen ? ' on' : ''}`} onClick={() => setChatOpen(o => !o)} aria-label="Chat" title="Chat with everyone">
          <Icon name="chat" size={21} />{unread > 0 && <span className="mr-badge">{unread}</span>}
        </button>
        <button type="button" className="mr-ctl leave" onClick={leave} aria-label="Leave meeting" title="Leave meeting"><Icon name="hangup" size={24} /></button>
      </div>

      {invite && <InviteModal code={code} onClose={() => setInvite(false)} />}
    </div>
  );
}
