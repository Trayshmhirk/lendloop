import { ArrowDown, BellRing, CircleCheck, Handshake } from "lucide-react";
import {
  NeighbourTagPreview,
  ReminderToastPreview,
  RequestCardPreview,
} from "@/components/landing/previews";
import { LandingAuthAction } from "@/components/site/landing-auth-action";

const PROMISES = [
  { icon: CircleCheck, text: "Free for neighbours" },
  { icon: Handshake, text: "You approve every loan" },
  { icon: BellRing, text: "We send the reminders" },
];

export function Hero() {
  return (
    <section
      aria-labelledby="hero-title"
      className="mx-auto grid max-w-6xl items-center gap-10 px-4 pt-8 pb-14 sm:px-6 lg:grid-cols-[1fr_1.05fr] lg:gap-12 lg:px-8 lg:pt-12 lg:pb-16"
    >
      <div>
        <h1
          id="hero-title"
          className="text-[2.125rem] leading-[1.05] font-bold tracking-[-0.02em] sm:text-[2.5rem] lg:text-display"
        >
          Borrow what you need.
          <br />
          Lend what you don&apos;t.
        </h1>
        <p className="mt-5 max-w-[50ch] text-lg text-ink-muted">
          LendLoop is the neighbourhood tool shed. Neighbours share drills, ladders and tents, so
          nobody has to buy one for a single job.
        </p>
        <div className="mt-8 flex flex-wrap items-center gap-x-6 gap-y-3">
          <LandingAuthAction variant="primary" />
          <a
            href="#how-it-works"
            className="inline-flex min-h-11 items-center gap-1.5 font-bold text-shed underline-offset-4 hover:underline"
          >
            See how it works
            <ArrowDown size={18} strokeWidth={1.75} aria-hidden />
          </a>
        </div>
        <ul className="mt-8 flex flex-wrap gap-x-6 gap-y-2 text-sm text-ink-muted">
          {PROMISES.map(({ icon: Icon, text }) => (
            <li key={text} className="inline-flex items-center gap-2">
              <Icon size={16} strokeWidth={1.75} className="text-shed" aria-hidden />
              {text}
            </li>
          ))}
        </ul>
      </div>

      {/* A preview of the app itself: a tool on the board, the request it gets, the reminder
          that follows. Decorative for assistive technology; the text beside it says it all. */}
      <div
        aria-hidden
        className="pegboard-deep relative flex flex-col gap-4 rounded-panel border border-line p-5 sm:block sm:h-[29rem] sm:p-0"
      >
        <NeighbourTagPreview className="w-full max-w-[16rem] -rotate-2 sm:absolute sm:top-5 sm:left-7" />
        <ReminderToastPreview className="hidden w-[14.5rem] sm:absolute sm:top-8 sm:right-6 sm:flex" />
        <RequestCardPreview className="w-full sm:absolute sm:right-6 sm:bottom-6 sm:w-[18rem]" />
      </div>
    </section>
  );
}
