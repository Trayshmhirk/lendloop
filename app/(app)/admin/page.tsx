import type { Metadata } from "next";
import { Suspense } from "react";
import { api } from "@/convex/_generated/api";
import { AdminView, type InitialAdmin } from "@/components/admin/admin-view";
import { ForbiddenView } from "@/components/forbidden-view";
import { PageHeader } from "@/components/site/page-header";
import { LoadingFallback, Skeleton } from "@/components/skeletons";
import {
  ADMIN_PAGE_SIZE,
  parseAdminTab,
  parseAutomationsShow,
  parseFailedOnly,
  parseListingsShow,
  parseLoansShow,
} from "@/lib/admin-tabs";
import { fetchAsViewer } from "@/lib/convex-server";

export const metadata: Metadata = { title: "Admin" };

// The heading paints straight away, outside the wait for the server's first read.
export default function AdminPage({ searchParams }: PageProps<"/admin">) {
  return (
    <>
      <PageHeader
        title="Admin"
        description="Every listing, every loan, who's a trusted lender, and how the automations are doing."
      />
      <Suspense fallback={<AdminFallback />}>
        <Admin searchParams={searchParams} />
      </Suspense>
    </>
  );
}

const firstPage = { numItems: ADMIN_PAGE_SIZE, cursor: null };

/*
 * The open tab's first page is read on the server as the visitor. Convex checks the admin role on
 * that read: anyone else gets the no-access view from the server, so the admin page never flashes
 * and no admin data is sent to their browser.
 */
async function Admin({ searchParams }: Pick<PageProps<"/admin">, "searchParams">) {
  const params = await searchParams;
  const tab = parseAdminTab(params.tab);
  const initial: InitialAdmin = {};
  let refused = false;

  if (tab === "listings") {
    const read = await fetchAsViewer(api.tools.adminList, {
      show: parseListingsShow(params.show),
      paginationOpts: firstPage,
    });
    if ("data" in read) initial.listings = read.data.page;
    else refused = read.error === "FORBIDDEN";
  } else if (tab === "loans") {
    const read = await fetchAsViewer(api.loans.listAll, {
      filter: parseLoansShow(params.show),
      paginationOpts: firstPage,
    });
    if ("data" in read) initial.loans = read.data.page;
    else refused = read.error === "FORBIDDEN";
  } else if (tab === "lenders") {
    const read = await fetchAsViewer(api.users.list, { paginationOpts: firstPage });
    if ("data" in read) initial.lenders = read.data.page;
    else refused = read.error === "FORBIDDEN";
  } else {
    const failed = parseFailedOnly(params.failed);
    const args = { failed, paginationOpts: firstPage };
    if (parseAutomationsShow(params.show) === "reminders") {
      const read = await fetchAsViewer(api.automations.adminReminders, args);
      if ("data" in read) initial.reminders = read.data.page;
      else refused = read.error === "FORBIDDEN";
    } else {
      const read = await fetchAsViewer(api.automations.adminNotifications, args);
      if ("data" in read) initial.notifications = read.data.page;
      else refused = read.error === "FORBIDDEN";
    }
  }

  if (refused) return <ForbiddenView />;
  return <AdminView initial={initial} />;
}

function AdminFallback() {
  return (
    <LoadingFallback label="Loading admin">
      <Skeleton className="h-11 w-72" />
      <Skeleton className="mt-6 h-64 w-full rounded-panel" />
    </LoadingFallback>
  );
}
