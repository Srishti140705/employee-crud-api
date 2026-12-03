const mongoose = require('mongoose');

module.exports = async function connectDB() {
  const uri = process.env.MONGO_URI || 'mongodb://127.0.0.1:27017/employee_db';
  const isAtlas = uri.startsWith('mongodb+srv://');
  try {
    await mongoose.connect(uri, { serverSelectionTimeoutMS: 10000 });
    console.log(`MongoDB connected → ${mongoose.connection.host}/${mongoose.connection.name}`);
  } catch (err) {
    console.error('\nMongoDB connection FAILED:', err.message);
    console.error('\nChecklist:');
    if (isAtlas) {
      console.error('  1. Atlas → Network Access → is this machine\'s IP allowlisted? (0.0.0.0/0 allows any)');
      console.error('  2. Is the password URL-encoded?  @ → %40   # → %23   / → %2F');
      console.error('  3. Atlas → Database Access → does that user exist with readWrite on the database?');
      console.error('  4. Is the database name present just before the "?" in MONGO_URI?');
    } else {
      console.error('  1. Is a local mongod running on this machine?');
      console.error('  2. If you use MongoDB Atlas instead, set MONGO_URI to your mongodb+srv:// string in .env');
    }
    console.error('\nMONGO_URI currently points at:', uri.replace(/\/\/[^@]*@/, '//<credentials>@'), '\n');
    process.exit(1);
  }
};
