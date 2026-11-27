import * as React from 'react';
import { cn } from '@/lib/utils';

export type InputProps = React.InputHTMLAttributes<HTMLInputElement>

export const Input = React.forwardRef<HTMLInputElement, InputProps>(
  ({ className, type, ...props }, ref) => {
    return (
      <input
        type={type}
        className={cn(
          'flex h-10 w-full rounded-[var(--r-kontrol)] border border-[var(--garis)] bg-[var(--halaman)] px-3 py-2 text-sm text-[var(--tinta)] placeholder:text-[var(--tinta-redup)]/60 focus-visible:outline-2 focus-visible:outline-[var(--biru-tinta)] focus-visible:outline-offset-1 disabled:cursor-not-allowed disabled:opacity-50 transition-colors',
          className
        )}
        ref={ref}
        {...props}
      />
    );
  }
);
Input.displayName = 'Input';
