import { MongoMemoryServer } from 'mongodb-memory-server-core';
import { createRequire } from 'node:module';
import { randomBytes } from 'node:crypto';
import { once } from 'node:events';
import { resolve } from 'node:path';

export async function fixture(browser = false) {
  const db = await MongoMemoryServer.create({ binary: { version: '8.0.17' } });
  const port = browser ? 5196 : 0;
  Object.assign(process.env, {
    MONGODB_URI: db.getUri('career_test'),
    NODE_ENV: 'test',
    PORT: '5108',
    CLIENT_URL: 'http://127.0.0.1:5196',
    JWT_ACCESS_SECRET: randomBytes(32).toString('hex'),
    JWT_REFRESH_SECRET: randomBytes(32).toString('hex'),
    JWT_ACCESS_EXPIRY: '15m',
    JWT_REFRESH_EXPIRY: '7d',
    GEMINI_DATA_POLICY: 'off',
    GEMINI_API_KEY: '',
    GOOGLE_CLIENT_ID: '',
    GOOGLE_CLIENT_SECRET: '',
    EMAIL_API_KEY: '',
    EMAIL_FROM: '',
    TRUST_PROXY_HOPS: '0',
  });
  const load = createRequire(resolve('server/package.json'));
  const mongoose = load('mongoose');
  const express = load('express');
  const app = load('./dist/app.js').default;
  await mongoose.connect(process.env.MONGODB_URI);
  await Promise.all(Object.values(mongoose.models).map((m) => m.init()));
  const host = express();
  host.use('/api', (req, res, next) => {
    req.url = '/api' + req.url;
    app(req, res, next);
  });
  if (browser) {
    host.use(express.static(resolve('client/dist')));
    host.get('/{*rest}', (_req, res) => res.sendFile(resolve('client/dist/index.html')));
  }
  const server = host.listen(port, '127.0.0.1');
  await once(server, 'listening');
  return {
    mongoose,
    load,
    base: 'http://127.0.0.1:' + server.address().port + '/api',
    close: async () => {
      server.close();
      await mongoose.disconnect();
      await db.stop();
    },
  };
}

export function syntheticPDF() {
  const stream =
    'BT /F1 12 Tf 36 700 Td (Synthetic Engineer - TypeScript skills and testing) Tj ET';
  const objs = [
    '<< /Type /Catalog /Pages 2 0 R >>',
    '<< /Type /Pages /Kids [3 0 R] /Count 1 >>',
    '<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Resources << /Font << /F1 4 0 R >> >> /Contents 5 0 R >>',
    '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>',
    '<< /Length ' + stream.length + ' >>\nstream\n' + stream + '\nendstream',
  ];
  let pdf = '%PDF-1.4\n',
    xref = 'xref\n0 6\n0000000000 65535 f \n';
  objs.forEach((obj, i) => {
    xref += String(pdf.length).padStart(10, '0') + ' 00000 n \n';
    pdf += i + 1 + ' 0 obj\n' + obj + '\nendobj\n';
  });
  return Buffer.from(
    pdf + xref + 'trailer\n<< /Size 6 /Root 1 0 R >>\nstartxref\n' + pdf.length + '\n%%EOF',
  );
}
