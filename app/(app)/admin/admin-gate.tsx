"use client";

import { useQuery } from "convex/react";
import { ShieldCheck } from "lucide-react";
import { api } from "@/convex/_generated/api";
import { EmptyState } from "@/components/empty-state";
import { ForbiddenView } from "@/components/forbidden-view";
import { LoadingFallback, Skeleton } from "@/components/skeletons";
import { PageHeader } from "@/components/site/page-header";

// The page only decides what to show. Every admin query and mutation checks the role again in
// Convex, so a non-admin who reaches this page still gets no data.
export function AdminGate() {
  const me = useQuery(api.users.me);

  if (me === undefined) {
    return (
      <LoadingFallback label="Loading">
        <Skeleton className="h-9 w-40" />
      </LoadingFallback>
    );
  }
  if (me?.role !== "admin") {
    return <ForbiddenView />;
  }
  return (
    <>
      <PageHeader title="Admin" description="Listings, loans, lenders and automations." />
      <EmptyState
        icon={ShieldCheck}
        title="Nothing to review yet."
        description="Listings and loans appear here once neighbours start lending."
      />
    </>
  );
}
