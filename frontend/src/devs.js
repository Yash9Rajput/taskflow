// The official TaskFlow developer accounts (keep in sync with backend/devs.js).
// Gmail ignores dots and "+tags" and the sign-up form stores addresses without dots,
// so compare the normalised form.
export const DEV_EMAILS = ['ry1555530@gmail.com', 'taskflow.invite@gmail.com'];
const norm = (email) => {
  const e = String(email || '').trim().toLowerCase();
  const [local = '', domain = ''] = e.split('@');
  if (domain === 'gmail.com' || domain === 'googlemail.com') return `${local.split('+')[0].replace(/\./g, '')}@gmail.com`;
  return e;
};
const DEV_SET = new Set(DEV_EMAILS.map(norm));
export const isDevEmail = (email) => DEV_SET.has(norm(email));
