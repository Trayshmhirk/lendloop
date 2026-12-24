import { AppProviders } from "@/components/providers/app-providers";
import { Logo } from "@/components/site/logo";

export default function AuthLayout({ children }: { children: React.ReactNode }) {
  return (
    <AppProviders clerkUI>
      <header className="mx-auto flex h-16 w-full max-w-6xl items-center px-4 sm:px-6 lg:px-8">
        <Logo />
      </header>
      {/* Centred on the screen; `my-auto` rather than centring the flex row, so a card taller than
          the screen scrolls instead of being cut off at the top. */}
      <main id="main" className="flex flex-1 flex-col items-center px-4 py-10">
        <div className="my-auto">{children}</div>
      </main>
    </AppProviders>
  );
}
