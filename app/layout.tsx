import type { Metadata, Viewport } from "next";
import { Atkinson_Hyperlegible_Next, Bricolage_Grotesque } from "next/font/google";
import "./globals.css";

const display = Bricolage_Grotesque({
  subsets: ["latin"],
  variable: "--font-bricolage",
  display: "swap",
  preload: false,
});

const body = Atkinson_Hyperlegible_Next({
  subsets: ["latin"],
  variable: "--font-atkinson",
  display: "swap",
  // Next has no metrics for this face, so the adjusted fallback is our own (globals.css).
  adjustFontFallback: false,
  fallback: ["AtkinsonFallback", "system-ui", "sans-serif"],
});

export const metadata: Metadata = {
  title: {
    default: "LendLoop · Borrow what you need. Lend what you don't.",
    template: "%s · LendLoop",
  },
  description:
    "A neighbourhood tool-lending board: list tools you can lend, borrow the ones you need.",
};

export const viewport: Viewport = {
  themeColor: "#f4f6f3",
  viewportFit: "cover",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html
      lang="en"
      data-scroll-behavior="smooth"
      className={`${display.variable} ${body.variable}`}
    >
      <body className="flex min-h-dvh flex-col" suppressHydrationWarning>
        <a
          href="#main"
          className="sr-only z-50 rounded-md bg-shed px-4 py-2 font-bold text-white focus:not-sr-only focus:fixed focus:top-3 focus:left-3"
        >
          Skip to content
        </a>
        {children}
      </body>
    </html>
  );
}
