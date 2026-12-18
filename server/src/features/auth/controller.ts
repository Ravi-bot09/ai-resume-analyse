import { Request, Response, NextFunction } from 'express';
import authService from './service.js';
import { AuthRequest } from '../../middleware/auth.js';
import { config } from '../../config/index.js';
import { ApiError } from '../../middleware/errorHandler.js';

export const refreshCookie = (expires: Date) => ({
  httpOnly: true,
  secure: config.nodeEnv === 'production',
  sameSite: 'strict' as const,
  expires,
  path: '/api/auth',
});

class AuthController {
  /**
   * POST /api/auth/signup
   */
  async signup(req: Request, res: Response, next: NextFunction) {
    try {
      const { name, email, password } = req.body;
      const result = await authService.signup(name, email, password);

      res.cookie('refreshToken', result.refreshToken, refreshCookie(result.expiresAt));

      res.status(201).json({
        success: true,
        data: {
          user: result.user,
          accessToken: result.accessToken,
        },
      });
    } catch (error) {
      next(error);
    }
  }

  /**
   * POST /api/auth/login
   */
  async login(req: Request, res: Response, next: NextFunction) {
    try {
      const { email, password } = req.body;
      const result = await authService.login(email, password);

      res.cookie('refreshToken', result.refreshToken, refreshCookie(result.expiresAt));

      res.json({
        success: true,
        data: {
          user: result.user,
          accessToken: result.accessToken,
        },
      });
    } catch (error) {
      next(error);
    }
  }

  /**
   * POST /api/auth/refresh
   */
  async refresh(req: Request, res: Response, next: NextFunction) {
    try {
      const refreshToken = req.cookies?.refreshToken;
      if (!refreshToken) {
        if (req.path === '/session') {
          res.json({ success: true, data: null });
          return;
        }
        res.status(401).json({ success: false, error: 'No refresh token' });
        return;
      }

      const result = await authService.refreshAccessToken(refreshToken);

      res.cookie('refreshToken', result.refreshToken, refreshCookie(result.expiresAt));

      res.json({
        success: true,
        data: { user: result.user, accessToken: result.accessToken },
      });
    } catch (error) {
      if (req.path === '/session' && error instanceof ApiError && error.statusCode === 401) {
        res.json({ success: true, data: null });
        return;
      }
      next(error);
    }
  }

  /**
   * POST /api/auth/logout
   */
  async logout(req: AuthRequest, res: Response, next: NextFunction) {
    try {
      const refreshToken = req.cookies?.refreshToken;
      if (req.account && refreshToken) {
        await authService.logout(req.account!._id, refreshToken);
      }

      res.clearCookie('refreshToken', { path: '/api/auth' });

      res.json({ success: true, message: 'Logged out successfully' });
    } catch (error) {
      next(error);
    }
  }

  /**
   * POST /api/auth/forgot-password
   */
  async forgotPassword(req: Request, res: Response, next: NextFunction) {
    try {
      const { email } = req.body;
      const result = await authService.forgotPassword(email);

      res.json({ success: true, message: result.message });
    } catch (error) {
      next(error);
    }
  }

  /**
   * POST /api/auth/reset-password/:token
   */
  async resetPassword(req: Request, res: Response, next: NextFunction) {
    try {
      const token = Array.isArray(req.params.token) ? req.params.token[0] : req.params.token;
      const { password } = req.body;

      if (!token || !/^[a-f0-9]{64}$/.test(token)) {
        throw new ApiError(400, 'Invalid reset link');
      }

      const result = await authService.resetPassword(token, password);

      res.json({ success: true, message: result.message });
    } catch (error) {
      next(error);
    }
  }

  /**
   * GET /api/auth/me
   */
  async getMe(req: AuthRequest, res: Response, next: NextFunction) {
    try {
      const user = await authService.getProfile(req.account!._id);

      res.json({ success: true, data: user });
    } catch (error) {
      next(error);
    }
  }

  /**
   * PUT /api/auth/profile
   */
  async updateProfile(req: AuthRequest, res: Response, next: NextFunction) {
    try {
      const user = await authService.updateProfile(req.account!._id, req.body);

      res.json({ success: true, data: user });
    } catch (error) {
      next(error);
    }
  }
}

export default new AuthController();
