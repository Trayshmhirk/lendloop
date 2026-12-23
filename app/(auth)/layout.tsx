import { AppProviders } from "@/components/providers/app-providers";
import { Logo } from "@/components/site/logo";

export default function AuthLayout({ children }: { children: React.ReactNode }) {
  return (
    <AppProviders clerkUI>
      <header className="mx-auto flex h-16 w-full max-w-6xl items-center px-4 sm:px-6 lg:px-8">
        <Logo />
      </header>
      <main id="main" className="flex flex-1 items-start justify-center px-4 py-10 lg:py-16">
        {children}
      </main>
    </AppProviders>
  );
}
