import * as React from "react"
import { cva, type VariantProps } from "class-variance-authority"
import { Loader2Icon } from "lucide-react"
import { cn } from "@/lib/utils"
import { Slot } from "radix-ui"

const buttonVariants = cva(
  "inline-flex shrink-0 items-center justify-center gap-2 rounded-full text-sm font-medium whitespace-nowrap transition-all outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50 disabled:pointer-events-none disabled:opacity-50 aria-invalid:ring-destructive/20 aria-invalid:ring-2 aria-invalid:ring-offset-2 aria-invalid:ring-offset-background [&_svg]:pointer-events-none [&_svg]:shrink-0 [&_svg:not([class*='size-'])]:size-4",
  {
    variants: {
      variant: {
        default: "bg-primary text-primary-foreground hover:bg-primary/92 active:bg-primary/84",
        destructive:
          "bg-destructive text-destructive-foreground hover:bg-destructive/92 active:bg-destructive/84",
        outline:
          "border border-outline bg-transparent text-primary hover:bg-primary/8 active:bg-primary/12",
        secondary:
          "bg-secondary text-secondary-foreground hover:bg-secondary/92 active:bg-secondary/84",
        ghost:
          "text-primary hover:bg-primary/8 active:bg-primary/12",
        link: "text-primary underline-offset-4 hover:underline",
      },
      size: {
        default: "h-10 px-6 py-2 has-[>svg]:px-5",
        xs: "h-8 gap-1 px-3 text-xs has-[>svg]:px-2.5 [&_svg:not([class*='size-'])]:size-3",
        sm: "h-9 gap-1.5 px-4 has-[>svg]:px-3.5",
        lg: "h-12 px-6 has-[>svg]:px-5",
        icon: "size-10",
        "icon-xs": "size-8 rounded-full [&_svg:not([class*='size-'])]:size-3",
        "icon-sm": "size-9",
        "icon-lg": "size-12",
      },
    },
    defaultVariants: {
      variant: "default",
      size: "default",
    },
  }
)

function Button({
  className,
  variant = "default",
  size = "default",
  asChild = false,
  loading = false,
  disabled,
  children,
  ...props
}: React.ComponentProps<"button"> &
  VariantProps<typeof buttonVariants> & {
    asChild?: boolean
    loading?: boolean
  }) {
  const Comp = asChild ? Slot.Root : "button"
  const classNames = cn(buttonVariants({ variant, size, className }))
  const disabledState = disabled || loading

  if (asChild) {
    // Radix Slot requires exactly one child element; `children` must be passed through.
    return (
      <Comp
        data-slot="button"
        data-variant={variant}
        data-size={size}
        className={classNames}
        disabled={disabledState}
        {...props}
      >
        {children}
      </Comp>
    )
  }

  return (
    <Comp
      data-slot="button"
      data-variant={variant}
      data-size={size}
      className={classNames}
      disabled={disabledState}
      {...props}
    >
      {loading ? <Loader2Icon className="size-4 animate-spin" /> : null}
      {children}
    </Comp>
  )
}

export { Button, buttonVariants }
