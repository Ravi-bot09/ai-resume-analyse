import { spawnSync } from 'node:child_process';
import { existsSync, readFileSync } from 'node:fs';
import { setTimeout as delay } from 'node:timers/promises';
import { parseEnv } from 'node:util';

function settings(path) {
  return existsSync(path) ? parseEnv(readFileSync(path, 'utf8')) : {};
}

// Only probe the local addresses used by Vite and the development API.
const root = settings('.env');
const server = { ...settings('server/.env'), ...root, ...process.env };
const client = {
  ...root,
  ...settings('.env.local'),
  ...settings('.env.development'),
  ...settings('.env.development.local'),
  ...process.env,
};
const origin = new URL(client.CLIENT_URL || 'http://127.0.0.1:5182');
const addresses = {
  client:
    'http://' +
    (origin.hostname === '127.0.0.1' ? '127.0.0.1' : 'localhost') +
    ':' +
    (origin.port || 5173),
  server: 'http://127.0.0.1:' + Number(server.PORT || 5108),
};

async function isRunning(name) {
  const url = addresses[name];
  const path = name === 'client' ? '/' : '/api/auth/config';
  try {
    const response = await fetch(url + path, {
      redirect: 'error',
      signal: AbortSignal.timeout(3000),
    });
    if (response.ok && name === 'client') {
      const html = await response.text();
      if (html.includes('/@vite/client') && html.includes('<title>CareerAI')) return true;
    } else if (response.ok) {
      const { data } = await response.json();
      if (typeof data?.googleEnabled === 'boolean' && typeof data.aiPolicy === 'string')
        return true;
    }
  } catch (error) {
    if (error.cause?.code === 'ECONNREFUSED') return false;
  }
  throw new Error('Cannot verify CareerAI at ' + url + '. Check the process using that port.');
}

function pnpm(...args) {
  const runner = process.env.npm_execpath;
  const js = /\.[cm]?js$/i.test(runner || '');
  const result = spawnSync(
    js ? process.execPath : runner || 'pnpm',
    js ? [runner, ...args] : args,
    {
      stdio: 'inherit',
    },
  );
  if (result.error) throw result.error;
  if (result.status !== 0) process.exit(result.status ?? 1);
}

async function start() {
  const requested = process.argv[2] ? [process.argv[2]] : ['client', 'server'];
  const missing = [];
  for (const name of requested) {
    if (!Object.hasOwn(addresses, name)) throw new Error('Choose client or server.');
    if (await isRunning(name)) {
      console.log('CareerAI ' + name + ' is already running at ' + addresses[name]);
    } else {
      missing.push(name);
    }
  }
  // Vite reads the TypeScript source directly. Compiling shared restarts a live tsx watcher.
  if (missing.includes('server')) pnpm('--filter', 'shared', 'build');
  const filters = [];
  for (const name of missing) {
    // Give an existing watcher time to finish a restart before opening a second one.
    if (name === 'server') await delay(2000);
    if (await isRunning(name)) {
      console.log('CareerAI ' + name + ' is now running at ' + addresses[name]);
    } else {
      filters.push('--filter', name);
    }
  }
  if (filters.length) pnpm('--parallel', ...filters, 'dev');
}

start().catch((error) => {
  console.error(error.message);
  process.exitCode = 1;
});
