import * as React from 'react';
import { cva, type VariantProps } from 'class-variance-authority';
import { cn } from '@/lib/utils';

export const buttonVariants = cva(
  'inline-flex items-center justify-center gap-2 font-medium text-sm transition-all focus-visible:outline-2 focus-visible:outline-[var(--biru-tinta)] focus-visible:outline-offset-2 disabled:pointer-events-none disabled:opacity-50 select-none cursor-pointer',
  {
    variants: {
      variant: {
        primary:
          'bg-[var(--biru-tinta)] text-white hover:opacity-90 active:scale-[0.98]',
        default:
          'bg-[var(--biru-tinta)] text-white hover:opacity-90 active:scale-[0.98]',
        secondary:
          'border border-[var(--garis)] bg-[var(--halaman)] text-[var(--tinta)] hover:bg-[var(--kertas)] active:scale-[0.98]',
        outline:
          'border border-[var(--garis)] bg-[var(--halaman)] text-[var(--tinta)] hover:bg-[var(--kertas)] active:scale-[0.98]',
        ghost:
          'text-[var(--biru-tinta)] hover:bg-[var(--kertas)] active:scale-[0.98]',
        danger:
          'border border-[var(--bahaya)]/40 bg-[var(--halaman)] text-[var(--bahaya)] hover:bg-[var(--bahaya)]/10 active:scale-[0.98]',
        destructive:
          'border border-[var(--bahaya)]/40 bg-[var(--halaman)] text-[var(--bahaya)] hover:bg-[var(--bahaya)]/10 active:scale-[0.98]',
      },
      size: {
        sm: 'h-8 px-3 text-xs rounded-[var(--r-kontrol)]',
        md: 'h-10 px-4 text-sm rounded-[var(--r-kontrol)]',
        lg: 'h-12 px-6 text-base rounded-[var(--r-kontrol)]',
        icon: 'h-9 w-9 rounded-[var(--r-kontrol)]',
      },
    },
    defaultVariants: {
      variant: 'primary',
      size: 'md',
    },
  }
);

export interface ButtonProps
  extends React.ButtonHTMLAttributes<HTMLButtonElement>,
    VariantProps<typeof buttonVariants> {}

export const Button = React.forwardRef<HTMLButtonElement, ButtonProps>(
  ({ className, variant, size, ...props }, ref) => {
    return (
      <button
        className={cn(buttonVariants({ variant, size, className }))}
        ref={ref}
        {...props}
      />
    );
  }
);
Button.displayName = 'Button';
