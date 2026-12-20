export interface Point { type: 'Point'; coordinates: [number, number] }
export interface UserDTO {
  _id: string; name: string; email: string; roles: string[]; bio: string; city: string;
  location?: Point; nearbyNotifications: boolean; rewardPoints: number; createdAt: string;
}
export interface ReportDTO {
  _id: string; animal: string; reporter: string; photo: string; location: Point;
  city: string; neighborhood: string; condition: string; needs: string[]; status: string; createdAt: string;
  landmark?: string; estimatedNightTempC?: number;
}
export interface AnimalDTO {
  _id: string; name: string; species: 'dog' | 'cat'; breedNote: string; ageEstimate: string;
  status: 'urgent' | 'needs_shelter' | 'sheltered' | 'adopted'; reporter: string;
  activePlacement?: string; report: ReportDTO | null; photoUrl: string; createdAt: string;
}
export interface ShelterDTO {
  _id: string; owner: string; name: string; kind: string; city: string; neighborhood: string;
  address?: string; location?: Point; mapLocation?: Point; photo: string; capacity: number; occupied: number;
  species: ('dog' | 'cat')[]; availableFrom: string; availableUntil: string; accepting: boolean; verified: boolean;
  amenities?: string[]; careSupportNote?: string; maxDurationDays?: number;
}
export interface ReviewDTO { reviewer: string; decision: 'approve' | 'reject'; note: string; amountINR?: number; at: string }
export interface PlacementDTO {
  _id: string; animal: string; report: string; shelter: string; caregiver: string; selfSheltering: boolean;
  status: 'pending' | 'verified' | 'rejected' | 'ended'; evidence: string[]; startsAt: string; endsAt: string;
  verifiedAt?: string; reviews: ReviewDTO[];
}
export interface CareDTO {
  _id: string; animal: string; placement: string; author: string; note: string; photos: string[];
  status: 'pending' | 'verified' | 'rejected'; createdAt: string;
}
export interface FundingDTO {
  _id: string; requester: string; animal: string; placement: string; category: string; amountINR: number;
  approvedAmountINR?: number; description: string; incurredAt: string; receipt: string; expenseKey: string;
  status: 'pending_review' | 'approved' | 'rejected'; reviews: ReviewDTO[]; createdAt: string;
}
export interface NotificationDTO { _id: string; type: string; message: string; entityId: string; readAt?: string; createdAt: string }
export interface RewardDTO { _id: string; animal: string; report: string; points: number; createdAt: string }
export const agentNames = ['animal_identity', 'shelter_matching', 'care_verification', 'expense_verification', 'fraud_risk', 'fund_allocation', 'weather_risk'] as const;
export type AgentName = typeof agentNames[number];
export interface AssessmentDTO {
  _id: string; agent: AgentName; model: string; status: string;
  result: { summary: string; confidence: number; risk: string; recommendation: string; reasons: string[]; candidateIds: string[]; recommendedAmountINR: number | null };
}
