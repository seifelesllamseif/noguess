import { Button as ButtonPrimitive } from "@base-ui/react/button"
import { cn } from "@/cn"

const BASE = "group/button inline-flex shrink-0 items-center justify-center rounded-lg border border-transparent bg-clip-padding text-sm font-medium whitespace-nowrap transition-[color,background-color,border-color,box-shadow,opacity,translate] outline-none select-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50 active:not-aria-[haspopup]:translate-y-px disabled:pointer-events-none disabled:opacity-50 aria-invalid:border-destructive aria-invalid:ring-3 aria-invalid:ring-destructive/20 dark:aria-invalid:border-destructive/50 dark:aria-invalid:ring-destructive/40 [&_svg]:pointer-events-none [&_svg]:shrink-0 [&_svg:not([class*='size-'])]:size-4"
const VARIANTS = {
  default: "bg-primary text-primary-foreground hover:bg-primary/80",
  outline: "border-border bg-background hover:bg-muted hover:text-foreground aria-expanded:bg-muted aria-expanded:text-foreground dark:border-input dark:bg-input/30 dark:hover:bg-input/50",
  secondary: "bg-secondary text-secondary-foreground hover:bg-[color-mix(in_oklch,var(--secondary),var(--foreground)_5%)] aria-expanded:bg-secondary aria-expanded:text-secondary-foreground",
  ghost: "hover:bg-muted hover:text-foreground aria-expanded:bg-muted aria-expanded:text-foreground dark:hover:bg-muted/50",
}
const SIZES = {
  default: "h-8 gap-1.5 px-2.5",
  sm: "h-7 gap-1 rounded-[min(var(--radius-md),12px)] px-2.5 text-[0.8rem] [&_svg:not([class*='size-'])]:size-3.5",
  lg: "h-9 gap-1.5 px-2.5",
  icon: "size-8",
  "icon-sm": "size-7 rounded-[min(var(--radius-md),12px)]",
}
type Look = { variant?: keyof typeof VARIANTS; size?: keyof typeof SIZES }

/** How a button looks, for a link that is one. */
export const buttonLook = ({ variant = "default", size = "default" }: Look) => cn(BASE, VARIANTS[variant], SIZES[size])

export const Button = ({ className, variant, size, ...props }: ButtonPrimitive.Props & Look) => (
  <ButtonPrimitive data-slot="button" className={cn(buttonLook({ variant, size }), className)} {...props} />
)
