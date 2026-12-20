import type { Metadata } from "next";
import { Wrench } from "lucide-react";
import { EmptyState } from "@/components/empty-state";
import { PageHeader } from "@/components/site/page-header";

export const metadata: Metadata = { title: "Tools" };

export default function ToolsPage() {
  return (
    <>
      <PageHeader title="Tools" description="Everything your neighbours are lending." />
      <EmptyState
        icon={Wrench}
        title="No tools here yet."
        description="When neighbours list tools, they'll hang here."
      />
    </>
  );
}
