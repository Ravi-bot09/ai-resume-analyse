import mongoose from 'mongoose';
import { trialLimits } from 'shared';

export const trialLifetime = 365 * 24 * 60 * 60 * 1000;
export const Trial = mongoose.model(
  'Trial',
  new mongoose.Schema(
    {
      _id: { type: String, required: true },
      expiresAt: { type: Date, required: true, expires: 0 },
      resume: { type: Number, default: trialLimits.resume },
      match: { type: Number, default: trialLimits.match },
      interview: { type: Number, default: trialLimits.interview },
    },
    { versionKey: false },
  ),
);
