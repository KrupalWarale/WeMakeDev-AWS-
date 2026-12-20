import { after, afterEach, test, mock } from 'node:test';
import assert from 'node:assert/strict';
import { JSDOM } from 'jsdom';
import React from 'react';

const dom = new JSDOM('<!doctype html><html><body></body></html>', { url: 'http://localhost:3000', pretendToBeVisual: true });
Object.assign(globalThis, { window: dom.window, document: dom.window.document, HTMLElement: dom.window.HTMLElement, Element: dom.window.Element, Node: dom.window.Node, File: dom.window.File, FileReader: dom.window.FileReader, FormData: dom.window.FormData, getComputedStyle: dom.window.getComputedStyle, requestAnimationFrame: dom.window.requestAnimationFrame.bind(dom.window), cancelAnimationFrame: dom.window.cancelAnimationFrame.bind(dom.window), IS_REACT_ACT_ENVIRONMENT: true });
Object.defineProperty(globalThis, 'navigator', { value: dom.window.navigator, configurable: true });
Object.assign(globalThis, { Event: dom.window.Event });
dom.window.scrollTo = () => {};
const { render, renderHook, cleanup, fireEvent, screen, waitFor } = await import('@testing-library/react');
const userEvent = (await import('@testing-library/user-event')).default;
const { AuthView } = await import('../src/components/AuthView');
const { ReportView } = await import('../src/components/ReportView');
const { SheltersView } = await import('../src/components/SheltersView');
const { WorkspaceView } = await import('../src/components/WorkspaceView');
const { api, upload, getToken, setToken } = await import('../src/api/client');
const { animalView, shelterView } = await import('../src/api/adapters');
const { useLedger } = await import('../src/api/useLedger');
import type { LedgerSnapshot } from '../src/api/useLedger';
import type { AnimalDTO, ShelterDTO } from '../src/api/types';

const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } });
const empty: LedgerSnapshot = { animals: [], shelters: [], myShelters: [], placements: [], funding: [], notifications: [], rewards: [], user: null };
const me = { _id: '0123456789abcdef01234567', name: 'Asha', email: 'asha@example.com', roles: ['member'], city: 'delhi', bio: '', nearbyNotifications: false, rewardPoints: 0, createdAt: new Date().toISOString() };

afterEach(() => { cleanup(); mock.restoreAll(); window.sessionStorage.clear(); });
after(() => { dom.window.close(); });

test('API uses bearer authentication and multipart upload without a forced JSON header', async () => {
  setToken('test-token');
  let headers: Headers | undefined; let form: FormData | undefined;
  mock.method(globalThis, 'fetch', async (_url: string | URL | Request, options?: RequestInit) => { headers = new Headers(options?.headers); form = options?.body as FormData; return json({ data: { id: 'media-id' } }); });
  const file = new File(['image'], 'animal.png', { type: 'image/png' });
  const result = await upload(file, 'animal');
  assert.equal(result.id, 'media-id'); assert.equal(headers?.get('Authorization'), 'Bearer test-token');
  assert.equal(headers?.has('Content-Type'), false); assert.equal(form?.get('purpose'), 'animal');
});

test('401 expires the current session; validation errors remain actionable', async () => {
  setToken('expired-token');
  let expired = false; const listener = () => { expired = true; }; window.addEventListener('winter-ledger:session-expired', listener);
  const fetchMock = mock.method(globalThis, 'fetch', async () => json({ error: { message: 'Expired session' } }, 401));
  try {
    await assert.rejects(() => api('/auth/me'), /Expired session/); assert.equal(getToken(), null); assert.equal(expired, true);
    fetchMock.mock.mockImplementation(async () => json({ error: { message: 'Invalid request', details: [{ path: ['password'], message: 'Too short' }] } }, 400));
    await assert.rejects(() => api('/auth/register'), /password: Too short/);
  } finally { window.removeEventListener('winter-ledger:session-expired', listener); }
});

test('catalog adapters retain real identities and hide unconfigured financial state', () => {
  const animal = animalView({ _id: '0123456789abcdef01234568', name: 'Bhura', species: 'dog', breedNote: '', ageEstimate: 'Unknown', status: 'needs_shelter', reporter: me._id, photoUrl: 'https://example.com/animal.jpg', createdAt: me.createdAt,
    report: { _id: '0123456789abcdef01234569', animal: '0123456789abcdef01234568', reporter: me._id, photo: 'photo', location: { type: 'Point', coordinates: [77.2, 28.6] }, city: 'Delhi', neighborhood: 'Lodhi', condition: 'Needs a warm shelter', needs: ['shelter'], status: 'open', createdAt: me.createdAt } } as AnimalDTO);
  assert.equal(animal.id, '0123456789abcdef01234568'); assert.equal(animal.reportId, '0123456789abcdef01234569');
  assert.equal(animal.lat, 28.6); assert.equal(animal.lng, 77.2); assert.equal(animal.escrowAddress, ''); assert.equal(Number.isNaN(animal.nightTempC), true);
  const shelter = shelterView({ _id: '0123456789abcdef01234570', owner: me._id, name: 'Warm shelter', kind: 'Home Verandah', city: 'Delhi', neighborhood: 'Lodhi', mapLocation: { type: 'Point', coordinates: [77.2, 28.6] }, photo: 'photo', capacity: 2, occupied: 0, species: ['dog'], accepting: true, verified: false, availableFrom: me.createdAt, availableUntil: new Date(Date.now() + 86400000).toISOString() } as ShelterDTO);
  assert.equal(shelter.approximateLocation, true); assert.equal(shelter.addressHint, 'Exact address is private'); assert.equal(shelter.verified, false);
});

test('authentication form displays server failures and passes the server token after success', async () => {
  const user = userEvent.setup(); const tokens: string[] = [];
  const fetchMock = mock.method(globalThis, 'fetch', async () => json({ error: { message: 'Invalid email or password' } }, 401));
  render(<AuthView onSuccess={token => tokens.push(token)} />);
  await user.type(screen.getByLabelText('Email'), me.email); await user.type(screen.getByLabelText('Password'), 'a-test-password-123');
  await user.click(screen.getByRole('button', { name: /^Sign in$/ }));
  assert.equal((await screen.findByRole('alert')).textContent, 'Invalid email or password'); assert.equal(tokens.length, 0);
  fetchMock.mock.mockImplementation(async () => json({ data: { token: 'server-token', user: me } }));
  await user.click(screen.getByRole('button', { name: /^Sign in$/ }));
  await waitFor(() => assert.deepEqual(tokens, ['server-token']));
});

test('report submission requires a live photo and retains entered fields after server failure', async () => {
  const user = userEvent.setup(); let submitted = 0;
  const stop = mock.fn();
  Object.defineProperty(navigator, 'mediaDevices', { configurable: true, value: { getUserMedia: async () => ({ active: true, getTracks: () => [{ stop }] }) } });
  mock.method(dom.window.HTMLMediaElement.prototype, 'play', async () => {});
  mock.method(dom.window.HTMLCanvasElement.prototype, 'getContext', (() => ({ drawImage() {} })) as any);
  mock.method(dom.window.HTMLCanvasElement.prototype, 'toBlob', (callback: BlobCallback) => callback(new dom.window.Blob(['camera'], { type: 'image/jpeg' })));

  const { container } = render(<ReportView defaultReporterName="Asha" defaultReporterId={me._id} onSubmitReport={async (_animal, _personal, file) => { submitted++; assert.match(file.name, /^live-animal-.*\.jpg$/); assert.equal(file.type, 'image/jpeg'); throw new Error('Upload service unavailable'); }} />);
  fireEvent.submit(container.querySelector('form')!); assert.match(screen.getByRole('alert').textContent ?? '', /Take a live animal photo/); assert.equal(submitted, 0);
  await user.type(screen.getByLabelText('Identifier or name *'), 'Bhura');
  await user.type(screen.getByLabelText('Condition & shelter notes *'), 'Shivering near the park gate');
  assert.equal(container.querySelector('input[type="file"]'), null);
  await user.click(screen.getByRole('button', { name: 'Enable camera' }));
  const video = container.querySelector('video')!;
  Object.defineProperty(video, 'videoWidth', { configurable: true, value: 1280 });
  Object.defineProperty(video, 'videoHeight', { configurable: true, value: 960 });
  fireEvent.loadedMetadata(video);
  await user.click(screen.getByRole('button', { name: 'Take live photo' }));
  await screen.findByText(/Live photo captured/);
  assert.equal(stop.mock.callCount(), 1);
  await user.click(screen.getByRole('button', { name: 'Continue to location' }));
  fireEvent.change(container.querySelector('#rep-locality')!, { target: { value: 'Lodhi' } });
  await user.click(screen.getByRole('button', { name: 'Continue to action' }));
  await user.click(screen.getByRole('button', { name: 'Publish report to map' }));
  assert.match((await screen.findByRole('alert')).textContent ?? '', /Upload service unavailable/); assert.equal(submitted, 1);
  await user.click(screen.getByRole('button', { name: 'Animal & Photo' }));
  assert.equal((screen.getByLabelText('Identifier or name *') as HTMLInputElement).value, 'Bhura');
  await user.click(screen.getByRole('button', { name: 'Retake photo' }));
  await user.click(screen.getByRole('button', { name: 'Cancel camera' }));
  fireEvent.submit(container.querySelector('form')!);
  assert.match(screen.getByRole('alert').textContent ?? '', /Take a live animal photo/);
  assert.equal(submitted, 1);
  assert.equal(stop.mock.callCount(), 2);
});

test('camera permission failures block reports without a file upload fallback', async () => {
  Object.defineProperty(navigator, 'mediaDevices', { configurable: true, value: { getUserMedia: async () => { throw new Error('Camera permission is required.'); } } });
  const user = userEvent.setup();
  const { container } = render(<ReportView defaultReporterName="Asha" defaultReporterId={me._id} onSubmitReport={async () => { assert.fail('Must not submit'); }} />);
  await user.click(screen.getByRole('button', { name: 'Enable camera' }));
  assert.match((await screen.findByRole('alert')).textContent ?? '', /Camera permission is required/);
  assert.equal(container.querySelector('input[type="file"]'), null);
  await user.click(screen.getByRole('button', { name: 'Continue to location' }));
  assert.ok(screen.getByText('Take a live animal photo before continuing.'));
});

test('camera requests resolving after leaving the form stop their tracks', async () => {
  let resolve!: (stream: MediaStream) => void;
  const stop = mock.fn();
  Object.defineProperty(navigator, 'mediaDevices', { configurable: true, value: { getUserMedia: () => new Promise<MediaStream>(done => { resolve = done; }) } });
  const user = userEvent.setup();
  const { unmount } = render(<ReportView defaultReporterName="Asha" defaultReporterId={me._id} onSubmitReport={async () => {}} />);
  await user.click(screen.getByRole('button', { name: 'Enable camera' }));
  unmount();
  resolve({ getTracks: () => [{ stop }] } as unknown as MediaStream);
  await waitFor(() => assert.equal(stop.mock.callCount(), 1));
});

test('shelter registration requires a real photo and private address before posting', () => {
  let submitted = false;
  const { container } = render(<SheltersView shelters={[]} defaultHostName="Asha" defaultHostId={me._id} onRegisterShelter={async () => { submitted = true; }} onJumpToMap={() => {}} />);
  fireEvent.submit(container.querySelector('form')!);
  assert.match(screen.getByRole('alert').textContent ?? '', /photograph/); assert.equal(submitted, false);
});

test('public data loading uses API state and never falls back to seeded animals on failure', async () => {
  mock.method(globalThis, 'fetch', async () => json({ error: { message: 'Database unavailable' } }, 503));
  const { result } = renderHook(() => useLedger());
  await waitFor(() => assert.equal(result.current.loading, false));
  assert.equal(result.current.error, 'Database unavailable'); assert.deepEqual(result.current.snapshot.animals, []);
  assert.equal(result.current.snapshot.user, null);
});

test('workspace saves profile settings to the API and shows no fabricated rewards', async () => {
  const user = userEvent.setup(); const writes: { path: string; body: unknown }[] = [];
  mock.method(globalThis, 'fetch', async (url: string | URL | Request, options?: RequestInit) => { writes.push({ path: String(url), body: JSON.parse(String(options?.body)) }); return json({ data: me }); });
  render(<WorkspaceView snapshot={{ ...empty, user: me }} live={false} refresh={async () => {}} signOut={() => {}} jumpToAnimal={() => {}} openShelters={() => {}} />);
  await user.clear(screen.getByLabelText('City')); await user.type(screen.getByLabelText('City'), 'Shimla');
  await user.click(screen.getByRole('button', { name: 'Save profile' }));
  await waitFor(() => assert.equal(writes.length, 1));
  assert.equal(writes[0].path, '/api/v1/auth/me'); assert.equal((writes[0].body as { city: string }).city, 'Shimla');
  assert(screen.getByText(/0 verified contribution points/)); assert.equal((screen.getByRole('button', { name: 'Submit for review' }) as HTMLButtonElement).disabled, true);
});

test('a late unauthorized response cannot clear a newer signed-in session', async () => {
  setToken('old-token'); let resolve!: (value: Response) => void;
  mock.method(globalThis, 'fetch', () => new Promise<Response>(done => { resolve = done; }));
  const pending = api('/auth/me'); setToken('new-token'); resolve(json({ error: { message: 'Old token expired' } }, 401));
  await assert.rejects(() => pending, /Old token expired/); assert.equal(getToken(), 'new-token');
});

test('review workspace submits financial votes and agent assessments to their backend routes', async () => {
  const user = userEvent.setup(); const writes: { path: string; body: Record<string, unknown> }[] = [];
  const requestId = '0123456789abcdef01234580';
  mock.method(globalThis, 'fetch', async (url: string | URL | Request, options?: RequestInit) => {
    writes.push({ path: String(url), body: JSON.parse(String(options?.body)) });
    return json({ data: String(url).endsWith('/agents/assessments') ? { _id: 'assessment', agent: 'fund_allocation', model: 'test-model', status: 'advisory', result: { summary: 'Independent review is still required', confidence: 0.8, risk: 'low', recommendation: 'consider_funding', reasons: ['Evidence assessed'], candidateIds: [], recommendedAmountINR: 900 } } : {} });
  });
  render(<WorkspaceView snapshot={{ ...empty, user: { ...me, roles: ['member', 'reviewer'] }, funding: [{ _id: requestId, requester: '0123456789abcdef01234581', animal: '0123456789abcdef01234582', placement: '0123456789abcdef01234583', category: 'food', amountINR: 1200, description: 'Winter food expense claim', incurredAt: me.createdAt, receipt: '0123456789abcdef01234584', expenseKey: 'vendor-invoice-001', status: 'pending_review', reviews: [], createdAt: me.createdAt }] }} live={false} refresh={async () => {}} signOut={() => {}} jumpToAnimal={() => {}} openShelters={() => {}} />);
  await user.clear(screen.getByLabelText('Approved amount (INR)')); await user.type(screen.getByLabelText('Approved amount (INR)'), '900');
  await user.type(screen.getByLabelText('Review note'), 'Reviewed receipt and care records independently');
  await user.click(screen.getByRole('button', { name: 'Record financial review' }));
  await waitFor(() => assert.equal(writes.length, 1));
  assert.equal(writes[0].path, `/api/v1/funding/${requestId}/reviews`); assert.equal(writes[0].body.amountINR, 900); assert.equal(writes[0].body.decision, 'approve');
  await waitFor(() => assert.equal((screen.getByRole('button', { name: 'fund allocation' }) as HTMLButtonElement).disabled, false));
  await user.click(screen.getByRole('button', { name: 'fund allocation' }));
  await screen.findByText('Independent review is still required');
  assert.equal(writes[1].path, '/api/v1/agents/assessments'); assert.equal(writes[1].body.entityType, 'funding'); assert.equal(writes[1].body.entityId, requestId);
});
