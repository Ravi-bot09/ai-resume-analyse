import { z } from 'zod';
const toggleSchema = z.object({
  weekIndex: z.number().int().min(0),
  topicIndex: z.number().int().min(0),
});
import { validate } from '../../middleware/validate.js';
import { generateRoadmapSchema } from 'shared';
import { Router, Response, NextFunction } from 'express';
import { protect, type AuthRequest } from '../../middleware/auth.js';
import { learningService } from './service.js';

const router: Router = Router();

router.post(
  '/generate',
  protect,
  validate(generateRoadmapSchema),
  async (req: AuthRequest, res: Response, next: NextFunction): Promise<void> => {
    try {
      const { targetRole, currentSkills, durationWeeks } = req.body;
      const roadmap = await learningService.generateRoadmap(
        req.account!._id,
        targetRole,
        currentSkills,
        durationWeeks,
      );
      res.status(201).json({ success: true, data: roadmap });
    } catch (error) {
      next(error);
    }
  },
);

router.patch(
  '/:id/toggle',
  protect,
  validate(toggleSchema),
  async (req: AuthRequest, res: Response, next: NextFunction): Promise<void> => {
    try {
      const { weekIndex, topicIndex } = req.body;
      const roadmap = await learningService.toggleTopic(
        req.account!._id,
        req.params.id as string,
        weekIndex,
        topicIndex,
      );
      res.json({ success: true, data: roadmap });
    } catch (error) {
      next(error);
    }
  },
);

router.get(
  '/',
  protect,
  async (req: AuthRequest, res: Response, next: NextFunction): Promise<void> => {
    try {
      const roadmaps = await learningService.getRoadmaps(req.account!._id);
      res.json({ success: true, data: roadmaps });
    } catch (error) {
      next(error);
    }
  },
);

router.get(
  '/:id',
  protect,
  async (req: AuthRequest, res: Response, next: NextFunction): Promise<void> => {
    try {
      const roadmap = await learningService.getRoadmapById(
        req.account!._id,
        req.params.id as string,
      );
      res.json({ success: true, data: roadmap });
    } catch (error) {
      next(error);
    }
  },
);

router.delete(
  '/:id',
  protect,
  async (req: AuthRequest, res: Response, next: NextFunction): Promise<void> => {
    try {
      const result = await learningService.deleteRoadmap(req.account!._id, req.params.id as string);
      res.json({ success: true, data: result });
    } catch (error) {
      next(error);
    }
  },
);

export default router;
