import { Router } from 'express';
import { z } from 'zod';
import { protect, type AuthRequest, uploadResume } from '../../middleware/index.js';
import { atsService } from './service.js';
const router: Router = Router();
router.post('/analyze', protect, uploadResume.single('resume'), async (req: AuthRequest, res) => {
  const id = req.file
    ? undefined
    : z
        .string()
        .regex(/^[a-f0-9]{24}$/i, 'Select a resume or upload a PDF.')
        .parse(req.body?.resumeId);
  res
    .status(201)
    .json({ success: true, data: await atsService.analyzeResume(req.account!._id, req.file, id) });
});
router.get('/', protect, async (req: AuthRequest, res) => {
  res.json({ success: true, data: await atsService.history(req.account!._id) });
});
export default router;
