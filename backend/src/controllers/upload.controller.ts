import { Request, Response } from 'express';
import { z } from 'zod';
import { asyncHandler } from '../utils/asyncHandler';
import { AppError } from '../utils/AppError';
import { uploadImageBuffer } from '../services/cloudinary.service';

export const uploadFolderSchema = z.object({
  folder: z.enum(['medicines', 'prescriptions', 'avatars']).default('prescriptions'),
});

/** Accepts one or more images (multipart field `files`) and returns their hosted URLs. */
export const uploadImages = asyncHandler(async (req: Request, res: Response) => {
  const files = req.files as Express.Multer.File[] | undefined;
  if (!files || files.length === 0) throw new AppError('No files were uploaded', 400);

  const { folder } = uploadFolderSchema.parse({ folder: req.body.folder });

  const results = await Promise.all(files.map((f) => uploadImageBuffer(f.buffer, folder)));
  res.status(201).json({ success: true, data: results.map((r) => r.url) });
});
