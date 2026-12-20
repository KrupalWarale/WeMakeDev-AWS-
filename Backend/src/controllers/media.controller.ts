import type { RequestHandler } from 'express';
import { z } from 'zod';
import { Media } from '../models/index.js';
import { isReviewer } from '../middleware/auth.js';
import { id } from '../validators/index.js';
import { ApiError, requireValue } from '../utils/errors.js';
import { mediaUrl, uploadMedia } from '../services/media.service.js';

export const upload: RequestHandler = async (req, res) => {
  const purpose = z.enum(['animal', 'shelter', 'care', 'receipt']).parse(req.body.purpose);
  if (!req.file) throw new ApiError(400, 'Image file is required');
  const media = await uploadMedia(req.user.id, purpose, req.file.buffer);
  res.status(201).json({ data: { id: media.id, purpose: media.purpose, bytes: media.bytes } });
};
export const download: RequestHandler = async (req, res) => {
  const media = requireValue(await Media.findById(id.parse(req.params.id)));
  if (media.deliveryType !== 'upload' && media.owner.toString() !== req.user.id && !isReviewer(req.user)) throw new ApiError(403, 'Private evidence is restricted', 'FORBIDDEN');
  res.json({ data: { url: await mediaUrl(media._id), expiresInSeconds: media.deliveryType === 'upload' ? null : 300 } });
};
