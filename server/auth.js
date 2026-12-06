const crypto = require('node:crypto');
const { readConfig, writeConfig } = require('./config.js');
const { fail } = require('./http.js');
const log = require('./logger.js');

const AGE = 12 * 3600;
const sessions = new Map();
const tries = new Map();

const scrypt = (password, salt) => crypto.scryptSync(password, salt, 64);
const tokenOf = (req) => /(?:^|;\s*)sh_admin=([a-f0-9]{64})/.exec(req.headers.cookie || '')?.[1];

function matches(password, stored) {
  const [, salt, hex] = String(stored || '').split('$');
  if (!salt || !hex) return false;
  const want = Buffer.from(hex, 'hex');
  const got = scrypt(password, salt);
  return want.length === got.length && crypto.timingSafeEqual(want, got);
}

function setPassword(password) {
  const salt = crypto.randomBytes(16).toString('hex');
  const config = readConfig();
  config.admin = { ...config.admin, passwordHash: `scrypt$${salt}$${scrypt(password, salt).toString('hex')}` };
  writeConfig(config);
}

function ensurePassword() {
  if (readConfig().admin?.passwordHash) return;
  const password = crypto.randomBytes(12).toString('base64url');
  setPassword(password);
  console.log(`Admin password: ${password} (shown once, change it after login)`);
  log.info('admin.password.created');
}

function cookie(req, token, age) {
  const secure = req.headers['x-forwarded-proto'] === 'https' ? '; Secure' : '';
  return `sh_admin=${token}; HttpOnly; SameSite=Strict; Path=/; Max-Age=${age}${secure}`;
}

function check(req) {
  const token = tokenOf(req);
  const at = sessions.get(token);
  if (!at || Date.now() - at > AGE * 1000) throw fail(401, 'Please log in');
  sessions.set(token, Date.now());
}

function login(req, res, ip, { password }) {
  const t = tries.get(ip) || { n: 0, until: 0 };
  if (Date.now() < t.until) throw fail(429, 'Too many wrong passwords. Try again in 5 minutes.');
  if (!matches(String(password || ''), readConfig().admin?.passwordHash)) {
    t.n += 1;
    if (t.n >= 5) Object.assign(t, { n: 0, until: Date.now() + 300000 });
    tries.set(ip, t);
    log.warn('admin.login.failed', { ip });
    throw fail(401, 'Wrong password');
  }
  tries.delete(ip);
  const token = crypto.randomBytes(32).toString('hex');
  sessions.set(token, Date.now());
  res.setHeader('Set-Cookie', cookie(req, token, AGE));
  log.info('admin.login', { ip });
}

function logout(req, res) {
  sessions.delete(tokenOf(req));
  res.setHeader('Set-Cookie', cookie(req, '', 0));
}

function changePassword(req, { current, next }) {
  if (!matches(String(current || ''), readConfig().admin?.passwordHash)) throw fail(400, 'Current password is wrong');
  if (String(next || '').length < 8) throw fail(400, 'New password needs 8 or more characters');
  setPassword(String(next));
  const keep = tokenOf(req);
  for (const token of sessions.keys()) if (token !== keep) sessions.delete(token);
  log.info('admin.password.changed');
}

module.exports = { ensurePassword, check, login, logout, changePassword };
