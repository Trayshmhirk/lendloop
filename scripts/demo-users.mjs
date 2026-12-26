// The demo neighbours `npm run seed` creates, shared with the end-to-end tests. `+clerk_test`
// addresses get no email from Clerk; they sign in with the code 424242.
export const DEMO_USERS = {
  lender: { email: "ada+clerk_test@example.com", firstName: "Ada" },
  borrower: { email: "tunde+clerk_test@example.com", firstName: "Tunde" },
  admin: { email: "kemi+clerk_test@example.com", firstName: "Kemi" },
};
