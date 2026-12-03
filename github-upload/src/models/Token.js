const mongoose = require('mongoose');

// Stores opaque access tokens (only their SHA-256 hash, never the raw token).
//   type 'bearer' → issued by POST /auth/token   (prefix tok_)
//   type 'oauth'  → issued by POST /oauth/token  (prefix oat_)
const tokenSchema = new mongoose.Schema({
  tokenHash: { type: String, required: true, unique: true },
  type: { type: String, enum: ['bearer', 'oauth'], required: true },
  user: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
  client: { type: mongoose.Schema.Types.ObjectId, ref: 'ApiClient' },
  scopes: { type: [String], default: [] },
  // MongoDB removes the document automatically once expiresAt has passed
  expiresAt: { type: Date, required: true, index: { expires: 0 } },
});

module.exports = mongoose.model('Token', tokenSchema);
