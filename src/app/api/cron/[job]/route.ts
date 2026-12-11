import { NextResponse } from 'next/server';
import { env } from '@/server/env';
import { safeEqual } from '@/server/auth/crypto';
import { JOBS, type JobName } from '@/server/jobs';

export const dynamic = 'force-dynamic';
export const maxDuration = 60;

/**
 * Scheduled jobs. Vercel Cron sends `Authorization: Bearer $CRON_SECRET`; any other scheduler can do the same.
 * Jobs are idempotent and safe to run concurrently (row locks, dedupe keys, conditional updates).
 */
async function run(req: Request, { params }: { params: Promise<{ job: string }> }) {
  const { job } = await params;
  const auth = req.headers.get('authorization') ?? '';
  if (!env.cronSecret || !safeEqual(auth, `Bearer ${env.cronSecret}`)) return NextResponse.json({ error: 'unauthorized' }, { status: 401 });
  if (!(job in JOBS)) return NextResponse.json({ error: 'not_found' }, { status: 404 });
  const started = Date.now();
  try {
    const result = await JOBS[job as JobName]();
    return NextResponse.json({ ok: true, job, ms: Date.now() - started, result });
  } catch (err) {
    console.error(`[cron:${job}]`, err);
    return NextResponse.json({ ok: false, job, error: 'failed' }, { status: 500 });
  }
}

export { run as GET, run as POST };
