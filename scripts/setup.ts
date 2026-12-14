import 'dotenv/config';
import mongoose from 'mongoose';
import { z } from 'zod';
import { seedContent, provisionAdmin } from '../backend/src/seed.js';
import { readConfig } from '../backend/src/config.js';
const config = readConfig();
if (process.argv.includes('--check')) {
  console.log('Required environment configuration is valid.');
  process.exit(0);
}
await mongoose.connect(config.MONGODB_URI);
try {
  await Promise.all(Object.values(mongoose.models).map((model) => model.init()));
  if (process.argv.includes('--admin')) {
    const email = z.email().parse(config.ADMIN_EMAIL);
    const password = process.env.ADMIN_INITIAL_PASSWORD || '';
    const result = await provisionAdmin(email, password);
    console.log(
      result.created
        ? 'Administrator created. Remove ADMIN_INITIAL_PASSWORD from your environment.'
        : 'Administrator already exists. Password preserved.',
    );
  } else {
    await seedContent();
    console.log('Verified content seeded. Existing records preserved.');
  }
} finally {
  await mongoose.disconnect();
}
