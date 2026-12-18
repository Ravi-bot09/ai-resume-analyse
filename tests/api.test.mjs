import { before, after, test } from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { fixture, syntheticPDF } from './fixture.mjs';
let f, owner, other, id;
const email = 'synthetic@example.test',
  password = 'Example12345';
before(async () => {
  f = await fixture();
});
after(async () => {
  await f?.close();
});
async function call(path, status, token, body, method, headers = {}) {
  const multipart = body instanceof FormData;
  const r = await fetch(f.base + path, {
    method: method || (body ? 'POST' : 'GET'),
    headers: {
      ...(token && { Authorization: 'Bearer ' + token }),
      ...(body && !multipart && { 'Content-Type': 'application/json' }),
      ...headers,
    },
    body: multipart ? body : JSON.stringify(body),
  });
  assert.equal(r.status, status, path + ' returned ' + r.status);
  if (path.endsWith('/file') && status === 200) return Buffer.from(await r.arrayBuffer());
  const result = await r.json();
  assert.equal(result.success, r.ok);
  assert.ok(!result.stack);
  return { ...result.data, cookie: r.headers.get('set-cookie')?.split(';')[0] };
}
function upload(
  buf = syntheticPDF(),
  name = 'test.pdf',
  mime = 'application/pdf',
  kind = 'resume',
) {
  const form = new FormData();
  form.append(kind, new Blob([buf], { type: mime }), name);
  return form;
}
test('health, origin checks and disabled optional services', async () => {
  await call('/health', 200);
  await call('/auth/google', 503);
  await call('/auth/forgot-password', 503, null, { email });
  await call('/auth/session', 403, null, {}, 'POST', { Origin: 'https://other.example' });
  await call('/auth/refresh', 401, null, undefined, 'POST');
  await call('/nothing', 404);
});
test('sign up, password hashing, login, rotation and replay rejection', async () => {
  const register = (addr) =>
    call('/auth/signup', 201, null, {
      email: addr,
      password,
      confirmPassword: password,
      name: 'Synthetic Tester',
    });
  const a = await register(email);
  other = await register('other@example.test');
  const db = await f.mongoose.models.User.findById(a.user._id).select('+password');
  assert.ok(db.password.startsWith('$2') && db.password !== password);
  assert.ok(!a.cookie.includes(db.refreshTokens[0].token));
  await call('/auth/login', 401, null, { email, password: 'Wrong1234' });
  owner = await call('/auth/login', 200, null, { email, password });
  const fresh = await call('/auth/refresh', 200, null, {}, 'POST', { Cookie: a.cookie });
  assert.notEqual(fresh.cookie, a.cookie);
  await call('/auth/refresh', 401, null, {}, 'POST', { Cookie: a.cookie });
  await call('/auth/logout', 200, fresh.accessToken, {}, 'POST', { Cookie: fresh.cookie });
  await call('/auth/refresh', 401, null, {}, 'POST', { Cookie: fresh.cookie });
});
test('validation, isolation and persisted profile', async () => {
  await call('/auth/profile', 400, owner.accessToken, { role: 'admin' }, 'PUT');
  await call('/auth/profile', 400, owner.accessToken, { name: { $ne: null } }, 'PUT');
  await call('/auth/profile', 200, owner.accessToken, { name: 'Updated Tester' }, 'PUT');
  assert.equal((await call('/auth/me', 200, owner.accessToken)).name, 'Updated Tester');
  await call('/auth/me', 401, 'invalid');
  await call(
    '/learning/abc/toggle',
    400,
    owner.accessToken,
    { weekIndex: -1, topicIndex: 1 },
    'PATCH',
  );
  await call('/jd-matcher/analyze', 400, owner.accessToken, {
    resumeId: { $ne: null },
    jobDescription: 'a'.repeat(80),
  });
});
test('PDF validation, private reads and byte-for-byte download', async () => {
  await call('/resumes', 401);
  await call('/resumes/upload', 415, owner.accessToken, upload('text', 'test.txt', 'text/plain'));
  await call('/resumes/upload', 422, owner.accessToken, upload('not a PDF'));
  await call('/resumes/upload', 413, owner.accessToken, upload(Buffer.alloc(10485761)));
  const resume = await call('/resumes/upload', 201, owner.accessToken, upload());
  id = resume._id;
  assert.match(
    (await call('/resumes/' + id, 200, owner.accessToken)).extractedText,
    /Synthetic Engineer/,
  );
  assert.deepEqual(await call('/resumes/' + id + '/file', 200, owner.accessToken), syntheticPDF());
  await call('/resumes/' + id + '/file', 404, other.accessToken);
  await call('/resumes/' + id, 404, other.accessToken, undefined, 'DELETE');
});
test('document upload and AI disabled paths use only synthetic inputs', async () => {
  const doc = await call(
    '/rag/upload',
    201,
    owner.accessToken,
    upload('Test study notes', 'study.md', 'text/markdown', 'document'),
  );
  assert.equal(doc.chunkCount, 1);
  const cases = [
    ['/ats/analyze', { resumeId: id }],
    ['/resumes/' + id + '/parse', {}],
    [
      '/interviews/start',
      {
        company: 'Example',
        role: 'Engineer',
        experienceLevel: 'Junior',
        interviewType: 'Mixed',
        numberOfQuestions: 3,
      },
    ],
    [
      '/learning/generate',
      { targetRole: 'Engineer', currentSkills: ['Testing'], durationWeeks: 3 },
    ],
    [
      '/jd-matcher/analyze',
      { resumeId: id, jobDescription: 'Synthetic role for an engineer who writes tests and APIs.' },
    ],
    ['/rag/ask', { question: 'What skills are relevant?' }],
  ];
  for (const [path, body] of cases) await call(path, 503, owner.accessToken, body);
  await call('/rag/documents/' + doc._id, 404, other.accessToken, undefined, 'DELETE');
  await call('/rag/documents/' + doc._id, 200, owner.accessToken, undefined, 'DELETE');
  await call('/resumes/' + id, 200, owner.accessToken, undefined, 'DELETE');
});
test('reject malformed and out-of-bounds model data', () => {
  const { parseOutput, score } = f.load('./dist/utils/ai.js');
  for (const raw of ['-1', '101', '{}', 'invalid'])
    assert.throws(() => parseOutput(score, raw), { statusCode: 502 });
  assert.equal(parseOutput(score, '0'), 0);
});
test('guest limits are independent, atomic, and restricted to the trial routes', async () => {
  const start = await call('/trial/session', 200, null, {});
  assert.deepEqual(start.remaining, { resume: 3, match: 3, interview: 1 });
  const headers = { Cookie: start.cookie };
  const check = (name, body = {}, status = 200) =>
    call('/trial/' + name, status, null, body, 'POST', headers);
  await call('/resumes', 401, null, undefined, 'GET', headers);
  await call('/trial/resume', 409, null, upload());
  await call('/trial/resume', 401, 'bad-token', upload(), 'POST', headers);
  await check('resume', upload('invalid'), 422);
  assert.deepEqual((await check('session')).remaining, start.remaining);
  for (const left of [2, 1, 0]) {
    const response = await check('resume', upload());
    assert.equal(response.remaining.resume, left);
    assert.ok(response.report.sections[0].items.includes('Skills section'));
    assert.equal(response.report.coaching, undefined);
  }
  await check('resume', upload(), 403);
  const job = () => {
    const form = upload();
    form.append(
      'jobDescription',
      'TypeScript and testing for a synthetic web application with PostgreSQL. '.repeat(20),
    );
    return form;
  };
  for (const left of [2, 1, 0]) {
    const response = await check('match', job());
    assert.equal(response.remaining.match, left);
    assert.match(response.report.sections[0].items[0], /typescript/);
    assert.match(response.report.sections[1].items[0], /postgresql/);
  }
  await check('match', job(), 403);
  const interview = {
    role: 'Engineer',
    answers: ['I built an app.', 'I chose a tool.', 'I learned to test.'],
  };
  const concurrent = await Promise.all(
    [1, 2].map(() =>
      fetch(f.base + '/trial/interview', {
        method: 'POST',
        headers: { ...headers, 'Content-Type': 'application/json' },
        body: JSON.stringify(interview),
      }),
    ),
  );
  assert.deepEqual(concurrent.map((r) => r.status).sort(), [200, 403]);
  const exhausted = { resume: 0, match: 0, interview: 0 };
  assert.deepEqual((await check('session')).remaining, exhausted);
  const signed = await call('/trial/interview', 200, owner.accessToken, interview, 'POST', headers);
  assert.equal(signed.remaining, null);
  assert.equal(signed.report.sections.length, 3);
  assert.deepEqual((await check('session')).remaining, exhausted);
  const second = await call('/trial/session', 200, null, {});
  assert.deepEqual(second.remaining, start.remaining);
  assert.notEqual(second.cookie, start.cookie);
  const record = await f.mongoose.models.Trial.findOne({ resume: 0 }).lean();
  assert.deepEqual(Object.keys(record).sort(), [
    '_id',
    'expiresAt',
    'interview',
    'match',
    'resume',
  ]);
  assert.notEqual(record._id, start.cookie.split('=')[1]);
});
test('single use password reset revokes previous sessions', async () => {
  const token = 'a'.repeat(64);
  await f.mongoose.models.User.updateOne(
    { email },
    {
      $set: {
        resetPasswordToken: createHash('sha256').update(token).digest('hex'),
        resetPasswordExpiry: new Date(Date.now() + 60000),
      },
    },
  );
  const body = { password: 'Changed123', confirmPassword: 'Changed123' };
  await call('/auth/reset-password/' + token, 200, null, body);
  await call('/auth/reset-password/' + token, 400, null, body);
  await call('/auth/me', 401, owner.accessToken);
  await call('/auth/login', 200, null, { email, password: body.password });
});
