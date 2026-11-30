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
  video:    <><rect x="3" y="6.5" width="12.5" height="11" rx="2.5"/><path d="m15.5 11 5-3v8l-5-3z"/></>,
  videooff: <><path d="M3 3l18 18"/><path d="M9 6.5h4.5A2 2 0 0 1 15.5 8.5v4M15.5 15.5v1A1.5 1.5 0 0 1 14 18H5a2 2 0 0 1-2-2V9a2 2 0 0 1 1-1.7"/><path d="m15.5 11 5-3v8"/></>,
  mic:      <><rect x="9" y="3" width="6" height="11" rx="3"/><path d="M5.5 11a6.5 6.5 0 0 0 13 0M12 17.5V21M9 21h6"/></>,
  micoff:   <><path d="M3 3l18 18"/><path d="M15 9.5V6a3 3 0 0 0-5.7-1.3M9 9v2a3 3 0 0 0 4.6 2.5"/><path d="M5.5 11a6.5 6.5 0 0 0 10.2 5.3M18.5 11c0 .9-.2 1.700-.5 2.400M12 17.500V21M9 21h6"/></>,
  copy:     <><rect x="8.5" y="8.5" width="11" height="11" rx="2.5"/><path d="M15.500 8.500V6a2 2 0 0 0-2-2H6a2 2 0 0 0-2 2v7.500a2 2 0 0 0 2 2h2.500"/></>,
  calendar: <><rect x="3.5" y="5" width="17" height="15.500" rx="3"/><path d="M3.500 10h17M8 3v4M16 3v4"/></>,
  link:     <><path d="M10 14a4 4 0 0 0 5.600 0l3-3a4 4 0 0 0-5.600-5.600l-1 1"/><path d="M14 10a4 4 0 0 0-5.600 0l-3 3a4 4 0 0 0 5.600 5.600l1-1"/></>,
  keyboard: <><rect x="2.500" y="6" width="19" height="12" rx="2.500"/><path d="M6.500 10h.01M10 10h.01M13.500 10h.01M17 10h.01M7 14h10"/></>,
  chat:     <><path d="M5 5h14a1.500 1.500 0 0 1 1.500 1.500v9A1.500 1.500 0 0 1 19 17h-8l-4.500 3.500V17H5a1.500 1.500 0 0 1-1.500-1.500v-9A1.500 1.500 0 0 1 5 5z"/></>,
  hangup:   <><path d="M3 14.500c5-4.500 13-4.500 18 0l-2.200 2.700-3.300-1.600.3-2.400a11 11 0 0 0-5.600 0l.3 2.400-3.300 1.600z"/></>,
  trash:    <><path d="M4.500 7h15M9.500 7V4.500h5V7M6.500 7l.8 12a1.500 1.500 0 0 0 1.500 1.400h6.400a1.500 1.500 0 0 0 1.500-1.400l.8-12"/></>,
  userplus: <><circle cx="10" cy="8" r="3.500"/><path d="M3.500 20c0-3.500 2.900-5.800 6.500-5.800s6.500 2.300 6.500 5.800M18.500 8v6M15.500 11h6"/></>,
  present:  <><rect x="3" y="4.500" width="18" height="12.500" rx="2.500"/><path d="M12 14V8.500M9.500 10.500 12 8l2.500 2.500M8 20.500h8M12 17v3.500"/></>,
  hand:     <><path d="M8 12.500V6a1.500 1.500 0 0 1 3 0v5M11 11V4.500a1.500 1.500 0 0 1 3 0V11M14 11V6a1.500 1.500 0 0 1 3 0v7.500c0 4-2.600 7-6.300 7-2.600 0-4.200-1.400-5.400-3.500L3 13.500a1.500 1.500 0 0 1 2.600-1.500L8 15.500"/></>,
  smile:    <><circle cx="12" cy="12" r="8.500"/><path d="M8.500 14c.9 1.500 2 2.200 3.500 2.200s2.600-.7 3.500-2.200M9 9.500h.01M15 9.500h.01"/></>,
  blocked:  <><circle cx="12" cy="12" r="8.500"/><path d="M6 6l12 12"/></>,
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
