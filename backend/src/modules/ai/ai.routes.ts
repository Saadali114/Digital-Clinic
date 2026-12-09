import { Router } from 'express';
import rateLimit from 'express-rate-limit';
import { postAiTriage, streamAiChat } from './ai.controller.js';

const router = Router();

const aiLimiter = rateLimit({
  windowMs: 15 * 60 * 1000, // 15 minutes
  max: 40,
  standardHeaders: true,
  legacyHeaders: false,
  message: {
    error: 'Too many requests',
    message: 'AI triage rate limit reached. Please wait a few minutes before trying again.',
  },
});

router.post('/triage', aiLimiter, postAiTriage);
router.post('/chat/stream', aiLimiter, streamAiChat);

export const aiRoutes = router;
