import type { RequestHandler } from 'express';
import { FundingRequest } from '../models/index.js';
import { fundingInput, fundingReviewInput, id, pagination } from '../validators/index.js';
import { isReviewer } from '../middleware/auth.js';
import { requestFunding, reviewFunding } from '../services/funding.service.js';
export const create: RequestHandler = async (req, res) => { res.status(201).json({ data: await requestFunding(req.user, fundingInput.parse(req.body)) }); };
export const list: RequestHandler = async (req, res) => {
  const { page, limit } = pagination.parse(req.query);
  res.json({ data: await FundingRequest.find(isReviewer(req.user) ? {} : { requester: req.user.id }).sort({ createdAt: -1 }).skip((page - 1) * limit).limit(limit), page, limit });
};
export const review: RequestHandler = async (req, res) => { res.json({ data: await reviewFunding(req.user, id.parse(req.params.id), fundingReviewInput.parse(req.body)) }); };
