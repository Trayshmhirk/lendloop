import type { Metadata } from "next";
import { Inbox } from "lucide-react";
import { EmptyState } from "@/components/empty-state";
import { PageHeader } from "@/components/site/page-header";

export const metadata: Metadata = { title: "Requests" };

export default function RequestsPage() {
  return (
    <>
      <PageHeader
        title="Requests"
        description="Requests on your tools, and the ones you've sent."
      />
      <EmptyState
        icon={Inbox}
        title="No requests waiting."
        description="We'll email you when a neighbour asks to borrow something."
      />
    </>
  );
}
