import jwt from 'jsonwebtoken';
import crypto from 'crypto';
import { config } from '../../config/index.js';
import User, { IUserDocument } from './model.js';
import { ApiError } from '../../middleware/errorHandler.js';

class AuthService {
  /**
   * Generate JWT access token (short-lived)
   */
  generateAccessToken(user: IUserDocument): string {
    const secret = config.jwtAccessSecret as unknown as jwt.Secret;
    const options: jwt.SignOptions = {
      expiresIn: config.jwtAccessExpiry as jwt.SignOptions['expiresIn'],
    };

    return jwt.sign({ userId: user._id, version: user.tokenVersion }, secret, options);
  }

  /**
   * Generate JWT refresh token (long-lived)
   */
  generateRefreshToken(user: IUserDocument): string {
    const secret = config.jwtRefreshSecret as unknown as jwt.Secret;
    const options: jwt.SignOptions = {
      expiresIn: config.jwtRefreshExpiry as jwt.SignOptions['expiresIn'],
    };

    return jwt.sign(
      { userId: user._id, jti: crypto.randomUUID(), version: user.tokenVersion },
      secret,
      options,
    );
  }

  /**
   * Register new user
   */
  async signup(name: string, email: string, password: string) {
    const normalizedEmail = email.trim().toLowerCase();
    const existingUser = await User.findOne({ email: normalizedEmail });
    if (existingUser) {
      throw new ApiError(409, 'Email already registered');
    }

    const user = await User.create({ name, email: normalizedEmail, password });

    return this.issue(user);
  }

  /**
   * Login with email/password
   */
  async login(email: string, password: string) {
    const normalizedEmail = email.trim().toLowerCase();
    const user = await User.findOne({ email: normalizedEmail }).select('+password');
    if (!user || !user.password) {
      throw new ApiError(401, 'Invalid email or password');
    }

    const isMatch = await user.comparePassword(password);
    if (!isMatch) {
      throw new ApiError(401, 'Invalid email or password');
    }

    return this.issue(user);
  }

  /**
   * Refresh access token using refresh token (with rotation)
   */
  async refreshAccessToken(oldRefreshToken: string) {
    let decoded;
    try {
      decoded = jwt.verify(oldRefreshToken, config.jwtRefreshSecret, { algorithms: ['HS256'] });
    } catch {
      throw new ApiError(401, 'Session expired');
    }
    if (typeof decoded === 'string') throw new ApiError(401, 'Invalid session');
    const user = await User.findById(decoded.userId);
    if (!user || decoded.version !== user.tokenVersion) throw new ApiError(401, 'Session expired');
    const index = user.refreshTokens.findIndex((t) => t.token === this.digest(oldRefreshToken));
    if (index < 0) throw new ApiError(401, 'Session expired');
    user.refreshTokens.splice(index, 1);
    return this.issue(user);
  }
  private digest(token: string) {
    return crypto.createHash('sha256').update(token).digest('hex');
  }
  private async issue(user: IUserDocument) {
    const refreshToken = this.generateRefreshToken(user);
    const expiresAt = new Date((jwt.decode(refreshToken) as jwt.JwtPayload).exp! * 1000);
    user.refreshTokens = user.refreshTokens.slice(-9);
    user.refreshTokens.push({ token: this.digest(refreshToken), expiresAt });
    await user.save();
    return {
      user: this.sanitizeUser(user),
      accessToken: this.generateAccessToken(user),
      refreshToken,
      expiresAt,
    };
  }
  async logout(userId: string, refreshToken: string) {
    await User.findByIdAndUpdate(userId, {
      $pull: { refreshTokens: { token: this.digest(refreshToken) } },
      $inc: { __v: 1 },
    });
  }

  /**
   * Generate password reset token
   */
  async forgotPassword(email: string) {
    if (!config.emailApiKey || !config.emailFrom)
      throw new ApiError(503, 'Password reset email is unavailable.');
    const user = await User.findOne({ email });
    if (!user) {
      // Don't reveal if email exists
      return { message: 'If eligible, the account will receive a reset link' };
    }

    const resetToken = crypto.randomBytes(32).toString('hex');
    user.resetPasswordToken = crypto.createHash('sha256').update(resetToken).digest('hex');
    user.resetPasswordExpiry = new Date(Date.now() + 30 * 60 * 1000); // 30 minutes
    await user.save();

    const resetUrl = config.clientUrl + '/reset-password/' + resetToken;
    const response = await fetch('https://api.resend.com/emails', {
      method: 'POST',
      signal: AbortSignal.timeout(12000),
      headers: {
        Authorization: 'Bearer ' + config.emailApiKey,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        from: config.emailFrom,
        to: [email],
        subject: 'Reset your CareerAI password',
        text: 'Open this link within 30 minutes to reset your password. ' + resetUrl,
      }),
    }).catch(() => null);
    if (!response?.ok)
      console.warn('Password recovery delivery failed. Check the email provider configuration.');
    return { message: 'If eligible, the account will receive a reset link' };
  }

  /**
   * Reset password using token
   */
  async resetPassword(token: string, newPassword: string) {
    const hashedToken = crypto.createHash('sha256').update(token).digest('hex');

    const user = await User.findOne({
      resetPasswordToken: hashedToken,
      resetPasswordExpiry: { $gt: new Date() },
    });

    if (!user) {
      throw new ApiError(400, 'Invalid or expired reset token');
    }

    user.tokenVersion += 1;
    user.password = newPassword;
    user.resetPasswordToken = undefined;
    user.resetPasswordExpiry = undefined;
    user.refreshTokens = []; // Invalidate all sessions
    await user.save();

    return { message: 'Password reset successful' };
  }

  /**
   * Handle Google OAuth login/signup
   */
  async handleGoogleAuth(profile: {
    id: string;
    displayName: string;
    email: string;
    photo?: string;
  }) {
    let user = await User.findOne({
      $or: [{ googleId: profile.id }, { email: profile.email }],
    });

    if (user) {
      if (user.googleId !== profile.id)
        throw new ApiError(409, 'Use your existing sign-in method.');
    } else {
      // Create new user
      user = await User.create({
        name: profile.displayName,
        email: profile.email,
        googleId: profile.id,
        avatar: profile.photo || '',
        isVerified: true,
      });
    }

    return this.issue(user);
  }

  /**
   * Get user profile
   */
  async getProfile(userId: string) {
    const user = await User.findById(userId);
    if (!user) {
      throw new ApiError(404, 'User not found');
    }
    return this.sanitizeUser(user);
  }

  /**
   * Update user profile
   */
  async updateProfile(userId: string, updates: { name?: string; avatar?: string }) {
    const user = await User.findByIdAndUpdate(userId, updates, {
      returnDocument: 'after',
      runValidators: true,
    });
    if (!user) {
      throw new ApiError(404, 'User not found');
    }
    return this.sanitizeUser(user);
  }

  /**
   * Remove sensitive fields from user object
   */
  private sanitizeUser(user: IUserDocument) {
    return {
      _id: user._id.toString(),
      name: user.name,
      email: user.email,
      avatar: user.avatar,
      role: user.role,
      isVerified: user.isVerified,
      createdAt: user.createdAt.toISOString(),
      updatedAt: user.updatedAt.toISOString(),
    };
  }
}

export default new AuthService();
