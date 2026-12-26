import { LogoMark } from "@/components/site/logo";

/*
 * What the sign-in pages show whenever Clerk isn't drawing its card: while its form loads, and in
 * the moment after a successful sign-in when Clerk clears its form and moves on. It sits in the
 * middle of the screen, where the card appears. The logo breathes
 * gently (still, with reduced motion); the words say something is happening.
 */
export function AuthLoader({
  label = "Getting things ready…",
  decorative = false,
}: {
  label?: string;
  /** Sitting behind Clerk's card the whole time: shown, but not announced to screen readers. */
  decorative?: boolean;
}) {
  return (
    <div
      role={decorative ? undefined : "status"}
      aria-hidden={decorative || undefined}
      className="flex w-100 max-w-[calc(100vw-2rem)] flex-col items-center gap-4 py-10 text-center"
    >
      <LogoMark className="size-14 motion-safe:animate-pulse" />
      <p className="text-ink-muted">{label}</p>
    </div>
  );
}
