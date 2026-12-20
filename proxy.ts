import { clerkMiddleware } from "@clerk/nextjs/server";

// Signed-in areas. Next renders a page in parallel with its layout, so a check in the layout
// can't stop the page's markup from streaming; redirecting here sends signed-out visitors to
// sign-in before any HTML. This is the first of three layers: the (app) layout checks again,
// and every Convex function checks the caller before returning data
// (docs/decisions/0001-convex-owns-data-and-authorization.md).
const SIGNED_IN_PREFIXES = ["/tools", "/my", "/requests", "/admin"];

function needsSignIn(pathname: string) {
  return SIGNED_IN_PREFIXES.some(
    (prefix) => pathname === prefix || pathname.startsWith(`${prefix}/`),
  );
}

export default clerkMiddleware(async (auth, req) => {
  if (needsSignIn(req.nextUrl.pathname)) {
    await auth.protect();
  }
});

export const config = {
  matcher: [
    // Everything except Next.js internals, static files and the landing page ("/"), which is
    // static and must not wait on a session check (`.+` rather than `.*` skips the bare "/").
    "/((?!_next|[^?]*\\.(?:html?|css|js(?!on)|jpe?g|webp|png|gif|svg|ttf|woff2?|ico|csv|docx?|xlsx?|zip|webmanifest)).+)",
    "/(api|trpc)(.*)",
    "/__clerk/(.*)",
  ],
};
