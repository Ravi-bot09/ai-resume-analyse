import { readFileText } from '../../middleware/upload.js';
import { generate, line, list } from '../../utils/ai.js';
import { z } from 'zod';
import { ApiError } from '../../middleware/errorHandler.js';
import Resume from './model.js';

class ResumeService {
  async uploadResume(userId: string, file: Express.Multer.File) {
    const extractedText = await readFileText(file, true);
    const title =
      file.originalname
        .replace(/\.pdf$/i, '')
        .replace(/[-_]/g, ' ')
        .trim()
        .slice(0, 200) || 'Resume';
    const latest = await Resume.findOne({ userId }).sort({ version: -1 }).select('version');
    return Resume.create({
      userId,
      title,
      extractedText,
      originalFileName: file.originalname,
      fileBuffer: file.buffer,
      fileMimeType: file.mimetype,
      version: (latest?.version ?? 0) + 1,
    });
  }
  async parse(userId: string, id: string) {
    const resume = await this.getResumeById(userId, id);
    const field = z.string().max(1000);
    const parsedData = await generate(
      'Extract only explicit resume facts verbatim. Use empty strings and arrays for absent details.',
      { resume: resume.extractedText },
      z.object({
        name: field,
        email: field,
        phone: field,
        summary: field,
        skills: list,
        certifications: list,
        experience: z.array(
          z.object({ company: field, role: field, duration: field, description: field }),
        ),
        education: z.array(z.object({ institution: field, degree: field, year: field })),
        projects: z.array(z.object({ name: line, description: field, technologies: list })),
      }),
    );
    return Resume.findOneAndUpdate(
      { _id: id, userId },
      { parsedData },
      { returnDocument: 'after' },
    ).select('-fileBuffer -extractedText');
  }
  /**
   * List all resumes for a user (excludes heavy fields like fileBuffer and extractedText).
   */
  async getResumes(userId: string) {
    const resumes = await Resume.find({ userId })
      .select('-fileBuffer -extractedText')
      .sort({ createdAt: -1 })
      .lean();

    return resumes;
  }

  /**
   * Get a single resume by ID (includes all fields except fileBuffer).
   */
  async getResumeById(userId: string, resumeId: string) {
    const resume = await Resume.findOne({ _id: resumeId, userId }).select('-fileBuffer').lean();

    if (!resume) {
      throw new ApiError(404, 'Resume not found');
    }

    return resume;
  }

  /**
   * Delete a resume.
   */
  async deleteResume(userId: string, resumeId: string) {
    const resume = await Resume.findOneAndDelete({ _id: resumeId, userId });

    if (!resume) {
      throw new ApiError(404, 'Resume not found');
    }

    return { message: 'Resume deleted successfully' };
  }
}
export const resumeService = new ResumeService();
