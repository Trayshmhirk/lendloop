import { BadgeCheck, BellRing, Handshake, UserRound, type LucideIcon } from "lucide-react";
import { NeighbourTagPreview, VisitorTagPreview } from "@/components/landing/previews";
import { LandingSection } from "@/components/landing/section";

// The product side of the security and privacy work, shown as well as said.
const POINTS: { icon: LucideIcon; title: string; text: string }[] = [
  {
    icon: UserRound,
    title: "First names only",
    text: "Neighbours see your first name, never your email.",
  },
  {
    icon: Handshake,
    title: "You approve every loan",
    text: "Nothing leaves your shed until you say yes, for the dates you agree to.",
  },
  {
    icon: BellRing,
    title: "Reminders do the chasing",
    text: "Borrowers get a reminder when a tool is overdue, so you never have to ask.",
  },
  {
    icon: BadgeCheck,
    title: "Trusted lenders",
    text: "LendLoop admins mark reliable lenders with a badge on their tools.",
  },
];

export function Trust() {
  return (
    <LandingSection
      id="trust"
      title="Trust and safety"
      intro="Lending works when people feel safe doing it, so LendLoop shows each person only what they need."
      tone="surface"
    >
      <div className="grid items-start gap-10 lg:grid-cols-[1.15fr_1fr] lg:gap-14">
        <figure className="pegboard-deep rounded-panel border border-line p-5 sm:p-6">
          <div aria-hidden className="grid gap-6 sm:grid-cols-2">
            <div>
              <p className="mb-1 text-sm font-bold text-ink-muted">What a visitor sees</p>
              <VisitorTagPreview />
            </div>
            <div>
              <p className="mb-1 text-sm font-bold text-ink-muted">
                What a signed-in neighbour sees
              </p>
              <NeighbourTagPreview />
            </div>
          </div>
          <figcaption className="mt-5 text-sm text-ink-muted">
            Visitors see a tool&apos;s name and category. Signed-in neighbours also see its
            condition and the lender&apos;s first name. Nobody sees an email address.
          </figcaption>
        </figure>

        <ul className="space-y-7">
          {POINTS.map(({ icon: Icon, title, text }) => (
            <li key={title} className="flex gap-4">
              <span className="inline-flex size-11 shrink-0 items-center justify-center rounded-full bg-shed-tint text-shed">
                <Icon size={20} strokeWidth={1.75} aria-hidden />
              </span>
              <div>
                <h3 className="text-h3">{title}</h3>
                <p className="mt-1 max-w-[46ch] text-ink-muted">{text}</p>
              </div>
            </li>
          ))}
        </ul>
      </div>
    </LandingSection>
  );
}
