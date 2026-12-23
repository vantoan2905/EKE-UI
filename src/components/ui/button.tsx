import * as React from 'react'
import { Slot } from '@radix-ui/react-slot'
import { cva, type VariantProps } from 'class-variance-authority'
import { cn } from '../../lib/utils'

const buttonVariants = cva('inline-flex items-center justify-center gap-2 whitespace-nowrap rounded-lg text-sm font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-neutral-500 focus-visible:ring-offset-2 disabled:pointer-events-none disabled:opacity-50', {
  variants: { variant: { default: 'bg-neutral-900 text-white hover:bg-neutral-700', ghost: 'hover:bg-black/5', outline: 'border border-[var(--border)] bg-[var(--card)] hover:bg-[var(--muted)]' }, size: { default: 'h-10 px-4', icon: 'h-10 w-10', sm: 'h-9 px-3' } },
  defaultVariants: { variant: 'default', size: 'default' },
})
type Props = React.ButtonHTMLAttributes<HTMLButtonElement> & VariantProps<typeof buttonVariants> & { asChild?: boolean }
export function Button({ className, variant, size, asChild = false, ...props }: Props) {
  const Comp = asChild ? Slot : 'button'
  return <Comp data-variant={variant ?? 'default'} className={cn(buttonVariants({ variant, size, className }))} {...props} />
}
