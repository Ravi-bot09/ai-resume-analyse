import { MongoMemoryServer } from 'mongodb-memory-server-core';
import { mkdir } from 'node:fs/promises';
import { createRequire } from 'node:module';
import { connect } from 'node:net';
import { resolve } from 'node:path';

async function alreadyRunning() {
  const occupied = await new Promise((done, reject) => {
    const socket = connect(27017, '127.0.0.1', () => {
      socket.destroy();
      done(true);
    });
    socket.once('error', (err) => (err.code === 'ECONNREFUSED' ? done(false) : reject(err)));
  });
  if (!occupied) return false;

  // Confirm the listener speaks MongoDB before treating it as a usable database.
  const { mongo } = createRequire(new URL('../server/package.json', import.meta.url))('mongoose');
  const client = new mongo.MongoClient('mongodb://127.0.0.1:27017', {
    directConnection: true,
    serverSelectionTimeoutMS: 2500,
  });
  try {
    await client.db('admin').command({ ping: 1 });
    return true;
  } catch {
    throw new Error(
      'Port 27017 is occupied but MongoDB did not respond. Check your local service.',
    );
  } finally {
    await client.close();
  }
}

if (
  await alreadyRunning().catch((error) => {
    console.error(error.message);
    process.exit(1);
  })
) {
  console.log('MongoDB is already running on 127.0.0.1:27017.');
  process.exit(0);
}

const dbPath = resolve('.local-mongo');
await mkdir(dbPath, { recursive: true });
const db = await MongoMemoryServer.create({
  binary: { version: '8.0.17' },
  instance: {
    dbPath,
    port: 27017,
    portGeneration: false,
    ip: '127.0.0.1',
    storageEngine: 'wiredTiger',
  },
  auth: { enable: false },
});
console.log('Development database ready on 127.0.0.1:27017. Use only synthetic data.');
for (const event of ['SIGINT', 'SIGTERM'])
  process.once(event, async () => {
    await db.stop({ doCleanup: false });
    process.exit(0);
  });
