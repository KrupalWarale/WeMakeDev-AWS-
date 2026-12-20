import type { RequestHandler } from 'express';
import { Notification } from '../models/index.js';
import { id, pagination } from '../validators/index.js';
import { requireValue } from '../utils/errors.js';
export const list: RequestHandler = async (req, res) => {
  const { page, limit } = pagination.parse(req.query);
  res.json({ data: await Notification.find({ user: req.user.id }).sort({ createdAt: -1 }).skip((page - 1) * limit).limit(limit), page, limit });
};
export const read: RequestHandler = async (req, res) => {
  res.json({ data: requireValue(await Notification.findOneAndUpdate({ _id: id.parse(req.params.id), user: req.user.id }, { $set: { readAt: new Date() } }, { returnDocument: 'after' })) });
};
