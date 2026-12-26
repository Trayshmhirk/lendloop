import { shadcn } from "@clerk/ui/themes";

// Both Clerk providers also pass `telemetry={false}`: no usage data leaves for Clerk (the CSP
// would block it anyway).
//
// Clerk's look, shared by the signed-in area and the landing page's avatar. Clerk fills inputs
// with shadcn's --input, which our tokens use as the input border colour; keep fields white
// with a visible border instead, as in the design system.
export const clerkAppearance = {
  theme: shadcn,
  variables: {
    colorInput: "var(--color-surface)",
    colorInputForeground: "var(--color-ink)",
    colorBorder: "var(--color-line-strong)",
  },
};
