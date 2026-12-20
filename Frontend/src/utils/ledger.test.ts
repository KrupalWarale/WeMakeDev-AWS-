import test from 'node:test';
import assert from 'node:assert/strict';
import {
  computeEscrowSplit,
  computeWarmthKit,
  createLedgerHash,
  evaluateFundingRequest,
  filterEntities,
  formatCoords,
  formatINR,
  getOpenBeds,
  validateReportInput,
  validateShelterInput,
} from './ledger';
import type { AnimalProfile, ShelterSpace } from '../types';

const sampleAnimals: AnimalProfile[] = [
  {
    id: 'a1',
    code: 'WL-DL-01',
    name: 'Sheru',
    species: 'dog',
    breedNote: 'Indie pariah',
    ageEstimate: '3 yrs',
    status: 'urgent',
    city: 'delhi',
    neighborhood: 'Hauz Khas',
    landmark: 'Near Deer Park gate',
    lat: 28.5494,
    lng: 77.2001,
    photoUrl: '',
    photoAlt: 'Sheru',
    reportedAt: '2026-12-18',
    reportedBy: 'Rohan Mehta',
    reportedByUserId: 'u2',
    nightTempC: 6,
    conditionSummary: 'Shivering near park entrance',
    immediateNeeds: ['Warm blanket'],
    fundingGoalINR: 4000,
    fundingRaisedINR: 1200,
    escrowAddress: '0xabc',
    aiEvidenceNote: 'Verified photo',
    history: [],
    updates: [],
  },
  {
    id: 'a2',
    code: 'WL-JP-02',
    name: 'Pista',
    species: 'cat',
    breedNote: 'Tortoiseshell domestic',
    ageEstimate: '1.5 yrs',
    status: 'sheltered',
    city: 'jaipur',
    neighborhood: 'C-Scheme',
    landmark: 'Ashok Marg',
    lat: 26.9124,
    lng: 75.7873,
    photoUrl: '',
    photoAlt: 'Pista',
    reportedAt: '2026-12-16',
    reportedBy: 'Ananya Deshmukh',
    reportedByUserId: 'u1',
    nightTempC: 9,
    conditionSummary: 'Resting in lined box',
    immediateNeeds: ['Cat kibble'],
    shelterId: 's1',
    shelterName: 'Haveli Courtyard Nook',
    fundingGoalINR: 2500,
    fundingRaisedINR: 2500,
    escrowAddress: '0xdef',
    aiEvidenceNote: 'Verified shelter check-in',
    history: [],
    updates: [],
  },
];

const sampleShelters: ShelterSpace[] = [
  {
    id: 's1',
    code: 'SH-JP-01',
    name: 'Haveli Courtyard Nook',
    kind: 'Home Verandah',
    hostName: 'Meera Rathore',
    hostUserId: 'u3',
    city: 'jaipur',
    neighborhood: 'C-Scheme',
    addressHint: 'Near Ashok Marg',
    lat: 26.914,
    lng: 75.79,
    photoUrl: '',
    photoAlt: 'Shelter',
    totalCapacity: 4,
    occupied: 1,
    acceptsSpecies: ['cat'],
    availableFrom: '2026-12-01',
    availableUntil: '2027-02-28',
    maxDurationDays: 45,
    amenities: ['Jute boxes'],
    careSupportNote: 'Evening meals included',
    isAccepting: true,
    verified: true,
  },
];

test('formatINR uses Indian numbering format without decimals', () => {
  assert.equal(formatINR(0), '₹0');
  assert.equal(formatINR(2500), '₹2,500');
  assert.equal(formatINR(125000), '₹1,25,000');
});

test('formatCoords formats lat/lng cleanly with hemispheres', () => {
  assert.equal(formatCoords(28.5494, 77.2001), '28.5494°N, 77.2001°E');
});

test('computeEscrowSplit conserves exact rupee total', () => {
  for (const amount of [500, 1000, 1234, 1500, 7777]) {
    const split = computeEscrowSplit(amount);
    assert.equal(split.directCareINR + split.suppliesReserveINR + split.verificationINR, amount);
    assert.ok(split.directCareINR >= split.suppliesReserveINR);
  }
});

test('createLedgerHash is deterministic 34-character hex string', () => {
  const h1 = createLedgerHash('WL-2026-DON-001');
  const h2 = createLedgerHash('WL-2026-DON-001');
  const h3 = createLedgerHash('WL-2026-DON-002');
  assert.equal(h1, h2);
  assert.notEqual(h1, h3);
  assert.match(h1, /^0x[0-9a-f]{32}$/);
});

test('filterEntities handles mode, species, status, city, and text queries', () => {
  const urgentDogs = filterEntities(sampleAnimals, sampleShelters, {
    mode: 'animals',
    city: 'all',
    status: 'urgent',
    species: 'dog',
    query: '',
  });
  assert.equal(urgentDogs.animals.length, 1);
  assert.equal(urgentDogs.animals[0].name, 'Sheru');
  assert.equal(urgentDogs.shelters.length, 0);

  const jaipurCats = filterEntities(sampleAnimals, sampleShelters, {
    mode: 'all',
    city: 'jaipur',
    status: 'all',
    species: 'cat',
    query: 'Ashok',
  });
  assert.equal(jaipurCats.animals.length, 1);
  assert.equal(jaipurCats.shelters.length, 1);
});

test('getOpenBeds never goes below zero', () => {
  assert.equal(getOpenBeds(sampleShelters[0]), 3);
  assert.equal(getOpenBeds({ ...sampleShelters[0], occupied: 10 }), 0);
});

test('evaluateFundingRequest approves well-evidenced benchmark requests and flags weak ones', () => {
  const strong = evaluateFundingRequest({
    category: 'Warm bedding & insulation',
    amountRequestedINR: 3200,
    evidenceSummary: 'Invoice #412 for 6 woollen blankets and 2 jute windbreak rolls delivered 14 Dec.',
    receiptAttached: true,
    priorCareLogsCount: 5,
  });
  assert.equal(strong.verdict, 'Approved for release');
  assert.equal(strong.recommendedTrancheINR, 3200);
  assert.ok(strong.totalScore >= 78);

  const weak = evaluateFundingRequest({
    category: 'Transport & rescue gear',
    amountRequestedINR: 8000,
    evidenceSummary: 'Need funds',
    receiptAttached: false,
    priorCareLogsCount: 0,
  });
  assert.equal(weak.verdict, 'Needs more evidence');
  assert.equal(weak.recommendedTrancheINR, 0);
});

test('form validators reject empty required fields explicitly', () => {
  const badReport = validateReportInput({
    name: '',
    neighborhood: '',
    conditionSummary: 'cold',
    reportedBy: '',
    personalShelter: true,
    shelterDurationDays: 0,
  });
  assert.equal(badReport.valid, false);
  assert.ok(badReport.errors.name);
  assert.ok(badReport.errors.conditionSummary);
  assert.ok(badReport.errors.shelterDurationDays);

  const badShelter = validateShelterInput({
    name: 'Test',
    hostName: 'Host',
    neighborhood: 'Saket',
    totalCapacity: 0,
    maxDurationDays: 10,
    availableFrom: '2026-12-20',
    availableUntil: '2026-12-10',
    acceptsSpecies: [],
  });
  assert.equal(badShelter.valid, false);
  assert.ok(badShelter.errors.totalCapacity);
  assert.ok(badShelter.errors.dates);
  assert.ok(badShelter.errors.acceptsSpecies);
});

test('computeWarmthKit calculates totals, clamps negatives, and conserves escrow split', () => {
  const empty = computeWarmthKit({ blankets: 0, meals: 0, tarps: 0, vetChecks: 0 });
  assert.equal(empty.totalINR, 0);
  assert.equal(empty.animalsWarmed, 0);

  const kit = computeWarmthKit({ blankets: 2, meals: 4, tarps: 1, vetChecks: 1 });
  assert.equal(kit.totalINR, 2 * 350 + 4 * 50 + 600 + 900);
  assert.equal(kit.itemCount, 8);
  assert.ok(kit.animalsWarmed >= 4);
  assert.equal(
    kit.escrow.directCareINR + kit.escrow.suppliesReserveINR + kit.escrow.verificationINR,
    kit.totalINR,
  );

  const clamped = computeWarmthKit({ blankets: -3, meals: 2, tarps: 0, vetChecks: 0 });
  assert.equal(clamped.totalINR, 100);
});

