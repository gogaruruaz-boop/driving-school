/** Public site address shared by metadata, structured data and server-generated links. */
export function getSiteUrl(): string {
  const vercelHost = process.env.VERCEL_ENV === 'production'
    ? process.env.VERCEL_PROJECT_PRODUCTION_URL || process.env.VERCEL_URL
    : process.env.VERCEL_BRANCH_URL || process.env.VERCEL_URL;
  const vercelUrl = vercelHost ? `https://${vercelHost}` : '';

  return (process.env.NEXT_PUBLIC_SITE_URL || process.env.RENDER_EXTERNAL_URL || vercelUrl || 'http://localhost:3000').replace(/\/$/, '');
}
