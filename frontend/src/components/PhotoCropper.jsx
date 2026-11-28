import React, { useEffect, useRef, useState, useCallback } from 'react';

// Drag to reposition, slider / wheel to zoom, then save. Output is a small JPEG data URL.
//   Profile photo : <PhotoCropper file onCancel onSave />                       (round, square)
//   Banner        : <PhotoCropper aspect={3} round={false} outWidth={900} ... />  (wide, rectangular)
export default function PhotoCropper({
  file, onCancel, onSave,
  aspect = 1, round = true, outWidth = 256,
  title = 'Adjust your photo', saveLabel = 'Save photo',
}) {
  const VW = aspect > 1 ? 460 : 280;           // on-screen crop window (px)
  const VH = Math.round(VW / aspect);

  const [img, setImg]     = useState(null);
  const [url, setUrl]     = useState('');
  const [zoom, setZoom]   = useState(1);
  const [off, setOff]     = useState({ x: 0, y: 0 });
  const [error, setError] = useState('');
  const drag = useRef(null);

  useEffect(() => {
    const u = URL.createObjectURL(file);
    const im = new Image();
    im.onload = () => { setImg(im); setUrl(u); };
    im.onerror = () => { setError('Could not read that image. Use a PNG, JPG or WebP file.'); };
    im.src = u;
    return () => URL.revokeObjectURL(u);
  }, [file]);

  const base  = img ? Math.max(VW / img.width, VH / img.height) : 1;   // scale at which the image just covers the window
  const scale = base * zoom;

  const clamp = useCallback((x, y, sc) => {
    if (!img) return { x, y };
    const w = img.width * sc, h = img.height * sc;
    return { x: Math.min(0, Math.max(VW - w, x)), y: Math.min(0, Math.max(VH - h, y)) };
  }, [img, VW, VH]);

  useEffect(() => {
    if (!img) return;
    const sc = Math.max(VW / img.width, VH / img.height);
    setOff(clamp((VW - img.width * sc) / 2, (VH - img.height * sc) / 2, sc));
  }, [img, clamp, VW, VH]);

  const changeZoom = (z) => {
    if (!img) return;
    const nz = Math.min(4, Math.max(1, z));
    const cx = (VW / 2 - off.x) / scale, cy = (VH / 2 - off.y) / scale;   // keep the centre point fixed
    const ns = base * nz;
    setZoom(nz);
    setOff(clamp(VW / 2 - cx * ns, VH / 2 - cy * ns, ns));
  };

  const onDown = (e) => {
    e.currentTarget.setPointerCapture?.(e.pointerId);
    drag.current = { x: e.clientX, y: e.clientY, ox: off.x, oy: off.y };
  };
  const onMove = (e) => {
    if (!drag.current) return;
    setOff(clamp(drag.current.ox + (e.clientX - drag.current.x), drag.current.oy + (e.clientY - drag.current.y), scale));
  };
  const onUp = () => { drag.current = null; };
  const onWheel = (e) => { changeZoom(zoom + (e.deltaY < 0 ? 0.1 : -0.1)); };

  const save = () => {
    if (!img) return;
    const encode = (w, q) => {
      const h = Math.round(w / aspect);
      const c = document.createElement('canvas');
      c.width = w; c.height = h;
      const ctx = c.getContext('2d');
      ctx.fillStyle = '#ffffff'; ctx.fillRect(0, 0, w, h);
      ctx.drawImage(img, -off.x / scale, -off.y / scale, VW / scale, VH / scale, 0, 0, w, h);
      return c.toDataURL('image/jpeg', q);
    };
    // the server accepts up to ~90,000 characters, so step the size/quality down until it fits
    const tries = [[outWidth, 0.85], [outWidth, 0.7], [Math.round(outWidth * 0.75), 0.7], [Math.round(outWidth * 0.6), 0.65], [Math.round(outWidth * 0.5), 0.6]];
    for (const [w, q] of tries) {
      const out = encode(w, q);
      if (out.length <= 85000) { onSave(out); return; }
    }
    setError('This picture is too detailed to save. Try a different one.');
  };

  return (
    <div className="modal-overlay" onClick={e => { if (e.target === e.currentTarget) onCancel(); }}>
      <div className="modal-box" style={{ width: VW + 60, maxWidth: '94vw', textAlign: 'center' }}>
        <div style={{ fontFamily: 'var(--font-d)', fontSize: 18, fontWeight: 600, marginBottom: 4 }}>{title}</div>
        <div style={{ fontSize: 12.5, color: 'var(--text-2)', marginBottom: '1rem' }}>Drag to move · use the slider or scroll to zoom</div>

        {error && <div style={{ padding: '10px 12px', borderRadius: 8, background: 'rgba(239,68,68,0.1)', border: '1px solid rgba(239,68,68,0.3)', color: '#fca5a5', fontSize: 13, marginBottom: 12 }}>⚠ {error}</div>}

        <div data-testid="crop-window"
          onPointerDown={onDown} onPointerMove={onMove} onPointerUp={onUp} onPointerCancel={onUp} onWheel={onWheel}
          style={{ position: 'relative', width: VW, height: VH, maxWidth: '100%', margin: '0 auto', overflow: 'hidden', borderRadius: 12, background: '#000', cursor: drag.current ? 'grabbing' : 'grab', touchAction: 'none', userSelect: 'none' }}>
          {img && (
            <img src={url} alt="" draggable={false}
              style={{ position: 'absolute', left: off.x, top: off.y, width: img.width * scale, height: img.height * scale, maxWidth: 'none', pointerEvents: 'none' }} />
          )}
          {round
            ? <div style={{ position: 'absolute', inset: 0, borderRadius: '50%', boxShadow: '0 0 0 400px rgba(0,0,0,0.55)', border: '2px solid rgba(255,255,255,0.85)', pointerEvents: 'none' }} />
            : <div style={{ position: 'absolute', inset: 0, border: '2px solid rgba(255,255,255,0.85)', borderRadius: 12, pointerEvents: 'none' }} />}
          {!img && !error && <div style={{ position: 'absolute', inset: 0, display: 'flex', alignItems: 'center', justifyContent: 'center', color: 'var(--text-3)', fontSize: 13 }}>Loading…</div>}
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: 10, margin: '1.1rem auto 0', width: Math.min(VW, 320) }}>
          <span style={{ fontSize: 14, color: 'var(--text-3)' }}>−</span>
          <input type="range" min="1" max="4" step="0.01" value={zoom} onChange={e => changeZoom(parseFloat(e.target.value))} aria-label="Zoom"
            style={{ flex: 1, padding: 0, height: 20, background: 'transparent', border: 'none', boxShadow: 'none' }} />
          <span style={{ fontSize: 14, color: 'var(--text-3)' }}>+</span>
        </div>

        <div style={{ display: 'flex', gap: 10, justifyContent: 'center', marginTop: '1.25rem' }}>
          <button className="btn" onClick={onCancel} style={{ minWidth: 100 }}>Cancel</button>
          <button className="btn btn-primary" onClick={save} disabled={!img} style={{ minWidth: 120 }}>{saveLabel}</button>
        </div>
      </div>
    </div>
  );
}
