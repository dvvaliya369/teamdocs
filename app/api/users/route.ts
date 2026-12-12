import { asc } from 'drizzle-orm';

import { db } from '@/db';
import { users } from '@/db/schema';

export const dynamic = 'force-dynamic';

/**
 * Public on purpose: this is the teammate picker used before a session exists.
 * It exposes only display data (name, email, avatar tint) for seeded accounts.
 */
export async function GET() {
  try {
    const teammates = await db
      .select({
        id: users.id,
        name: users.name,
        email: users.email,
        color: users.color,
      })
      .from(users)
      .orderBy(asc(users.name));

    return Response.json({ users: teammates });
  } catch (error) {
    console.error('GET /api/users failed', error);

    return Response.json(
      { error: 'Unable to load teammates.' },
      { status: 500 },
    );
  }
}
