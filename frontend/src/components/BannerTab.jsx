import React, { useRef, useState } from 'react';
import api from '../api';
import PhotoCropper from './PhotoCropper';
import { COVER_PRESETS, coverBackground } from './cover';

const Label = ({ children }) => (
  <div style={{ fontSize: 11, fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.08em', color: 'var(--text-3)', marginBottom: 8 }}>{children}</div>
);

// Edit Profile → Banner. Changes are saved straight away (like the profile photo).
export default function BannerTab({ cover, onChange, setMsg }) {
  const fileRef = useRef(null);
  const [cropFile, setCropFile] = useState(null);
  const [busy, setBusy] = useState(false);
  const errText = (e, d) => e?.response?.data?.error || e?.message || d;

  const apply = async (body, okText) => {
    setBusy(true); setMsg(null);
    try {
      const { data } = await api.put('/users/me/cover', body);
      onChange(data.cover_color, data.cover_image);
      setMsg({ type: 'ok', text: okText });
    } catch (e) { setMsg({ type: 'err', text: errText(e, 'Could not update your banner.') }); }
    finally { setBusy(false); }
  };

  const pickFile = (e) => {
    const f = e.target.files[0]; e.target.value = '';
    if (!f) return;
    if (!f.type.startsWith('image/')) { setMsg({ type: 'err', text: 'Please choose an image file.' }); return; }
    setMsg(null); setCropFile(f);
  };

  const selected = cover.image ? null : (cover.color || 'preset:indigo');
  const customHex = /^#[0-9a-fA-F]{6}$/.test(cover.color || '') ? cover.color : '#6366f1';

  return (
    <>
      {cropFile && (
        <PhotoCropper file={cropFile} aspect={3} round={false} outWidth={900}
          title="Adjust your banner" saveLabel="Save banner"
          onCancel={() => setCropFile(null)}
          onSave={(img) => { setCropFile(null); apply({ image: img }, 'Banner picture updated.'); }} />
      )}
      <h2 style={{ fontFamily: 'var(--font-d)', fontSize: 22, fontWeight: 700 }}>Banner</h2>
      <p style={{ fontSize: 13, color: 'var(--text-2)', marginBottom: '1.25rem' }}>Choose the background behind your profile photo. Changes are saved instantly.</p>

      <div data-testid="banner-preview" style={{ height: 130, borderRadius: 'var(--r-md)', border: '1px solid var(--border)', background: coverBackground(cover.color, cover.image), marginBottom: '1.5rem', opacity: busy ? 0.6 : 1, transition: 'opacity .2s' }} />

      <Label>Colours</Label>
      <div style={{ display: 'flex', flexWrap: 'wrap', gap: 10, marginBottom: '1rem' }}>
        {COVER_PRESETS.map(p => {
          const on = selected === `preset:${p.id}`;
          return (
            <button key={p.id} type="button" title={p.name} aria-label={`${p.name} banner`} disabled={busy}
              onClick={() => apply({ color: `preset:${p.id}`, image: null }, `${p.name} banner applied.`)}
              style={{ width: 64, height: 40, borderRadius: 10, cursor: 'pointer', background: p.css, border: on ? '2px solid #fff' : '2px solid transparent', outline: on ? '2px solid var(--accent)' : 'none', outlineOffset: 1 }} />
          );
        })}
      </div>

      <div style={{ display: 'flex', alignItems: 'center', gap: 12, flexWrap: 'wrap', marginBottom: '1.75rem' }}>
        <label style={{ display: 'inline-flex', alignItems: 'center', gap: 10, fontSize: 13, color: 'var(--text-2)', cursor: 'pointer' }}>
          Custom colour
          <input type="color" value={customHex} disabled={busy} aria-label="Custom banner colour"
            onChange={e => onChange(e.target.value, null)}
            onBlur={e => apply({ color: e.target.value, image: null }, 'Banner colour updated.')}
            style={{ width: 44, height: 32, padding: 2, borderRadius: 8, cursor: 'pointer', background: 'transparent', border: '1px solid var(--border)' }} />
        </label>
        <span style={{ fontSize: 12, color: 'var(--text-3)' }}>Pick a colour, then click outside the picker to save it.</span>
      </div>

      <Label>Picture / wallpaper</Label>
      <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap', alignItems: 'center' }}>
        <button type="button" className="btn btn-primary" disabled={busy} onClick={() => fileRef.current?.click()}>🖼 {cover.image ? 'Change picture' : 'Upload picture'}</button>
        {cover.image && <button type="button" className="btn" disabled={busy} onClick={() => apply({ image: null }, 'Banner picture removed.')}>Remove picture</button>}
        <input ref={fileRef} type="file" accept="image/png,image/jpeg,image/webp" onChange={pickFile} style={{ display: 'none' }} />
      </div>
      <div style={{ fontSize: 12, color: 'var(--text-3)', marginTop: 8 }}>PNG, JPG or WebP · you can drag and zoom to crop it before saving. A wide picture works best.</div>
    </>
  );
}
