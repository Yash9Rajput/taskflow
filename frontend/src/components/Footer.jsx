import React from 'react';
import { Link } from 'react-router-dom';
import Icon from './Icons';

const LINKS = [
  { label: 'FAQ',        to: '/faq' },
  { label: 'Contact Us', to: '/contact' },
  { label: 'Privacy',    to: '/privacy' },
  { label: 'Timeline',   to: '/timeline' },
  { label: 'App Info',   to: '/about' },
  { label: 'Developer',  to: '/developer' },
];

// Short footer: links, two contact icons, one line with the copyright and system status.
export default function Footer() {
  return (
    <footer className="tf-footer">
      <nav className="tf-footer-links" aria-label="Footer">
        {LINKS.map(l => <Link key={l.to} to={l.to}>{l.label}</Link>)}
      </nav>

      <div className="tf-footer-icons">
        <a href="https://linkedin.com/in/yash9rajput/" target="_blank" rel="noreferrer" aria-label="LinkedIn" title="LinkedIn"><Icon name="linkedin" size={18} /></a>
        <a href="mailto:rajput.kyar@gmail.com" aria-label="Email" title="rajput.kyar@gmail.com"><Icon name="mail" size={18} /></a>
      </div>

      <div className="tf-footer-bottom">
        <span>© {new Date().getFullYear()} TaskFlow. All rights reserved.</span>
        <span className="tf-status"><span className="pulse-dot" style={{ background: '#10b981', width: 5, height: 5 }} />All systems operational</span>
      </div>
    </footer>
  );
}
