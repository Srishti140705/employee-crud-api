const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const User = require('../models/User');
const Token = require('../models/Token');
const ApiClient = require('../models/ApiClient');
const AppError = require('../utils/AppError');
const asyncHandler = require('../utils/asyncHandler');
const { sha256, randomToken } = require('../utils/crypto');
const { SCOPES } = require('../config/scopes');
const { verifyPassword } = require('../services/credentials');
const { JWT_ISSUER } = require('../middleware/auth');

const ttlSeconds = () => (parseInt(process.env.TOKEN_TTL_MINUTES, 10) || 60) * 60;

// POST /auth/register  (public)
exports.register = asyncHandler(async (req, res) => {
  const { username, password, email } = req.body || {};
  if (!username || !password) throw new AppError(400, 'username and password are required');
  if (String(password).length < 6) throw new AppError(400, 'password must be at least 6 characters');

  const passwordHash = await bcrypt.hash(String(password), 10);
  const user = await User.create({ username, email, passwordHash });
  res.status(201).json({ success: true, data: { id: user.id, username: user.username, email: user.email } });
});

// POST /auth/login  → JWT
exports.login = asyncHandler(async (req, res) => {
  const user = await verifyPassword(req.body?.username, req.body?.password);
  if (!user) throw new AppError(401, 'Invalid username or password');

  const accessToken = jwt.sign({ username: user.username }, process.env.JWT_SECRET, {
    subject: user.id,
    issuer: JWT_ISSUER,
    expiresIn: process.env.JWT_EXPIRES_IN || '1h',
  });
  const { exp, iat } = jwt.decode(accessToken);
  res.json({ access_token: accessToken, token_type: 'Bearer', expires_in: exp - iat });
});

// POST /auth/token  → opaque bearer token (tok_...)
exports.issueBearerToken = asyncHandler(async (req, res) => {
  const user = await verifyPassword(req.body?.username, req.body?.password);
  if (!user) throw new AppError(401, 'Invalid username or password');

  const raw = randomToken('tok');
  const ttl = ttlSeconds();
  await Token.create({
    tokenHash: sha256(raw),
    type: 'bearer',
    user: user.id,
    scopes: SCOPES,
    expiresAt: new Date(Date.now() + ttl * 1000),
  });
  res.json({ access_token: raw, token_type: 'Bearer', expires_in: ttl });
});

// POST /auth/api-keys  (auth required) → API key + secret, secret shown once
exports.createApiKey = asyncHandler(async (req, res) => {
  const name = (req.body?.name || 'default').toString().trim();
  const apiKey = randomToken('ak', 12);
  const apiSecret = randomToken('sk', 24);

  const client = await ApiClient.create({
    name,
    apiKey,
    secretHash: sha256(apiSecret),
    scopes: SCOPES,
    owner: req.auth.userId,
  });

  res.status(201).json({
    success: true,
    data: {
      name: client.name,
      apiKey,
      apiSecret,
      scopes: client.scopes,
      note: 'Store the secret now – it cannot be shown again.',
    },
  });
});

// GET /auth/whoami  → shows which method authenticated this call
exports.whoami = (req, res) => {
  const { method, username, clientId, clientName, scopes } = req.auth;
  res.json({ success: true, data: { method, username, clientId, clientName, scopes } });
};
