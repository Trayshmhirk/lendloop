import type { Metadata } from "next";
import { Suspense } from "react";
import { Plus } from "lucide-react";
import { api } from "@/convex/_generated/api";
import { PageHeader } from "@/components/site/page-header";
import { TagGridSkeleton } from "@/components/skeletons";
import { Button } from "@/components/ui/button";
import { ListingFormDialog } from "@/components/tools/listing-form-dialog";
import { MyListings } from "@/components/tools/my-listings";
import { BROWSE_PAGE_SIZE } from "@/lib/browse-filter";
import { fetchAsViewer } from "@/lib/convex-server";
import { mineArgs, parseShow } from "@/lib/listing-filter";

export const metadata: Metadata = { title: "My listings" };

// "List a tool" is full width on phones and sits beside the title from 640px.
export default function MyListingsPage({ searchParams }: PageProps<"/my/listings">) {
  return (
    <>
      <PageHeader
        title="My listings"
        description="Tools you're lending to the neighbourhood."
        action={
          <ListingFormDialog
            trigger={
              <Button icon={<Plus aria-hidden />} className="w-full sm:w-auto">
                List a tool
              </Button>
            }
          />
        }
      />
      <Suspense fallback={<TagGridSkeleton count={4} />}>
        <Listings searchParams={searchParams} />
      </Suspense>
    </>
  );
}

// The first page is rendered on the server, so arriving here shows your tools.
async function Listings({ searchParams }: Pick<PageProps<"/my/listings">, "searchParams">) {
  const args = mineArgs(parseShow((await searchParams).show));
  const first = await fetchAsViewer(api.tools.listMine, {
    ...args,
    paginationOpts: { numItems: BROWSE_PAGE_SIZE, cursor: null },
  });
  return <MyListings initial={"data" in first ? { args, page: first.data.page } : null} />;
}
