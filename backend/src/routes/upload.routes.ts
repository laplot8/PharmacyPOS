import { Router } from 'express';
import rateLimit from 'express-rate-limit';
import { env } from '../config/env';
import { requireAuth } from '../middleware/auth.middleware';
import { imageUpload } from '../middleware/upload.middleware';
import { uploadImages } from '../controllers/upload.controller';

const router = Router();
router.use(requireAuth());

// Abuse-prone: storage/bandwidth cost against our Cloudinary quota.
const uploadLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: env.uploadRateLimitMax,
  standardHeaders: true,
  legacyHeaders: false,
  message: { success: false, message: 'Too many uploads. Please try again later.' },
});

router.post('/images', uploadLimiter, imageUpload.array('files', 5), uploadImages);

export default router;
