import type { RequestHandler } from 'express';
import { z } from 'zod';
import { Animal, Assistance, CareUpdate, Placement, Report, Shelter } from '../models/index.js';
import { careInput, id, nearbyQuery, pagination, placementInput, reportInput, reviewInput, shelterInput } from '../validators/index.js';
import { ApiError, requireValue } from '../utils/errors.js';
import { isReviewer } from '../middleware/auth.js';
import * as rescue from '../services/rescue.service.js';
import { ownedMedia } from '../services/media.service.js';

export const report: RequestHandler = async (req, res) => { res.status(201).json({ data: await rescue.createReport(req.user, reportInput.parse(req.body)) }); };
export const listReports: RequestHandler = async (req, res) => {
  const { page, limit } = pagination.parse(req.query);
  const filter: Record<string, unknown> = { status: 'open' };
  if (req.query.lat !== undefined || req.query.lng !== undefined) {
    const geo = nearbyQuery.parse(req.query);
    filter.location = { $near: { $geometry: { type: 'Point', coordinates: [geo.lng, geo.lat] }, $maxDistance: geo.radius } };
  }
  const query = Report.find(filter).populate('animal').skip((page - 1) * limit).limit(limit);
  if (!filter.location) query.sort({ createdAt: -1 });
  res.json({ data: await query, page, limit });
};
export const animalDetail: RequestHandler = async (req, res) => {
  const animal = requireValue(await Animal.findById(id.parse(req.params.id)));
  const reports = await Report.find({ animal: animal._id }).sort({ createdAt: -1 }).limit(50);
  // Exact shelter location and private evidence are never part of this public ledger.
  const placements = await Placement.find({ animal: animal._id }).select('status startsAt endsAt verifiedAt').sort({ createdAt: -1 }).limit(50);
  const care = await CareUpdate.find({ animal: animal._id, status: 'verified' }).select('note createdAt status').sort({ createdAt: -1 }).limit(50);
  const assistance = await Assistance.find({ animal: animal._id }).select('type note status createdAt').sort({ createdAt: -1 }).limit(50);
  res.json({ data: { animal, reports, placements, care, assistance } });
};
export const registerShelter: RequestHandler = async (req, res) => {
  const { photoId, ...input } = shelterInput.parse(req.body);
  await ownedMedia([photoId], req.user.id, 'shelter');
  const shelter = await Shelter.create({ ...input, owner: req.user.id, photo: photoId });
  res.status(201).json({ data: await Shelter.findById(shelter._id) });
};
export const listShelters: RequestHandler = async (req, res) => {
  const { page, limit } = pagination.parse(req.query);
  const filter: Record<string, unknown> = { accepting: true, availableFrom: { $lte: new Date() }, availableUntil: { $gt: new Date() }, $expr: { $lt: ['$occupied', '$capacity'] } };
  if (req.query.lat !== undefined || req.query.lng !== undefined) {
    const geo = nearbyQuery.parse(req.query);
    filter.location = { $near: { $geometry: { type: 'Point', coordinates: [geo.lng, geo.lat] }, $maxDistance: geo.radius } };
  }
  if (req.query.species) filter.species = z.enum(['dog', 'cat']).parse(req.query.species);
  const shelters = await Shelter.find(filter).select('+location').skip((page - 1) * limit).limit(limit);
  res.json({ data: shelters.map(shelter => {
    const { location, ...publicFields } = shelter.toObject();
    return { ...publicFields, mapLocation: { type: 'Point', coordinates: location.coordinates.map(value => Math.round(value * 100) / 100) } };
  }), page, limit });
};
export const myShelters: RequestHandler = async (req, res) => { res.json({ data: await Shelter.find({ owner: req.user.id }).select('+location +address').limit(100) }); };
export const toggleShelter: RequestHandler = async (req, res) => {
  const input = z.object({ accepting: z.boolean() }).strict().parse(req.body);
  res.json({ data: requireValue(await Shelter.findOneAndUpdate({ _id: id.parse(req.params.id), owner: req.user.id }, { $set: input }, { returnDocument: 'after' })) });
};
export const accept: RequestHandler = async (req, res) => { res.status(201).json({ data: await rescue.acceptPlacement(req.user, placementInput.parse(req.body)) }); };
export const listPlacements: RequestHandler = async (req, res) => {
  const { page, limit } = pagination.parse(req.query);
  const filter = isReviewer(req.user) ? {} : { caregiver: req.user.id };
  res.json({ data: await Placement.find(filter).sort({ createdAt: -1 }).skip((page - 1) * limit).limit(limit), page, limit });
};
export const arrivalEvidence: RequestHandler = async (req, res) => {
  const { photoIds } = z.object({ photoIds: z.array(id).min(1).max(5) }).strict().parse(req.body);
  await ownedMedia(photoIds, req.user.id, 'care');
  const placement = requireValue(await Placement.findOneAndUpdate({ _id: id.parse(req.params.id), caregiver: req.user.id, status: 'pending', 'reviews.0': { $exists: false } }, { $set: { evidence: photoIds } }, { returnDocument: 'after' }), 'Unreviewed pending placement not found');
  res.json({ data: placement });
};
export const verifyPlacement: RequestHandler = async (req, res) => { res.json({ data: await rescue.reviewPlacement(req.user, id.parse(req.params.id), reviewInput.parse(req.body)) }); };
export const checkout: RequestHandler = async (req, res) => { res.json({ data: await rescue.endPlacement(req.user, id.parse(req.params.id)) }); };
export const addCare: RequestHandler = async (req, res) => {
  const input = careInput.parse(req.body);
  const placement = requireValue(await Placement.findOne({ _id: id.parse(req.params.id), caregiver: req.user.id, status: 'verified', endsAt: { $gt: new Date() } }));
  await ownedMedia(input.photoIds, req.user.id, 'care');
  res.status(201).json({ data: await CareUpdate.create({ animal: placement.animal, placement: placement._id, author: req.user.id, note: input.note, photos: input.photoIds }) });
};
export const listCare: RequestHandler = async (req, res) => {
  const placement = requireValue(await Placement.findById(id.parse(req.params.id)));
  if (placement.caregiver.toString() !== req.user.id && !isReviewer(req.user)) throw new ApiError(403, 'Access denied');
  const { page, limit } = pagination.parse(req.query);
  res.json({ data: await CareUpdate.find({ placement: placement._id }).sort({ createdAt: -1 }).skip((page - 1) * limit).limit(limit), page, limit });
};
export const verifyCare: RequestHandler = async (req, res) => { res.json({ data: await rescue.reviewCare(req.user, id.parse(req.params.id), reviewInput.parse(req.body)) }); };
export const pledgeAssistance: RequestHandler = async (req, res) => {
  const input = z.object({ type: z.enum(['food_blankets', 'vet_visit', 'transport']), note: z.string().trim().min(10).max(2000) }).strict().parse(req.body);
  res.status(201).json({ data: await rescue.pledgeAssistance(req.user, id.parse(req.params.id), input) });
};
