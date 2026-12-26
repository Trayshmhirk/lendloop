import type { Metadata } from "next";
import { Suspense } from "react";
import { SignIn } from "@clerk/nextjs";
import { AuthLoader } from "@/components/auth-loader";
import { afterAuthUrl, AuthFrame } from "../../auth-frame";

export const metadata: Metadata = { title: "Sign in" };

// Clerk keeps its steps (email code, second factor) in the URL's hash, so moving between them needs
// no router navigation. While its form loads, Clerk shows our loader (`fallback`).
export default function SignInPage({ searchParams }: PageProps<"/sign-in/[[...sign-in]]">) {
  return (
    <Suspense fallback={<AuthLoader />}>
      <SignInCard searchParams={searchParams} />
    </Suspense>
  );
}

async function SignInCard({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  return (
    <AuthFrame>
      <SignIn
        routing="hash"
        fallbackRedirectUrl={await afterAuthUrl(searchParams)}
        fallback={<AuthLoader />}
      />
    </AuthFrame>
  );
}
