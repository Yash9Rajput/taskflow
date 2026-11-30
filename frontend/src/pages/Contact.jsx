import React from 'react';
import Icon from '../components/Icons';

const EMAIL = 'taskflow.invite@gmail.com';
const LINKEDIN = 'https://linkedin.com/in/yash9rajput/';

export default function Contact() {
  return (
    <div className="tf-page au" style={{ maxWidth: 760 }}>
      <div className="tf-page-head">
        <h1>Get in <span className="tf-grad-text">touch</span></h1>
        <p>Questions, ideas or something not working? Reach out — we read every message.</p>
      </div>

      <div className="tf-contact-grid">
        <a className="tf-contact-card" href={`mailto:${EMAIL}?subject=TaskFlow%20support`}>
          <span className="tf-contact-ico" style={{ background: 'rgba(99,102,241,0.16)', color: '#a5b4fc' }}><Icon name="mail" size={22} /></span>
          <div>
            <div style={{ fontFamily: 'var(--font-d)', fontSize: 17, fontWeight: 600 }}>Email</div>
            <div style={{ fontSize: 13.5, color: 'var(--text-2)', marginTop: 4, wordBreak: 'break-all' }}>{EMAIL}</div>
          </div>
          <span style={{ fontSize: 12.5, color: '#a5b4fc', marginTop: 'auto' }}>Send an email →</span>
        </a>

        <a className="tf-contact-card" href={LINKEDIN} target="_blank" rel="noreferrer">
          <span className="tf-contact-ico" style={{ background: 'rgba(6,182,212,0.15)', color: '#67e8f9' }}><Icon name="linkedin" size={22} /></span>
          <div>
            <div style={{ fontFamily: 'var(--font-d)', fontSize: 17, fontWeight: 600 }}>LinkedIn</div>
            <div style={{ fontSize: 13.5, color: 'var(--text-2)', marginTop: 4 }}>Yash Rajput</div>
          </div>
          <span style={{ fontSize: 12.5, color: '#67e8f9', marginTop: 'auto' }}>Open profile →</span>
        </a>
      </div>

      <div className="card" style={{ padding: '1.25rem 1.5rem', marginTop: 16, display: 'flex', gap: 14, alignItems: 'center', flexWrap: 'wrap' }}>
        <span className="tf-contact-ico" style={{ background: 'rgba(16,185,129,0.14)', color: '#34d399', width: 40, height: 40, borderRadius: 12 }}><Icon name="voice" size={19} /></span>
        <div style={{ flex: 1, minWidth: 220 }}>
          <div style={{ fontSize: 14.5, fontWeight: 600 }}>Prefer to write inside the app?</div>
          <div style={{ fontSize: 13, color: 'var(--text-2)', marginTop: 2 }}>Use VoiceBox in the sidebar to send feedback straight to us.</div>
        </div>
      </div>
    </div>
  );
}
