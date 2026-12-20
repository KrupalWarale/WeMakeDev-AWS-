import { createServer } from 'node:http';
import mongoose from 'mongoose';
import { createApp } from './app.js';
import { env } from './config/env.js';
import { connectDatabase } from './config/database.js';
import { initializeIndexes } from './models/index.js';
import { attachSockets } from './sockets/index.js';

try {
  await connectDatabase();
  await initializeIndexes();
  const server = createServer(createApp());
  const io = attachSockets(server);
  server.on('error', error => { console.error('HTTP server failed:', error.message); process.exit(1); });
  server.listen(env.PORT, () => console.log(`Winter Ledger API listening on http://localhost:${env.PORT}`));
  let closing = false;
  const shutdown = () => {
    if (closing) return;
    closing = true;
    const deadline = setTimeout(() => process.exit(1), 10000).unref();
    io.close();
    server.close(() => { void mongoose.disconnect().then(() => { clearTimeout(deadline); process.exit(0); }); });
  };
  process.on('SIGINT', shutdown);
  process.on('SIGTERM', shutdown);
} catch (error) {
  // Do not print connection strings, provider keys, or raw configuration errors.
  console.error('Startup failed. Check required environment values and MongoDB connectivity.', error instanceof Error ? error.name : 'UnknownError');
  process.exit(1);
}
