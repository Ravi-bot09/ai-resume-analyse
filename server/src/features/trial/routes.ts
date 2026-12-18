import { createHash, randomBytes } from 'node:crypto';
import { Router, type Request, type Response } from 'express';
import rateLimit from 'express-rate-limit';
import {
  type TrialTool,
  type TrialReport,
  type TrialRemaining,
  trialInterviewSchema,
  trialMatchSchema,
} from 'shared';
import config from '../../config/env.js';
import { protect, ApiError, type AuthRequest } from '../../middleware/index.js';
import { readFileText, uploadTrial } from '../../middleware/upload.js';
import { Trial, trialLifetime } from './model.js';
import { reviewResume, compareJob, reviewInterview } from './service.js';

const router: Router = Router();
const cookieName = 'careerTrial';
const hash = (token: string) => createHash('sha256').update(token).digest('hex');
function sessionId(req: Request) {
  const token = req.cookies[cookieName];
  return typeof token === 'string' && /^[a-f0-9]{64}$/.test(token) ? hash(token) : undefined;
}
function remaining({ resume, match, interview }: TrialRemaining) {
  return { resume, match, interview };
}

router.use((req, res, next) =>
  req.headers.authorization !== undefined ? protect(req, res, next) : next(),
);

const issuance = rateLimit({
  windowMs: 60 * 60 * 1000,
  limit: 5,
  message: { success: false, error: 'Too many new trials on this network. Log in or retry later.' },
});
router.post(
  '/session',
  async (req: AuthRequest, res, next) => {
    if (req.account) return void res.json({ success: true, data: { remaining: null } });
    const id = sessionId(req);
    const trial = id && (await Trial.findOne({ _id: id, expiresAt: { $gt: new Date() } }).lean());
    if (trial) return void res.json({ success: true, data: { remaining: remaining(trial) } });
    next();
  },
  issuance,
  async (_req, res) => {
    const token = randomBytes(32).toString('hex');
    const trial = await Trial.create({
      _id: hash(token),
      expiresAt: new Date(Date.now() + trialLifetime),
    });
    res.cookie(cookieName, token, {
      path: '/api/trial',
      httpOnly: true,
      sameSite: 'strict',
      secure: config.nodeEnv === 'production',
      maxAge: trialLifetime,
    });
    res.json({ success: true, data: { remaining: remaining(trial) } });
  },
);

router.use(
  rateLimit({
    windowMs: 60000,
    limit: 15,
    message: { success: false, error: 'Too many checks. Please wait a minute.' },
  }),
);

async function run(
  req: AuthRequest,
  res: Response,
  tool: TrialTool,
  review: (coaching: boolean) => Promise<TrialReport>,
) {
  // Never forward trial content unless the visitor chose the currently disclosed policy.
  const coaching = config.aiPolicy !== 'off' && req.query.coaching === config.aiPolicy;
  if (req.account) {
    res.json({ success: true, data: { report: await review(coaching), remaining: null } });
    return;
  }
  const id = sessionId(req);
  const expired = new ApiError(409, 'Allow cookies and reload the page to start your trial.');
  if (!id) throw expired;
  // Reserve before parsing a PDF or calling the provider so concurrent requests share one limit.
  const active = { _id: id, expiresAt: { $gt: new Date() } };
  const trial = await Trial.findOneAndUpdate(
    { ...active, [tool]: { $gt: 0 } },
    { $inc: { [tool]: -1 } },
    { returnDocument: 'after' },
  ).lean();
  if (!trial) {
    if (!(await Trial.exists(active))) throw expired;
    throw new ApiError(403, 'Guest limit reached for this tool. Log in to continue.');
  }
  let report: TrialReport;
  try {
    report = await review(coaching);
  } catch (error) {
    await Trial.updateOne({ _id: id }, { $inc: { [tool]: 1 } });
    throw error;
  }
  res.json({ success: true, data: { report, remaining: remaining(trial) } });
}

router.post('/resume', uploadTrial.single('resume'), async (req, res) => {
  const file = req.file;
  if (!file) throw new ApiError(400, 'Choose a PDF resume.');
  await run(req, res, 'resume', async (coaching) =>
    reviewResume(await readFileText(file, true), coaching),
  );
});
router.post('/match', uploadTrial.single('resume'), async (req, res) => {
  const file = req.file;
  if (!file) throw new ApiError(400, 'Choose a PDF resume.');
  const { jobDescription } = trialMatchSchema.parse(req.body);
  await run(req, res, 'match', async (coaching) =>
    compareJob(await readFileText(file, true), jobDescription, coaching),
  );
});
router.post('/interview', async (req, res) => {
  const input = trialInterviewSchema.parse(req.body);
  await run(req, res, 'interview', (coaching) => reviewInterview(input, coaching));
});
export default router;
