const jwt = require('jsonwebtoken');
const Token = require('../models/Token');
const AppError = require('../utils/AppError');
const asyncHandler = require('../utils/asyncHandler');
const { sha256 } = require('../utils/crypto');
const { SCOPES } = require('../config/scopes');
const { verifyPassword, verifyClient } = require('../services/credentials');

const JWT_ISSUER = 'employee-api';
const unauthorized = (msg = 'Authentication required') => new AppError(401, msg);

/* ---------- 1. Basic auth ---------- */
async function byBasic(header) {
  const decoded = Buffer.from(header.slice(6).trim(), 'base64').toString('utf8');
  const idx = decoded.indexOf(':');
  if (idx < 0) throw unauthorized('Malformed Basic credentials');
  const user = await verifyPassword(decoded.slice(0, idx), decoded.slice(idx + 1));
  if (!user) throw unauthorized('Invalid username or password');
  return { method: 'basic', userId: user.id, username: user.username, scopes: SCOPES };
}

/* ---------- 2. Opaque bearer token (tok_...) ---------- */
async function byBearerToken(raw) {
  const token = await Token.findOne({ tokenHash: sha256(raw), type: 'bearer', expiresAt: { $gt: new Date() } })
    .populate('user', 'username');
  if (!token) throw unauthorized('Invalid or expired bearer token');
  return { method: 'bearer', userId: token.user?.id, username: token.user?.username, scopes: token.scopes };
}

/* ---------- 3. JWT (header.payload.signature) ---------- */
function byJwt(raw) {
  try {
    const p = jwt.verify(raw, process.env.JWT_SECRET, { issuer: JWT_ISSUER });
    return { method: 'jwt', userId: p.sub, username: p.username, scopes: SCOPES };
  } catch (err) {
    throw unauthorized(err.name === 'TokenExpiredError' ? 'JWT expired' : 'Invalid JWT');
  }
}

/* ---------- 4. OAuth 2.0 access token (oat_...) ---------- */
async function byOAuth(raw) {
  const token = await Token.findOne({ tokenHash: sha256(raw), type: 'oauth', expiresAt: { $gt: new Date() } })
    .populate('user', 'username')
    .populate('client', 'apiKey name');
  if (!token) throw unauthorized('Invalid or expired OAuth access token');
  return {
    method: 'oauth2',
    userId: token.user?.id,
    username: token.user?.username,
    clientId: token.client?.apiKey,
    scopes: token.scopes,
  };
}

/* ---------- 5. API key + secret (x-api-key / x-api-secret) ---------- */
async function byApiKey(key, secret) {
  const client = await verifyClient(key, secret);
  if (!client) throw unauthorized('Invalid API key or secret');
  return { method: 'api-key', clientId: client.apiKey, clientName: client.name, scopes: client.scopes };
}

/**
 * Accepts ANY of the five methods and attaches the result to req.auth.
 *   x-api-key + x-api-secret          → API key
 *   Authorization: Basic ...          → Basic
 *   Authorization: Bearer tok_...     → opaque bearer token
 *   Authorization: Bearer oat_...     → OAuth 2.0 access token
 *   Authorization: Bearer <jwt>       → JWT
 */
const authenticate = asyncHandler(async (req, _res, next) => {
  const header = req.headers.authorization || '';
  const apiKey = req.headers['x-api-key'];
  const apiSecret = req.headers['x-api-secret'];

  if (apiKey || apiSecret) {
    req.auth = await byApiKey(apiKey, apiSecret);
  } else if (/^basic\s/i.test(header)) {
    req.auth = await byBasic(header);
  } else if (/^bearer\s/i.test(header)) {
    const raw = header.slice(7).trim();
    if (raw.startsWith('oat_')) req.auth = await byOAuth(raw);
    else if (raw.startsWith('tok_')) req.auth = await byBearerToken(raw);
    else req.auth = byJwt(raw);
  } else {
    throw unauthorized();
  }
  next();
});

// Use after authenticate: blocks callers whose token/key lacks the scope.
const requireScope = (scope) => (req, _res, next) =>
  req.auth.scopes.includes(scope) ? next() : next(new AppError(403, `Missing required scope: ${scope}`));

module.exports = { authenticate, requireScope, JWT_ISSUER };
