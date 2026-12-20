import type { Metadata } from "next";
import { Suspense } from "react";
import { SignIn } from "@clerk/nextjs";
import { AuthCardFallback } from "../../auth-card-fallback";

export const metadata: Metadata = { title: "Sign in" };

export default function SignInPage() {
  // Clerk reads the URL for its multi-step flow, so it renders at request time.
  return (
    <Suspense fallback={<AuthCardFallback />}>
      <SignIn />
    </Suspense>
  );
}
