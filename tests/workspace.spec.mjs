import { test, expect } from '@playwright/test';
import { fixture, syntheticPDF } from './fixture.mjs';
let app;
test.beforeAll(async () => {
  app = await fixture(true);
});
test.afterAll(async () => {
  await app?.close();
});
const routes = {
  '/dashboard': 'Overview',
  '/resumes': 'Resume Manager',
  '/ats-analyzer': 'Resume Analyzer',
  '/jd-matcher': 'Job Match',
  '/mock-interview': 'Mock Interviews',
  '/learning': 'Learning Hub',
  '/rag': 'AI Career Assistant',
  '/settings': 'Settings',
};
const password = 'Synthetic123';
for (const width of [1340, 820, 390]) {
  test('navigation and persisted account at ' + width, async ({ page }, info) => {
    const errors = [];
    page.on('pageerror', (e) => errors.push(e.message));
    page.on('console', (m) => {
      if (m.type() === 'error' || m.type() === 'warning') errors.push(m.text().slice(0, 220));
    });
    page.on('response', (r) => {
      if (r.status() >= 400) errors.push([r.url(), r.status()]);
    });
    page.on('requestfailed', (r) => {
      if (r.failure()?.errorText !== 'net::ERR_ABORTED') errors.push(r.url());
    });
    await page.setViewportSize({ width, height: 880 });
    async function check(name) {
      await page.waitForLoadState('networkidle');
      expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(
        width,
      );
      await expect(page.locator('[role=alert]')).toHaveCount(0);
      await page.screenshot({ path: info.outputPath(name + '.png'), fullPage: true });
    }
    await page.goto('/');
    await check('landing');
    await page.getByRole('link', { name: 'Log in' }).press('Enter');
    await expect(page.getByText('Welcome back')).toBeVisible();
    await check('login');
    await page.goto('/dashboard');
    await expect(page).toHaveURL(/login$/);
    await page.getByText('Forgot password?').click();
    await expect(page.getByText(/Password recovery email is unavailable/)).toBeVisible();
    await page.goto('/reset-password/synthetic');
    await expect(page.getByText('Choose a new password')).toBeVisible();
    await page.goto('/auth/callback');
    await expect(page).toHaveURL(/login\?error/);
    await page.goto('/signup');
    const email = 'demo' + width + '@example.test';
    await page.getByLabel('Full name').fill('Test Candidate');
    await page.getByLabel('Email').fill(email);
    await page.locator('[name=password]').fill(password);
    await page.locator('[name=confirmPassword]').fill(password);
    await page.getByRole('button', { name: 'Show password' }).click();
    await page.getByRole('button', { name: 'Create account' }).click();
    await expect(page.getByText('Welcome, Test')).toBeVisible();
    await check('empty');
    await page.reload();
    await expect(page.getByText('Welcome, Test')).toBeVisible();
    await page.getByLabel('Switch to dark mode').press('Space');
    await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');
    const profile = page.getByLabel('Profile menu');
    await profile.press('Enter');
    await page.keyboard.press('Tab');
    await expect(page.locator('.profile a')).toBeFocused();
    await page.keyboard.press('Escape');
    await expect(profile).toBeFocused();
    await expect(page.locator('.profile a')).toBeHidden();
    if (width > 900) {
      await page.getByLabel('Toggle sidebar').click();
      await expect(page.locator('.shell')).toHaveClass(/collapsed/);
      await page.getByLabel('Toggle sidebar').click();
    } else {
      await page.getByLabel('Open navigation').press('Enter');
      await page.keyboard.press('Escape');
      await expect(page.getByLabel('Open navigation')).toBeFocused();
      await page.keyboard.press('Enter');
      await page.getByRole('dialog').getByText('Resume Manager').click();
    }
    for (const [route, name] of Object.entries(routes)) {
      await page.goto(route);
      await expect(page.getByRole('heading', { name, exact: true, level: 1 })).toBeVisible();
      if (route === '/resumes') {
        await page.locator('input[type=file]').setInputFiles({
          name: 'Sample CV.pdf',
          mimeType: 'application/pdf',
          buffer: syntheticPDF(),
        });
        await expect(page.getByRole('dialog')).toContainText('Synthetic Engineer');
        await page.getByRole('button', { name: 'Close', exact: true }).click();
        const download = page.waitForEvent('download');
        await page.getByLabel('Download Sample CV').click();
        expect((await download).suggestedFilename()).toBe('Sample CV.pdf');
      }
      if (route === '/rag') {
        await page.locator('input[type=file]').setInputFiles({
          name: 'Guide.md',
          mimeType: 'text/markdown',
          buffer: Buffer.from('Study notes for a fictional role.'),
        });
        await expect(page.getByLabel('Delete Guide')).toBeVisible();
      }
      if (route === '/settings') {
        await page.getByLabel('Name', { exact: true }).fill('Updated Candidate');
        await page.getByText('Save changes').click();
        await expect(page.getByText('Profile saved')).toBeVisible();
      }
      await check(route.slice(1));
    }
    await page.goto('/admin');
    await expect(page).toHaveURL(/dashboard$/);
    await expect(page.getByText('Welcome, Updated')).toBeVisible();
    await expect(page.getByText('Sample CV')).toBeVisible();
    await page.getByLabel('Switch to light mode').click();
    await check('activity');
    await page.goto('/resumes');
    await page.getByLabel('Delete Sample CV').click();
    await page.getByRole('button', { name: 'Delete', exact: true }).click();
    await expect(page.getByText('Your uploaded PDFs will appear here.')).toBeVisible();
    await page.getByLabel('Profile menu').click();
    await page.locator('.profile').getByText('Sign out').click();
    await expect(page).toHaveURL(/login$/);
    await page.getByLabel('Email').fill(email);
    await page.locator('[name=password]').fill(password);
    await page.getByRole('button', { name: 'Log in' }).click();
    await expect(page.getByText('Welcome, Updated')).toBeVisible();
    expect(errors).toEqual([]);
  });
}

test('saved work, topic persistence, admin guard and Markdown safety', async ({ page }) => {
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('response', (r) => {
    if (r.status() >= 400) errors.push([r.url(), r.status()]);
  });
  const { User, Roadmap, Interview, Analysis, JDMatch, RAGQuery } = app.mongoose.models;
  const email = 'review@example.test';
  // Seed the isolated test database only. Login and all reads go through the real API.
  const user = await User.create({ name: 'Test Reviewer', email, password, role: 'admin' });
  const userId = user._id;
  await Roadmap.create({
    userId,
    targetRole: 'Engineer',
    goal: 'Practice testing',
    duration: 1,
    progress: { totalTopics: 1 },
    roadmap: [
      {
        week: 1,
        theme: 'Testing',
        topics: [
          { name: 'Review edge cases', description: 'Study boundaries', estimatedHours: 1, day: 1 },
        ],
      },
    ],
  });
  await Interview.create({
    userId,
    config: {
      company: 'Example',
      role: 'Developer',
      experienceLevel: 'Junior',
      interviewType: 'Mixed',
      numberOfQuestions: 3,
    },
    status: 'completed',
    overallScores: {
      overallScore: 72,
      communication: 70,
      technical: 70,
      problemSolving: 70,
      confidence: 80,
    },
    finalFeedback: {
      summary: 'Test feedback',
      readinessLevel: 'Almost Ready',
      topStrengths: ['Clarity'],
      areasToImprove: ['Detail'],
      recommendedResources: [],
    },
  });
  await Analysis.create({
    userId,
    title: 'Synthetic PDF',
    report: {
      overallScore: 78,
      breakdown: [{ label: 'Formatting', score: 76 }],
      strengths: ['Clear sections'],
      weaknesses: [],
      improvements: ['Check spelling'],
    },
  });
  await JDMatch.create({
    userId,
    resumeId: new app.mongoose.Types.ObjectId(),
    jobDescription: 'Synthetic job description',
    matchResult: {
      overallMatch: 66,
      skillMatch: { matched: ['Testing'], missing: [], percentage: 60 },
      experienceMatch: { score: 50, feedback: 'Test feedback' },
      interviewDifficulty: { level: 'Medium', reasoning: 'Practice first' },
      keywordAnalysis: { critical: [] },
    },
  });
  await RAGQuery.create({
    userId,
    question: 'How do I test?',
    answer:
      '**Review**\n\n    test()\n\n<img src=x onerror=alert(1)>\n\n[unsafe](javascript:alert)\n\n![image](https://example.test/pixel)',
  });
  await page.goto('/login');
  await page.getByLabel('Email').fill(email);
  await page.locator('[name=password]').fill(password);
  await page.getByRole('button', { name: 'Log in' }).click();
  await expect(page.locator('.metrics .number')).toHaveText(['78%', '66%', '72%', '0%']);
  await page.goto('/admin');
  await expect(page.getByText('Service configuration')).toBeVisible();
  await page.goto('/ats-analyzer');
  await expect(page.getByText('Clear sections')).toBeVisible();
  await page.goto('/jd-matcher');
  await expect(page.getByText('Matched skills')).toBeVisible();
  await page.goto('/mock-interview');
  await page.getByText(/Developer · Example/).click();
  await expect(page.getByText('Test feedback')).toBeVisible();
  await page.goto('/rag');
  await expect(page.locator('.markdown pre code')).toContainText('test()');
  await expect(page.locator('.markdown a,.markdown img')).toHaveCount(0);
  await page.goto('/learning');
  await page.getByRole('checkbox').click();
  await expect(page.getByRole('checkbox')).toBeChecked();
  await expect(page.getByText('1 of 1 topics completed')).toBeVisible();
  await page.reload();
  await expect(page.getByRole('checkbox')).toBeChecked();
  await page.goto('/dashboard');
  await expect(page.locator('.metrics .number')).toHaveText(['78%', '66%', '72%', '100%']);
  expect(errors).toEqual([]);
});

test('guest tools keep separate limits and email login reopens the exhausted tool', async ({
  page,
}, info) => {
  const email = 'trial@example.test';
  const registered = await fetch(app.base + '/auth/signup', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email, password, confirmPassword: password, name: 'Trial Tester' }),
  });
  expect(registered.status).toBe(201);
  await page.setViewportSize({ width: 1120, height: 880 });
  await page.goto('/');
  await page.getByRole('link', { name: 'Try as guest' }).press('Enter');
  const button = (name) => page.getByRole('button', { name });
  await expect(button(/Resume analysis 3 of 3/)).toBeVisible();
  await page.screenshot({ path: info.outputPath('guest.png'), fullPage: true });
  const pdf = { name: 'test.pdf', mimeType: 'application/pdf', buffer: syntheticPDF() };
  await page.locator('input[type=file]').setInputFiles(pdf);
  for (const left of [2, 1, 0]) {
    await button('Analyze resume').click();
    await expect(button('Resume analysis ' + left + ' of 3')).toBeVisible();
  }
  await expect(page.getByText('Resume analysis limit reached')).toBeVisible();
  await expect(page.getByText('Skills section', { exact: true })).toBeVisible();
  await expect(page.getByRole('status')).toBeFocused();
  await button(/Job match 3 of 3/).press('Space');
  await page
    .getByLabel('Job description')
    .fill('Synthetic testing position for an engineer with TypeScript and Kubernetes skills.');
  await button('Compare with job').click();
  await expect(button(/Job match 2 of 3/)).toBeVisible();
  await expect(
    page.getByRole('region', { name: 'Job match results' }).getByText(/kubernetes/i),
  ).toBeVisible();
  await page.reload();
  await expect(button(/Job match 2 of 3/)).toBeVisible();
  await expect(button(/Resume analysis 0 of 3/)).toBeVisible();
  await page.setViewportSize({ width: 360, height: 800 });
  await button('Switch to dark mode').press('Enter');
  await button(/Mock interview 1 of 1/).press('Enter');
  await page.getByLabel('Target role').fill('Engineer');
  for (const answer of await page.locator('textarea').all())
    await answer.fill('I built a test suite and improved coverage.');
  await button('Review answers').press('Enter');
  await expect(page.getByText('Mock interview limit reached')).toBeVisible();
  await expect(page.getByText('Answer 3')).toBeVisible();
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(360);
  await page.screenshot({ path: info.outputPath('guest-limit.png'), fullPage: true });
  await page.getByRole('link', { name: 'Log in to continue' }).press('Enter');
  await page.getByLabel('Email').fill(email);
  await page.locator('[name=password]').fill(password);
  await button('Log in').click();
  await expect(page.getByText('Quick checks')).toBeVisible();
  await expect(page.getByLabel('Target role')).toBeVisible();
  await expect(page.getByText('Mock interview limit reached')).toHaveCount(0);
});
