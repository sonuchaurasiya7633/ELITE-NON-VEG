import mongoose from 'mongoose';
import { env } from '../config/env.js';

let memoryServer: { stop: () => Promise<boolean>; getUri: () => string } | null = null;

export async function connectDatabase(overrideUri?: string): Promise<void> {
  if (mongoose.connection.readyState === 1) return;

  let uri = overrideUri || env.mongoUri;

  if (!overrideUri && env.useInMemoryDb && !env.isProd) {
    const { MongoMemoryServer } = await import('mongodb-memory-server');
    memoryServer = await MongoMemoryServer.create();
    uri = memoryServer.getUri();
    console.log('[DB] Started in-memory MongoDB for local dev/testing');
  }

  mongoose.set('strictQuery', true);
  await mongoose.connect(uri, {
    autoIndex: true,
    serverSelectionTimeoutMS: 8000,
  });
  console.log('[DB] Connected to MongoDB');
}

export async function disconnectDatabase(): Promise<void> {
  if (mongoose.connection.readyState !== 0) {
    await mongoose.disconnect();
  }
  if (memoryServer) {
    await memoryServer.stop();
    memoryServer = null;
  }
}
