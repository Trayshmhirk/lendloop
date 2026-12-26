import type { Metadata } from "next";
import { Suspense } from "react";
import { Plus } from "lucide-react";
import { api } from "@/convex/_generated/api";
import { PageHeader } from "@/components/site/page-header";
import { TagGridSkeleton } from "@/components/skeletons";
import { Button } from "@/components/ui/button";
import { BrowseBoard } from "@/components/tools/browse-board";
import { ListingFormDialog } from "@/components/tools/listing-form-dialog";
import { BROWSE_PAGE_SIZE, browseArgs, parseBrowseFilter } from "@/lib/browse-filter";
import { fetchAsViewer } from "@/lib/convex-server";

export const metadata: Metadata = { title: "Tools" };

export default function ToolsPage({ searchParams }: PageProps<"/tools">) {
  return (
    <>
      <PageHeader
        title="Tools"
        description="Everything your neighbours are lending."
        action={
          <ListingFormDialog
            trigger={
              <Button icon={<Plus aria-hidden />} className="max-sm:h-10 max-sm:px-3">
                List a tool
              </Button>
            }
          />
        }
      />
      <Suspense fallback={<TagGridSkeleton />}>
        <Board searchParams={searchParams} />
      </Suspense>
    </>
  );
}

// The first page is rendered here, on the server, so the first paint has tools in it.
async function Board({ searchParams }: Pick<PageProps<"/tools">, "searchParams">) {
  const filter = parseBrowseFilter(await searchParams);
  const args = browseArgs(filter);
  const first = await fetchAsViewer(api.tools.listAll, {
    ...args,
    paginationOpts: { numItems: BROWSE_PAGE_SIZE, cursor: null },
  });
  return <BrowseBoard initial={"data" in first ? { args, page: first.data.page } : null} />;
}
