import type { ReactNode } from "react";
import { Hourglass, Tag } from "lucide-react";
import { ReminderToastPreview } from "@/components/landing/previews";
import { LandingSection } from "@/components/landing/section";

// Three steps on a line, because they happen in order.
export function HowItWorks() {
  return (
    <LandingSection
      id="how-it-works"
      title="How it works"
      intro="Three steps, and LendLoop handles the follow-up."
      tone="surface"
    >
      <ol className="grid gap-10 md:grid-cols-3 md:gap-8">
        <Step
          n={1}
          title="List a tool"
          text="Add something you're happy to lend, with its condition and a short note."
          visual={<MiniTag />}
        />
        <Step
          n={2}
          title="Request dates"
          text="Ask to borrow a neighbour's tool for up to 30 days. They approve or decline."
          visual={<DateChips />}
        />
        <Step
          n={3}
          title="Get reminders"
          text="We email you when a request changes, and the borrower when a tool is due back."
          visual={<ReminderToastPreview className="w-full max-w-60" />}
          last
        />
      </ol>
    </LandingSection>
  );
}

function Step({
  n,
  title,
  text,
  visual,
  last = false,
}: {
  n: number;
  title: string;
  text: string;
  visual: ReactNode;
  last?: boolean;
}) {
  return (
    <li className="relative">
      <div className="flex items-center">
        <span className="relative z-10 inline-flex size-9 shrink-0 items-center justify-center rounded-full bg-shed font-bold text-white">
          {n}
        </span>
        {last ? null : (
          <span aria-hidden className="ml-3 hidden h-px flex-1 bg-line-strong/50 md:block" />
        )}
      </div>
      <h3 className="mt-4 text-h3">{title}</h3>
      <p className="mt-1 max-w-[38ch] text-ink-muted">{text}</p>
      <div
        aria-hidden
        className="pegboard-deep mt-5 flex h-36 items-center justify-center rounded-panel border border-line px-5"
      >
        {visual}
      </div>
    </li>
  );
}

function MiniTag() {
  return (
    <div className="-rotate-3 rounded-tag shadow-tag">
      <div className="tag-notch rounded-tag bg-manila-edge p-px">
        <div className="tag-notch-inner relative w-44 rounded-[5px] bg-manila p-3 pl-8">
          <span className="absolute top-4 left-3 size-2.5 rounded-full bg-paper ring-1 ring-manila-edge" />
          <p className="font-display leading-tight font-semibold">Your tool</p>
          <p className="text-tiny font-bold text-ink-muted">Power tools</p>
          <p className="mt-2 inline-flex items-center gap-1 rounded-full bg-status-available-bg px-2 py-0.5 text-xs font-bold text-status-available-fg">
            <Tag size={12} /> Listed
          </p>
        </div>
      </div>
    </div>
  );
}

function DateChips() {
  return (
    <div className="flex flex-col items-center gap-3">
      <div className="flex gap-2">
        {[
          ["From", "Sat"],
          ["Until", "Wed"],
        ].map(([label, day]) => (
          <span
            key={label}
            className="rounded-control border border-line-strong bg-surface px-3 py-2 text-sm"
          >
            <span className="text-ink-muted">{label} </span>
            <span className="font-bold">{day}</span>
          </span>
        ))}
      </div>
      <span className="inline-flex items-center gap-1.5 rounded-full bg-status-pending-bg px-2.5 py-1 text-sm font-bold text-status-pending-fg">
        <Hourglass size={14} /> Pending
      </span>
    </div>
  );
}
