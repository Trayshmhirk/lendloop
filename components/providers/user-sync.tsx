"use client";

import { useEffect } from "react";
import { useConvexAuth, useMutation } from "convex/react";
import { api } from "@/convex/_generated/api";

// Once Convex has verified the Clerk token, make sure the caller has a user row. The mutation
// reads everything from the verified identity, so it takes no arguments.
export function UserSync() {
  const { isAuthenticated } = useConvexAuth();
  const store = useMutation(api.users.store);

  useEffect(() => {
    if (isAuthenticated) {
      void store();
    }
  }, [isAuthenticated, store]);

  return null;
}
