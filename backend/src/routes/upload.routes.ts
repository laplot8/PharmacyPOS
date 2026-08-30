import { Router } from 'express';
import { requireAuth } from '../middleware/auth.middleware';
import { imageUpload } from '../middleware/upload.middleware';
import { uploadImages } from '../controllers/upload.controller';

const router = Router();
router.use(requireAuth());

router.post('/images', imageUpload.array('files', 5), uploadImages);

export default router;
