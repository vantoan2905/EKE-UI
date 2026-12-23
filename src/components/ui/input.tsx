import * as React from 'react'
import { cn } from '../../lib/utils'
export function Input({ className, ...props }: React.InputHTMLAttributes<HTMLInputElement>) {
  return <input className={cn('h-11 w-full rounded-lg border border-[var(--border)] bg-[var(--card)] px-3 text-sm outline-none transition focus:border-current focus:ring-2 focus:ring-neutral-400/50', className)} {...props} />
}
