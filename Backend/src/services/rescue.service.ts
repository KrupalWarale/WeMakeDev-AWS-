import mongoose from 'mongoose';
import { Animal, Assistance, CareUpdate, Notification, Placement, Report, Reward, Shelter, User } from '../models/index.js';
import { ApiError, requireValue } from '../utils/errors.js';
import { env } from '../config/env.js';
import { ownedMedia } from './media.service.js';
import { deliverNotifications, notifyNearby } from './notification.service.js';
import type { Principal } from '../middleware/auth.js';
import type { z } from 'zod';
import type { placementInput, reportInput, reviewInput } from '../validators/index.js';

export async function createReport(actor: Principal, input: z.infer<typeof reportInput>) {
  const result = await mongoose.connection.transaction(async session => {
    await ownedMedia([input.photoId], actor.id, 'animal', session);
    let animal;
    if (input.animalId) {
      animal = requireValue(await Animal.findById(input.animalId).session(session));
      if (animal.activePlacement || animal.status === 'adopted') throw new ApiError(409, 'Animal is already in care');
      if (animal.species !== input.species) throw new ApiError(400, 'Species does not match existing animal');
      animal.status = input.urgent ? 'urgent' : 'needs_shelter';
      await animal.save({ session });
    } else {
      [animal] = await Animal.create([{ name: input.name, species: input.species, breedNote: input.breedNote, ageEstimate: input.ageEstimate, reporter: actor.id, photo: input.photoId, status: input.urgent ? 'urgent' : 'needs_shelter' }], { session });
    }
    const [report] = await Report.create([{ animal: animal._id, reporter: actor.id, photo: input.photoId, location: input.location, city: input.city, neighborhood: input.neighborhood, condition: input.condition, needs: input.needs, landmark: input.landmark, estimatedNightTempC: input.estimatedNightTempC }], { session });
    const notifications = await notifyNearby(report, session);
    return { animal, report, notifications };
  });
  deliverNotifications(result.notifications);
  return { animal: result.animal, report: result.report };
}

export async function acceptPlacement(actor: Principal, input: z.infer<typeof placementInput>) {
  return mongoose.connection.transaction(async session => {
    const report = requireValue(await Report.findOne({ _id: input.reportId, status: 'open' }).session(session), 'Open report not found');
    const animal = requireValue(await Animal.findOne({ _id: report.animal, activePlacement: null }).session(session), 'Animal already has an active placement');
    const now = new Date();
    const shelter = requireValue(await Shelter.findOneAndUpdate({
      _id: input.shelterId, owner: actor.id, accepting: true, species: animal.species,
      availableFrom: { $lte: now }, availableUntil: { $gte: input.endsAt },
      $expr: { $lt: ['$occupied', '$capacity'] },
    }, { $inc: { occupied: 1 } }, { returnDocument: 'after', session }), 'No eligible space in your shelter');
    if (input.endsAt <= now) throw new ApiError(400, 'Placement must end in the future');
    if (input.endsAt.getTime() - now.getTime() > shelter.maxDurationDays * 86400000) throw new ApiError(400, 'Placement exceeds this shelter\'s maximum stay duration');
    const [placement] = await Placement.create([{ animal: animal._id, report: report._id, shelter: shelter._id, caregiver: actor.id, selfSheltering: report.reporter.toString() === actor.id, startsAt: now, endsAt: input.endsAt }], { session });
    animal.activePlacement = placement._id;
    await animal.save({ session });
    // Status remains unsheltered until human verification is complete.
    return placement;
  });
}

export async function reviewPlacement(actor: Principal, placementId: string, input: z.infer<typeof reviewInput>) {
  const result = await mongoose.connection.transaction(async session => {
    const placement = requireValue(await Placement.findOne({ _id: placementId, status: 'pending' }).session(session), 'Pending placement not found');
    const report = requireValue(await Report.findById(placement.report).session(session));
    if ([placement.caregiver.toString(), report.reporter.toString()].includes(actor.id)) throw new ApiError(403, 'Reporter and caregiver cannot review their own placement');
    if (placement.endsAt <= new Date()) throw new ApiError(409, 'Placement has expired');
    if (!placement.evidence.length) throw new ApiError(409, 'Arrival evidence is required');
    if (placement.reviews.some(r => r.reviewer.toString() === actor.id)) throw new ApiError(409, 'Already reviewed');
    placement.reviews.push({ reviewer: new mongoose.Types.ObjectId(actor.id), decision: input.decision, note: input.note, at: new Date() });
    const requiredApprovals = placement.selfSheltering ? 2 : 1;
    if (input.decision === 'reject') {
      placement.status = 'rejected';
      await Shelter.updateOne({ _id: placement.shelter }, { $inc: { occupied: -1 } }, { session });
      await Animal.updateOne({ _id: placement.animal, activePlacement: placement._id }, { $unset: { activePlacement: 1 } }, { session });
    } else if (placement.reviews.filter(r => r.decision === 'approve').length >= requiredApprovals) {
      placement.status = 'verified'; placement.verifiedAt = new Date();
      await Animal.updateOne({ _id: placement.animal }, { $set: { status: 'sheltered' } }, { session });
      await Report.updateOne({ _id: placement.report }, { $set: { status: 'placed' } }, { session });
      if (!await Reward.exists({ report: report._id }).session(session)) {
        await Reward.create([{ user: report.reporter, animal: placement.animal, report: report._id, placement: placement._id, points: env.REPORTER_REWARD_POINTS }], { session });
        await User.updateOne({ _id: report.reporter }, { $inc: { rewardPoints: env.REPORTER_REWARD_POINTS } }, { session });
      }
    }
    await placement.save({ session });
    const [notification] = await Notification.create([{ user: placement.caregiver, type: 'placement_reviewed', entityId: placement.id, message: `Placement review: ${placement.status}` }], { session });
    return { placement, notification };
  });
  deliverNotifications([result.notification]);
  return result.placement;
}

export async function endPlacement(actor: Principal, placementId: string) {
  return mongoose.connection.transaction(async session => {
    const placement = requireValue(await Placement.findOne({ _id: placementId, status: { $in: ['pending', 'verified'] }, caregiver: actor.id }).session(session));
    placement.status = 'ended'; placement.endsAt = new Date();
    await placement.save({ session });
    await Shelter.updateOne({ _id: placement.shelter }, { $inc: { occupied: -1 } }, { session });
    await Animal.updateOne({ _id: placement.animal, activePlacement: placement._id }, { $set: { status: 'needs_shelter' }, $unset: { activePlacement: 1 } }, { session });
    await Report.updateOne({ _id: placement.report }, { $set: { status: 'open' } }, { session });
    return placement;
  });
}

export async function reviewCare(actor: Principal, careId: string, input: z.infer<typeof reviewInput>) {
  const care = requireValue(await CareUpdate.findById(careId));
  const placement = requireValue(await Placement.findById(care.placement));
  const report = requireValue(await Report.findById(placement.report));
  if ([care.author.toString(), placement.caregiver.toString(), report.reporter.toString()].includes(actor.id)) throw new ApiError(403, 'Independent reviewer required');
  return requireValue(await CareUpdate.findOneAndUpdate({ _id: careId, status: 'pending' }, { $set: { status: input.decision === 'approve' ? 'verified' : 'rejected', reviewer: actor.id, reviewNote: input.note } }, { returnDocument: 'after' }), 'Pending care update not found');
}

export async function pledgeAssistance(actor: Principal, reportId: string, input: { type: 'food_blankets' | 'vet_visit' | 'transport'; note: string }) {
  const result = await mongoose.connection.transaction(async session => {
    const report = requireValue(await Report.findOne({ _id: reportId, status: { $ne: 'closed' } }).session(session));
    const [pledge] = await Assistance.create([{ ...input, report: report._id, animal: report.animal, contributor: actor.id }], { session });
    const notifications = await Notification.create([{ user: report.reporter, type: 'assistance_pledged', message: `A community member offered ${input.type.replaceAll('_', ' ')}. See the animal's care history.`, entityId: report.id }], { session });
    return { pledge, notifications };
  });
  deliverNotifications(result.notifications);
  return result.pledge;
}
