import { Link } from '@/i18n/navigation';

export function Logo({ name, logoUrl, className, showMark = true, publicBrand = false, brandLockup = 'compact' }: { name: string; logoUrl: string | null; className?: string; showMark?: boolean; publicBrand?: boolean; brandLockup?: 'compact' | 'full' }) {
  return (
    <Link href="/" className={`flex shrink-0 items-center gap-2.5 ${className ?? ''}`} aria-label={name}>
      {logoUrl ? (
        <img src={logoUrl} alt="" className={publicBrand ? 'site-brand-upload' : 'h-8 w-auto'} />
      ) : publicBrand ? (
        <img
          src={brandLockup === 'full' ? '/brand-v2/poti-logo.svg' : '/brand-v2/poti-wordmark.svg'}
          alt=""
          className={`site-brand-image site-brand-${brandLockup}`}
          width={brandLockup === 'full' ? 184 : 128}
          height={brandLockup === 'full' ? 66 : 38}
        />
      ) : showMark ? (
        <span aria-hidden className="grid size-8 place-items-center rounded-md bg-graphite text-white">
          <svg viewBox="0 0 24 24" className="size-[18px]" fill="none" stroke="currentColor" strokeWidth="1.8">
            <circle cx="12" cy="12" r="8.5" />
            <circle cx="12" cy="12" r="2.2" />
            <path d="M12 14.2v6.3M9.9 11.3 4 9.4M14.1 11.3 20 9.4" strokeLinecap="round" />
          </svg>
        </span>
      ) : null}
      {(!publicBrand || logoUrl) && <span className={publicBrand ? 'site-brand-name' : 'text-[15px] font-semibold tracking-tight'}>{name}</span>}
    </Link>
  );
}
