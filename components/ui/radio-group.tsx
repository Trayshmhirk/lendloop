"use client";

import * as React from "react";
import { Check } from "lucide-react";
import { RadioGroup as RadioGroupPrimitive } from "radix-ui";
import { cn } from "@/lib/utils";

/*
 * Single-choice groups. Radix gives `role="radiogroup"`, one tab stop and arrow keys between
 * items (§10). `RadioGroupChip` is the filter chip from §7: surface with a line-strong border,
 * or shed tint with a check when selected.
 */
function RadioGroup({
  className,
  ...props
}: React.ComponentProps<typeof RadioGroupPrimitive.Root>) {
  return (
    <RadioGroupPrimitive.Root
      data-slot="radio-group"
      className={cn("flex flex-wrap gap-2", className)}
      {...props}
    />
  );
}

function RadioGroupChip({
  className,
  children,
  ...props
}: React.ComponentProps<typeof RadioGroupPrimitive.Item>) {
  return (
    <RadioGroupPrimitive.Item
      data-slot="radio-group-chip"
      className={cn(
        "group/chip inline-flex h-11 shrink-0 items-center gap-1.5 rounded-control border border-line-strong bg-surface px-3.5 font-bold whitespace-nowrap text-ink transition-colors hover:bg-paper",
        "data-[state=checked]:border-shed data-[state=checked]:bg-shed-tint data-[state=checked]:text-shed",
        className,
      )}
      {...props}
    >
      <RadioGroupPrimitive.Indicator asChild>
        <Check size={16} strokeWidth={2.25} aria-hidden />
      </RadioGroupPrimitive.Indicator>
      {children}
    </RadioGroupPrimitive.Item>
  );
}

export { RadioGroup, RadioGroupChip };
