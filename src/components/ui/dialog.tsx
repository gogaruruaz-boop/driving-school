'use client';

import * as React from 'react';
import { Dialog as D } from 'radix-ui';
import { X } from 'lucide-react';
import { cn } from '@/lib/utils';

export const Dialog = D.Root;
export const DialogTrigger = D.Trigger;
export const DialogClose = D.Close;

export function DialogContent({
  className,
  children,
  title,
  description,
  closeLabel = 'Close',
  ...props
}: Omit<React.ComponentProps<typeof D.Content>, 'title'> & { title: React.ReactNode; description?: React.ReactNode; closeLabel?: string }) {
  return (
    <D.Portal>
      <D.Overlay className="fixed inset-0 z-50 bg-black/40 backdrop-blur-[2px] data-[state=closed]:animate-out data-[state=closed]:fade-out-0 data-[state=open]:animate-in data-[state=open]:fade-in-0" />
      <D.Content
        className={cn(
          'fixed top-1/2 left-1/2 z-50 grid max-h-[calc(100dvh-32px)] w-[calc(100vw-32px)] max-w-lg -translate-x-1/2 -translate-y-1/2 gap-4 overflow-y-auto rounded-lg border border-border bg-background p-6 shadow-lg data-[state=closed]:animate-out data-[state=closed]:fade-out-0 data-[state=closed]:zoom-out-95 data-[state=open]:animate-in data-[state=open]:fade-in-0 data-[state=open]:zoom-in-95',
          className,
        )}
        {...props}
      >
        <div className="grid gap-1 pr-8">
          <D.Title className="text-lg font-semibold">{title}</D.Title>
          {description ? <D.Description className="text-sm text-muted-foreground">{description}</D.Description> : <D.Description className="sr-only">{title}</D.Description>}
        </div>
        {children}
        <D.Close className="absolute top-4 right-4 rounded-sm p-1 text-muted-foreground transition-colors hover:bg-surface hover:text-foreground" aria-label={closeLabel}>
          <X className="size-4" />
        </D.Close>
      </D.Content>
    </D.Portal>
  );
}

export function Sheet({
  open,
  onOpenChange,
  side = 'right',
  title,
  children,
  closeLabel = 'Close',
  className,
}: {
  open: boolean;
  onOpenChange: (v: boolean) => void;
  side?: 'right' | 'left' | 'bottom';
  title: React.ReactNode;
  children: React.ReactNode;
  closeLabel?: string;
  className?: string;
}) {
  const pos =
    side === 'bottom'
      ? 'inset-x-0 bottom-0 max-h-[88dvh] rounded-t-lg data-[state=open]:slide-in-from-bottom data-[state=closed]:slide-out-to-bottom'
      : side === 'left'
        ? 'inset-y-0 left-0 h-full w-[88vw] max-w-sm data-[state=open]:slide-in-from-left data-[state=closed]:slide-out-to-left'
        : 'inset-y-0 right-0 h-full w-[88vw] max-w-sm data-[state=open]:slide-in-from-right data-[state=closed]:slide-out-to-right';
  return (
    <D.Root open={open} onOpenChange={onOpenChange}>
      <D.Portal>
        <D.Overlay className="fixed inset-0 z-50 bg-black/40 data-[state=closed]:animate-out data-[state=closed]:fade-out-0 data-[state=open]:animate-in data-[state=open]:fade-in-0" />
        <D.Content className={cn('fixed z-50 flex flex-col overflow-y-auto bg-background shadow-lg duration-300 ease-out data-[state=closed]:animate-out data-[state=open]:animate-in', pos, className)}>
          <div className="flex items-center justify-between border-b border-border px-5 py-4">
            <D.Title className="text-base font-semibold">{title}</D.Title>
            <D.Description className="sr-only">{title}</D.Description>
            <D.Close className="rounded-sm p-1 text-muted-foreground hover:bg-surface hover:text-foreground" aria-label={closeLabel}>
              <X className="size-5" />
            </D.Close>
          </div>
          <div className="flex-1 p-5">{children}</div>
        </D.Content>
      </D.Portal>
    </D.Root>
  );
}
