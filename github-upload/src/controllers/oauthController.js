const Token = require('../models/Token');
const asyncHandler = require('../utils/asyncHandler');
const { sha256, randomToken } = require('../utils/crypto');
const { SCOPES } = require('../config/scopes');
const { verifyPassword, verifyClient } = require('../services/credentials');

const oauthError = (res, status, error, description) =>
  res.status(status).json({ error, error_description: description });

/**
 * POST /oauth/token  (RFC 6749 style)
 *   grant_type=client_credentials  + client_id/client_secret   (the API key + secret)
 *   grant_type=password            + username/password [+ client_id/client_secret]
 * Client credentials can be sent in the body or as an HTTP Basic header.
 * Body can be application/x-www-form-urlencoded or JSON.
 */
exports.token = asyncHandler(async (req, res) => {
  const body = req.body || {};
  let clientId = body.client_id;
  let clientSecret = body.client_secret;

  const header = req.headers.authorization || '';
  if (/^basic\s/i.test(header)) {
    const decoded = Buffer.from(header.slice(6).trim(), 'base64').toString('utf8');
    const idx = decoded.indexOf(':');
    if (idx >= 0) {
      clientId = decoded.slice(0, idx);
      clientSecret = decoded.slice(idx + 1);
    }
  }

  let client = null;
  if (clientId) {
    client = await verifyClient(clientId, clientSecret);
    if (!client) return oauthError(res, 401, 'invalid_client', 'Client authentication failed');
  }

  const allowed = client ? client.scopes : SCOPES;
  const scopes = body.scope ? String(body.scope).split(/\s+/).filter(Boolean) : allowed;
  if (!scopes.length || scopes.some((s) => !allowed.includes(s))) {
    return oauthError(res, 400, 'invalid_scope', `Allowed scopes: ${allowed.join(' ')}`);
  }

  let user = null;
  switch (body.grant_type) {
    case 'client_credentials':
      if (!client) return oauthError(res, 401, 'invalid_client', 'client_id and client_secret are required');
      break;
    case 'password':
      user = await verifyPassword(body.username, body.password);
      if (!user) return oauthError(res, 400, 'invalid_grant', 'Invalid username or password');
      break;
    default:
      return oauthError(res, 400, 'unsupported_grant_type', 'Supported: client_credentials, password');
  }

  const raw = randomToken('oat');
  const ttl = (parseInt(process.env.TOKEN_TTL_MINUTES, 10) || 60) * 60;
  await Token.create({
    tokenHash: sha256(raw),
    type: 'oauth',
    user: user?.id,
    client: client?.id,
    scopes,
    expiresAt: new Date(Date.now() + ttl * 1000),
  });

  res.set({ 'Cache-Control': 'no-store', Pragma: 'no-cache' });
  res.json({ access_token: raw, token_type: 'Bearer', expires_in: ttl, scope: scopes.join(' ') });
});
