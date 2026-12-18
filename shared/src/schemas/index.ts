import { z } from 'zod';

// ============================================
// Auth Schemas
// ============================================
export const loginSchema = z.object({
  email: z.string().trim().max(254).email('Invalid email address'),
  password: z.string().min(6, 'Password must be at least 6 characters'),
});

export const signupSchema = z
  .object({
    name: z.string().trim().min(2, 'Name must be at least 2 characters').max(50, 'Name too long'),
    email: z.string().trim().max(254).email('Invalid email address'),
    password: z
      .string()
      .min(6, 'Password must be at least 6 characters')
      .regex(/[A-Z]/, 'Password must contain at least one uppercase letter')
      .regex(/[0-9]/, 'Password must contain at least one number')
      .refine((p) => new TextEncoder().encode(p).length <= 72, 'Use at most 72 password bytes'),
    confirmPassword: z.string(),
  })
  .refine((data) => data.password === data.confirmPassword, {
    message: 'Passwords do not match',
    path: ['confirmPassword'],
  });

export const forgotPasswordSchema = z.object({
  email: z.string().trim().max(254).email('Invalid email address'),
});

export const resetPasswordSchema = z
  .object({
    password: z
      .string()
      .min(6, 'Password must be at least 6 characters')
      .regex(/[A-Z]/, 'Must contain uppercase letter')
      .regex(/[0-9]/, 'Must contain a number')
      .refine((p) => new TextEncoder().encode(p).length <= 72, 'Use at most 72 password bytes'),
    confirmPassword: z.string(),
  })
  .refine((data) => data.password === data.confirmPassword, {
    message: 'Passwords do not match',
    path: ['confirmPassword'],
  });

export const updateProfileSchema = z
  .object({
    name: z.string().trim().min(2).max(50).optional(),
    avatar: z.union([z.literal(''), z.url({ protocol: /^https$/ }).max(2048)]).optional(),
  })
  .strict();

// ============================================
// Resume Schemas
// ============================================
export const createResumeSchema = z.object({
  title: z.string().trim().min(1, 'Title is required').max(100),
  tags: z.array(z.string()).optional(),
});

// ============================================
// JD Matching Schemas
// ============================================
export const jdMatchSchema = z.object({
  resumeId: z.string().regex(/^[a-f0-9]{24}$/i, 'Choose a resume'),
  jobDescription: z
    .string()
    .trim()
    .max(10000)
    .min(50, 'Job description must be at least 50 characters'),
  companyName: z.string().trim().max(120).optional(),
  roleName: z.string().trim().max(120).optional(),
});

// ============================================
// Mock Interview Schemas
// ============================================
export const interviewConfigSchema = z.object({
  company: z.string().trim().max(120).min(1, 'Company name is required'),
  role: z.string().trim().max(120).min(1, 'Role is required'),
  experienceLevel: z.enum(['Fresher', 'Junior', 'Mid', 'Senior', 'Lead']),
  interviewType: z.enum(['Technical', 'Behavioral', 'System Design', 'HR', 'Mixed']),
  numberOfQuestions: z.number().int().min(3).max(15).default(5),
});

export const interviewAnswerSchema = z.object({
  questionIndex: z.number().int().min(0).max(14),
  answer: z.string().trim().max(6000).min(1, 'Answer cannot be empty'),
});

// ============================================
// Learning Roadmap Schemas
// ============================================
export const generateRoadmapSchema = z.object({
  targetRole: z.string().trim().max(120).min(1, 'Target role is required'),
  currentSkills: z
    .array(z.string().trim().min(1).max(80))
    .max(40)
    .min(1, 'List at least one current skill'),
  durationWeeks: z.number().int().min(1).max(24).default(4),
});

// ============================================
// RAG Schemas
// ============================================
export const ragQuerySchema = z.object({
  question: z.string().trim().max(3000).min(5, 'Question must be at least 5 characters'),
});

// Type exports from schemas
export type LoginInput = z.infer<typeof loginSchema>;
export type SignupInput = z.infer<typeof signupSchema>;
export type ForgotPasswordInput = z.infer<typeof forgotPasswordSchema>;
export type ResetPasswordInput = z.infer<typeof resetPasswordSchema>;
export type UpdateProfileInput = z.infer<typeof updateProfileSchema>;
export type JDMatchInput = z.infer<typeof jdMatchSchema>;
export type InterviewConfigInput = z.infer<typeof interviewConfigSchema>;
export type InterviewAnswerInput = z.infer<typeof interviewAnswerSchema>;
export type GenerateRoadmapInput = z.infer<typeof generateRoadmapSchema>;
export type RAGQueryInput = z.infer<typeof ragQuerySchema>;
