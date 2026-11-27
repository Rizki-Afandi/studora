import * as React from 'react';
import { cn } from '@/lib/utils';

export type TextareaProps = React.TextareaHTMLAttributes<HTMLTextAreaElement>

export const Textarea = React.forwardRef<HTMLTextAreaElement, TextareaProps>(
  ({ className, ...props }, ref) => {
    return (
      <textarea
        className={cn(
          'flex min-h-[90px] w-full rounded-[var(--r-kontrol)] border border-[var(--garis)] bg-[var(--halaman)] px-3 py-2 text-sm text-[var(--tinta)] placeholder:text-[var(--tinta-redup)]/60 focus-visible:outline-2 focus-visible:outline-[var(--biru-tinta)] focus-visible:outline-offset-1 disabled:cursor-not-allowed disabled:opacity-50 transition-colors resize-y leading-relaxed',
          className
        )}
        ref={ref}
        {...props}
      />
    );
  }
);
Textarea.displayName = 'Textarea';
