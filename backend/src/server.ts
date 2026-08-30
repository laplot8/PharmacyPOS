import { createApp } from './app';
import { connectDb } from './config/db';
import { env } from './config/env';
import { seedRbacAndBootstrapAdmin } from './seed/seedRbac';

async function main(): Promise<void> {
  await connectDb();
  await seedRbacAndBootstrapAdmin();

  const app = createApp();
  app.listen(env.port, () => {
    // eslint-disable-next-line no-console
    console.log(`[server] listening on http://localhost:${env.port}`);
  });
}

main().catch((err) => {
   
  console.error('[server] fatal startup error', err);
  process.exit(1);
});
