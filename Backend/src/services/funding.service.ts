import mongoose from 'mongoose';
import type { z } from 'zod';
import { Animal, CareUpdate, FundingRequest, Notification, Placement, Report } from '../models/index.js';
import { env } from '../config/env.js';
import type { Principal } from '../middleware/auth.js';
import type { fundingInput, fundingReviewInput } from '../validators/index.js';
import { ApiError, requireValue } from '../utils/errors.js';
import { ownedMedia } from './media.service.js';
import { deliverNotifications } from './notification.service.js';

export function validateFundingPolicy(input: { status: string; startsAt: Date; endsAt: Date; latestCareAt?: Date; incurredAt: Date; amountINR: number; committedINR: number }, now = new Date()) {
  if (input.status !== 'verified' || input.endsAt <= now) throw new ApiError(409, 'An active verified placement is required', 'FUNDING_INELIGIBLE');
  if (now.getTime() - input.startsAt.getTime() < env.MIN_SHELTER_HOURS * 3600000) throw new ApiError(409, 'Minimum shelter duration has not been reached', 'FUNDING_INELIGIBLE');
  if (!input.latestCareAt || now.getTime() - input.latestCareAt.getTime() > env.MAX_CARE_UPDATE_AGE_HOURS * 3600000) throw new ApiError(409, 'A recent independently verified care update is required', 'FUNDING_INELIGIBLE');
  if (input.incurredAt > now || input.incurredAt < input.startsAt) throw new ApiError(400, 'Expense date must fall within the placement');
  if (!Number.isInteger(input.amountINR) || input.amountINR <= 0 || input.amountINR > env.FUNDING_REQUEST_CAP_INR) throw new ApiError(400, 'Amount exceeds the per-request policy cap');
  if (input.committedINR + input.amountINR > env.FUNDING_WINDOW_CAP_INR) throw new ApiError(409, 'Animal funding-window cap exceeded', 'FUNDING_INELIGIBLE');
}
async function checkEligibility(placementId: mongoose.Types.ObjectId, incurredAt: Date, amountINR: number, session: mongoose.ClientSession, excludeId?: mongoose.Types.ObjectId) {
  const placement = requireValue(await Placement.findById(placementId).session(session));
  // Serialize funding policy checks for the animal against concurrent requests/reviews.
  await Animal.updateOne({ _id: placement.animal }, { $inc: { __v: 1 } }, { session });
  const care = await CareUpdate.findOne({ placement: placement._id, status: 'verified' }).sort({ createdAt: -1 }).session(session);
  const existing = await FundingRequest.find({ animal: placement.animal, _id: { $ne: excludeId }, status: { $in: ['pending_review', 'approved'] }, createdAt: { $gte: new Date(Date.now() - env.FUNDING_WINDOW_DAYS * 86400000) } }).session(session);
  const committedINR = existing.reduce((sum, r) => sum + (r.status === 'approved' ? r.approvedAmountINR ?? r.amountINR : r.amountINR), 0);
  validateFundingPolicy({ status: placement.status, startsAt: placement.startsAt, endsAt: placement.endsAt, latestCareAt: care?.createdAt, incurredAt, amountINR, committedINR });
  return placement;
}
export async function requestFunding(actor: Principal, input: z.infer<typeof fundingInput>) {
  return mongoose.connection.transaction(async session => {
    const placement = requireValue(await Placement.findOne({ _id: input.placementId, caregiver: actor.id }).session(session));
    await checkEligibility(placement._id, input.incurredAt, input.amountINR, session);
    const [receipt] = await ownedMedia([input.receiptId], actor.id, 'receipt', session);
    const [request] = await FundingRequest.create([{ requester: actor.id, animal: placement.animal, placement: placement._id, category: input.category, amountINR: input.amountINR, description: input.description, incurredAt: input.incurredAt, receipt: receipt._id, receiptDigest: receipt.digest, expenseKey: input.expenseKey }], { session });
    return request;
  });
}
export async function reviewFunding(actor: Principal, requestId: string, input: z.infer<typeof fundingReviewInput>) {
  const result = await mongoose.connection.transaction(async session => {
    const request = requireValue(await FundingRequest.findOne({ _id: requestId, status: 'pending_review' }).session(session), 'Pending funding request not found');
    const placement = requireValue(await Placement.findById(request.placement).session(session));
    const report = requireValue(await Report.findById(placement.report).session(session));
    if ([request.requester.toString(), placement.caregiver.toString(), report.reporter.toString()].includes(actor.id)) throw new ApiError(403, 'Independent financial reviewer required');
    if (request.reviews.some(r => r.reviewer.toString() === actor.id)) throw new ApiError(409, 'Reviewer already voted');
    const amount = input.amountINR ?? request.amountINR;
    if (input.decision === 'approve') {
      if (amount > request.amountINR) throw new ApiError(400, 'Approval exceeds requested amount');
      if (request.reviews.some(r => r.decision === 'approve' && r.amountINR !== amount)) throw new ApiError(409, 'Approvers must agree on the same amount');
      await checkEligibility(placement._id, request.incurredAt, amount, session, request._id);
    }
    request.reviews.push({ reviewer: new mongoose.Types.ObjectId(actor.id), decision: input.decision, amountINR: input.decision === 'approve' ? amount : 0, note: input.note, at: new Date() });
    if (input.decision === 'reject') request.status = 'rejected';
    else if (request.reviews.filter(r => r.decision === 'approve').length >= env.REQUIRED_FUNDING_REVIEWERS) {
      request.status = 'approved'; request.approvedAmountINR = amount;
    }
    await request.save({ session });
    const [notification] = await Notification.create([{ user: request.requester, type: 'funding_reviewed', entityId: request.id, message: `Funding request: ${request.status}` }], { session });
    return { request, notification };
  });
  deliverNotifications([result.notification]);
  // Approval is not a transfer. A future payment/blockchain adapter must execute settlement.
  return result.request;
}
