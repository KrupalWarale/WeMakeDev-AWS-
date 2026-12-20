import { Animal, CareUpdate, FundingRequest, Media, Placement, Report, Shelter } from '../models/index.js';
import { isReviewer, type Principal } from '../middleware/auth.js';
import { ApiError, requireValue } from '../utils/errors.js';
import type { z } from 'zod';
import type { agentInput } from './definitions.js';
import { env } from '../config/env.js';
import { weatherForecast } from '../services/weather.service.js';

export async function agentContext(actor: Principal, input: z.infer<typeof agentInput>) {
  const evidenceIds: string[] = [];
  const allowedCandidateIds: string[] = [];
  let context: unknown;
  let maxAmount = 0;
  if (['animal_identity', 'shelter_matching', 'weather_risk'].includes(input.agent)) {
    if (input.entityType !== 'report') throw new ApiError(400, 'This agent requires a report');
    const report = requireValue(await Report.findById(input.entityId));
    if (report.reporter.toString() !== actor.id && !isReviewer(actor)) throw new ApiError(403, 'Report owner or reviewer required');
    const animal = requireValue(await Animal.findById(report.animal));
    const summary = { reportId: report.id, animalId: animal.id, species: animal.species, condition: report.condition, needs: report.needs, city: report.city };
    if (input.agent === 'animal_identity') {
      const reports = await Report.find({ animal: { $ne: animal._id }, location: { $near: { $geometry: { type: 'Point', coordinates: report.location.coordinates }, $maxDistance: 10000 } } }).limit(4);
      const candidates = await Animal.find({ _id: { $in: reports.map(r => r.animal) }, species: animal.species }).select('name species breedNote photo');
      allowedCandidateIds.push(...candidates.map(c => c.id));
      evidenceIds.push(report.photo.toString(), ...candidates.map(c => c.photo.toString()));
      context = { report: summary, candidates: candidates.map(c => ({ id: c.id, name: c.name, breedNote: c.breedNote, photoId: c.photo.toString() })) };
    } else if (input.agent === 'shelter_matching') {
      const candidates = await Shelter.find({ accepting: true, species: animal.species, availableFrom: { $lte: new Date() }, availableUntil: { $gt: new Date() }, $expr: { $lt: ['$occupied', '$capacity'] }, location: { $near: { $geometry: { type: 'Point', coordinates: report.location.coordinates }, $maxDistance: env.NEARBY_RADIUS_METERS } } }).limit(10);
      allowedCandidateIds.push(...candidates.map(c => c.id));
      context = { report: summary, candidates: candidates.map(c => ({ id: c.id, kind: c.kind, neighborhood: c.neighborhood, capacity: c.capacity, occupied: c.occupied, availableUntil: c.availableUntil })) };
    } else context = { report: summary, forecast: await weatherForecast(report.location.coordinates) };
  } else if (input.agent === 'care_verification') {
    if (!['placement', 'care'].includes(input.entityType)) throw new ApiError(400, 'Care verification requires a placement or care update');
    const care = input.entityType === 'care' ? requireValue(await CareUpdate.findById(input.entityId)) : null;
    const placement = requireValue(await Placement.findById(care?.placement ?? input.entityId));
    if (placement.caregiver.toString() !== actor.id && !isReviewer(actor)) throw new ApiError(403, 'Caregiver or reviewer required');
    const animal = requireValue(await Animal.findById(placement.animal));
    evidenceIds.push(animal.photo.toString(), ...(care ? care.photos.map(String) : placement.evidence.map(String)));
    if (evidenceIds.length < 2) throw new ApiError(409, 'Care evidence is required');
    context = { animalId: animal.id, selfSheltering: placement.selfSheltering, startsAt: placement.startsAt, note: care?.note, evidenceIds };
  } else {
    if (input.entityType !== 'funding') throw new ApiError(400, 'This agent requires a funding request');
    const funding = requireValue(await FundingRequest.findById(input.entityId));
    if (funding.requester.toString() !== actor.id && !isReviewer(actor)) throw new ApiError(403, 'Requester or reviewer required');
    const previous = await FundingRequest.find({ animal: funding.animal, _id: { $ne: funding._id } }).select('category amountINR approvedAmountINR status createdAt').sort({ createdAt: -1 }).limit(20);
    const receipt = requireValue(await Media.findById(funding.receipt));
    const repeatedImages = await Media.countDocuments({ digest: receipt.digest, _id: { $ne: receipt._id } });
    const care = await CareUpdate.find({ placement: funding.placement }).select('note status createdAt').sort({ createdAt: -1 }).limit(10);
    maxAmount = Math.min(funding.amountINR, env.FUNDING_REQUEST_CAP_INR);
    if (input.agent === 'expense_verification') evidenceIds.push(receipt.id);
    context = { request: { category: funding.category, amountINR: funding.amountINR, description: funding.description, incurredAt: funding.incurredAt }, previous, care, repeatedReceiptUploads: repeatedImages, policyCapINR: env.FUNDING_REQUEST_CAP_INR, availablePoolBalanceINR: null };
  }
  return { context, evidenceIds: [...new Set(evidenceIds)], allowedCandidateIds, maxAmount };
}

