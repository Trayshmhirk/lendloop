import type { Metadata } from "next";
import { Suspense } from "react";
import { SignUp } from "@clerk/nextjs";
import { AuthLoader } from "@/components/auth-loader";
import { afterAuthUrl, AuthFrame } from "../../auth-frame";

export const metadata: Metadata = { title: "Create an account" };

// Clerk keeps its steps (email code, second factor) in the URL's hash, so moving between them needs
// no router navigation. While its form loads, Clerk shows our loader (`fallback`).
export default function SignUpPage({ searchParams }: PageProps<"/sign-up/[[...sign-up]]">) {
  return (
    <Suspense fallback={<AuthLoader />}>
      <SignUpCard searchParams={searchParams} />
    </Suspense>
  );
}

async function SignUpCard({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  return (
    <AuthFrame>
      <SignUp
        routing="hash"
        fallbackRedirectUrl={await afterAuthUrl(searchParams)}
        fallback={<AuthLoader />}
      />
    </AuthFrame>
  );
}
