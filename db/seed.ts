import 'dotenv/config';

import { db, users } from './index';

/**
 * Demo accounts. Stable UUIDs and emails so seeds are re-runnable and so tests
 * and docs can reference a known user. There are no passwords: sign-in is a
 * deliberate user picker (see README).
 */
const demoUsers = [
  {
    id: '11111111-1111-4111-8111-111111111111',
    name: 'Alice Rivera',
    email: 'alice@ajaia.dev',
    color: '#6366f1',
  },
  {
    id: '22222222-2222-4222-8222-222222222222',
    name: 'Bob Okafor',
    email: 'bob@ajaia.dev',
    color: '#10b981',
  },
  {
    id: '33333333-3333-4333-8333-333333333333',
    name: 'Carol Lindqvist',
    email: 'carol@ajaia.dev',
    color: '#f59e0b',
  },
];

async function main() {
  for (const user of demoUsers) {
    await db.insert(users).values(user).onConflictDoNothing();
  }

  const rows = await db
    .select({ id: users.id, name: users.name, email: users.email })
    .from(users)
    .orderBy(users.name);

  console.log(`Seeded ${demoUsers.length} demo users. Users in database:`);
  console.table(rows);
}

main()
  .then(() => process.exit(0))
  .catch((error) => {
    console.error('Seed failed:', error);
    process.exit(1);
  });
