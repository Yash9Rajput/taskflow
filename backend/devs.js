// The official TaskFlow developer accounts. Only these can read and answer feedback.
// Gmail ignores dots and "+tags", and the sign-up form stores addresses that way
// (taskflow.invite@gmail.com is saved as taskflowinvite@gmail.com), so compare the normalised form.
const DEV_EMAILS = ['ry1555530@gmail.com', 'taskflow.invite@gmail.com'];
const norm = (email) => {
  const e = String(email || '').trim().toLowerCase();
  const [local = '', domain = ''] = e.split('@');
  if (domain === 'gmail.com' || domain === 'googlemail.com') return `${local.split('+')[0].replace(/\./g, '')}@gmail.com`;
  return e;
};
const DEV_SET = new Set(DEV_EMAILS.map(norm));
const isDev = (email) => DEV_SET.has(norm(email));
// every spelling that may be stored in the database, for SQL
const DEV_SQL_EMAILS = [...new Set([...DEV_EMAILS, ...DEV_EMAILS.map(norm)])];
module.exports = { DEV_EMAILS, isDev, DEV_SQL_EMAILS };
