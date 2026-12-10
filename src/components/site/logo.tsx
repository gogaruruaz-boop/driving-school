import { Link } from '@/i18n/navigation';

export function Logo({ name, logoUrl, className, showMark = true, publicBrand = false }: { name: string; logoUrl: string | null; className?: string; showMark?: boolean; publicBrand?: boolean }) {
  const words = name.trim().split(/\s+/);
  const city = words.length > 1 ? words.pop()! : name;
  const prefix = words.length > 0 && city !== name ? words.join(' ') : '';
  return (
    <Link href="/" className={`flex shrink-0 items-center gap-2.5 ${className ?? ''}`} aria-label={name}>
      {logoUrl ? (
        <img src={logoUrl} alt="" className={publicBrand ? 'site-brand-upload' : 'h-8 w-auto'} />
      ) : publicBrand ? (
        <img src="/brand/poti-mark.svg" alt="" width="32" height="32" className="site-brand-symbol" />
      ) : showMark ? (
        <span aria-hidden className="grid size-8 place-items-center rounded-md bg-graphite text-white">
          <svg viewBox="0 0 24 24" className="size-[18px]" fill="none" stroke="currentColor" strokeWidth="1.8">
            <circle cx="12" cy="12" r="8.5" />
            <circle cx="12" cy="12" r="2.2" />
            <path d="M12 14.2v6.3M9.9 11.3 4 9.4M14.1 11.3 20 9.4" strokeLinecap="round" />
          </svg>
        </span>
      ) : null}
      {publicBrand ? (
        <span className="site-brand-name" aria-hidden="true">
          {prefix && <span className="site-brand-prefix">{prefix}</span>}
          <span className="site-brand-city">{city}</span>
        </span>
      ) : <span className="text-[15px] font-semibold tracking-tight">{name}</span>}
    </Link>
  );
}
