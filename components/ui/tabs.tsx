"use client";

import * as React from "react";
import { Tabs as TabsPrimitive } from "radix-ui";
import { cn } from "@/lib/utils";

/*
 * Tabs for Requests and Admin: an underlined row, the active tab in shed green with a 2px bar,
 * like the desktop nav. Radix gives the tablist roles, arrow keys between tabs and one tab stop.
 * On a narrow screen the row scrolls sideways by itself rather than widening the page; the
 * underline is an inset shadow, so the scrolling row doesn't clip the active tab's bar.
 */
function Tabs({ className, ...props }: React.ComponentProps<typeof TabsPrimitive.Root>) {
  return <TabsPrimitive.Root data-slot="tabs" className={cn("space-y-6", className)} {...props} />;
}

function TabsList({ className, ...props }: React.ComponentProps<typeof TabsPrimitive.List>) {
  const ref = React.useRef<HTMLDivElement>(null);

  // A page opened on a later tab (`?tab=automations` on a phone) starts with it in view. The row
  // only moves if that tab is cut off; one already in view leaves it where it is.
  React.useEffect(() => {
    const list = ref.current;
    const active = list?.querySelector<HTMLElement>('[data-state="active"]');
    if (!list || !active) return;
    const row = list.getBoundingClientRect();
    const tab = active.getBoundingClientRect();
    if (tab.right > row.right) list.scrollLeft += tab.right - row.right;
    else if (tab.left < row.left) list.scrollLeft -= row.left - tab.left;
  }, []);

  return (
    <TabsPrimitive.List
      ref={ref}
      data-slot="tabs-list"
      className={cn(
        "flex scrollbar-none gap-2 overflow-x-auto shadow-[inset_0_-1px_0_var(--color-line)] [&::-webkit-scrollbar]:hidden",
        className,
      )}
      {...props}
    />
  );
}

function TabsTrigger({ className, ...props }: React.ComponentProps<typeof TabsPrimitive.Trigger>) {
  return (
    <TabsPrimitive.Trigger
      data-slot="tabs-trigger"
      className={cn(
        "relative inline-flex h-11 shrink-0 items-center gap-2 border-b-2 border-transparent px-3 font-bold whitespace-nowrap text-ink-muted transition-colors hover:text-ink",
        "data-[state=active]:border-shed data-[state=active]:text-shed",
        className,
      )}
      {...props}
    />
  );
}

function TabsContent(props: React.ComponentProps<typeof TabsPrimitive.Content>) {
  return <TabsPrimitive.Content data-slot="tabs-content" {...props} />;
}

export { Tabs, TabsContent, TabsList, TabsTrigger };
