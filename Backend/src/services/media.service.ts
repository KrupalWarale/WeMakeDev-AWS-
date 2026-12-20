import { v2 as cloudinary, type UploadApiResponse } from 'cloudinary';
import { createHash } from 'node:crypto';
import { fileTypeFromBuffer } from 'file-type';
import { Types, type ClientSession } from 'mongoose';
import { env } from '../config/env.js';
import { Media } from '../models/index.js';
import { ApiError, requireValue } from '../utils/errors.js';

function configure() {
  if (!env.CLOUDINARY_CLOUD_NAME || !env.CLOUDINARY_API_KEY || !env.CLOUDINARY_API_SECRET) throw new ApiError(503, 'Cloudinary is not configured', 'PROVIDER_NOT_CONFIGURED');
  cloudinary.config({ cloud_name: env.CLOUDINARY_CLOUD_NAME, api_key: env.CLOUDINARY_API_KEY, api_secret: env.CLOUDINARY_API_SECRET, secure: true });
}
type MediaPurpose = 'animal' | 'shelter' | 'care' | 'receipt';
export async function uploadMedia(owner: string, purpose: MediaPurpose, buffer: Buffer) {
  configure();
  const type = await fileTypeFromBuffer(buffer);
  if (!type || !['image/jpeg', 'image/png', 'image/webp'].includes(type.mime)) throw new ApiError(400, 'Only JPEG, PNG, and WebP images are accepted');
  const deliveryType = purpose === 'animal' ? 'upload' : 'authenticated';
  const result = await new Promise<UploadApiResponse>((resolve, reject) => {
    const stream = cloudinary.uploader.upload_stream({ folder: `${env.CLOUDINARY_FOLDER}/${purpose}`, resource_type: 'image', type: deliveryType, allowed_formats: ['jpg', 'jpeg', 'png', 'webp'], overwrite: false }, (error, response) => {
      if (error || !response) reject(new ApiError(502, 'Cloudinary upload failed', 'PROVIDER_ERROR')); else resolve(response);
    });
    stream.on('error', () => reject(new ApiError(502, 'Cloudinary upload failed', 'PROVIDER_ERROR')));
    stream.end(buffer);
  });
  try {
    return await Media.create({ owner, purpose, publicId: result.public_id, format: result.format, deliveryType, url: result.secure_url, bytes: buffer.length, digest: createHash('sha256').update(buffer).digest('hex') });
  } catch (error) {
    await cloudinary.uploader.destroy(result.public_id, { type: deliveryType }).catch(() => undefined);
    throw error;
  }
}
export async function ownedMedia(ids: string[], owner: string, purpose: MediaPurpose, session?: ClientSession) {
  const unique = [...new Set(ids)];
  const query = Media.find({ _id: { $in: unique }, owner, purpose });
  if (session) query.session(session);
  const records = await query;
  if (records.length !== unique.length) throw new ApiError(400, `Use your uploaded ${purpose} media IDs`, 'INVALID_EVIDENCE');
  return records;
}
export async function mediaUrl(id: string | Types.ObjectId) {
  const media = requireValue(await Media.findById(id).select('+url'), 'Media not found');
  if (media.deliveryType === 'upload') return media.url;
  configure();
  return cloudinary.utils.private_download_url(media.publicId, media.format, { type: 'authenticated', resource_type: 'image', expires_at: Math.floor(Date.now() / 1000) + 300 });
}
