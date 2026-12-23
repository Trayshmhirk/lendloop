import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { cache, Suspense } from "react";
import { api } from "@/convex/_generated/api";
import { LoadingFallback, Skeleton } from "@/components/skeletons";
import { ToolDetail } from "@/components/tools/tool-detail";
import { fetchAsViewer } from "@/lib/convex-server";

// One read per request, shared by the title and the page.
const readTool = cache((toolId: string) => fetchAsViewer(api.tools.get, { toolId }));

export async function generateMetadata({
  params,
}: PageProps<"/tools/[toolId]">): Promise<Metadata> {
  const tool = await readTool((await params).toolId);
  return { title: "data" in tool ? tool.data.name : "Tool" };
}

export default function ToolPage({ params }: PageProps<"/tools/[toolId]">) {
  return (
    <Suspense fallback={<DetailFallback />}>
      <Detail params={params} />
    </Suspense>
  );
}

async function Detail({ params }: Pick<PageProps<"/tools/[toolId]">, "params">) {
  const { toolId } = await params;
  const tool = await readTool(toolId);
  // Removed, never existed or a mistyped link: the same page, so nothing is confirmed (§8.6).
  if ("error" in tool && tool.error === "NOT_FOUND") notFound();
  return <ToolDetail toolId={toolId} initial={"data" in tool ? tool.data : null} />;
}

function DetailFallback() {
  return (
    <LoadingFallback label="Loading tool">
      <Skeleton className="h-5 w-32" />
      <div className="mt-6 grid gap-8 lg:grid-cols-[minmax(0,22rem)_1fr]">
        <Skeleton className="h-64 rounded-tag" />
        <div className="space-y-3">
          <Skeleton className="h-7 w-48" />
          <Skeleton className="h-5 w-full" />
          <Skeleton className="h-5 w-3/4" />
        </div>
      </div>
    </LoadingFallback>
  );
}
