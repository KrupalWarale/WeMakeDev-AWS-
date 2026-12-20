import type { RequestHandler } from 'express';
import { User } from '../models/index.js';
import { loginInput, profileInput, registerInput } from '../validators/index.js';
import { hashPassword, verifyPassword } from '../utils/password.js';
import { issueToken } from '../middleware/auth.js';
import { ApiError, requireValue } from '../utils/errors.js';

export const register: RequestHandler = async (req, res) => {
  const input = registerInput.parse(req.body);
  const user = await User.create({ name: input.name, email: input.email, passwordHash: await hashPassword(input.password) });
  res.status(201).json({ data: { user: await User.findById(user.id), token: issueToken(user.id) } });
};
export const login: RequestHandler = async (req, res) => {
  const input = loginInput.parse(req.body);
  const user = await User.findOne({ email: input.email }).select('+passwordHash');
  // Also perform the password derivation for unknown users.
  const valid = await verifyPassword(input.password, user?.passwordHash ?? `${'0'.repeat(32)}:${'0'.repeat(128)}`);
  if (!user || !valid) throw new ApiError(401, 'Invalid email or password', 'UNAUTHORIZED');
  res.json({ data: { user: await User.findById(user.id), token: issueToken(user.id) } });
};
export const me: RequestHandler = async (req, res) => {
  res.json({ data: requireValue(await User.findById(req.user.id).select('+location')) });
};
export const updateMe: RequestHandler = async (req, res) => {
  const input = profileInput.parse(req.body);
  res.json({ data: requireValue(await User.findByIdAndUpdate(req.user.id, { $set: input }, { returnDocument: 'after', runValidators: true }).select('+location')) });
};
