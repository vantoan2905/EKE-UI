import * as React from 'react'
import { cn } from '../../lib/utils'
export function Input({ className, ...props }: React.InputHTMLAttributes<HTMLInputElement>) {
  return <input className={cn('h-11 w-full rounded-lg border border-[#dce3dc] bg-white px-3 text-sm outline-none transition focus:border-[#55816c] focus:ring-2 focus:ring-[#d6e7da]', className)} {...props} />
}
