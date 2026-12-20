import type { AnimalDTO, RewardDTO, ShelterDTO, UserDTO } from './types';
import type { AnimalProfile, CityId, ShelterSpace, UserProfile } from '../types';
import { CITIES } from '../data/seed';
export function cityId(value: string): CityId { const city = value.toLowerCase(); return city in CITIES ? city as CityId : 'delhi'; }
export function animalView(animal: AnimalDTO): AnimalProfile {
  const report = animal.report;
  const city = cityId(report?.city ?? 'delhi');
  return {
    id: animal._id, reportId: report?._id, activePlacementId: animal.activePlacement,
    code: `WL-${animal._id.slice(-6).toUpperCase()}`, name: animal.name, species: animal.species,
    breedNote: animal.breedNote, ageEstimate: animal.ageEstimate,
    status: animal.status === 'adopted' ? 'sheltered' : animal.status, city,
    neighborhood: report?.neighborhood ?? '', landmark: report?.landmark ?? '', lat: report?.location.coordinates[1] ?? CITIES[city].lat,
    lng: report?.location.coordinates[0] ?? CITIES[city].lng, photoUrl: animal.photoUrl, photoAlt: animal.name,
    reportedAt: report?.createdAt ?? animal.createdAt, reportedBy: 'Community reporter', reportedByUserId: report?.reporter ?? animal.reporter,
    nightTempC: report?.estimatedNightTempC ?? NaN, conditionSummary: report?.condition ?? '', immediateNeeds: report?.needs ?? [],
    fundingGoalINR: 0, fundingRaisedINR: 0, escrowAddress: '', aiEvidenceNote: animal.activePlacement ? 'A caregiver has accepted this animal. Check placement verification in your workspace.' : 'Report recorded. Independent shelter verification is required.',
    history: report ? [{ id: report._id, date: report.createdAt, title: 'Animal reported', actor: 'Community reporter', note: report.condition, kind: 'report' }] : [], updates: [],
  };
}
export function shelterView(shelter: ShelterDTO): ShelterSpace {
  const city = cityId(shelter.city); const point = shelter.location ?? shelter.mapLocation;
  return {
    id: shelter._id, code: `SH-${shelter._id.slice(-6).toUpperCase()}`, name: shelter.name, kind: shelter.kind as ShelterSpace['kind'],
    hostName: 'Community host', hostUserId: shelter.owner, city, neighborhood: shelter.neighborhood,
    addressHint: shelter.address ?? 'Exact address is private', lat: point?.coordinates[1] ?? CITIES[city].lat,
    lng: point?.coordinates[0] ?? CITIES[city].lng, approximateLocation: !shelter.location,
    photoUrl: '', photoAlt: shelter.name, totalCapacity: shelter.capacity, occupied: shelter.occupied, acceptsSpecies: shelter.species,
    availableFrom: shelter.availableFrom.slice(0, 10), availableUntil: shelter.availableUntil.slice(0, 10),
    maxDurationDays: Math.min(shelter.maxDurationDays ?? 21, Math.max(1, Math.ceil((Date.parse(shelter.availableUntil) - Date.now()) / 86400000))),
    amenities: shelter.amenities ?? [], careSupportNote: shelter.careSupportNote ?? '', isAccepting: shelter.accepting, verified: shelter.verified,
  };
}
export function userView(user: UserDTO, rewards: RewardDTO[]): UserProfile {
  return { id: user._id, name: user.name, city: cityId(user.city), role: user.roles.join(', '), roles: user.roles,
    rewardPoints: user.rewardPoints, memberSince: user.createdAt, verifiedHost: false, email: user.email, phone: '', bio: user.bio,
    rewards: rewards.map(reward => ({ id: reward._id, date: reward.createdAt, title: 'Verified shelter placement', animalCode: `WL-${reward.animal.slice(-6).toUpperCase()}`, detail: 'Independent placement verification completed.', points: reward.points })) };
}
