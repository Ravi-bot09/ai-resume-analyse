import { generate, score, line, list } from '../../utils/ai.js';
import { z } from 'zod';
import { ApiError } from '../../middleware/errorHandler.js';
import JDMatch from './model.js';
import Resume from '../resume/model.js';

class JDMatcherService {
  async matchResumeToJD(
    userId: string,
    resumeId: string,
    jobDescription: string,
    companyName: string = '',
    roleName: string = '',
  ) {
    const resume = await Resume.findOne({ _id: resumeId, userId }).select('extractedText').lean();
    if (!resume) throw new ApiError(404, 'Resume not found.');
    if (!resume.extractedText?.trim()) throw new ApiError(422, 'Upload a searchable PDF.');
    const keywords = z.array(z.object({ keyword: line, found: z.boolean(), context: line }));
    const matchResult = await generate(
      'Compare resume evidence to the job description. Identify gaps, interview difficulty, recommendations and factual cover letter points.',
      { resume: resume.extractedText, jobDescription, companyName, roleName },
      z.object({
        overallMatch: score,
        skillMatch: z.object({ matched: list, missing: list, percentage: score }),
        experienceMatch: z.object({ score, feedback: line }),
        keywordAnalysis: z.object({
          critical: keywords,
          important: keywords,
          niceToHave: keywords,
        }),
        interviewDifficulty: z.object({
          level: z.enum(['Easy', 'Medium', 'Hard', 'Expert']),
          score,
          reasoning: line,
        }),
        tailoredSuggestions: list,
        coverLetterPoints: list,
      }),
    );
    return JDMatch.create({ userId, resumeId, jobDescription, companyName, roleName, matchResult });
  }

  async getMatches(userId: string) {
    return JDMatch.find({ userId })
      .sort({ createdAt: -1 })
      .populate('resumeId', 'title version')
      .lean();
  }

  async getMatchById(userId: string, matchId: string) {
    const match = await JDMatch.findOne({ _id: matchId, userId })
      .populate('resumeId', 'title version')
      .lean();
    if (!match) throw new ApiError(404, 'Match not found');
    return match;
  }

  async deleteMatch(userId: string, matchId: string) {
    const match = await JDMatch.findOneAndDelete({ _id: matchId, userId });
    if (!match) throw new ApiError(404, 'Match not found');
    return { message: 'Match deleted successfully' };
  }
}

export const jdMatcherService = new JDMatcherService();
