/**
 * Vercel serverless entry point.
 *
 * Vercel does not run `server.js` (nothing may call app.listen there), so this
 * file exports a request handler instead. The MongoDB connection is cached on
 * globalThis so warm invocations reuse one connection rather than opening a new
 * one per request, which would exhaust the Atlas connection limit.
 *
 * Running locally is unchanged: `npm start` still uses server.js.
 */
const mongoose = require('mongoose');
const app = require('../src/app');

let cached = globalThis.__mongooseConn;
if (!cached) cached = globalThis.__mongooseConn = { conn: null, promise: null };

async function connect() {
  if (cached.conn) return cached.conn;
  if (!cached.promise) {
    const uri = process.env.MONGO_URI;
    if (!uri) throw new Error('MONGO_URI is not set in the Vercel environment variables');
    cached.promise = mongoose
      .connect(uri, { serverSelectionTimeoutMS: 10000, maxPoolSize: 5 })
      .then((m) => m);
  }
  try {
    cached.conn = await cached.promise;
  } catch (err) {
    cached.promise = null; // let the next request retry instead of caching the failure
    throw err;
  }
  return cached.conn;
}

module.exports = async (req, res) => {
  try {
    await connect();
  } catch (err) {
    res.statusCode = 503;
    res.setHeader('Content-Type', 'application/json');
    return res.end(
      JSON.stringify({ success: false, message: 'Database unavailable: ' + err.message })
    );
  }
  return app(req, res);
};
