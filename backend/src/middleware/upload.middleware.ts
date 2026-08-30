import multer from 'multer';
import { AppError } from '../utils/AppError';

const ALLOWED_MIME = new Set(['image/jpeg', 'image/png', 'image/webp', 'image/heic', 'image/heif']);

/**
 * Memory storage — files are streamed straight to Cloudinary, never written to the server's disk.
 * Type and size are validated here (before the request body is even fully buffered) rather than
 * trusting the client's declared extension.
 */
export const imageUpload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 8 * 1024 * 1024, files: 5 },
  fileFilter(_req, file, cb) {
    if (!ALLOWED_MIME.has(file.mimetype)) {
      cb(new AppError('Only JPEG, PNG, WEBP or HEIC images are allowed', 415));
      return;
    }
    cb(null, true);
  },
});
