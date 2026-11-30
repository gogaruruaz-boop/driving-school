import { NextResponse, type NextRequest } from 'next/server';
import { sql } from '@/server/db';

/** Serves images stored in the database (or redirects to Supabase Storage). Media ids are immutable. */
export async function GET(_req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!/^[0-9a-f-]{36}$/i.test(id)) return new NextResponse('Not found', { status: 404 });
  const rows = await sql<{ storage: string; url: string | null; mime_type: string; data: Buffer | null }[]>`
    select storage, url, mime_type, data from media_files where id = ${id}
  `;
  const m = rows[0];
  if (!m) return new NextResponse('Not found', { status: 404 });
  if (m.storage !== 'database' && m.url) return NextResponse.redirect(m.url, 308);
  if (!m.data) return new NextResponse('Not found', { status: 404 });
  return new NextResponse(new Uint8Array(m.data), {
    headers: {
      'Content-Type': m.mime_type,
      'Cache-Control': 'public, max-age=31536000, immutable',
      'X-Content-Type-Options': 'nosniff',
      'Content-Security-Policy': "default-src 'none'",
    },
  });
}
