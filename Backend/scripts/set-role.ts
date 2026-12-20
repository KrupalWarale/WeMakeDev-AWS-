import mongoose from 'mongoose';
import { connectDatabase } from '../src/config/database.js';
import { User } from '../src/models/index.js';

const [email, role] = process.argv.slice(2);
if (!email || !['member', 'reviewer', 'admin'].includes(role)) {
  console.error('Usage: npm run user:role -- user@example.com reviewer'); process.exit(1);
}
try {
  await connectDatabase();
  const user = await User.findOneAndUpdate({ email: email.toLowerCase() }, { $set: { roles: role === 'member' ? ['member'] : ['member', role] } }, { returnDocument: 'after' });
  if (!user) throw new Error('Account not found; register first');
  console.log(`Updated account role to ${role}`);
} catch (error) { console.error(error instanceof Error ? error.message : 'Role update failed'); process.exitCode = 1; }
finally { await mongoose.disconnect(); }
