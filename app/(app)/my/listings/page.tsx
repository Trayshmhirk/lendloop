import type { Metadata } from "next";
import { Tag } from "lucide-react";
import { EmptyState } from "@/components/empty-state";
import { PageHeader } from "@/components/site/page-header";

export const metadata: Metadata = { title: "My listings" };

export default function MyListingsPage() {
  return (
    <>
      <PageHeader title="My listings" description="Tools you're lending to the neighbourhood." />
      <EmptyState
        icon={Tag}
        title="You haven't listed anything yet."
        description="Lend a tool you don't use every day."
      />
    </>
  );
}
