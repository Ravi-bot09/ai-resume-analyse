import { generate, score, line, list } from '../../utils/ai.js';
import { z } from 'zod';
import { ApiError } from '../../middleware/errorHandler.js';
import Interview, { type IInterviewDocument } from './model.js';

class InterviewService {
  async startInterview(userId: string, configData: IInterviewDocument['config']) {
    const { questions } = await generate(
      'Generate exactly numberOfQuestions interview questions for this role, company, format and experience level.',
      configData,
      z.object({
        questions: z
          .array(
            z.object({
              question: line,
              category: line,
              difficulty: z.enum(['Easy', 'Medium', 'Hard']),
            }),
          )
          .length(configData.numberOfQuestions),
      }),
    );
    return Interview.create({ userId, config: configData, questions });
  }

  async submitAnswer(userId: string, interviewId: string, questionIndex: number, answer: string) {
    const interview = await Interview.findOne({ _id: interviewId, userId });
    if (!interview) throw new ApiError(404, 'Interview not found.');
    if (interview.status !== 'in-progress')
      throw new ApiError(400, 'Interview is not in progress.');
    if (questionIndex < 0 || questionIndex >= interview.questions.length)
      throw new ApiError(400, 'Invalid question index.');

    const questionDoc = interview.questions[questionIndex];
    if (questionDoc.userAnswer) throw new ApiError(409, 'Already answered. Reopen the interview.');
    questionDoc.userAnswer = answer;
    questionDoc.evaluation = await generate(
      'Evaluate this answer. Provide feedback and a model answer without claiming personal experience.',
      { role: interview.config.role, question: questionDoc.question, answer },
      z.object({ score, strengths: list, improvements: list, idealAnswer: line }),
    );
    await interview.save();
    return questionDoc;
  }

  async finishInterview(userId: string, interviewId: string) {
    const interview = await Interview.findOne({ _id: interviewId, userId });
    if (!interview) throw new ApiError(404, 'Interview not found.');
    if (interview.status !== 'in-progress')
      throw new ApiError(400, 'Interview is already finished.');

    const answeredQuestions = interview.questions.filter((q) => q.userAnswer && q.evaluation);
    if (answeredQuestions.length === 0) throw new ApiError(400, 'No questions were answered.');

    const results = await generate(
      'Summarize performance on the evaluated interview questions.',
      { config: interview.config, questions: answeredQuestions },
      z.object({
        overallScores: z.object({
          communication: score,
          technical: score,
          confidence: score,
          problemSolving: score,
          overallScore: score,
        }),
        finalFeedback: z.object({
          summary: line,
          topStrengths: list,
          areasToImprove: list,
          recommendedResources: list,
          readinessLevel: z.enum(['Not Ready', 'Needs Work', 'Almost Ready', 'Ready']),
        }),
      }),
    );
    Object.assign(interview, results, {
      status: 'completed',
      duration: Math.round((Date.now() - interview.createdAt.getTime()) / 1000),
    });
    return interview.save();
  }

  async getInterviews(userId: string) {
    return Interview.find({ userId }).select('-questions').sort({ createdAt: -1 }).lean();
  }

  async getInterviewById(userId: string, interviewId: string) {
    const interview = await Interview.findOne({ _id: interviewId, userId }).lean();
    if (!interview) throw new ApiError(404, 'Interview not found');
    return interview;
  }
}

export const interviewService = new InterviewService();
