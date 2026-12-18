import { z } from 'zod';
import { interviewConfigSchema, interviewAnswerSchema, jdMatchSchema } from './schemas/index.js';

export const trialLimits = { resume: 3, match: 3, interview: 1 } as const;
export type TrialTool = keyof typeof trialLimits;
export type TrialRemaining = Record<TrialTool, number>;
export const trialQuestions = [
  'What project best shows your readiness for this role?',
  'Describe a difficult decision you made. What alternatives did you consider?',
  'Tell me about a change you made after receiving feedback. What was the outcome?',
] as const;

export const trialInterviewSchema = interviewConfigSchema.pick({ role: true }).extend({
  answers: z.array(interviewAnswerSchema.shape.answer).length(trialQuestions.length),
});
export const trialMatchSchema = jdMatchSchema.pick({ jobDescription: true });
export interface TrialReport {
  summary: string;
  sections: { title: string; items: string[] }[];
  coaching?: string[];
}
export interface TrialStatus {
  remaining: TrialRemaining | null;
}
export interface TrialResult extends TrialStatus {
  report: TrialReport;
}
