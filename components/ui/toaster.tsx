"use client";

import { AlertCircle, CircleCheck, Info } from "lucide-react";
import { Toaster as Sonner } from "sonner";

// Toasts per the design system §7: ink background, white text, a status icon, bottom-centre on
// mobile and bottom-right from 1024px. Sonner renders its own polite live region.
export function Toaster() {
  return (
    <Sonner
      position="bottom-right"
      mobileOffset={{ bottom: "calc(72px + env(safe-area-inset-bottom))" }}
      duration={5000}
      icons={{
        success: <CircleCheck size={18} strokeWidth={1.75} aria-hidden />,
        error: <AlertCircle size={18} strokeWidth={1.75} aria-hidden />,
        info: <Info size={18} strokeWidth={1.75} aria-hidden />,
      }}
      toastOptions={{
        unstyled: true,
        classNames: {
          toast:
            "bg-ink text-white rounded-panel shadow-dialog flex w-full items-start gap-3 px-4 py-3 text-[15px] leading-snug",
          title: "font-bold",
          description: "text-white/80",
          actionButton:
            "ml-auto shrink-0 rounded-control px-2 py-1 font-bold text-white underline underline-offset-2",
          closeButton: "text-white/70",
        },
      }}
    />
  );
}
