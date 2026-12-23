import * as React from "react";
import { cn } from "@/lib/utils";

// Fields per the design system §7: 44px, white, a line-strong border, 8px radius, the shared
// focus ring; danger border when `aria-invalid`.
export const fieldClasses =
  "w-full min-w-0 rounded-control border border-line-strong bg-surface px-3 text-base text-ink transition-colors placeholder:text-ink-muted disabled:cursor-not-allowed disabled:opacity-55 aria-invalid:border-danger";

function Input({ className, type, ...props }: React.ComponentProps<"input">) {
  return (
    <input
      type={type}
      data-slot="input"
      className={cn(fieldClasses, "h-11", className)}
      {...props}
    />
  );
}

export { Input };
