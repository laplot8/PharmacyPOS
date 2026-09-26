import { v2 as cloudinary } from 'cloudinary';
import { env } from '../config/env';
import { AppError } from '../utils/AppError';

if (env.cloudinaryEnabled) {
  cloudinary.config({
    cloud_name: env.cloudinaryCloudName,
    api_key: env.cloudinaryApiKey,
    api_secret: env.cloudinaryApiSecret,
    secure: true,
  });
}

export interface UploadResult {
  url: string;
  publicId: string;
}

/**
 * Uploads a buffer (already validated by multer's fileFilter — image mimetypes, size-capped) to
 * Cloudinary under a folder scoped by purpose, so medicine photos and prescription images don't
 * collide and can be moderated/purged independently.
 */
export function uploadImageBuffer(buffer: Buffer, folder: 'medicines' | 'prescriptions' | 'avatars'): Promise<UploadResult> {
  if (!env.cloudinaryEnabled) {
    throw new AppError('Image upload is not configured on this server (missing Cloudinary credentials)', 503);
  }

  return new Promise((resolve, reject) => {
    const stream = cloudinary.uploader.upload_stream(
      { folder: `pharmatech-pos/${folder}`, resource_type: 'image', transformation: [{ quality: 'auto', fetch_format: 'auto' }] },
      (error, result) => {
        if (error || !result) {
          reject(error ?? new Error('Upload failed'));
          return;
        }
        resolve({ url: result.secure_url, publicId: result.public_id });
      },
    );
    stream.end(buffer);
  });
}

export async function deleteImage(publicId: string): Promise<void> {
  if (!env.cloudinaryEnabled) return;
  await cloudinary.uploader.destroy(publicId);
}
