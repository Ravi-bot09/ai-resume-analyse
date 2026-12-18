import { generate, line, list } from '../../utils/ai.js';
import { z } from 'zod';
import { ApiError } from '../../middleware/errorHandler.js';
import Roadmap from './model.js';

class LearningService {
  async generateRoadmap(
    userId: string,
    targetRole: string,
    currentSkills: string[],
    durationWeeks: number,
  ) {
    const resource = z.object({
      title: line,
      url: z.url({ protocol: /^https$/ }),
      type: z.enum(['video', 'article', 'practice']),
    });
    const topic = z.object({
      name: line,
      description: line,
      estimatedHours: z.number().positive().max(24),
      day: z.number().int().min(1).max(7),
      resources: z.array(resource).max(3),
    });
    const plan = await generate(
      'Plan one milestone per week with concise study tasks and credible HTTPS resources. Avoid guessing URLs.',
      { targetRole, currentSkills, durationWeeks },
      z.object({
        goal: line,
        targetSkills: list,
        roadmap: z
          .array(z.object({ theme: line, topics: z.array(topic).min(1).max(7) }))
          .length(durationWeeks),
      }),
    );
    const roadmap = plan.roadmap.map((week, index) => ({ ...week, week: index + 1 }));
    return Roadmap.create({
      ...plan,
      userId,
      targetRole,
      currentSkills,
      duration: durationWeeks,
      roadmap,
      progress: { totalTopics: roadmap.flatMap((w) => w.topics).length },
    });
  }

  async toggleTopic(userId: string, roadmapId: string, weekIndex: number, topicIndex: number) {
    const roadmap = await Roadmap.findOne({ _id: roadmapId, userId });
    if (!roadmap) throw new ApiError(404, 'Roadmap not found');

    const topic = roadmap.roadmap[weekIndex]?.topics[topicIndex];
    if (!topic) throw new ApiError(400, 'Topic not found');

    const isCompleting = !topic.isCompleted;
    topic.isCompleted = isCompleting;
    topic.completedAt = isCompleting ? new Date() : undefined;

    const completed = roadmap.roadmap.flatMap((w) => w.topics).filter((t) => t.isCompleted);
    roadmap.progress.completedTopics = completed.length;
    roadmap.progress.currentWeek =
      roadmap.roadmap.find((w) => w.topics.some((t) => !t.isCompleted))?.week ?? roadmap.duration;
    const days = new Set(
      completed.map((t) => Math.floor((t.completedAt?.getTime() ?? 0) / 86400000)),
    );
    let today = Math.floor(Date.now() / 86400000);
    roadmap.progress.streak = 0;
    while (days.has(today--)) roadmap.progress.streak++;
    roadmap.progress.lastActivityDate = new Date();
    await roadmap.save();
    return roadmap;
  }

  async getRoadmaps(userId: string) {
    return Roadmap.find({ userId }).select('-roadmap').sort({ createdAt: -1 }).lean();
  }

  async getRoadmapById(userId: string, roadmapId: string) {
    const roadmap = await Roadmap.findOne({ _id: roadmapId, userId }).lean();
    if (!roadmap) throw new ApiError(404, 'Roadmap not found');
    return roadmap;
  }

  async deleteRoadmap(userId: string, roadmapId: string) {
    const roadmap = await Roadmap.findOneAndDelete({ _id: roadmapId, userId });
    if (!roadmap) throw new ApiError(404, 'Roadmap not found');
    return { message: 'Roadmap deleted' };
  }
}

export const learningService = new LearningService();
