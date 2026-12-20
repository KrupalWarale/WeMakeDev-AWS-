export type ViewId = 'home' | 'map' | 'report' | 'shelters' | 'donate' | 'about' | 'profile';

export type CityId = 'delhi' | 'chandigarh' | 'jaipur' | 'shimla';

export type Species = 'dog' | 'cat';

export type AnimalStatus = 'urgent' | 'needs_shelter' | 'sheltered';

export type AssistanceType = 'shelter' | 'food_blankets' | 'vet_visit' | 'transport';

export interface HistoryEntry {
  id: string;
  date: string;
  title: string;
  actor: string;
  note: string;
  kind: 'report' | 'shelter' | 'care' | 'verification' | 'assistance';
}

export interface CareUpdate {
  id: string;
  date: string;
  author: string;
  role: string;
  note: string;
  tempC?: number;
  verified: boolean;
}

export interface AnimalProfile {
  reportId?: string;
  activePlacementId?: string;
  id: string;
  code: string;
  name: string;
  species: Species;
  breedNote: string;
  ageEstimate: string;
  status: AnimalStatus;
  city: CityId;
  neighborhood: string;
  landmark: string;
  lat: number;
  lng: number;
  photoUrl: string;
  photoAlt: string;
  reportedAt: string;
  reportedBy: string;
  reportedByUserId: string;
  nightTempC: number;
  conditionSummary: string;
  immediateNeeds: string[];
  shelterId?: string;
  shelterName?: string;
  fundingGoalINR: number;
  fundingRaisedINR: number;
  escrowAddress: string;
  aiEvidenceNote: string;
  history: HistoryEntry[];
  updates: CareUpdate[];
}

export type ShelterKind =
  | 'Home Verandah'
  | 'NGO Kennel'
  | 'Shop Alcove'
  | 'Community Courtyard'
  | 'Garage Enclosure';

export interface ShelterSpace {
  approximateLocation?: boolean;
  id: string;
  code: string;
  name: string;
  kind: ShelterKind;
  hostName: string;
  hostUserId: string;
  city: CityId;
  neighborhood: string;
  addressHint: string;
  lat: number;
  lng: number;
  photoUrl: string;
  photoAlt: string;
  totalCapacity: number;
  occupied: number;
  acceptsSpecies: ('dog' | 'cat')[];
  availableFrom: string;
  availableUntil: string;
  maxDurationDays: number;
  amenities: string[];
  careSupportNote: string;
  isAccepting: boolean;
  verified: boolean;
}

export type LedgerTxType = 'donation' | 'disbursement' | 'escrow_lock';

export interface VerificationBreakdown {
  evidenceScore: number; // 0-40
  historyScore: number; // 0-30
  costReasonableness: number; // 0-30
  totalScore: number; // 0-100
  summary: string;
  recommendedTrancheINR: number;
  verdict: 'Approved for release' | 'Partial tranche approved' | 'Needs more evidence';
}

export interface LedgerTransaction {
  id: string;
  date: string;
  refCode: string;
  type: LedgerTxType;
  targetType: 'animal' | 'community_fund' | 'shelter';
  targetId?: string;
  targetLabel: string;
  partyName: string;
  amountINR: number;
  paymentMethod?: 'UPI' | 'Card' | 'Net Banking' | 'Smart Contract';
  txHash: string;
  blockNumber: number;
  status: 'Confirmed' | 'Escrowed' | 'Released';
  note: string;
  verification?: VerificationBreakdown;
}

export type ExpenseCategory =
  | 'Warm bedding & insulation'
  | 'Daily winter rations'
  | 'Veterinary & deworming'
  | 'Post-injury shelter care'
  | 'Transport & rescue gear';

export interface FundingRequest {
  id: string;
  refCode: string;
  date: string;
  requesterName: string;
  shelterId: string;
  shelterName: string;
  animalId?: string;
  animalLabel: string;
  category: ExpenseCategory;
  amountRequestedINR: number;
  evidenceSummary: string;
  receiptAttached: boolean;
  receiptName?: string;
  priorCareLogsCount: number;
  status: 'Approved for release' | 'Partial tranche approved' | 'Needs more evidence';
  evaluation: VerificationBreakdown;
}

export interface RewardEntry {
  id: string;
  date: string;
  title: string;
  animalCode: string;
  detail: string;
  points: number;
}

export interface UserProfile {
  rewardPoints?: number;
  roles?: string[];
  id: string;
  name: string;
  city: CityId;
  role: string;
  memberSince: string;
  verifiedHost: boolean;
  email: string;
  phone: string;
  bio: string;
  rewards: RewardEntry[];
}

export interface CityConfig {
  id: CityId;
  label: string;
  state: string;
  lat: number;
  lng: number;
  zoom: number;
  avgNightTempC: number;
  advisory: string;
}

export interface MapFilters {
  mode: 'all' | 'animals' | 'shelters';
  city: CityId | 'all';
  status: AnimalStatus | 'all';
  species: Species | 'all';
  query: string;
}

export interface AppState {
  animals: AnimalProfile[];
  shelters: ShelterSpace[];
  transactions: LedgerTransaction[];
  fundingRequests: FundingRequest[];
  user: UserProfile;
}
