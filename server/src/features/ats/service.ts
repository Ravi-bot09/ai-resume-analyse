import { ApiError } from '../../middleware/errorHandler.js';
import mongoose from 'mongoose';
import { z } from 'zod';
import { generate, score, line, list } from '../../utils/ai.js';
import { resumeService } from '../resume/service.js';
import { readFileText } from '../../middleware/upload.js';

const report = z.object({
  overallScore: score,
  breakdown: z
    .array(z.object({ label: line, score }))
    .min(3)
    .max(6),
  strengths: list,
  weaknesses: list,
  improvements: list.min(1),
});
const Analysis = mongoose.model(
  'Analysis',
  new mongoose.Schema(
    {
      userId: { type: mongoose.Schema.Types.ObjectId, index: true, required: true },
      title: String,
      report: mongoose.Schema.Types.Mixed,
    },
    { timestamps: true },
  ),
);
export const atsService = {
  async analyzeResume(userId: string, file?: Express.Multer.File, id?: string) {
    const resume = file
      ? { title: file.originalname, extractedText: await readFileText(file, true) }
      : await resumeService.getResumeById(userId, id!);
    if (!resume.extractedText?.trim()) throw new ApiError(422, 'Upload a searchable PDF.');
    const result = await generate(
      'Estimate resume quality. Evaluate structure, skills, language and evidence of impact. Give specific suggestions without adding facts.',
      { resume: resume.extractedText },
      report,
    );
    return Analysis.create({ userId, title: resume.title, report: result });
  },
  history: (userId: string) => Analysis.find({ userId }).sort({ createdAt: -1 }).lean(),
};
