import { MongoMemoryReplSet } from 'mongodb-memory-server';
import mongoose from 'mongoose';
import { createApp } from '../../backend/src/app.js';
import { seedContent, provisionAdmin } from '../../backend/src/seed.js';
import { config, testEmail, testPassword } from './config.js';
const networkFetch = globalThis.fetch;
globalThis.fetch = (input, options) =>
  String(input).startsWith('https://api.github.com/')
    ? Promise.resolve(new Response('{}', { status: 503 }))
    : networkFetch(input, options);
const mongo = await MongoMemoryReplSet.create({
  replSet: { count: 1 },
  binary: { version: '8.3.16' },
});
await mongoose.connect(mongo.getUri('portfolio_e2e'));
await Promise.all(Object.values(mongoose.models).map((model) => model.init()));
await seedContent();
await provisionAdmin(testEmail, testPassword);
const server = createApp(config).listen(config.PORT, '127.0.0.1');
for (const signal of ['SIGINT', 'SIGTERM'])
  process.on(signal, () => {
    server.close(() => {
      void mongoose
        .disconnect()
        .then(() => mongo.stop())
        .then(() => process.exit(0));
    });
  });
