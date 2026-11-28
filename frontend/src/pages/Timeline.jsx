import React from 'react';

const STEPS = [
  ['🌱', 'The idea', 'TaskFlow starts as a simple question: how can a small team see all its work in one calm place? A React front end, a Node and Express API and a PostgreSQL database lay the foundation.'],
  ['🔐', 'Secure sign-in', 'Email and password accounts, Google sign-in and password reset arrive, with role-based access for admins and members.'],
  ['📋', 'Projects & tasks', 'Create projects, add tasks with priorities, due dates and assignees, and follow every status from to-do to done.'],
  ['👥', 'Team workspace', 'Invite teammates, assign roles and see who is working on what.'],
  ['📊', 'Live dashboard', 'Charts and counters turn raw tasks into a clear picture: progress, overdue work and priorities at a glance.'],
  ['📝', 'Notes', 'A private notebook with attachments and previews, stored on your own device so it stays fast and personal.'],
  ['✦', 'FlowPilot AI', 'An assistant that plans, explains and answers — and can read an image you attach and talk about it.'],
  ['🪪', 'Profiles & cards', 'Profile photo with crop, custom banners, and a shareable TaskFlow card you can download or link to.'],
  ['🛡️', 'Stronger accounts', 'Change your password, sign in with your fingerprint, or delete your account whenever you choose.'],
  ['✨', 'A fresh look', 'A new logo, a sidebar workspace, notifications and VoiceBox feedback make TaskFlow feel like one polished product.'],
];

export default function Timeline() {
  return (
    <div className="tf-page au" style={{ maxWidth: 980 }}>
      <div className="tf-page-head">
        <h1>The TaskFlow <span className="tf-grad-text">journey</span></h1>
        <p>How the product grew, one feature at a time.</p>
      </div>
      <div className="tf-timeline">
        {STEPS.map(([icon, title, text], i) => (
          <div className="tf-tl-row" key={title}>
            <span className="tf-tl-node" aria-hidden="true">{icon}</span>
            <div className="tf-tl-card">
              <span className="tf-tl-tag">Step {i + 1}</span>
              <h3>{title}</h3>
              <p>{text}</p>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
