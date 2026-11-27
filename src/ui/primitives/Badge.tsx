import * as React from 'react';
import { cva, type VariantProps } from 'class-variance-authority';
import { cn } from '@/lib/utils';

export const badgeVariants = cva(
  'inline-flex items-center rounded-[var(--r-pil)] px-2.5 py-0.5 text-xs font-semibold tracking-wide transition-colors',
  {
    variants: {
      tone: {
        neutral: 'bg-[var(--kertas)] text-[var(--tinta-redup)] border border-[var(--garis)]',
        kuning: 'bg-[var(--stabilo-kuning)] text-[#16213B]',
        jambu: 'bg-[var(--stabilo-jambu)] text-[#16213B]',
        hijau: 'bg-[var(--stabilo-hijau)] text-[#16213B]',
        tosca: 'bg-[var(--tosca)]/15 text-[var(--tosca)] border border-[var(--tosca)]/30',
        biru: 'bg-[var(--biru-tinta)]/10 text-[var(--biru-tinta)] border border-[var(--biru-tinta)]/20',
      },
    },
    defaultVariants: {
      tone: 'neutral',
    },
  }
);

export interface BadgeProps
  extends React.HTMLAttributes<HTMLDivElement>,
    VariantProps<typeof badgeVariants> {}

export function Badge({ className, tone, ...props }: BadgeProps) {
  return <div className={cn(badgeVariants({ tone }), className)} {...props} />;
}
