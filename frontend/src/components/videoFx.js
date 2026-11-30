// Camera backgrounds and effects for Orbit meetings.
//
// How it works: the raw camera picture is drawn onto a canvas, a person-segmentation model (MediaPipe Selfie
// Segmentation, loaded from a CDN the first time a background or glow is used) tells us which pixels are you,
// and the result is sent to the meeting as a new video track. Colour effects only use canvas filters and need no download.
// The 18 backgrounds are drawn as SVG scenes, so no image files are needed.

const MP_BASE = () => window.__ORBIT_MP_BASE || 'https://cdn.jsdelivr.net/npm/@mediapipe/selfie_segmentation@0.1.1675465747';

// ───────────── backgrounds (SVG scenes, 1280×720) ─────────────
const W = 1280, H = 720;
const svg = (body, defs = '') => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" width="${W}" height="${H}"><defs>${defs}</defs>${body}</svg>`;
const lg = (id, stops, x2 = 0, y2 = 1) => `<linearGradient id="${id}" x1="0" y1="0" x2="${x2}" y2="${y2}">${stops.map(([o, c]) => `<stop offset="${o}" stop-color="${c}"/>`).join('')}</linearGradient>`;

const wall = (c1, c2, floor, accent) => svg(
  `<rect width="${W}" height="${H}" fill="url(#g)"/><rect y="560" width="${W}" height="160" fill="${floor}"/><rect y="556" width="${W}" height="8" fill="rgba(0,0,0,.12)"/>` +
  (accent ? `<rect x="90" y="150" width="190" height="250" rx="6" fill="${accent}" opacity=".35"/><rect x="104" y="164" width="162" height="222" rx="3" fill="rgba(255,255,255,.35)"/><circle cx="1130" cy="190" r="70" fill="rgba(255,255,255,.35)"/>` : ''),
  lg('g', [[0, c1], [1, c2]]));

const shelf = (wood, books) => {
  let b = `<rect width="${W}" height="${H}" fill="url(#g)"/>`;
  for (let s = 0; s < 4; s++) {
    const y = 90 + s * 150;
    b += `<rect x="60" y="${y + 112}" width="${W - 120}" height="14" fill="${wood}"/>`;
    let x = 80, i = s * 7;
    while (x < W - 130) {
      const w = 26 + ((i * 13) % 30), h = 70 + ((i * 29) % 40);
      b += `<rect x="${x}" y="${y + 112 - h}" width="${w}" height="${h}" rx="2" fill="${books[i % books.length]}"/>`;
      x += w + 4; i++;
    }
  }
  return svg(b, lg('g', [[0, '#3b3027'], [1, '#2a211b']]));
};

const windowScene = (sky1, sky2, bld) => {
  let b = `<rect width="${W}" height="${H}" fill="#e8e6e1"/><rect x="170" y="70" width="940" height="520" rx="10" fill="url(#g)"/>`;
  for (let i = 0; i < 16; i++) { const x = 190 + i * 56, h = 120 + ((i * 53) % 220); b += `<rect x="${x}" y="${590 - h}" width="48" height="${h}" fill="${bld}" opacity="${0.55 + (i % 3) * 0.15}"/>`; }
  b += `<rect x="636" y="70" width="8" height="520" fill="#e8e6e1"/><rect x="170" y="318" width="940" height="8" fill="#e8e6e1"/><rect x="150" y="590" width="980" height="22" rx="4" fill="#d6d3cc"/>`;
  return svg(b, lg('g', [[0, sky1], [1, sky2]]));
};

const wood = (c1, c2) => {
  let b = `<rect width="${W}" height="${H}" fill="${c1}"/>`;
  for (let i = 0; i < 16; i++) b += `<rect x="${i * 80}" width="80" height="${H}" fill="${i % 2 ? c2 : c1}" opacity=".9"/><rect x="${i * 80}" width="3" height="${H}" fill="rgba(0,0,0,.12)"/>`;
  b += `<ellipse cx="1050" cy="120" rx="130" ry="130" fill="rgba(255,240,200,.28)"/>`;
  return svg(b);
};

const brick = (c1, c2) => {
  let b = `<rect width="${W}" height="${H}" fill="${c2}"/>`;
  for (let r = 0; r < 18; r++) for (let c = -1; c < 13; c++) b += `<rect x="${c * 110 + (r % 2 ? 55 : 0)}" y="${r * 40}" width="104" height="34" rx="3" fill="${c1}" opacity="${0.8 + ((r * 7 + c * 3) % 5) * 0.04}"/>`;
  return svg(b);
};

const skyline = (s1, s2, bld, lights) => {
  let b = `<rect width="${W}" height="${H}" fill="url(#g)"/>`;
  for (let i = 0; i < 20; i++) {
    const x = i * 66 - 10, h = 160 + ((i * 97) % 330), w = 56;
    b += `<rect x="${x}" y="${H - h}" width="${w}" height="${h}" fill="${bld}"/>`;
    for (let y = H - h + 16; y < H - 12; y += 26) for (let k = 0; k < 3; k++) if ((i + y + k) % 3) b += `<rect x="${x + 8 + k * 16}" y="${y}" width="8" height="12" fill="${lights}" opacity=".8"/>`;
  }
  return svg(b, lg('g', [[0, s1], [1, s2]]));
};

const mountains = (s1, s2, c1, c2, c3) => svg(
  `<rect width="${W}" height="${H}" fill="url(#g)"/><circle cx="980" cy="170" r="70" fill="rgba(255,255,255,.55)"/>` +
  `<path d="M0 470 L200 250 L360 400 L520 210 L760 470 L900 330 L1100 480 L1280 360 L1280 720 L0 720Z" fill="${c1}"/>` +
  `<path d="M0 560 L240 380 L420 520 L640 350 L860 560 L1080 420 L1280 540 L1280 720 L0 720Z" fill="${c2}"/>` +
  `<path d="M0 650 L300 520 L560 640 L840 520 L1280 650 L1280 720 L0 720Z" fill="${c3}"/>`,
  lg('g', [[0, s1], [1, s2]]));

const ocean = (s1, s2, sea1, sea2) => {
  let b = `<rect width="${W}" height="${H}" fill="url(#g)"/><circle cx="640" cy="360" r="90" fill="rgba(255,230,170,.85)"/><rect y="400" width="${W}" height="320" fill="url(#s)"/>`;
  for (let i = 0; i < 9; i++) b += `<rect x="${200 + (i * 91) % 800}" y="${420 + i * 30}" width="${180 - i * 10}" height="4" rx="2" fill="rgba(255,255,255,.35)"/>`;
  return svg(b, lg('g', [[0, s1], [1, s2]]) + lg('s', [[0, sea1], [1, sea2]]));
};

const forest = (sky, t1, t2) => {
  let b = `<rect width="${W}" height="${H}" fill="${sky}"/>`;
  for (let i = 0; i < 14; i++) { const x = i * 100 - 20, h = 260 + ((i * 71) % 200); b += `<polygon points="${x},${H} ${x + 60},${H - h} ${x + 120},${H}" fill="${i % 2 ? t1 : t2}"/>`; }
  for (let i = 0; i < 10; i++) { const x = i * 140 + 30, h = 160 + ((i * 53) % 120); b += `<polygon points="${x},${H} ${x + 50},${H - h} ${x + 100},${H}" fill="${t2}" opacity=".95"/>`; }
  return svg(b);
};

const space = () => {
  let b = `<rect width="${W}" height="${H}" fill="url(#g)"/>`;
  for (let i = 0; i < 90; i++) b += `<circle cx="${(i * 197) % W}" cy="${(i * 113) % H}" r="${(i % 3) * 0.6 + 0.8}" fill="#fff" opacity="${0.4 + (i % 4) * 0.15}"/>`;
  b += `<ellipse cx="900" cy="420" rx="360" ry="90" fill="none" stroke="rgba(167,139,250,.5)" stroke-width="3" transform="rotate(-18 900 420)"/><circle cx="900" cy="420" r="120" fill="url(#p)"/><circle cx="230" cy="140" r="40" fill="#f59e0b" opacity=".9"/>`;
  return svg(b, lg('g', [[0, '#0b0a1f'], [1, '#1e1b4b']]) + lg('p', [[0, '#818cf8'], [1, '#6d28d9']], 1, 1));
};

const abstract = (c1, c2, c3) => svg(
  `<rect width="${W}" height="${H}" fill="url(#g)"/><circle cx="1050" cy="150" r="240" fill="${c3}" opacity=".35"/><circle cx="160" cy="620" r="300" fill="${c3}" opacity=".25"/><circle cx="700" cy="760" r="260" fill="#fff" opacity=".08"/>`,
  lg('g', [[0, c1], [1, c2]], 1, 1));

const lounge = () => svg(
  `<rect width="${W}" height="${H}" fill="#efe7dc"/><rect y="520" width="${W}" height="200" fill="#c9b79c"/>` +
  `<rect x="200" y="360" width="520" height="170" rx="40" fill="#7c8fa6"/><rect x="180" y="400" width="70" height="130" rx="28" fill="#6b7d93"/><rect x="670" y="400" width="70" height="130" rx="28" fill="#6b7d93"/>` +
  `<rect x="840" y="120" width="260" height="190" rx="6" fill="#fff" stroke="#bfae94" stroke-width="10"/><circle cx="930" cy="215" r="48" fill="#f0b86e"/><rect x="990" y="170" width="70" height="100" fill="#7fb7a4"/>` +
  `<rect x="1120" y="400" width="14" height="150" fill="#6b4f3a"/><ellipse cx="1127" cy="380" rx="60" ry="46" fill="#4f8a5b"/><ellipse cx="1090" cy="420" rx="40" ry="30" fill="#5fa06c"/>`);

export const BACKGROUNDS = [
  { id: 'soft-wall',   name: 'Soft wall',       svg: wall('#f3ece2', '#e2d6c4', '#c8b79c', '#b8a68a') },
  { id: 'bookshelf',   name: 'Bookshelf',       svg: shelf('#6b4a2f', ['#b4543a', '#3f6b8e', '#d1a23c', '#5c7f5a', '#8b5e83', '#c9c3b5']) },
  { id: 'city-window', name: 'City window',     svg: windowScene('#9ecbf0', '#e8f3fb', '#5a6b84') },
  { id: 'warm-wood',   name: 'Warm wood',       svg: wood('#c99a64', '#bd8c55') },
  { id: 'studio',      name: 'Studio grey',     svg: wall('#d9dde3', '#aab1bc', '#8a919c', null) },
  { id: 'brick-loft',  name: 'Brick loft',      svg: brick('#b5654a', '#8f4b37') },
  { id: 'sunset-city', name: 'Sunset skyline',  svg: skyline('#f59e5b', '#7c3a76', '#2b1b3a', '#ffd27a') },
  { id: 'night-city',  name: 'Night city',      svg: skyline('#0f172a', '#312e81', '#0b1020', '#fde68a') },
  { id: 'mountains',   name: 'Mountains',       svg: mountains('#bfe0f5', '#f1f8fd', '#8aa3b8', '#5d7d94', '#3e5d70') },
  { id: 'dusk-peaks',  name: 'Dusk peaks',      svg: mountains('#7c6ad0', '#f6b48a', '#5a4d9a', '#443a7a', '#2f2757') },
  { id: 'ocean',       name: 'Ocean horizon',   svg: ocean('#8fd3f4', '#fdf2d4', '#3a9bd0', '#1b5f8f') },
  { id: 'forest',      name: 'Pine forest',     svg: forest('#cfe8dc', '#2f6b4a', '#245a3d') },
  { id: 'lounge',      name: 'Cozy lounge',     svg: lounge() },
  { id: 'taskflow',    name: 'TaskFlow',        svg: abstract('#4338ca', '#7c3aed', '#a5b4fc') },
  { id: 'teal',        name: 'Teal gradient',   svg: abstract('#0f766e', '#0e7490', '#5eead4') },
  { id: 'rose',        name: 'Rose gradient',   svg: abstract('#be185d', '#7e22ce', '#fda4af') },
  { id: 'slate',       name: 'Dark slate',      svg: abstract('#1e293b', '#0f172a', '#64748b') },
  { id: 'orbit',       name: 'Orbit space',     svg: space() },
];
export const bgUrl = (b) => `data:image/svg+xml;charset=utf-8,${encodeURIComponent(b.svg)}`;

// ───────────── looks ─────────────
export const STYLES = [
  { id: 'none',    name: 'Original', filter: '' },
  { id: 'warm',    name: 'Warm',     filter: 'sepia(.25) saturate(1.2) hue-rotate(-8deg) brightness(1.03)' },
  { id: 'cool',    name: 'Cool',     filter: 'saturate(1.05) hue-rotate(12deg) brightness(1.02)' },
  { id: 'vivid',   name: 'Vivid',    filter: 'saturate(1.45) contrast(1.08)' },
  { id: 'mono',    name: 'Mono',     filter: 'grayscale(1) contrast(1.1)' },
  { id: 'vintage', name: 'Vintage',  filter: 'sepia(.5) contrast(.95) saturate(1.1)' },
];
export const DEFAULT_FX = { bg: 'none', light: false, glow: false, soft: false, style: 'none' };
export const fxActive = (f) => f.bg !== 'none' || f.light || f.glow || f.soft || f.style !== 'none';

const filterOf = (f) => {
  const parts = [];
  if (f.light) parts.push('brightness(1.14) contrast(1.06) saturate(1.06)');
  if (f.soft) parts.push('blur(0.7px) brightness(1.04)');
  const st = STYLES.find(s => s.id === f.style);
  if (st?.filter) parts.push(st.filter);
  return parts.join(' ') || 'none';
};

// ───────────── segmentation model ─────────────
let segLoad = null;
function loadSegmentation() {
  if (segLoad) return segLoad;
  segLoad = new Promise((resolve, reject) => {
    const make = async () => {
      try {
        const seg = new window.SelfieSegmentation({ locateFile: (f) => `${MP_BASE()}/${f}` });
        seg.setOptions({ modelSelection: 1, selfieMode: false });
        await seg.initialize();
        resolve(seg);
      } catch (e) { reject(e); }
    };
    if (window.SelfieSegmentation) return make();
    const s = document.createElement('script');
    s.src = `${MP_BASE()}/selfie_segmentation.js`; s.crossOrigin = 'anonymous';
    s.onload = make; s.onerror = () => reject(new Error('Could not load the background engine'));
    document.head.appendChild(s);
  });
  segLoad.catch(() => { segLoad = null; });                       // allow a retry later
  return segLoad;
}

const imageCache = new Map();
function loadBg(id) {
  if (imageCache.has(id)) return imageCache.get(id);
  const b = BACKGROUNDS.find(x => x.id === id);
  const p = new Promise((resolve) => { if (!b) return resolve(null); const im = new Image(); im.onload = () => resolve(im); im.onerror = () => resolve(null); im.src = bgUrl(b); });
  imageCache.set(id, p); return p;
}

// ───────────── the processor ─────────────
// Takes the raw camera track, returns { track, setFx, stop }.  onStatus('loading'|'ready'|'error', message?)
export function createProcessor(rawTrack, initial, onStatus = () => {}) {
  const video = document.createElement('video');
  video.muted = true; video.playsInline = true; video.srcObject = new MediaStream([rawTrack]);
  video.play().catch(() => {});
  const out = document.createElement('canvas'), octx = out.getContext('2d');
  const comp = document.createElement('canvas'), cctx = comp.getContext('2d');
  const person = document.createElement('canvas'), pctx = person.getContext('2d');
  const track = out.captureStream(30).getVideoTracks()[0];

  let fx = { ...DEFAULT_FX, ...initial };
  let running = true, seg = null, segState = 'idle', bgImg = null, bgFor = null;

  const size = () => {
    const w = video.videoWidth || 640, h = video.videoHeight || 360;
    if (out.width !== w) { out.width = comp.width = person.width = w; out.height = comp.height = person.height = h; }
    return [w, h];
  };
  const cover = (ctx, img, w, h) => {
    const r = Math.max(w / img.width, h / img.height), iw = img.width * r, ih = img.height * r;
    ctx.drawImage(img, (w - iw) / 2, (h - ih) / 2, iw, ih);
  };
  const finish = (w, h) => {
    octx.save(); octx.filter = filterOf(fx); octx.clearRect(0, 0, w, h); octx.drawImage(comp, 0, 0, w, h); octx.restore();
  };

  const needSeg = () => fx.bg !== 'none' || fx.glow;
  const ensureSeg = () => {
    if (seg || segState === 'loading' || segState === 'error') return;
    segState = 'loading'; onStatus('loading');
    loadSegmentation().then(s => { seg = s; segState = 'ready'; seg.onResults(onResults); onStatus('ready'); })
      .catch(e => { segState = 'error'; onStatus('error', e?.message || 'Could not load the background engine'); });
  };

  function onResults(r) {
    const [w, h] = size();
    cctx.save(); cctx.clearRect(0, 0, w, h);
    if (fx.bg === 'blur' || fx.bg === 'blur-light') { cctx.filter = `blur(${fx.bg === 'blur' ? 14 : 6}px)`; cctx.drawImage(r.image, 0, 0, w, h); cctx.filter = 'none'; }
    else if (fx.bg !== 'none' && bgImg && bgFor === fx.bg) cover(cctx, bgImg, w, h);
    else cctx.drawImage(r.image, 0, 0, w, h);

    pctx.save(); pctx.clearRect(0, 0, w, h);
    pctx.drawImage(r.image, 0, 0, w, h);
    pctx.globalCompositeOperation = 'destination-in';
    pctx.drawImage(r.segmentationMask, 0, 0, w, h);
    pctx.restore();

    if (fx.glow) { cctx.shadowColor = 'rgba(167,139,250,.95)'; cctx.shadowBlur = Math.round(w / 32); }
    cctx.drawImage(person, 0, 0, w, h);
    cctx.restore();
    finish(w, h);
  }

  async function tick() {
    if (!running) return;
    const t0 = performance.now();
    try {
      if (video.readyState >= 2) {
        const [w, h] = size();
        if (fx.bg !== 'none' && fx.bg.indexOf('blur') !== 0 && bgFor !== fx.bg) { const id = fx.bg; bgImg = await loadBg(id); bgFor = id; }
        if (needSeg()) ensureSeg();
        if (needSeg() && seg && segState === 'ready') await seg.send({ image: video });
        else { cctx.clearRect(0, 0, w, h); cctx.drawImage(video, 0, 0, w, h); finish(w, h); }
      }
    } catch (e) { /* skip this frame */ }
    if (running) setTimeout(tick, Math.max(0, 33 - (performance.now() - t0)));
  }
  tick();

  return {
    track,
    setFx(next) { fx = { ...DEFAULT_FX, ...next }; if (segState === 'error' && needSeg()) { segState = 'idle'; } },
    stop() { running = false; try { track.stop(); } catch (e) { /* ignore */ } video.srcObject = null; },
  };
}
