import type { Types, ClientSession } from 'mongoose';
import { Notification, User } from '../models/index.js';
import { env } from '../config/env.js';
import { emitNotification } from '../sockets/index.js';

export async function notifyNearby(report: { _id: Types.ObjectId; reporter: Types.ObjectId; location: { coordinates: number[] }; neighborhood: string }, session: ClientSession) {
  const recipients = await User.find({
    _id: { $ne: report.reporter }, nearbyNotifications: true,
    location: { $near: { $geometry: { type: 'Point', coordinates: report.location.coordinates }, $maxDistance: env.NEARBY_RADIUS_METERS } },
  }).select('_id').limit(500).session(session);
  return Notification.insertMany(recipients.map(user => ({ user: user._id, type: 'animal_reported', message: `An animal needs help in ${report.neighborhood}`, entityId: report._id.toString() })), { session });
}
export function deliverNotifications(notifications: Array<{ user: Types.ObjectId; toJSON: () => unknown }>) {
  for (const notification of notifications) emitNotification(notification.user.toString(), notification.toJSON());
}
