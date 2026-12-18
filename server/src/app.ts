import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import mongoose from 'mongoose';
import cookieParser from 'cookie-parser';
import rateLimit from 'express-rate-limit';
import passport from 'passport';
import { Strategy as GoogleStrategy } from 'passport-google-oauth20';
import { config } from './config/index.js';
import { errorHandler, notFound } from './middleware/index.js';

// Import routes
import trialRoutes from './features/trial/routes.js';
import authRoutes from './features/auth/routes.js';
import atsRoutes from './features/ats/routes.js';
import resumeRoutes from './features/resume/routes.js';
import jdMatcherRoutes from './features/jd-matcher/routes.js';
import interviewRoutes from './features/interview/routes.js';
import learningRoutes from './features/learning/routes.js';
import ragRoutes from './features/rag/routes.js';
const app: import('express').Express = express();

// ===========================================
// Security Middleware
// ===========================================
app.set('trust proxy', config.trustProxy);
app.use(helmet());
app.use((req, res, next) => {
  res.set('Cache-Control', 'no-store');
  if (
    req.headers.origin &&
    req.headers.origin !== config.clientUrl &&
    !['GET', 'HEAD'].includes(req.method)
  ) {
    res.status(403).json({ success: false, error: 'Origin not allowed' });
    return;
  }
  next();
});
app.use(
  cors({
    origin: config.clientUrl,
    credentials: true,
    methods: ['GET', 'POST', 'PUT', 'DELETE', 'PATCH'],
    allowedHeaders: ['Content-Type', 'Authorization'],
  }),
);

app.get('/api/health', (_req, res) => {
  const ready = mongoose.connection.readyState === 1;
  res
    .status(ready ? 200 : 503)
    .json(
      ready
        ? { success: true, data: { database: 'connected' } }
        : { success: false, error: 'Waiting for database' },
    );
});
app.get('/api/auth/config', (_req, res) =>
  res.json({
    success: true,
    data: {
      googleEnabled: config.googleEnabled,
      aiPolicy: config.aiPolicy,
      emailEnabled: Boolean(config.emailApiKey && config.emailFrom),
    },
  }),
);
app.use('/api', (_req, res, next) => {
  if (mongoose.connection.readyState !== 1) {
    res.status(503).json({ success: false, error: 'Database unavailable. Try again shortly.' });
    return;
  }
  next();
});
// Limit sign-ins separately from ordinary requests.
const isDev = config.nodeEnv === 'development';

const generalLimiter = rateLimit({
  windowMs: 15 * 60 * 1000, // 15 min
  max: isDev ? 1500 : 500,
  message: { success: false, error: 'Too many requests, please try again later' },
});

const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000, // 15 min
  max: isDev ? 80 : 15, // Stricter for auth in production
  message: { success: false, error: 'Too many auth attempts, please try again later' },
});

app.use('/api/', generalLimiter);
const aiLimit = rateLimit({
  windowMs: 60000,
  limit: 15,
  message: { success: false, error: 'Too many requests. Wait a minute.' },
});
app.use(
  [
    '/api/ats/analyze',
    '/api/rag/ask',
    '/api/jd-matcher/analyze',
    '/api/learning/generate',
    '/api/interviews',
    '/api/resumes/:id/parse',
  ],
  (req, res, next) => (req.method === 'POST' ? aiLimit(req, res, next) : next()),
);

app.use(
  ['/api/auth/login', '/api/auth/forgot-password', '/api/auth/reset-password', '/api/auth/google'],
  authLimiter,
);
app.use('/api/auth/signup', authLimiter);

// ===========================================
// Body Parsing
// ===========================================
app.use(express.json({ limit: '128kb' }));

app.use(cookieParser());

// ===========================================
// Passport Google OAuth Strategy
// ===========================================
if (config.googleEnabled) {
  passport.use(
    new GoogleStrategy(
      {
        clientID: config.googleClientId,
        clientSecret: config.googleClientSecret,
        callbackURL: config.googleCallbackUrl,
      },
      (_accessToken, _refreshToken, profile, done) => {
        done(null, profile);
      },
    ),
  );
}
app.use(passport.initialize());

// ===========================================
// Routes
// ===========================================
app.use('/api/auth', authRoutes);
app.use('/api/trial', trialRoutes);
app.use('/api/ats', atsRoutes);
app.use('/api/resumes', resumeRoutes);
app.use('/api/jd-matcher', jdMatcherRoutes);
app.use('/api/interviews', interviewRoutes);
app.use('/api/learning', learningRoutes);
app.use('/api/rag', ragRoutes);

// ===========================================
// Error Handling
// ===========================================
app.use(notFound);
app.use(errorHandler);

export default app;
