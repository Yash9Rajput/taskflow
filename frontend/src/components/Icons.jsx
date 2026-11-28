import React from 'react';

// Small line-icon set (24×24, stroke = currentColor) so the sidebar looks consistent in every theme.
const P = {
  home:     <><path d="M3 11.5 12 4l9 7.5"/><path d="M5 10v9a1 1 0 0 0 1 1h4v-6h4v6h4a1 1 0 0 0 1-1v-9"/></>,
  folder:   <><path d="M3 7a2 2 0 0 1 2-2h4l2 2h8a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/></>,
  tasks:    <><rect x="4" y="4" width="16" height="16" rx="3"/><path d="m8.5 12.5 2.5 2.5 4.5-5"/></>,
  team:     <><circle cx="9" cy="8" r="3.2"/><path d="M3 19c0-3.2 2.7-5.2 6-5.2s6 2 6 5.2"/><circle cx="17" cy="9" r="2.4"/><path d="M17.5 14c2.2.2 3.5 1.7 3.5 4"/></>,
  notes:    <><path d="M6 3h9l4 4v13a1 1 0 0 1-1 1H6a1 1 0 0 1-1-1V4a1 1 0 0 1 1-1z"/><path d="M14 3v5h5M8.5 12h7M8.5 16h5"/></>,
  sparkle:  <><path d="M12 3l1.9 5.1L19 10l-5.1 1.9L12 17l-1.9-5.1L5 10l5.1-1.9z"/><path d="M18.5 16l.7 1.8 1.8.7-1.8.7-.7 1.8-.7-1.8-1.8-.7 1.8-.7z"/></>,
  voice:    <><path d="M4 5h16a1 1 0 0 1 1 1v10a1 1 0 0 1-1 1H9l-5 4V6a1 1 0 0 1 1-1z"/><path d="M8 10h8M8 13h5"/></>,
  logout:   <><path d="M10 4H6a1 1 0 0 0-1 1v14a1 1 0 0 0 1 1h4"/><path d="M15 8l4 4-4 4M19 12H9"/></>,
  bell:     <><path d="M6 9a6 6 0 1 1 12 0c0 5 2 6 2 6H4s2-1 2-6z"/><path d="M10 19a2 2 0 0 0 4 0"/></>,
  panel:    <><rect x="3" y="4" width="18" height="16" rx="3"/><path d="M9 4v16"/></>,
  mail:     <><rect x="3" y="5" width="18" height="14" rx="2.5"/><path d="m4 7 8 6 8-6"/></>,
  linkedin: <><rect x="3" y="3" width="18" height="18" rx="3"/><path d="M8 10.5V17M8 7.5v.01M12 17v-4a2.5 2.5 0 0 1 5 0v4M12 10.5V17"/></>,
  search:   <><circle cx="11" cy="11" r="6.5"/><path d="m16 16 4 4"/></>,
  plus:     <><path d="M12 5v14M5 12h14"/></>,
  minus:    <><path d="M5 12h14"/></>,
  check:    <><path d="m5 12.5 4.5 4.5L19 7.5"/></>,
  alert:    <><path d="M12 4 3 19h18z"/><path d="M12 10v4M12 17v.01"/></>,
  clock:    <><circle cx="12" cy="12" r="8.5"/><path d="M12 7.5V12l3 2"/></>,
  user:     <><circle cx="12" cy="8" r="3.6"/><path d="M5 20c0-3.6 3.1-6 7-6s7 2.4 7 6"/></>,
  info:     <><circle cx="12" cy="12" r="8.5"/><path d="M12 11v5M12 8v.01"/></>,
  close:    <><path d="M6 6l12 12M18 6 6 18"/></>,
  menu:     <><path d="M4 7h16M4 12h16M4 17h16"/></>,
  chevron:  <><path d="m7 10 5 5 5-5"/></>,
  send:     <><path d="m4 12 16-8-6 16-3-7z"/></>,
};

export default function Icon({ name, size = 18, stroke = 1.8, style }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor"
      strokeWidth={stroke} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"
      style={{ flexShrink: 0, ...style }}>
      {P[name]}
    </svg>
  );
}
