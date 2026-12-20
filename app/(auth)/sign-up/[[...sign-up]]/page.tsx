import type { Metadata } from "next";
import { Suspense } from "react";
import { SignUp } from "@clerk/nextjs";
import { AuthCardFallback } from "../../auth-card-fallback";

export const metadata: Metadata = { title: "Create an account" };

export default function SignUpPage() {
  // Clerk reads the URL for its multi-step flow, so it renders at request time.
  return (
    <Suspense fallback={<AuthCardFallback />}>
      <SignUp />
    </Suspense>
  );
}
