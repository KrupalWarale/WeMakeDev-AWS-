import { after, before, test, mock } from 'node:test';
import assert from 'node:assert/strict';
import { createServer, type Server } from 'node:http';
import { once } from 'node:events';
import { Writable } from 'node:stream';
import mongoose from 'mongoose';
import request from 'supertest';
import { MongoMemoryReplSet } from 'mongodb-memory-server-core';
import { io as connectSocket, type Socket } from 'socket.io-client';

process.env.NODE_ENV = 'test';
process.env.JWT_SECRET = 'test-only-secret-not-for-production-123456789';
process.env.MONGODB_URI = 'mongodb://127.0.0.1/test';
process.env.GROQ_API_KEY = '';
process.env.CLOUDINARY_API_KEY = '';
process.env.OPENWEATHER_API_KEY = '';
process.env.MIN_SHELTER_HOURS = '24';
process.env.MAX_CARE_UPDATE_AGE_HOURS = '48';
process.env.FUNDING_REQUEST_CAP_INR = '5000';
process.env.FUNDING_WINDOW_DAYS = '30';
process.env.FUNDING_WINDOW_CAP_INR = '10000';
process.env.REQUIRED_FUNDING_REVIEWERS = '2';
process.env.NEARBY_RADIUS_METERS = '5000';
const { createApp } = await import('../src/app.js');
const { attachSockets } = await import('../src/sockets/index.js');
const { User, Media, Animal, Report, Shelter, Placement, CareUpdate, FundingRequest, Notification, Reward, initializeIndexes } = await import('../src/models/index.js');
const { validateFundingPolicy } = await import('../src/services/funding.service.js');
const { hashPassword, verifyPassword } = await import('../src/utils/password.js');
const { registerInput, point } = await import('../src/validators/index.js');
const { resultSchema } = await import('../src/agents/definitions.js');

let replica: MongoMemoryReplSet;
let server: Server;
let sockets: ReturnType<typeof attachSockets>;
const app = createApp();
type Account = { id: string; token: string };
let reporter: Account, host: Account, reviewer1: Account, reviewer2: Account, outsider: Account;
let liveSocket: Socket | undefined;
const location = { type: 'Point', coordinates: [77.2, 28.6] };
async function register(email: string): Promise<Account> {
  const response = await request(app).post('/api/v1/auth/register').send({ name: email.split('@')[0], email, password: 'a-test-password-123' }).expect(201);
  assert.equal(response.body.data.user.passwordHash, undefined);
  return { id: response.body.data.user._id, token: response.body.data.token };
}
const bearer = (account: Account) => `Bearer ${account.token}`;
async function image(owner: Account, purpose: string, digest = new mongoose.Types.ObjectId().toString()) {
  return Media.create({ owner: owner.id, purpose, publicId: digest, format: 'jpg', deliveryType: purpose === 'animal' ? 'upload' : 'authenticated', url: 'https://res.cloudinary.com/test/image/upload/test.jpg', digest, bytes: 1024 });
}

before(async () => {
  replica = await MongoMemoryReplSet.create({ replSet: { count: 1, storageEngine: 'wiredTiger' } });
  await mongoose.connect(replica.getUri());
  await initializeIndexes();
  reporter = await register('reporter@example.com');
  host = await register('host@example.com');
  reviewer1 = await register('reviewer1@example.com');
  reviewer2 = await register('reviewer2@example.com');
  outsider = await register('outsider@example.com');
  await User.updateMany({ _id: { $in: [reviewer1.id, reviewer2.id] } }, { $set: { roles: ['member', 'reviewer'] } });
  server = createServer(app); sockets = attachSockets(server); server.listen(0, '127.0.0.1'); await once(server, 'listening');
}, { timeout: 180000 });

after(async () => {
  liveSocket?.disconnect();
  await new Promise<void>(resolve => sockets?.close(() => resolve()));
  if (server?.listening) await new Promise<void>(resolve => server.close(() => resolve()));
  await mongoose.disconnect();
  await replica?.stop();
});

test('password hashing, input validation, and funding policy fail closed', async () => {
  const hash = await hashPassword('a-password-12345');
  assert.equal(await verifyPassword('a-password-12345', hash), true);
  assert.equal(await verifyPassword('different-password', hash), false);
  assert.equal(registerInput.safeParse({ name: 'ab', email: 'a@b.com', password: 'a-password-12345', roles: ['admin'] }).success, false);
  assert.equal(point.safeParse({ type: 'Point', coordinates: [181, 0] }).success, false);
  const now = new Date();
  const input = { status: 'verified', startsAt: new Date(+now - 48 * 3600000), endsAt: new Date(+now + 86400000), latestCareAt: now, incurredAt: now, amountINR: 1000, committedINR: 0 };
  assert.doesNotThrow(() => validateFundingPolicy(input, now));
  for (const change of [{ status: 'pending' }, { latestCareAt: undefined }, { startsAt: now }, { committedINR: 10000 }, { amountINR: 6000 }, { amountINR: -1 }]) assert.throws(() => validateFundingPolicy({ ...input, ...change }, now));
  assert.equal(resultSchema.safeParse({ summary: 'fake' }).success, false);
});

test('health, authentication, permissions, and safe validation errors', async () => {
  await request(app).get('/health').expect(200);
  await request(app).get('/ready').expect(200);
  await request(app).get('/api/v1/auth/me').expect(401);
  await request(app).post('/api/v1/auth/register').send({ name: 'Bad', email: 'bad@example.com', password: 'short', roles: ['admin'] }).expect(400);
  await request(app).post('/api/v1/auth/login').send({ email: 'reporter@example.com', password: 'wrong' }).expect(401);
  await request(app).post('/api/v1/auth/login').send({ email: 'reporter@example.com', password: 'a-test-password-123' }).expect(200);
  await request(app).post('/api/v1/auth/register').send({ name: 'Again', email: 'reporter@example.com', password: 'a-test-password-123' }).expect(409);
  await request(app).get('/api/v1/animals/not-an-id').expect(400);
  await request(app).post('/api/v1/care/0123456789abcdef01234567/reviews').set('Authorization', bearer(host)).send({ decision: 'approve', note: 'An unauthorized approval' }).expect(403);
  const profile = await request(app).get('/api/v1/auth/me').set('Authorization', bearer(reporter)).expect(200);
  assert.equal(profile.body.data.passwordHash, undefined);
});

test('nearby report notifies only opted-in users and authenticates Socket.IO', async () => {
  await request(app).patch('/api/v1/auth/me').set('Authorization', bearer(host)).send({ location, nearbyNotifications: true }).expect(200);
  await request(app).patch('/api/v1/auth/me').set('Authorization', bearer(outsider)).send({ location: { type: 'Point', coordinates: [72.8, 19.1] }, nearbyNotifications: true }).expect(200);
  const address = server.address(); assert(address && typeof address !== 'string');
  const badSocket = connectSocket(`http://127.0.0.1:${address.port}`, { auth: { token: 'invalid' }, reconnection: false, transports: ['websocket'] });
  const [failure] = await once(badSocket, 'connect_error'); assert.equal(failure.message, 'Unauthorized'); badSocket.disconnect();
  liveSocket = connectSocket(`http://127.0.0.1:${address.port}`, { auth: { token: host.token }, reconnection: false, transports: ['websocket'] });
  await once(liveSocket, 'connect');
  const photo = await image(reporter, 'animal');
  const event = once(liveSocket, 'notification:new', { signal: AbortSignal.timeout(10000) });
  await request(app).post('/api/v1/reports').set('Authorization', bearer(reporter)).send({ name: 'Bhura', species: 'dog', photoId: photo.id, location, city: 'Delhi', neighborhood: 'Lodhi', condition: 'Shivering outside the park gate', urgent: true }).expect(201);
  const [notification] = await event;
  assert.equal(notification.type, 'animal_reported');
  assert.equal(await Notification.countDocuments({ user: host.id }), 1);
  assert.equal(await Notification.countDocuments({ user: outsider.id }), 0);
  assert.equal((await User.findById(reporter.id))?.rewardPoints, 0);
  await request(app).patch(`/api/v1/notifications/${notification._id}/read`).set('Authorization', bearer(outsider)).expect(404);
  await request(app).patch(`/api/v1/notifications/${notification._id}/read`).set('Authorization', bearer(host)).expect(200);
  liveSocket.disconnect();
});

test('shelter reservation, independent verification, care, funding and checkout', async () => {
  const report = await Report.findOne({ status: 'open' }); assert(report);
  const photo = await image(host, 'shelter');
  const response = await request(app).post('/api/v1/shelters').set('Authorization', bearer(host)).send({ name: 'Warm Verandah', kind: 'Home Verandah', city: 'Delhi', neighborhood: 'Lodhi', address: 'Private address 123', location, photoId: photo.id, capacity: 1, species: ['dog'], availableFrom: new Date(Date.now() - 86400000).toISOString(), availableUntil: new Date(Date.now() + 7 * 86400000).toISOString() }).expect(201);
  const shelterId = response.body.data._id;
  assert.equal(response.body.data.location, undefined); assert.equal(response.body.data.address, undefined); assert.equal(response.body.data.verified, false);
  const listed = await request(app).get('/api/v1/shelters?lat=28.6&lng=77.2').expect(200);
  assert.equal(listed.body.data[0].location, undefined);
  const result = await request(app).post('/api/v1/placements').set('Authorization', bearer(host)).send({ reportId: report.id, shelterId, endsAt: new Date(Date.now() + 4 * 86400000).toISOString() }).expect(201);
  const placementId = result.body.data._id;
  assert.equal(result.body.data.status, 'pending');
  assert.equal((await Animal.findById(report.animal))?.status, 'urgent');
  await request(app).post('/api/v1/placements').set('Authorization', bearer(host)).send({ reportId: report.id, shelterId, endsAt: new Date(Date.now() + 86400000).toISOString() }).expect(404);
  const arrival = await image(host, 'care');
  await request(app).post(`/api/v1/placements/${placementId}/evidence`).set('Authorization', bearer(outsider)).send({ photoIds: [arrival.id] }).expect(400);
  await request(app).post(`/api/v1/placements/${placementId}/evidence`).set('Authorization', bearer(host)).send({ photoIds: [arrival.id] }).expect(200);
  await request(app).post(`/api/v1/placements/${placementId}/reviews`).set('Authorization', bearer(reviewer1)).send({ decision: 'approve', note: 'Arrival evidence checked independently' }).expect(200);
  assert.equal((await Animal.findById(report.animal))?.status, 'sheltered');
  assert.equal(await Reward.countDocuments({ placement: placementId }), 1);
  await request(app).post(`/api/v1/placements/${placementId}/reviews`).set('Authorization', bearer(reviewer1)).send({ decision: 'approve', note: 'Duplicate approval attempt' }).expect(404);
  const care = await request(app).post(`/api/v1/placements/${placementId}/care`).set('Authorization', bearer(host)).send({ note: 'Animal has dry blankets and fresh food', photoIds: [arrival.id] }).expect(201);
  assert.equal(care.body.data.status, 'pending');
  await request(app).post(`/api/v1/care/${care.body.data._id}/reviews`).set('Authorization', bearer(reviewer1)).send({ decision: 'approve', note: 'Current care evidence reviewed' }).expect(200);
  const receipt = await image(host, 'receipt');
  const funding = { placementId, category: 'food', amountINR: 1200, description: 'Three bags of winter animal food', incurredAt: new Date().toISOString(), receiptId: receipt.id, expenseKey: 'vendor-invoice-001' };
  await request(app).post('/api/v1/funding').set('Authorization', bearer(host)).send(funding).expect(409);
  await Placement.updateOne({ _id: placementId }, { $set: { startsAt: new Date(Date.now() - 48 * 3600000) } });
  const submitted = await request(app).post('/api/v1/funding').set('Authorization', bearer(host)).send(funding).expect(201);
  const fundingId = submitted.body.data._id;
  await request(app).post('/api/v1/funding').set('Authorization', bearer(host)).send(funding).expect(409);
  await request(app).post(`/api/v1/funding/${fundingId}/reviews`).set('Authorization', bearer(reviewer1)).send({ decision: 'approve', amountINR: 1000, note: 'Reviewed receipt with partial amount' }).expect(200);
  assert.equal((await FundingRequest.findById(fundingId))?.status, 'pending_review');
  await request(app).post(`/api/v1/funding/${fundingId}/reviews`).set('Authorization', bearer(reviewer1)).send({ decision: 'approve', amountINR: 1000, note: 'Duplicate reviewer is not allowed' }).expect(409);
  await request(app).post(`/api/v1/funding/${fundingId}/reviews`).set('Authorization', bearer(reviewer2)).send({ decision: 'approve', amountINR: 1200, note: 'Disagrees with the first amount' }).expect(409);
  const approved = await request(app).post(`/api/v1/funding/${fundingId}/reviews`).set('Authorization', bearer(reviewer2)).send({ decision: 'approve', amountINR: 1000, note: 'Agrees with the approved partial amount' }).expect(200);
  assert.equal(approved.body.data.status, 'approved'); assert.equal(approved.body.data.approvedAmountINR, 1000);
  assert.equal(approved.body.data.txHash, undefined);
  await request(app).post(`/api/v1/placements/${placementId}/checkout`).set('Authorization', bearer(host)).expect(200);
  await request(app).post(`/api/v1/placements/${placementId}/checkout`).set('Authorization', bearer(host)).expect(404);
  assert.equal((await Shelter.findById(shelterId))?.occupied, 0);
  assert.equal((await Animal.findById(report.animal))?.status, 'needs_shelter');
});

test('providers fail explicitly when credentials are absent', async () => {
  await request(app).post('/api/v1/media').set('Authorization', bearer(host)).field('purpose', 'receipt').attach('file', Buffer.from('not an image'), 'receipt.jpg').expect(503);
  const report = await Report.findOne(); assert(report);
  const result = await request(app).post('/api/v1/agents/assessments').set('Authorization', bearer(reporter)).send({ agent: 'animal_identity', entityType: 'report', entityId: report.id }).expect(503);
  assert.equal(result.body.error.code, 'PROVIDER_NOT_CONFIGURED');
});

test('self-sheltering requires two independent approvals and awards once per rescue', async () => {
  const photo = await image(host, 'animal');
  const reported = await request(app).post('/api/v1/reports').set('Authorization', bearer(host)).send({ name: 'Milo', species: 'dog', photoId: photo.id, location, city: 'Delhi', neighborhood: 'Lodhi', condition: 'Young animal shivering near a roadside' }).expect(201);
  const reportId = reported.body.data.report._id;
  const shelter = await Shelter.findOne({ owner: host.id }); assert(shelter);
  const accepted = await request(app).post('/api/v1/placements').set('Authorization', bearer(host)).send({ reportId, shelterId: shelter.id, endsAt: new Date(Date.now() + 2 * 86400000).toISOString() }).expect(201);
  const placementId = accepted.body.data._id;
  const evidence = await image(host, 'care');
  await request(app).post(`/api/v1/placements/${placementId}/evidence`).set('Authorization', bearer(host)).send({ photoIds: [evidence.id] }).expect(200);
  await User.updateOne({ _id: host.id }, { $set: { roles: ['member', 'reviewer'] } });
  await request(app).post(`/api/v1/placements/${placementId}/reviews`).set('Authorization', bearer(host)).send({ decision: 'approve', note: 'Cannot approve my own placement' }).expect(403);
  await request(app).post(`/api/v1/placements/${placementId}/reviews`).set('Authorization', bearer(reviewer1)).send({ decision: 'approve', note: 'First independent arrival review' }).expect(200);
  assert.equal((await Placement.findById(placementId))?.status, 'pending');
  assert.equal(await Reward.countDocuments({ report: reportId }), 0);
  await request(app).post(`/api/v1/placements/${placementId}/reviews`).set('Authorization', bearer(reviewer2)).send({ decision: 'approve', note: 'Second independent arrival review' }).expect(200);
  assert.equal((await Placement.findById(placementId))?.status, 'verified');
  assert.equal(await Reward.countDocuments({ report: reportId }), 1);
  await request(app).post(`/api/v1/placements/${placementId}/checkout`).set('Authorization', bearer(host)).expect(200);
  const again = await request(app).post('/api/v1/placements').set('Authorization', bearer(host)).send({ reportId, shelterId: shelter.id, endsAt: new Date(Date.now() + 2 * 86400000).toISOString() }).expect(201);
  await request(app).post(`/api/v1/placements/${again.body.data._id}/evidence`).set('Authorization', bearer(host)).send({ photoIds: [evidence.id] }).expect(200);
  for (const reviewer of [reviewer1, reviewer2]) await request(app).post(`/api/v1/placements/${again.body.data._id}/reviews`).set('Authorization', bearer(reviewer)).send({ decision: 'approve', note: 'Reviewed repeat care placement' }).expect(200);
  assert.equal(await Reward.countDocuments({ report: reportId }), 1);
});

test('concurrent shelter accepts cannot overbook the last bed', async () => {
  const shelterPhoto = await image(outsider, 'shelter');
  const shelter = await Shelter.create({ owner: outsider.id, name: 'One Bed', kind: 'Home', city: 'Delhi', neighborhood: 'Lodhi', address: 'Private', location, photo: shelterPhoto._id, capacity: 1, species: ['dog'], availableFrom: new Date(Date.now() - 86400000), availableUntil: new Date(Date.now() + 7 * 86400000) });
  const reportIds = [];
  for (const name of ['Puppy A', 'Puppy B']) {
    const photo = await image(reporter, 'animal');
    const response = await request(app).post('/api/v1/reports').set('Authorization', bearer(reporter)).send({ name, species: 'dog', photoId: photo.id, location, city: 'Delhi', neighborhood: 'Lodhi', condition: 'Puppy needs temporary shelter tonight' }).expect(201);
    reportIds.push(response.body.data.report._id);
  }
  const results = await Promise.all(reportIds.map(reportId => request(app).post('/api/v1/placements').set('Authorization', bearer(outsider)).send({ reportId, shelterId: shelter.id, endsAt: new Date(Date.now() + 86400000).toISOString() })));
  assert.deepEqual(results.map(r => r.status).sort(), [201, 404]);
  assert.equal((await Shelter.findById(shelter.id))?.occupied, 1);
});

test('Groq structured assessments are advisory, bounded, persisted, and reject invalid output', async () => {
  const { env } = await import('../src/config/env.js');
  const { Assessment } = await import('../src/models/index.js');
  const funding = await FundingRequest.findOne(); assert(funding);
  env.GROQ_API_KEY = 'test-groq-key'; env.GROQ_TEXT_MODEL = 'test-model';
  let receivedBody = '';
  const fetchMock = mock.method(globalThis, 'fetch', async (_url: unknown, options: RequestInit) => {
    receivedBody = String(options.body);
    return new Response(JSON.stringify({ choices: [{ message: { content: JSON.stringify({ summary: 'Conditional recommendation pending available funds', confidence: 0.8, risk: 'low', recommendation: 'consider_funding', reasons: ['Care history supplied'], candidateIds: ['0123456789abcdef01234567'], recommendedAmountINR: 999999 }) } }] }), { status: 200, headers: { 'Content-Type': 'application/json' } });
  });
  try {
    const response = await request(app).post('/api/v1/agents/assessments').set('Authorization', bearer(host)).send({ agent: 'fund_allocation', entityType: 'funding', entityId: funding.id }).expect(201);
    assert.equal(response.body.data.status, 'advisory');
    assert.equal(response.body.data.result.recommendedAmountINR, funding.amountINR);
    assert.deepEqual(response.body.data.result.candidateIds, []);
    assert.equal((await FundingRequest.findById(funding.id))?.approvedAmountINR, 1000);
    assert.equal(await Assessment.countDocuments(), 1);
    assert(!receivedBody.includes('passwordHash'));
    await request(app).get(`/api/v1/agents/assessments/${response.body.data._id}`).set('Authorization', bearer(outsider)).expect(403);
    fetchMock.mock.mockImplementation(async () => new Response(JSON.stringify({ choices: [{ message: { content: '{"approved":true}' } }] }), { status: 200, headers: { 'Content-Type': 'application/json' } }));
    await request(app).post('/api/v1/agents/assessments').set('Authorization', bearer(host)).send({ agent: 'fund_allocation', entityType: 'funding', entityId: funding.id }).expect(502);
    assert.equal(await Assessment.countDocuments(), 1);
  } finally { fetchMock.mock.restore(); env.GROQ_API_KEY = ''; env.GROQ_TEXT_MODEL = ''; }
});

test('Cloudinary upload validates bytes, restricts private evidence, and returns temporary URLs', async () => {
  const { env } = await import('../src/config/env.js');
  const { v2: cloudinary } = await import('cloudinary');
  env.CLOUDINARY_CLOUD_NAME = 'test'; env.CLOUDINARY_API_KEY = 'test-key'; env.CLOUDINARY_API_SECRET = 'test-secret';
  let deliveryType: string | undefined;
  const uploadMock = mock.method(cloudinary.uploader, 'upload_stream', (options: { type: string }, callback: (error: unknown, response: unknown) => void) => {
    deliveryType = options.type;
    return new Writable({
      write(_chunk, _encoding, done) { done(); },
      final(done) {
        callback(null, { public_id: `test/${new mongoose.Types.ObjectId()}`, format: 'png', secure_url: 'https://res.cloudinary.com/test/image/authenticated/test.png' }); done();
      },
    });
  });
  const downloadMock = mock.method(cloudinary.utils, 'private_download_url', () => 'https://api.cloudinary.com/test/signed-download');
  try {
    await request(app).post('/api/v1/media').set('Authorization', bearer(host)).field('purpose', 'receipt').attach('file', Buffer.from('not an image'), 'fake.jpg').expect(400);
    assert.equal(uploadMock.mock.callCount(), 0);
    const png = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+jCegAAAAASUVORK5CYII=', 'base64');
    const response = await request(app).post('/api/v1/media').set('Authorization', bearer(host)).field('purpose', 'receipt').attach('file', png, 'receipt.png').expect(201);
    assert.equal(deliveryType, 'authenticated');
    assert.equal(response.body.data.url, undefined);
    await request(app).get(`/api/v1/media/${response.body.data.id}/url`).set('Authorization', bearer(outsider)).expect(403);
    const download = await request(app).get(`/api/v1/media/${response.body.data.id}/url`).set('Authorization', bearer(host)).expect(200);
    assert.equal(download.body.data.expiresInSeconds, 300);
    assert.equal(downloadMock.mock.callCount(), 1);
  } finally {
    uploadMock.mock.restore(); downloadMock.mock.restore();
    env.CLOUDINARY_CLOUD_NAME = ''; env.CLOUDINARY_API_KEY = ''; env.CLOUDINARY_API_SECRET = '';
  }
});

test('frontend catalog includes animals in care and exposes only approximate public shelter areas', async () => {
  const response = await request(app).get('/api/v1/animals?limit=100').expect(200);
  const caredFor = response.body.data.find((a: { status: string }) => a.status === 'sheltered');
  assert(caredFor); assert(caredFor.report._id); assert(caredFor.photoUrl.startsWith('https://'));
  const registered = await Shelter.findOne({ owner: host.id }); assert(registered);
  await Shelter.updateOne({ _id: registered._id }, { $set: { capacity: 3, location: { type: 'Point', coordinates: [77.234567, 28.612345] } } });
  const directory = await request(app).get('/api/v1/shelters').expect(200);
  const publicShelter = directory.body.data.find((s: { _id: string }) => s._id === registered.id);
  assert(publicShelter); assert.equal(publicShelter.address, undefined); assert.equal(publicShelter.location, undefined);
  assert.deepEqual(publicShelter.mapLocation.coordinates, [77.23, 28.61]);
  const rewards = await request(app).get('/api/v1/rewards').set('Authorization', bearer(host)).expect(200);
  assert.equal(rewards.body.data.length, 1);
  const unrelated = await request(app).get('/api/v1/rewards').set('Authorization', bearer(outsider)).expect(200);
  assert.equal(unrelated.body.data.length, 0);
});

test('assistance pledges persist in animal history and notify the reporter without claiming fulfillment', async () => {
  const report = await Report.findOne({ reporter: reporter.id }); assert(report);
  const before = (await Animal.findById(report.animal))?.status;
  await request(app).post(`/api/v1/reports/${report.id}/assistance`).send({ type: 'transport', note: 'Can provide evening transport to shelter' }).expect(401);
  const response = await request(app).post(`/api/v1/reports/${report.id}/assistance`).set('Authorization', bearer(outsider)).send({ type: 'transport', note: 'Can provide evening transport to shelter' }).expect(201);
  assert.equal(response.body.data.status, 'pledged'); assert.equal(response.body.data.contributor, outsider.id);
  assert.equal((await Animal.findById(report.animal))?.status, before);
  const detail = await request(app).get(`/api/v1/animals/${report.animal}`).expect(200);
  assert.equal(detail.body.data.assistance[0].type, 'transport');
  assert(await Notification.exists({ user: reporter.id, type: 'assistance_pledged', entityId: report.id }));
  await request(app).post(`/api/v1/reports/${report.id}/assistance`).set('Authorization', bearer(outsider)).send({ type: 'shelter', note: 'Cannot bypass the placement verification flow' }).expect(400);
});
