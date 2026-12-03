const mongoose = require('mongoose');
const { SCOPES } = require('../config/scopes');

// One record = one API key + secret pair.
// The same pair doubles as the OAuth 2.0 client_id / client_secret.
const apiClientSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true },
    apiKey: { type: String, required: true, unique: true, index: true },
    secretHash: { type: String, required: true, select: false }, // sha256 of the secret
    scopes: { type: [String], default: SCOPES },
    owner: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
  },
  { timestamps: true }
);

module.exports = mongoose.model('ApiClient', apiClientSchema);
