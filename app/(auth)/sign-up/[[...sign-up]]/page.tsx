import type { Metadata } from "next";
import { Suspense } from "react";
import { SignUp } from "@clerk/nextjs";
import { AuthCardFallback } from "../../auth-card-fallback";

export const metadata: Metadata = { title: "Create an account" };

export default function SignUpPage() {
  // Clerk keeps its steps (email code, second factor) in the URL's hash: moving between them
  // needs no router navigation, which could leave the card spinning. It still reads the URL,
  // so it renders at request time.
  return (
    <Suspense fallback={<AuthCardFallback />}>
      <SignUp routing="hash" />
    </Suspense>
  );
}
