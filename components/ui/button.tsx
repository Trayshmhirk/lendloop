import * as React from "react";
import { cva, type VariantProps } from "class-variance-authority";
import { Loader2 } from "lucide-react";
import { Slot } from "radix-ui";
import { cn } from "@/lib/utils";

// Buttons per the design system: one primary per view, 44px tall (40px dense), 8px radius,
// Atkinson 700 at 15px. Loading keeps the label and swaps the leading icon for a spinner.
const buttonVariants = cva(
  "inline-flex shrink-0 items-center justify-center gap-2 rounded-control font-bold text-[15px] whitespace-nowrap transition-colors select-none disabled:pointer-events-none disabled:opacity-55 aria-busy:cursor-progress [&_svg]:pointer-events-none [&_svg]:shrink-0 [&_svg:not([class*='size-'])]:size-4.5",
  {
    variants: {
      variant: {
        primary: "bg-shed text-white hover:bg-shed-dark active:bg-shed-dark",
        secondary: "border border-line-strong bg-surface text-ink hover:bg-paper",
        // Always underlined, so a text button reads as something to press.
        ghost: "text-shed underline decoration-shed/40 underline-offset-4 hover:decoration-shed",
        danger: "bg-danger text-white hover:bg-danger-dark active:bg-danger-dark",
      },
      size: {
        default: "h-11 px-4",
        dense: "h-10 px-3",
        inline: "h-auto min-h-11 px-0",
        icon: "size-11",
      },
    },
    defaultVariants: {
      variant: "primary",
      size: "default",
    },
  },
);

type ButtonProps = React.ComponentProps<"button"> &
  VariantProps<typeof buttonVariants> & {
    asChild?: boolean;
    loading?: boolean;
    icon?: React.ReactNode;
  };

function Button({
  className,
  variant,
  size,
  asChild = false,
  loading = false,
  icon,
  disabled,
  children,
  ...props
}: ButtonProps) {
  const classes = cn(buttonVariants({ variant, size }), className);

  if (asChild) {
    return (
      <Slot.Root data-slot="button" className={classes} {...props}>
        {children}
      </Slot.Root>
    );
  }

  return (
    <button
      data-slot="button"
      className={classes}
      disabled={disabled || loading}
      aria-busy={loading || undefined}
      {...props}
    >
      {loading ? <Loader2 className="animate-spin" aria-hidden /> : icon}
      {children}
    </button>
  );
}

export { Button, buttonVariants };
export type { ButtonProps };
