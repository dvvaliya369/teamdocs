import { eq } from 'drizzle-orm';
import { cookies } from 'next/headers';
import { redirect } from 'next/navigation';

import { db } from '@/db';
import { users } from '@/db/schema';

import { SESSION_COOKIE, verifySessionToken } from './session';

export type CurrentUser = {
  id: string;
  name: string;
  email: string;
  color: string;
};

/**
 * Reads the session cookie, verifies it, and loads the user. Returns null for
 * a missing, expired, tampered, or orphaned session.
 */
export async function getCurrentUser(): Promise<CurrentUser | null> {
  const cookieStore = await cookies();
  const token = cookieStore.get(SESSION_COOKIE)?.value;

  if (!token) return null;

  const userId = await verifySessionToken(token);
  if (!userId) return null;

  const [user] = await db
    .select({
      id: users.id,
      name: users.name,
      email: users.email,
      color: users.color,
    })
    .from(users)
    .where(eq(users.id, userId))
    .limit(1);

  return user ?? null;
}

/** Page-level guard: redirects to the sign-in screen when there is no session. */
export async function requireUser(): Promise<CurrentUser> {
  const user = await getCurrentUser();

  if (!user) {
    redirect('/login');
  }

  return user;
}
