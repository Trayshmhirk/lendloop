"use client";

import { AlertCircle } from "lucide-react";
import type { ReactNode } from "react";
import { Label } from "@/components/ui/label";
import { useSlow } from "@/hooks/use-connection";

/*
 * A form field per the design system §7: label above, helper text below, and the error below
 * that in danger red with an icon, linked to the control with `aria-describedby`. The control
 * is passed in, so inputs, textareas and selects share one layout.
 */
export function Field({
  id,
  label,
  helper,
  error,
  count,
  children,
}: {
  id: string;
  label: string;
  helper?: ReactNode;
  error?: string | null;
  /** A live character count shown at the right of the helper line ("120 / 500"). */
  count?: string;
  children: ReactNode;
}) {
  return (
    <div className="space-y-1.5">
      <Label htmlFor={id}>{label}</Label>
      {children}
      {helper || count ? (
        <p id={`${id}-helper`} className="flex justify-between gap-3 text-sm text-ink-muted">
          <span>{helper}</span>
          {count ? <span className="tabular-nums">{count}</span> : null}
        </p>
      ) : null}
      {error ? (
        <p id={`${id}-error`} className="flex items-start gap-1.5 text-sm text-danger">
          <AlertCircle size={16} strokeWidth={2} className="mt-0.5 shrink-0" aria-hidden />
          {error}
        </p>
      ) : null}
    </div>
  );
}

/** Props that tie a control to its Field's helper and error text. */
export function describedBy(
  id: string,
  { helper = false, error }: { helper?: boolean; error?: string | null },
) {
  const ids = [helper && `${id}-helper`, error && `${id}-error`].filter(Boolean).join(" ");
  return {
    id,
    "aria-invalid": error ? true : undefined,
    "aria-describedby": ids || undefined,
  } as const;
}

/** The server's answer when it refuses a form, announced as it appears. */
export function FormError({ message }: { message: string | null }) {
  if (!message) return null;
  return (
    <p
      role="alert"
      className="mt-5 flex items-start gap-2 rounded-control bg-status-overdue-bg px-3 py-2.5 text-sm text-status-overdue-fg"
    >
      <AlertCircle size={18} strokeWidth={1.75} className="mt-0.5 shrink-0" aria-hidden />
      {message}
    </p>
  );
}

/** Said under a form's buttons when sending has taken over 10 seconds (D26). */
export function SlowNotice({ active }: { active: boolean }) {
  const slow = useSlow(active);
  if (!slow) return null;
  return (
    <p role="status" className="mt-3 text-sm text-ink-muted sm:text-right">
      Still sending. It goes through once your connection is back.
    </p>
  );
}
