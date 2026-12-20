import { Schema, model } from 'mongoose';

const ref = (name: string, required = true) => ({ type: Schema.Types.ObjectId, ref: name, required });
const point = new Schema({
  type: { type: String, enum: ['Point'], default: 'Point', required: true },
  coordinates: { type: [Number], required: true, validate: (v: number[]) => v.length === 2 && Math.abs(v[0]) <= 180 && Math.abs(v[1]) <= 90 },
}, { _id: false });
const options = { timestamps: true } as const;

const userSchema = new Schema({
  name: { type: String, required: true },
  email: { type: String, required: true, unique: true, lowercase: true },
  passwordHash: { type: String, required: true, select: false },
  roles: { type: [String], enum: ['member', 'reviewer', 'admin'], default: ['member'] },
  bio: { type: String, default: '' },
  city: { type: String, default: '' },
  location: { type: point, default: undefined, select: false },
  nearbyNotifications: { type: Boolean, default: false },
  rewardPoints: { type: Number, default: 0, min: 0 },
}, options);
userSchema.index({ location: '2dsphere' });
export const User = model('User', userSchema);

const mediaSchema = new Schema({
  owner: ref('User'),
  publicId: { type: String, required: true, unique: true },
  purpose: { type: String, enum: ['animal', 'shelter', 'care', 'receipt'], required: true },
  format: { type: String, required: true },
  deliveryType: { type: String, enum: ['upload', 'authenticated'], required: true },
  url: { type: String, required: true, select: false },
  digest: { type: String, required: true, index: true },
  bytes: { type: Number, required: true },
}, options);
export const Media = model('Media', mediaSchema);

const animalSchema = new Schema({
  name: { type: String, required: true },
  species: { type: String, enum: ['dog', 'cat'], required: true },
  breedNote: { type: String, default: '' },
  ageEstimate: { type: String, default: 'Unknown' },
  status: { type: String, enum: ['urgent', 'needs_shelter', 'sheltered', 'adopted'], default: 'needs_shelter' },
  reporter: ref('User'),
  photo: ref('Media'),
  activePlacement: ref('Placement', false),
}, options);
export const Animal = model('Animal', animalSchema);

const reportSchema = new Schema({
  animal: ref('Animal'), reporter: ref('User'), photo: ref('Media'),
  location: { type: point, required: true },
  city: { type: String, required: true }, neighborhood: { type: String, required: true },
  condition: { type: String, required: true }, needs: { type: [String], default: [] },
  landmark: { type: String, default: '' }, estimatedNightTempC: Number,
  status: { type: String, enum: ['open', 'placed', 'closed'], default: 'open' },
}, options);
reportSchema.index({ location: '2dsphere' });
reportSchema.index({ animal: 1 }, { unique: true, partialFilterExpression: { status: 'open' } });
export const Report = model('Report', reportSchema);

const shelterSchema = new Schema({
  owner: ref('User'), name: { type: String, required: true },
  kind: { type: String, required: true }, city: { type: String, required: true },
  neighborhood: { type: String, required: true },
  address: { type: String, required: true, select: false },
  location: { type: point, required: true, select: false },
  photo: ref('Media'), capacity: { type: Number, required: true, min: 1 },
  occupied: { type: Number, default: 0, min: 0 },
  species: { type: [String], enum: ['dog', 'cat'], required: true },
  availableFrom: { type: Date, required: true }, availableUntil: { type: Date, required: true },
  accepting: { type: Boolean, default: true },
  verified: { type: Boolean, default: false },
  amenities: { type: [String], default: [] }, careSupportNote: { type: String, default: '' },
  maxDurationDays: { type: Number, default: 21, min: 1 },
}, options);
shelterSchema.index({ location: '2dsphere' });
export const Shelter = model('Shelter', shelterSchema);

const placementSchema = new Schema({
  animal: ref('Animal'), report: ref('Report'), shelter: ref('Shelter'), caregiver: ref('User'),
  selfSheltering: { type: Boolean, required: true },
  status: { type: String, enum: ['pending', 'verified', 'rejected', 'ended'], default: 'pending' },
  evidence: [{ type: Schema.Types.ObjectId, ref: 'Media' }],
  startsAt: { type: Date, required: true }, endsAt: { type: Date, required: true },
  verifiedAt: Date,
  reviews: [{ reviewer: ref('User'), decision: String, note: String, at: Date, _id: false }],
}, options);
placementSchema.index({ animal: 1 }, { unique: true, partialFilterExpression: { status: { $in: ['pending', 'verified'] } } });
export const Placement = model('Placement', placementSchema);

const careSchema = new Schema({
  animal: ref('Animal'), placement: ref('Placement'), author: ref('User'),
  note: { type: String, required: true }, photos: [{ type: Schema.Types.ObjectId, ref: 'Media' }],
  status: { type: String, enum: ['pending', 'verified', 'rejected'], default: 'pending' },
  reviewer: ref('User', false), reviewNote: String,
}, options);
export const CareUpdate = model('CareUpdate', careSchema);

const assistanceSchema = new Schema({
  report: ref('Report'), animal: ref('Animal'), contributor: ref('User'),
  type: { type: String, enum: ['food_blankets', 'vet_visit', 'transport'], required: true },
  note: { type: String, required: true }, status: { type: String, enum: ['pledged'], default: 'pledged' },
}, options);
export const Assistance = model('Assistance', assistanceSchema);

const fundingSchema = new Schema({
  requester: ref('User'), animal: ref('Animal'), placement: ref('Placement'),
  category: { type: String, enum: ['bedding', 'food', 'medical', 'transport'], required: true },
  amountINR: { type: Number, required: true, min: 1 }, approvedAmountINR: Number,
  description: { type: String, required: true }, incurredAt: { type: Date, required: true },
  receipt: ref('Media'),
  receiptDigest: { type: String, required: true, unique: true },
  expenseKey: { type: String, required: true, unique: true },
  status: { type: String, enum: ['pending_review', 'approved', 'rejected'], default: 'pending_review' },
  reviews: [{ reviewer: ref('User'), decision: String, amountINR: Number, note: String, at: Date, _id: false }],
}, options);
fundingSchema.index({ animal: 1, createdAt: -1 });
export const FundingRequest = model('FundingRequest', fundingSchema);

const rewardSchema = new Schema({
  user: ref('User'), animal: ref('Animal'), placement: { ...ref('Placement'), unique: true },
  report: { ...ref('Report'), unique: true },
  points: { type: Number, required: true },
}, options);
export const Reward = model('Reward', rewardSchema);

const notificationSchema = new Schema({
  user: ref('User'), type: { type: String, required: true }, message: { type: String, required: true },
  entityId: { type: String, required: true }, readAt: Date,
}, options);
notificationSchema.index({ user: 1, createdAt: -1 });
export const Notification = model('Notification', notificationSchema);

const assessmentSchema = new Schema({
  agent: { type: String, required: true }, actor: ref('User'),
  entityType: { type: String, required: true }, entityId: { type: Schema.Types.ObjectId, required: true },
  model: { type: String, required: true },
  result: { type: Schema.Types.Mixed, required: true },
  evidenceIds: [{ type: Schema.Types.ObjectId, ref: 'Media' }],
  status: { type: String, default: 'advisory', immutable: true },
}, options);
export const Assessment = model('Assessment', assessmentSchema);

export const models = [User, Media, Animal, Report, Shelter, Placement, CareUpdate, Assistance, FundingRequest, Reward, Notification, Assessment];
export async function initializeIndexes() {
  for (const model of models) await model.init();
}
