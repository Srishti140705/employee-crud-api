const crypto = require('crypto');

const sha256 = (value) => crypto.createHash('sha256').update(String(value)).digest('hex');

const randomToken = (prefix, bytes = 32) =>
  `${prefix}_${crypto.randomBytes(bytes).toString('hex')}`;

const safeEqual = (a, b) => {
  const x = Buffer.from(String(a));
  const y = Buffer.from(String(b));
  return x.length === y.length && crypto.timingSafeEqual(x, y);
};

module.exports = { sha256, randomToken, safeEqual };
