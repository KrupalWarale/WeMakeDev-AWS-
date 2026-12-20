import type { RequestHandler } from 'express';
import jwt from 'jsonwebtoken';
import { env } from '../config/env.js';
import { User } from '../models/index.js';
import { ApiError } from '../utils/errors.js';

export interface Principal { id: string; roles: string[]; expiresAt?: number }
declare global {
  namespace Express { interface Request { user: Principal } }
}
export async function authenticateToken(token: string): Promise<Principal> {
  let id: string;
  let expiresAt: number;
  try {
    const payload = jwt.verify(token, env.JWT_SECRET, { algorithms: ['HS256'], issuer: 'winter-ledger', audience: 'winter-ledger-client' });
    if (typeof payload === 'string' || !payload.sub || !payload.exp || !/^[a-f\d]{24}$/i.test(payload.sub)) throw new Error();
    id = payload.sub;
    expiresAt = payload.exp * 1000;
  } catch { throw new ApiError(401, 'Invalid or expired access token', 'UNAUTHORIZED'); }
  const user = await User.findById(id);
  if (!user) throw new ApiError(401, 'Account no longer exists', 'UNAUTHORIZED');
  return { id, roles: user.roles, expiresAt };
}
export const authenticate: RequestHandler = async (req, _res, next) => {
  const header = req.headers.authorization;
  if (!header?.startsWith('Bearer ')) throw new ApiError(401, 'Bearer token required', 'UNAUTHORIZED');
  req.user = await authenticateToken(header.slice(7));
  next();
};
export const reviewers: RequestHandler = (req, _res, next) => {
  if (!isReviewer(req.user)) throw new ApiError(403, 'Reviewer access required', 'FORBIDDEN');
  next();
};
export function isReviewer(user: Principal) { return user.roles.some(r => r === 'reviewer' || r === 'admin'); }
export function issueToken(id: string) {
  return jwt.sign({}, env.JWT_SECRET, { subject: id, expiresIn: env.JWT_EXPIRES_IN_SECONDS, algorithm: 'HS256', issuer: 'winter-ledger', audience: 'winter-ledger-client' });
}
