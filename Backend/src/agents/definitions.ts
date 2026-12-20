import { z } from 'zod';
export const agentNames = ['animal_identity', 'shelter_matching', 'care_verification', 'expense_verification', 'fraud_risk', 'fund_allocation', 'weather_risk'] as const;
export type AgentName = typeof agentNames[number];
export const agentInput = z.object({ agent: z.enum(agentNames), entityType: z.enum(['report', 'placement', 'care', 'funding']), entityId: z.string().regex(/^[a-f\d]{24}$/i) }).strict();
export const resultSchema = z.object({
  summary: z.string().min(1).max(3000), confidence: z.number().min(0).max(1),
  risk: z.enum(['low', 'medium', 'high', 'unknown']),
  recommendation: z.enum(['review', 'request_evidence', 'consider_match', 'prioritize', 'consider_funding']),
  reasons: z.array(z.string().max(500)).max(12),
  candidateIds: z.array(z.string().regex(/^[a-f\d]{24}$/i)).max(10),
  recommendedAmountINR: z.number().int().min(0).nullable(),
}).strict();
export const prompts: Record<AgentName, string> = {
  animal_identity: 'Compare the current report and photos to the supplied animal candidates. Visual similarity is advisory, not proof of identity. Never invent candidates or merge profiles. If uncertain request human review.',
  shelter_matching: 'Rank the supplied shelters for this report using available capacity, supported species and location. Do not reserve a bed or infer private addresses. Only return candidate IDs supplied in context.',
  care_verification: 'Assess supplied arrival or care photographs for consistency and visible care conditions. Do not claim image timestamps, GPS, warmth, or physical welfare are independently verified by appearance alone. Identify missing evidence and require independent review.',
  expense_verification: 'Read the supplied receipt image and expense description. Compare quantities, date, category and amount. Report discrepancies or unreadable evidence. Do not fabricate receipt contents. Do not approve payment.',
  fraud_risk: 'Assess supplied history and exact-image reuse signals for possible inconsistencies. Treat suspicion as a referral, never an accusation. Exact byte matches do not detect edited copies. Do not infer relationships not in evidence.',
  fund_allocation: 'Recommend a fair full or partial care allocation within the supplied request and policy cap. Available donation pool balance is unknown: mark any recommendation conditional on verified funds and independent approvals. Never recommend a transfer or claim authorization.',
  weather_risk: 'Assess the supplied provider forecast and reported animal exposure. Prioritize cold-risk response and suggest shelter needs. Clearly distinguish report claims from observations and do not invent weather values.',
};
