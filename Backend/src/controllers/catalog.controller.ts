import type { RequestHandler } from 'express';
import { Animal, Media, Report, Reward } from '../models/index.js';
import { pagination } from '../validators/index.js';

export const animals: RequestHandler = async (req, res) => {
  const { page, limit } = pagination.parse(req.query);
  const animals = await Animal.find().sort({ createdAt: -1 }).skip((page - 1) * limit).limit(limit);
  const reports = await Report.find({ animal: { $in: animals.map(a => a._id) } }).sort({ createdAt: -1 });
  const photos = await Media.find({ _id: { $in: animals.map(a => a.photo) }, purpose: 'animal', deliveryType: 'upload' }).select('+url');
  const data = animals.map(animal => ({ ...animal.toObject(), report: reports.find(r => r.animal.equals(animal._id)) ?? null, photoUrl: photos.find(p => p._id.equals(animal.photo))?.url ?? '' }));
  res.json({ data, page, limit });
};
export const rewards: RequestHandler = async (req, res) => {
  res.json({ data: await Reward.find({ user: req.user.id }).sort({ createdAt: -1 }).limit(100) });
};
