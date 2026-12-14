import * as React from 'react';
import { CircleAlert, CircleCheck, Info, TriangleAlert } from 'lucide-react';
import { cn } from '@/lib/utils';

const styles = {
  info: { box: 'border-info/20 bg-info-soft text-info', Icon: Info },
  success: { box: 'border-success/20 bg-success-soft text-success', Icon: CircleCheck },
  warning: { box: 'border-warning/25 bg-warning-soft text-warning', Icon: TriangleAlert },
  danger: { box: 'border-danger/20 bg-danger-soft text-danger', Icon: CircleAlert },
};

export function Alert({
  variant = 'info',
  title,
  children,
  className,
}: {
  variant?: keyof typeof styles;
  title?: React.ReactNode;
  children?: React.ReactNode;
  className?: string;
}) {
  const { box, Icon } = styles[variant];
  return (
    <div role={variant === 'danger' ? 'alert' : 'status'} className={cn('flex gap-3 rounded-md border px-4 py-3 text-sm', box, className)}>
      <Icon className="mt-0.5 size-4 shrink-0" aria-hidden />
      <div className="grid gap-0.5">
        {title && <p className="font-medium">{title}</p>}
        {children && <div className="text-foreground/80">{children}</div>}
      </div>
    </div>
  );
}
