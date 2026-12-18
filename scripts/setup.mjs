import { randomBytes } from 'node:crypto';
import { readFileSync, writeFileSync, existsSync } from 'node:fs';
if (existsSync('.env')) console.log('Existing .env left unchanged.');
else {
  const template = readFileSync('.env.example', 'utf8');
  writeFileSync(
    '.env',
    template.replace(
      /^JWT_(ACCESS|REFRESH)_SECRET=/gm,
      (key) => key + randomBytes(48).toString('hex'),
    ),
    { flag: 'wx', mode: 0o600 },
  );
  console.log('Created local .env with independent JWT secrets.');
}
