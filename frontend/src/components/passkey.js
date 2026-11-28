// Fingerprint / face / screen-lock sign-in using the browser's built-in WebAuthn.
import api from '../api';

export const passkeySupported = () =>
  typeof window !== 'undefined' && !!window.PublicKeyCredential && !!navigator.credentials;

const toBuf = (b64u) => {
  const b64 = b64u.replace(/-/g, '+').replace(/_/g, '/').padEnd(Math.ceil(b64u.length / 4) * 4, '=');
  const bin = atob(b64);
  const out = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
  return out.buffer;
};
const toB64u = (buf) => {
  const bytes = new Uint8Array(buf);
  let s = '';
  for (let i = 0; i < bytes.length; i++) s += String.fromCharCode(bytes[i]);
  return btoa(s).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
};

// Turns browser errors into plain sentences
export function passkeyErrorText(e) {
  if (e?.response?.data?.error) return e.response.data.error;
  switch (e?.name) {
    case 'NotAllowedError': return 'Cancelled or timed out. Please try again and confirm with your fingerprint or screen lock.';
    case 'InvalidStateError': return 'This device is already registered.';
    case 'NotSupportedError': return 'This device or browser does not support fingerprint sign-in.';
    case 'SecurityError': return 'Fingerprint sign-in is not allowed on this website address.';
    default: return e?.message || 'Something went wrong. Please try again.';
  }
}

export async function registerPasskey(deviceName) {
  const { data } = await api.post('/users/webauthn/register/options');
  const o = data.options;
  const cred = await navigator.credentials.create({
    publicKey: {
      ...o,
      challenge: toBuf(o.challenge),
      user: { ...o.user, id: toBuf(o.user.id) },
      excludeCredentials: (o.excludeCredentials || []).map(c => ({ ...c, id: toBuf(c.id) })),
    },
  });
  if (!cred) throw new Error('No fingerprint was registered.');
  const r = cred.response;
  await api.post('/users/webauthn/register/verify', {
    challengeId: data.challengeId,
    name: deviceName,
    response: {
      id: cred.id, rawId: toB64u(cred.rawId), type: cred.type,
      authenticatorAttachment: cred.authenticatorAttachment,
      clientExtensionResults: cred.getClientExtensionResults?.() || {},
      response: {
        clientDataJSON: toB64u(r.clientDataJSON),
        attestationObject: toB64u(r.attestationObject),
        transports: r.getTransports ? r.getTransports() : [],
      },
    },
  });
}

// Resolves to { token, user } — the caller stores the session.
export async function loginWithPasskey() {
  const { data } = await api.post('/users/webauthn/login/options');
  const o = data.options;
  const cred = await navigator.credentials.get({
    publicKey: { ...o, challenge: toBuf(o.challenge), allowCredentials: [] },
  });
  if (!cred) throw new Error('No fingerprint was provided.');
  const r = cred.response;
  const res = await api.post('/users/webauthn/login/verify', {
    challengeId: data.challengeId,
    response: {
      id: cred.id, rawId: toB64u(cred.rawId), type: cred.type,
      clientExtensionResults: cred.getClientExtensionResults?.() || {},
      response: {
        clientDataJSON: toB64u(r.clientDataJSON),
        authenticatorData: toB64u(r.authenticatorData),
        signature: toB64u(r.signature),
        userHandle: r.userHandle ? toB64u(r.userHandle) : undefined,
      },
    },
  });
  return res.data;
}
