import type {
  AnimalProfile,
  AnimalStatus,
  ExpenseCategory,
  MapFilters,
  ShelterSpace,
  VerificationBreakdown,
} from '../types';

/**
 * Formats a numeric value as Indian Rupees (INR) using the Indian grouping system.
 */
export function formatINR(amount: number): string {
  const safe = Number.isFinite(amount) ? Math.round(amount) : 0;
  return new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    maximumFractionDigits: 0,
  }).format(safe);
}

/**
 * Formats geographic coordinates into a concise archival monospace string.
 */
export function formatCoords(lat: number, lng: number): string {
  const ns = lat >= 0 ? 'N' : 'S';
  const ew = lng >= 0 ? 'E' : 'W';
  return `${Math.abs(lat).toFixed(4)}°${ns}, ${Math.abs(lng).toFixed(4)}°${ew}`;
}

/**
 * Deterministic lightweight hash generator to simulate an immutable ledger tx hash.
 */
export function createLedgerHash(seed: string): string {
  let h1 = 0xdeadbeef ^ seed.length;
  let h2 = 0x41c6ce57 ^ seed.length;
  for (let i = 0; i < seed.length; i++) {
    const ch = seed.charCodeAt(i);
    h1 = Math.imul(h1 ^ ch, 2654435761);
    h2 = Math.imul(h2 ^ ch, 1597334677);
  }
  h1 = Math.imul(h1 ^ (h1 >>> 16), 2246822507) ^ Math.imul(h2 ^ (h2 >>> 13), 3266489909);
  h2 = Math.imul(h2 ^ (h2 >>> 16), 2246822507) ^ Math.imul(h1 ^ (h1 >>> 13), 3266489909);
  const partA = (h1 >>> 0).toString(16).padStart(8, '0');
  const partB = (h2 >>> 0).toString(16).padStart(8, '0');
  const partC = ((h1 ^ h2) >>> 0).toString(16).padStart(8, '0');
  const partD = ((h1 + h2) >>> 0).toString(16).padStart(8, '0');
  return `0x${partA}${partB}${partC}${partD}`;
}

export interface EscrowSplit {
  directCareINR: number;
  suppliesReserveINR: number;
  verificationINR: number;
}

/**
 * Splits a donation cleanly into direct care (92%), winter supplies reserve (5%),
 * and field verification (3%), ensuring exact integer conservation.
 */
export function computeEscrowSplit(amountINR: number): EscrowSplit {
  const safe = Math.max(0, Math.round(amountINR));
  const suppliesReserveINR = Math.round(safe * 0.05);
  const verificationINR = Math.round(safe * 0.03);
  const directCareINR = safe - suppliesReserveINR - verificationINR;
  return {
    directCareINR,
    suppliesReserveINR,
    verificationINR,
  };
}

/**
 * Returns human-readable status labels (never rely on color alone).
 */
export function getStatusLabel(status: AnimalStatus): string {
  switch (status) {
    case 'urgent':
      return 'Urgent Exposure';
    case 'needs_shelter':
      return 'Needs Shelter';
    case 'sheltered':
      return 'Sheltered';
  }
}

export function getStatusColor(status: AnimalStatus): string {
  switch (status) {
    case 'urgent':
      return '#E86B5A';
    case 'needs_shelter':
      return '#F5AD28';
    case 'sheltered':
      return '#52C07D';
  }
}

/**
 * Filters animals and shelters based on the active map toolbar state.
 */
export function filterEntities(
  animals: AnimalProfile[],
  shelters: ShelterSpace[],
  filters: MapFilters,
): { animals: AnimalProfile[]; shelters: ShelterSpace[] } {
  const q = filters.query.trim().toLowerCase();

  const filteredAnimals =
    filters.mode === 'shelters'
      ? []
      : animals.filter((a) => {
          if (filters.city !== 'all' && a.city !== filters.city) return false;
          if (filters.status !== 'all' && a.status !== filters.status) return false;
          if (filters.species !== 'all' && a.species !== filters.species) return false;
          if (q) {
            const haystack = [
              a.name,
              a.code,
              a.neighborhood,
              a.landmark,
              a.breedNote,
              a.conditionSummary,
              a.city,
              a.reportedBy,
              a.shelterName ?? '',
            ]
              .join(' ')
              .toLowerCase();
            if (!haystack.includes(q)) return false;
          }
          return true;
        });

  const filteredShelters =
    filters.mode === 'animals'
      ? []
      : shelters.filter((s) => {
          if (filters.city !== 'all' && s.city !== filters.city) return false;
          if (filters.species !== 'all' && !s.acceptsSpecies.includes(filters.species)) {
            return false;
          }
          if (q) {
            const haystack = [
              s.name,
              s.code,
              s.hostName,
              s.neighborhood,
              s.addressHint,
              s.kind,
              s.city,
              s.amenities.join(' '),
            ]
              .join(' ')
              .toLowerCase();
            if (!haystack.includes(q)) return false;
          }
          return true;
        });

  return { animals: filteredAnimals, shelters: filteredShelters };
}

export function getOpenBeds(shelter: ShelterSpace): number {
  return Math.max(0, shelter.totalCapacity - shelter.occupied);
}

const CATEGORY_BENCHMARK_INR: Record<ExpenseCategory, number> = {
  'Warm bedding & insulation': 3500,
  'Daily winter rations': 4000,
  'Veterinary & deworming': 5500,
  'Post-injury shelter care': 6500,
  'Transport & rescue gear': 2500,
};

/**
 * Deterministic evidence-based evaluator simulating Winter Ledger's AI
 * care-verification and smart-contract tranche allocator.
 */
export function evaluateFundingRequest(input: {
  category: ExpenseCategory;
  amountRequestedINR: number;
  evidenceSummary: string;
  receiptAttached: boolean;
  priorCareLogsCount: number;
}): VerificationBreakdown {
  const cleanSummary = input.evidenceSummary.trim();
  const benchmark = CATEGORY_BENCHMARK_INR[input.category];

  // Evidence completeness (0 - 40)
  let evidenceScore = 0;
  if (input.receiptAttached) evidenceScore += 22;
  if (cleanSummary.length >= 40) evidenceScore += 14;
  else if (cleanSummary.length >= 18) evidenceScore += 8;
  else if (cleanSummary.length > 0) evidenceScore += 3;
  if (/\d/.test(cleanSummary)) evidenceScore += 4; // includes quantity/date/bill detail
  evidenceScore = Math.min(40, evidenceScore);

  // Care history score (0 - 30)
  const historyScore = Math.min(30, 8 + Math.max(0, input.priorCareLogsCount) * 4);

  // Cost reasonableness vs regional winter benchmark (0 - 30)
  const ratio = benchmark > 0 ? input.amountRequestedINR / benchmark : 2;
  let costReasonableness = 30;
  if (ratio <= 1.0) costReasonableness = 30;
  else if (ratio <= 1.25) costReasonableness = 24;
  else if (ratio <= 1.6) costReasonableness = 16;
  else costReasonableness = 9;

  const totalScore = evidenceScore + historyScore + costReasonableness;

  let verdict: VerificationBreakdown['verdict'];
  let recommendedTrancheINR: number;
  let summary: string;

  if (totalScore >= 78) {
    verdict = 'Approved for release';
    recommendedTrancheINR = Math.round(input.amountRequestedINR);
    summary =
      'Receipt evidence, active care history, and requested INR cost align with regional winter benchmarks.';
  } else if (totalScore >= 52) {
    verdict = 'Partial tranche approved';
    recommendedTrancheINR = Math.round(input.amountRequestedINR * 0.6);
    summary =
      'Initial 60% tranche cleared for immediate winter care; remaining 40% awaits itemized bill or follow-up photo.';
  } else {
    verdict = 'Needs more evidence';
    recommendedTrancheINR = 0;
    summary =
      'Please attach a vet or vendor bill and include care quantities/dates before funds can unlock from escrow.';
  }

  return {
    evidenceScore,
    historyScore,
    costReasonableness,
    totalScore,
    summary,
    recommendedTrancheINR,
    verdict,
  };
}

export interface ValidationResult {
  valid: boolean;
  errors: Record<string, string>;
}

export function validateReportInput(input: {
  name: string;
  neighborhood: string;
  conditionSummary: string;
  reportedBy: string;
  personalShelter: boolean;
  shelterDurationDays?: number;
}): ValidationResult {
  const errors: Record<string, string> = {};
  if (!input.name.trim()) {
    errors.name = 'Enter a temporary name or identifier for the animal.';
  }
  if (!input.neighborhood.trim()) {
    errors.neighborhood = 'Specify the neighborhood or locality.';
  }
  if (input.conditionSummary.trim().length < 15) {
    errors.conditionSummary = 'Describe the animal’s condition in at least 15 characters.';
  }
  if (!input.reportedBy.trim()) {
    errors.reportedBy = 'Enter your name so nearby responders can coordinate.';
  }
  if (input.personalShelter && (!input.shelterDurationDays || input.shelterDurationDays < 1)) {
    errors.shelterDurationDays = 'Enter how many days you can provide shelter (at least 1).';
  }
  return { valid: Object.keys(errors).length === 0, errors };
}

export function validateShelterInput(input: {
  name: string;
  hostName: string;
  neighborhood: string;
  totalCapacity: number;
  maxDurationDays: number;
  availableFrom: string;
  availableUntil: string;
  acceptsSpecies: ('dog' | 'cat')[];
}): ValidationResult {
  const errors: Record<string, string> = {};
  if (!input.name.trim()) {
    errors.name = 'Give your shelter space a clear local name.';
  }
  if (!input.hostName.trim()) {
    errors.hostName = 'Enter the host or organization name.';
  }
  if (!input.neighborhood.trim()) {
    errors.neighborhood = 'Enter the locality or sector.';
  }
  if (!Number.isFinite(input.totalCapacity) || input.totalCapacity < 1) {
    errors.totalCapacity = 'Capacity must be at least 1 animal.';
  }
  if (!Number.isFinite(input.maxDurationDays) || input.maxDurationDays < 1) {
    errors.maxDurationDays = 'Duration must be at least 1 day.';
  }
  if (!input.availableFrom || !input.availableUntil) {
    errors.dates = 'Select both start and end availability dates.';
  } else if (input.availableUntil < input.availableFrom) {
    errors.dates = 'End date cannot be earlier than start date.';
  }
  if (input.acceptsSpecies.length === 0) {
    errors.acceptsSpecies = 'Select at least one supported species.';
  }
  return { valid: Object.keys(errors).length === 0, errors };
}

export interface WarmthKitCounts {
  blankets: number;
  meals: number;
  tarps: number;
  vetChecks: number;
}

export const WARMTH_KIT_UNIT_INR: Record<keyof WarmthKitCounts, number> = {
  blankets: 350,
  meals: 50,
  tarps: 600,
  vetChecks: 900,
};

export interface WarmthKitSummary {
  totalINR: number;
  itemCount: number;
  animalsWarmed: number;
  escrow: EscrowSplit;
}

/**
 * Computes exact INR total, smart-contract escrow split, and estimated animals helped
 * for the interactive winter warmth kit builder.
 */
export function computeWarmthKit(counts: WarmthKitCounts): WarmthKitSummary {
  const b = Math.max(0, Math.round(counts.blankets));
  const m = Math.max(0, Math.round(counts.meals));
  const t = Math.max(0, Math.round(counts.tarps));
  const v = Math.max(0, Math.round(counts.vetChecks));
  const totalINR =
    b * WARMTH_KIT_UNIT_INR.blankets +
    m * WARMTH_KIT_UNIT_INR.meals +
    t * WARMTH_KIT_UNIT_INR.tarps +
    v * WARMTH_KIT_UNIT_INR.vetChecks;
  const itemCount = b + m + t + v;
  const weightedReach = b * 1 + m * 0.25 + t * 2 + v * 1;
  const animalsWarmed = itemCount === 0 ? 0 : Math.max(1, Math.round(weightedReach));
  return {
    totalINR,
    itemCount,
    animalsWarmed,
    escrow: computeEscrowSplit(totalINR),
  };
}

