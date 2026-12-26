import type { Metadata } from "next";
import { Suspense } from "react";
import { api } from "@/convex/_generated/api";
import { PageHeader } from "@/components/site/page-header";
import { LoadingFallback, Skeleton } from "@/components/skeletons";
import {
  RequestsView,
  WaitingNote,
  type InitialRequests,
  type Section,
} from "@/components/requests/requests-view";
import { fetchAsViewer } from "@/lib/convex-server";
import { parseTab, REQUESTS_PAGE_SIZE } from "@/lib/requests-tab";

export const metadata: Metadata = { title: "Requests" };

export default function RequestsPage({ searchParams }: PageProps<"/requests">) {
  return (
    <>
      <PageHeader
        title="Requests"
        description="Requests on your tools, and the ones you've sent."
        note={<WaitingNote />}
      />
      <Suspense fallback={<RequestsFallback />}>
        <Requests searchParams={searchParams} />
      </Suspense>
    </>
  );
}

const firstPage = { numItems: REQUESTS_PAGE_SIZE, cursor: null };

// The open tab's lists are rendered on the server, together, so arriving here shows them.
async function Requests({ searchParams }: Pick<PageProps<"/requests">, "searchParams">) {
  const tab = parseTab((await searchParams).tab);
  const initial: InitialRequests = {};

  if (tab === "sent") {
    const sent = await fetchAsViewer(api.requests.listSent, { paginationOpts: firstPage });
    if ("data" in sent) initial.sent = sent.data.page;
  } else {
    const sections: Section[] = ["waiting", "on_loan", "past"];
    const reads = await Promise.all(
      sections.map((section) =>
        fetchAsViewer(api.requests.listIncoming, { section, paginationOpts: firstPage }),
      ),
    );
    reads.forEach((read, i) => {
      if ("data" in read) initial[sections[i]] = read.data.page;
    });
  }
  return <RequestsView initial={initial} />;
}

function RequestsFallback() {
  return (
    <LoadingFallback label="Loading requests">
      <Skeleton className="h-11 w-48" />
      <div className="mt-6 space-y-3">
        <Skeleton className="h-32 rounded-panel" />
        <Skeleton className="h-32 rounded-panel" />
      </div>
    </LoadingFallback>
  );
}
