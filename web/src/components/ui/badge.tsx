import * as React from "react";
import { cva, type VariantProps } from "class-variance-authority";

import { cn } from "@/lib/utils";

const badgeVariants = cva(
  "inline-flex items-center rounded-md border px-2 py-0.5 text-xs font-medium transition-colors",
  {
    variants: {
      variant: {
        default:
          "border-transparent bg-slate-100 text-secondary dark:bg-slate-800 dark:text-slate-200",
        primary:
          "border-transparent bg-primary text-white dark:bg-primary",
        accent:
          "border-transparent bg-blue-50 text-accent dark:bg-blue-950 dark:text-blue-300",
        trust:
          "border-transparent bg-trust text-emerald-900 dark:bg-emerald-950 dark:text-emerald-200",
        warning:
          "border-transparent bg-warn text-amber-900 dark:bg-amber-950 dark:text-amber-100",
        outline:
          "border-borderline text-secondary dark:border-slate-700 dark:text-slate-300",
      },
    },
    defaultVariants: {
      variant: "default",
    },
  },
);

export interface BadgeProps
  extends React.HTMLAttributes<HTMLDivElement>,
    VariantProps<typeof badgeVariants> {}

export function Badge({ className, variant, ...props }: BadgeProps) {
  return (
    <div className={cn(badgeVariants({ variant }), className)} {...props} />
  );
}
