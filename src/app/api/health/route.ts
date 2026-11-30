import { NextResponse } from 'next/server';
import { sql } from '@/server/db';

export const dynamic = 'force-dynamic';

/** Liveness/readiness probe for hosting platforms: the app is up and the database answers. */
export async function GET() {
  try {
    await sql`select 1`;
    return NextResponse.json({ ok: true });
  } catch {
    return NextResponse.json({ ok: false }, { status: 503 });
  }
}
