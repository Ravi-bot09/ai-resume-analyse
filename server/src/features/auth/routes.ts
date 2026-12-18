import { randomBytes } from 'node:crypto';
import { refreshCookie } from './controller.js';
import { updateProfileSchema, resetPasswordSchema } from 'shared';
import { Router } from 'express';
import passport from 'passport';
import authController from './controller.js';
import { protect } from '../../middleware/auth.js';
import { validate } from '../../middleware/validate.js';
import { loginSchema, signupSchema, forgotPasswordSchema } from 'shared';
import { config } from '../../config/index.js';
import authService from './service.js';
import type { Profile } from 'passport-google-oauth20';

const router: import('express').Router = Router();

// Public routes
router.post('/signup', validate(signupSchema), authController.signup);
router.post('/login', validate(loginSchema), authController.login);
router.post('/refresh', authController.refresh);
router.post('/forgot-password', validate(forgotPasswordSchema), authController.forgotPassword);
router.post('/reset-password/:token', validate(resetPasswordSchema), authController.resetPassword);
router.post('/session', authController.refresh);
const cookie = {
  httpOnly: true,
  secure: config.nodeEnv === 'production',
  sameSite: 'lax' as const,
  path: '/api/auth/google',
};
router.use('/google', (_req, res, next) => {
  if (!config.googleEnabled) {
    res.status(503).json({ success: false, error: 'Google sign-in unavailable' });
    return;
  }
  next();
});
router.get('/google', (req, res, next) => {
  const state = randomBytes(32).toString('hex');
  res.cookie('oauthState', state, { ...cookie, maxAge: 600000 });
  passport.authenticate('google', { scope: ['profile', 'email'], session: false, state })(
    req,
    res,
    next,
  );
});
router.get(
  '/google/callback',
  (req, res, next) => {
    res.clearCookie('oauthState', cookie);
    if (!req.cookies.oauthState || req.query.state !== req.cookies.oauthState) {
      res.redirect(config.clientUrl + '/login?error=state');
      return;
    }
    next();
  },
  passport.authenticate('google', {
    session: false,
    failureRedirect: `${config.clientUrl}/login?error=google_auth_failed`,
  }),
  async (req, res) => {
    try {
      const profile = req.user as Profile;
      if (!profile._json?.email_verified) throw new Error('Unverified email');
      const result = await authService.handleGoogleAuth({
        id: profile.id,
        displayName: profile.displayName,
        email: profile.emails![0].value,
        photo: profile.photos?.[0]?.value,
      });

      res.cookie('refreshToken', result.refreshToken, refreshCookie(result.expiresAt));
      res.redirect(config.clientUrl + '/auth/callback');
    } catch {
      res.redirect(`${config.clientUrl}/login?error=auth_failed`);
    }
  },
);

// Protected routes
router.post('/logout', protect, authController.logout);
router.get('/me', protect, authController.getMe);
router.put('/profile', protect, validate(updateProfileSchema), authController.updateProfile);

export default router;
