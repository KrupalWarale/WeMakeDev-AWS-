import { z } from 'zod';
export const id = z.string().regex(/^[a-f\d]{24}$/i, 'Invalid record ID');
export const text = (min = 1, max = 500) => z.string().trim().min(min).max(max);
export const point = z.object({ type: z.literal('Point'), coordinates: z.tuple([z.number().min(-180).max(180), z.number().min(-90).max(90)]) }).strict();
export const registerInput = z.object({ name: text(2, 80), email: z.email().max(254).transform(s => s.toLowerCase()), password: z.string().min(12).max(128) }).strict();
export const loginInput = z.object({ email: z.email().transform(s => s.toLowerCase()), password: z.string().min(1).max(128) }).strict();
export const profileInput = z.object({ name: text(2, 80).optional(), bio: text(0, 1000).optional(), city: text(0, 100).optional(), location: point.optional(), nearbyNotifications: z.boolean().optional() }).strict();
export const reportInput = z.object({
  animalId: id.optional(), name: text(1, 80), species: z.enum(['dog', 'cat']),
  breedNote: text(0, 200).default(''), ageEstimate: text(0, 80).default('Unknown'),
  photoId: id, location: point, city: text(1, 100), neighborhood: text(1, 150),
  condition: text(15, 2000), needs: z.array(text(1, 100)).max(10).default([]),
  urgent: z.boolean().default(false),
  landmark: text(0, 300).default(''), estimatedNightTempC: z.number().min(-60).max(60).optional(),
}).strict();
export const shelterInput = z.object({
  name: text(2, 120), kind: text(2, 100), city: text(1, 100), neighborhood: text(1, 150),
  address: text(5, 500), location: point, photoId: id, capacity: z.number().int().min(1).max(100),
  species: z.array(z.enum(['dog', 'cat'])).min(1).max(2),
  availableFrom: z.iso.datetime().transform(s => new Date(s)), availableUntil: z.iso.datetime().transform(s => new Date(s)),
  amenities: z.array(text(1, 100)).max(20).default([]), careSupportNote: text(0, 2000).default(''),
  maxDurationDays: z.number().int().min(1).max(365).default(21),
}).strict().refine(v => v.availableUntil > v.availableFrom && v.availableUntil > new Date(), 'Availability must end after its start and in the future');
export const placementInput = z.object({ reportId: id, shelterId: id, endsAt: z.iso.datetime().transform(s => new Date(s)) }).strict();
export const reviewInput = z.object({ decision: z.enum(['approve', 'reject']), note: text(10, 1500) }).strict();
export const careInput = z.object({ note: text(10, 2000), photoIds: z.array(id).min(1).max(5) }).strict();
export const fundingInput = z.object({
  placementId: id, category: z.enum(['bedding', 'food', 'medical', 'transport']), amountINR: z.number().int().positive(),
  description: text(15, 2000), incurredAt: z.iso.datetime().transform(s => new Date(s)), receiptId: id,
  expenseKey: text(5, 150).transform(s => s.toLowerCase()),
}).strict();
export const fundingReviewInput = reviewInput.extend({ amountINR: z.number().int().positive().optional() });
export const nearbyQuery = z.object({
  lng: z.coerce.number().min(-180).max(180), lat: z.coerce.number().min(-90).max(90),
  radius: z.coerce.number().int().min(100).max(50000).default(5000),
});
export const pagination = z.object({ page: z.coerce.number().int().min(1).max(10000).default(1), limit: z.coerce.number().int().min(1).max(100).default(20) });
