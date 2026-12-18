import dotenv from 'dotenv';
import path from 'node:path';
import { randomBytes } from 'node:crypto';
import { z } from 'zod';

dotenv.config({
  path: [path.resolve(__dirname, '../../../.env'), path.resolve(__dirname, '../../.env')],
});
const e = process.env;
const nodeEnv = z.enum(['production', 'test', 'development']).parse(e.NODE_ENV || 'development');
const prod = nodeEnv === 'production';
const secret = (value?: string) =>
  z
    .string()
    .min(32)
    .parse(value || (!prod ? randomBytes(48).toString('hex') : undefined));
const clientUrl = z
  .url({ protocol: prod ? /^https$/ : /^https?$/ })
  .parse(e.CLIENT_URL || (!prod ? 'http://127.0.0.1:5182' : undefined));
if (new URL(clientUrl).origin !== clientUrl)
  throw new Error('CLIENT_URL must be an origin without a trailing slash');
const expiry = z.string().regex(/^[1-9]\d{0,4}[smhd]$/);
const port = z.coerce
  .number()
  .int()
  .min(1)
  .max(65535)
  .parse(e.PORT || 5108);
const callback = e.GOOGLE_CALLBACK_URL || (!prod ? clientUrl + '/api/auth/google/callback' : '');
const googleEnabled = Boolean(
  e.GOOGLE_CLIENT_ID &&
  e.GOOGLE_CLIENT_SECRET &&
  z.url({ protocol: prod ? /^https$/ : /^https?$/ }).safeParse(callback).success,
);
const aiPolicy =
  e.GEMINI_API_KEY?.trim() &&
  (e.GEMINI_DATA_POLICY === 'approved' || (!prod && e.GEMINI_DATA_POLICY === 'synthetic'))
    ? e.GEMINI_DATA_POLICY
    : 'off';
const config = {
  port,
  clientUrl,
  googleEnabled,
  aiPolicy,
  nodeEnv,
  trustProxy: z.coerce
    .number()
    .int()
    .min(0)
    .max(5)
    .parse(e.TRUST_PROXY_HOPS || 0),
  mongodbUri: e.MONGODB_URI || (!prod ? 'mongodb://127.0.0.1:27017/ai-career-coach' : ''),
  jwtAccessSecret: secret(e.JWT_ACCESS_SECRET),
  jwtRefreshSecret: secret(e.JWT_REFRESH_SECRET),
  jwtAccessExpiry: expiry.parse(e.JWT_ACCESS_EXPIRY || '15m'),
  jwtRefreshExpiry: expiry.parse(e.JWT_REFRESH_EXPIRY || '7d'),
  googleClientId: e.GOOGLE_CLIENT_ID || '',
  googleClientSecret: e.GOOGLE_CLIENT_SECRET || '',
  googleCallbackUrl: callback,
  geminiApiKey: e.GEMINI_API_KEY?.trim(),
  geminiModel: e.GEMINI_MODEL || 'gemini-3.1-flash-lite',
  emailApiKey: e.EMAIL_API_KEY,
  emailFrom: e.EMAIL_FROM,
} as const;
if (
  config.jwtAccessSecret === config.jwtRefreshSecret ||
  !/^mongodb(\+srv)?:\/\//.test(config.mongodbUri)
)
  throw new Error('Check MONGODB_URI and use independent JWT secrets');
export default config;
