require('dotenv').config();
const mongoose = require('mongoose');
const app = require('./src/app');
const connectDB = require('./src/config/db');

const PORT = process.env.PORT || 3000;

(async () => {
  await connectDB();
  const server = app.listen(PORT, () => {
    console.log(`API running      → http://localhost:${PORT}`);
    console.log(`Swagger UI       → http://localhost:${PORT}/api-docs`);
  });

  const shutdown = async () => {
    server.close();
    await mongoose.connection.close();
    process.exit(0);
  };
  process.on('SIGINT', shutdown);
  process.on('SIGTERM', shutdown);
})();
