const bcrypt = require('bcryptjs');
const User = require('../models/User');
const ApiClient = require('../models/ApiClient');
const { sha256, safeEqual } = require('../utils/crypto');

// Returns the User if username/password are valid, otherwise null.
async function verifyPassword(username, password) {
  if (!username || !password) return null;
  const user = await User.findOne({ username: String(username).toLowerCase().trim() }).select('+passwordHash');
  if (!user) return null;
  const ok = await bcrypt.compare(String(password), user.passwordHash);
  return ok ? user : null;
}

// Returns the ApiClient if key/secret are valid, otherwise null.
async function verifyClient(apiKey, apiSecret) {
  if (!apiKey || !apiSecret) return null;
  const client = await ApiClient.findOne({ apiKey: String(apiKey) }).select('+secretHash');
  if (!client) return null;
  return safeEqual(sha256(apiSecret), client.secretHash) ? client : null;
}

module.exports = { verifyPassword, verifyClient };
