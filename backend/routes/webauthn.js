// Fingerprint / Face / screen-lock login (WebAuthn passkeys).
// Mounted from users.js at /api/users/webauthn  — no change needed in server.js.
const express = require('express');
const crypto  = require('crypto');
const jwt     = require('jsonwebtoken');
const {
  generateRegistrationOptions, verifyRegistrationResponse,
  generateAuthenticationOptions, verifyAuthenticationResponse,
} = require('@simplewebauthn/server');
const { getDb } = require('../db/database');
const { authenticate } = require('../middleware/auth');

const router = express.Router();
const RP_NAME = 'TaskFlow';

// The browser page (frontend) is what the passkey is tied to, so we trust only known frontend origins.
function allowedOrigins() {
  const list = [process.env.FRONTEND_URL, ...(process.env.WEBAUTHN_ORIGINS || '').split(','), 'http://localhost:3000']
    .map(s => (s || '').trim().replace(/\/+$/, '')).filter(Boolean);
  return [...new Set(list)];
}
function originOf(req) {
  const o = String(req.headers.origin || '').replace(/\/+$/, '');
  return allowedOrigins().includes(o) ? o : null;
}

// short-lived challenges (single Render instance → in-memory is fine)
const challenges = new Map();
function putChallenge(data) {
  const id = crypto.randomBytes(16).toString('hex');
  challenges.set(id, { ...data, expires: Date.now() + 5 * 60 * 1000 });
  for (const [k, v] of challenges) if (v.expires < Date.now()) challenges.delete(k);
  return id;
}
function takeChallenge(id) {
  const c = challenges.get(id);
  challenges.delete(id);
  return c && c.expires > Date.now() ? c : null;
}

const b64u = {
  enc: (buf) => Buffer.from(buf).toString('base64url'),
  dec: (str) => new Uint8Array(Buffer.from(str, 'base64url')),
};

// very small per-IP throttle for the public login endpoints
const hits = new Map();
function throttle(req, res, next) {
  const k = req.ip; const now = Date.now();
  const arr = (hits.get(k) || []).filter(t => now - t < 60000);
  if (arr.length >= 20) return res.status(429).json({ error: 'Too many attempts. Please wait a minute.' });
  arr.push(now); hits.set(k, arr); next();
}

// ── register a fingerprint on this device ────────────────────────────────────
router.post('/register/options', authenticate, async (req, res) => {
  try {
    const origin = originOf(req);
    if (!origin) return res.status(400).json({ error: 'This website address is not allowed for fingerprint login.' });
    const db = getDb();
    const existing = await db.prepare('SELECT id, transports FROM webauthn_credentials WHERE user_id = ?').all(req.user.id);
    if (existing.length >= 5) return res.status(422).json({ error: 'You can register up to 5 devices. Remove one first.' });
    const options = await generateRegistrationOptions({
      rpName: RP_NAME,
      rpID: new URL(origin).hostname,
      userName: req.user.email,
      userDisplayName: req.user.name,
      userID: new TextEncoder().encode(req.user.id),
      attestationType: 'none',
      excludeCredentials: existing.map(c => ({ id: c.id, transports: c.transports ? c.transports.split(',') : undefined })),
      authenticatorSelection: { residentKey: 'required', userVerification: 'required', authenticatorAttachment: 'platform' },
    });
    const cid = putChallenge({ challenge: options.challenge, userId: req.user.id, origin });
    res.json({ options, challengeId: cid });
  } catch (err) {
    console.error('WebAuthn register options:', err);
    res.status(500).json({ error: 'Could not start fingerprint setup' });
  }
});

router.post('/register/verify', authenticate, async (req, res) => {
  try {
    const { challengeId, response, name } = req.body || {};
    const c = takeChallenge(challengeId);
    if (!c || c.userId !== req.user.id) return res.status(400).json({ error: 'Setup expired. Please try again.' });
    const v = await verifyRegistrationResponse({
      response, expectedChallenge: c.challenge, expectedOrigin: c.origin,
      expectedRPID: new URL(c.origin).hostname, requireUserVerification: true,
    });
    if (!v.verified || !v.registrationInfo) return res.status(400).json({ error: 'Could not verify your fingerprint. Please try again.' });
    const cred = v.registrationInfo.credential;
    await getDb().prepare(
      'INSERT INTO webauthn_credentials (id, user_id, public_key, counter, transports, name) VALUES (?, ?, ?, ?, ?, ?)'
    ).run(cred.id, req.user.id, b64u.enc(cred.publicKey), cred.counter || 0,
          (response?.response?.transports || cred.transports || []).join(','),
          String(name || 'This device').slice(0, 40));
    res.json({ ok: true });
  } catch (err) {
    console.error('WebAuthn register verify:', err);
    res.status(400).json({ error: 'Could not verify your fingerprint. Please try again.' });
  }
});

router.get('/credentials', authenticate, async (req, res) => {
  try {
    const rows = await getDb().prepare('SELECT id, name, created_at, last_used_at FROM webauthn_credentials WHERE user_id = ? ORDER BY created_at').all(req.user.id);
    res.json({ credentials: rows });
  } catch (err) {
    console.error('WebAuthn list:', err);
    res.status(500).json({ error: 'Internal server error' });
  }
});

router.delete('/credentials/:id', authenticate, async (req, res) => {
  try {
    await getDb().prepare('DELETE FROM webauthn_credentials WHERE id = ? AND user_id = ?').run(req.params.id, req.user.id);
    res.json({ ok: true });
  } catch (err) {
    console.error('WebAuthn delete:', err);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// ── log in with fingerprint (no password, no email needed) ───────────────────
router.post('/login/options', throttle, async (req, res) => {
  try {
    const origin = originOf(req);
    if (!origin) return res.status(400).json({ error: 'This website address is not allowed for fingerprint login.' });
    const options = await generateAuthenticationOptions({
      rpID: new URL(origin).hostname, userVerification: 'required', allowCredentials: [],
    });
    const cid = putChallenge({ challenge: options.challenge, origin });
    res.json({ options, challengeId: cid });
  } catch (err) {
    console.error('WebAuthn login options:', err);
    res.status(500).json({ error: 'Could not start fingerprint login' });
  }
});

router.post('/login/verify', throttle, async (req, res) => {
  try {
    const { challengeId, response } = req.body || {};
    const c = takeChallenge(challengeId);
    if (!c) return res.status(400).json({ error: 'Login expired. Please try again.' });
    const db = getDb();
    const row = await db.prepare('SELECT * FROM webauthn_credentials WHERE id = ?').get(String(response?.id || ''));
    if (!row) return res.status(401).json({ error: 'This fingerprint is not registered. Log in with your password and add it in Edit Profile → Accounts.' });
    const v = await verifyAuthenticationResponse({
      response, expectedChallenge: c.challenge, expectedOrigin: c.origin,
      expectedRPID: new URL(c.origin).hostname, requireUserVerification: true,
      credential: { id: row.id, publicKey: b64u.dec(row.public_key), counter: Number(row.counter) || 0, transports: row.transports ? row.transports.split(',') : undefined },
    });
    if (!v.verified) return res.status(401).json({ error: 'Fingerprint could not be verified' });
    await db.prepare('UPDATE webauthn_credentials SET counter = ?, last_used_at = ? WHERE id = ?')
      .run(v.authenticationInfo.newCounter || 0, new Date().toISOString(), row.id);
    const user = await db.prepare('SELECT id, name, email, role, avatar, handle FROM users WHERE id = ?').get(row.user_id);
    if (!user) return res.status(401).json({ error: 'Account not found' });
    const token = jwt.sign({ userId: user.id }, process.env.JWT_SECRET, { expiresIn: '7d' });
    res.json({ token, user: { ...user, avatar: user.avatar || null, handle: user.handle || null } });
  } catch (err) {
    console.error('WebAuthn login verify:', err);
    res.status(401).json({ error: 'Fingerprint could not be verified' });
  }
});

module.exports = router;
