import type { RequestHandler } from 'express';
import { Assessment } from '../models/index.js';
import { agentNames } from '../agents/definitions.js';
import { assess } from '../agents/groq.js';
import { id } from '../validators/index.js';
import { isReviewer } from '../middleware/auth.js';
import { ApiError, requireValue } from '../utils/errors.js';
export const catalog: RequestHandler = (_req, res) => { res.json({ data: agentNames, advisoryOnly: true }); };
export const run: RequestHandler = async (req, res) => { res.status(201).json({ data: await assess(req.user, req.body) }); };
export const detail: RequestHandler = async (req, res) => {
  const assessment = requireValue(await Assessment.findById(id.parse(req.params.id)));
  if (assessment.actor.toString() !== req.user.id && !isReviewer(req.user)) throw new ApiError(403, 'Access denied');
  res.json({ data: assessment });
};
