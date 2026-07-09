const adminStore = require('./adminStore');

// Expects an `Authorization: Basic base64(username:password)` header.
// Credentials are checked against stored admin accounts (the admins table
// in Postgres, managed via adminStore.js). On success, attaches
// req.admin = { id, username, role }.
async function adminAuth(req, res, next) {
  const header = req.headers.authorization || '';
  const [scheme, encoded] = header.split(' ');
  if (scheme !== 'Basic' || !encoded) {
    return res.status(401).json({ error: 'Unauthorized' });
  }

  let decoded = '';
  try {
    decoded = Buffer.from(encoded, 'base64').toString('utf8');
  } catch (e) {
    return res.status(401).json({ error: 'Unauthorized' });
  }

  const separatorIndex = decoded.indexOf(':');
  const username = separatorIndex >= 0 ? decoded.slice(0, separatorIndex) : decoded;
  const password = separatorIndex >= 0 ? decoded.slice(separatorIndex + 1) : '';

  try {
    const account = await adminStore.authenticate(username, password);
    if (!account) {
      return res.status(401).json({ error: 'Invalid username or password, or the account has been disabled.' });
    }
    req.admin = { id: account.id, username: account.username, role: account.role };
    next();
  } catch (err) {
    console.error('[adminAuth] Database error while authenticating:', err.message);
    res.status(500).json({ error: 'Could not verify credentials right now. Please try again shortly.' });
  }
}

// Use after adminAuth on routes that only superadmins may access.
function superAdminOnly(req, res, next) {
  if (!req.admin || req.admin.role !== 'superadmin') {
    return res.status(403).json({ error: 'Only a super admin can do this.' });
  }
  next();
}

module.exports = adminAuth;
module.exports.superAdminOnly = superAdminOnly;
