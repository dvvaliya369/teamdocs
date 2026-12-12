import { eq } from 'drizzle-orm';
import { cookies } from 'next/headers';
import { z } from 'zod';

import { db } from '@/db';
import { users } from '@/db/schema';
import {
  createSessionToken,
  SESSION_COOKIE,
  SESSION_MAX_AGE,
} from '@/lib/session';

export const dynamic = 'force-dynamic';

const signInSchema = z.object({
  userId: z.uuid(),
});

/**
 * Establishes a session by signing a short JWT with the chosen user id. The
 * client never sees the signing secret or the cookie value (httpOnly).
 */
export async function POST(request: Request) {
  let body: unknown;

  try {
    body = await request.json();
  } catch {
    return Response.json({ error: 'Expected a JSON body.' }, { status: 400 });
  }

  const parsed = signInSchema.safeParse(body);

  if (!parsed.success) {
    return Response.json(
      { error: 'Choose a valid teammate to continue.' },
      { status: 400 },
    );
  }

  try {
    const [user] = await db
      .select({
        id: users.id,
        name: users.name,
        email: users.email,
        color: users.color,
      })
      .from(users)
      .where(eq(users.id, parsed.data.userId))
      .limit(1);

    if (!user) {
      return Response.json(
        { error: 'That teammate no longer exists.' },
        { status: 404 },
      );
    }

    const token = await createSessionToken(user.id);
    const cookieStore = await cookies();

    cookieStore.set({
      name: SESSION_COOKIE,
      value: token,
      httpOnly: true,
      sameSite: 'lax',
      secure: new URL(request.url).protocol === 'https:',
      path: '/',
      maxAge: SESSION_MAX_AGE,
    });

    return Response.json({ user }, { status: 201 });
  } catch (error) {
    console.error('POST /api/session failed', error);

    return Response.json(
      { error: 'Unable to start a session.' },
      { status: 500 },
    );
  }
}

/** Sign out: clearing the cookie is the whole operation. */
export async function DELETE(request: Request) {
  const cookieStore = await cookies();

  cookieStore.set({
    name: SESSION_COOKIE,
    value: '',
    httpOnly: true,
    sameSite: 'lax',
    secure: new URL(request.url).protocol === 'https:',
    path: '/',
    maxAge: 0,
  });

  return new Response(null, { status: 204 });
}
