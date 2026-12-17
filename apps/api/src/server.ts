import http from 'node:http';
import { createApp } from './app.js';
import { env } from './config/env.js';
import { hydrateRuntimeVaultFromDb } from './config/runtimeVault.js';
import { connectDatabase, disconnectDatabase } from './database/connection.js';
import { seedDatabase } from './database/seed.js';
import { initSocket } from './events/socket.js';

async function start() {
  await connectDatabase();
  await hydrateRuntimeVaultFromDb();

  // If running in-memory dev mode, seed automatically for instant interactive preview
  if (env.useInMemoryDb && !env.isProd) {
    await seedDatabase({ reset: false, silent: false });
  }

  const app = createApp();
  const server = http.createServer(app);
  initSocket(server);

  const shutdown = async (signal: string) => {
    console.log(`[API] Received ${signal}, closing server...`);
    server.close(async () => {
      await disconnectDatabase().catch(() => {});
      process.exit(0);
    });
    // Force exit if keep-alive sockets linger on Windows during watch restarts
    setTimeout(() => process.exit(0), 2000).unref();
  };

  process.once('SIGINT', () => void shutdown('SIGINT'));
  process.once('SIGTERM', () => void shutdown('SIGTERM'));

  server.on('error', async (err: NodeJS.ErrnoException) => {
    if (err.code === 'EADDRINUSE') {
      console.error(
        `[API] Port ${env.port} is already in use (EADDRINUSE). Stop the existing process listening on port ${env.port} or change PORT.`
      );
    } else {
      console.error('[API] Server error:', err);
    }
    await disconnectDatabase().catch(() => {});
    process.exit(1);
  });

  server.listen(env.port, () => {
    console.log(`[API] Elite Nonveg API listening on http://localhost:${env.port}`);
    console.log(`[API] OpenAPI Spec available at http://localhost:${env.port}/api/docs`);
  });
}

start().catch(async (err) => {
  console.error('[API] Fatal startup error:', err);
  await disconnectDatabase().catch(() => {});
  process.exit(1);
});
