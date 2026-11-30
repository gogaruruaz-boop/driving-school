import { useTranslations } from 'next-intl';
import { cn } from '@/lib/utils';

const COLORS: Record<string, string> = {
  hold: 'bg-status-hold',
  pending: 'bg-status-pending',
  confirmed: 'bg-status-confirmed',
  paid: 'bg-status-paid',
  in_progress: 'bg-status-progress',
  completed: 'bg-status-completed',
  cancelled: 'bg-status-cancelled',
  no_show: 'bg-status-noshow',
  expired: 'bg-status-unavailable',
  maintenance: 'bg-status-maintenance',
  unavailable: 'bg-status-unavailable',
};

/** Status chip: colour plus a text label (never colour alone). "Paid" overrides "confirmed" when fully paid. */
export function displayStatus(status: string, paymentStatus?: string | null) {
  if (status === 'confirmed' && paymentStatus === 'paid') return 'paid';
  return status;
}

export function StatusBadge({ status, paymentStatus, className }: { status: string; paymentStatus?: string | null; className?: string }) {
  const t = useTranslations('status');
  const s = displayStatus(status, paymentStatus);
  return (
    <span className={cn('inline-flex items-center gap-1.5 rounded-sm bg-surface px-2 py-0.5 text-xs font-medium', className)}>
      <span aria-hidden className={cn('size-2 rounded-full', COLORS[s] ?? 'bg-status-unavailable')} />
      {t(s)}
    </span>
  );
}

export const STATUS_COLOR_CLASS = COLORS;
