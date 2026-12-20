import { SEED_STATE } from '../data/seed';
import type { AppState } from '../types';

const STORAGE_KEY = 'winter-ledger-state-v1';

export function loadState(): AppState {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return SEED_STATE;
    const parsed = JSON.parse(raw) as Partial<AppState>;
    if (
      !Array.isArray(parsed.animals) ||
      !Array.isArray(parsed.shelters) ||
      !Array.isArray(parsed.transactions) ||
      !Array.isArray(parsed.fundingRequests) ||
      !parsed.user
    ) {
      return SEED_STATE;
    }
    return parsed as AppState;
  } catch {
    return SEED_STATE;
  }
}

export function saveState(state: AppState): void {
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  } catch {
    // Ignore storage quota errors gracefully
  }
}

export function clearState(): void {
  try {
    window.localStorage.removeItem(STORAGE_KEY);
  } catch {
    // Ignore
  }
}
