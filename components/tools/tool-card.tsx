import Link from "next/link";
import type { Route } from "next";
import type { ReactNode } from "react";
import type { ToolView } from "@/convex/tools";
import { StatusBadge, type Status } from "@/components/status-badge";
import { ToolTag } from "@/components/tool-tag";
import { TrustedBadge } from "@/components/trusted-badge";
import { categoryBySlug } from "@/lib/categories";
import { conditionLabel } from "@/lib/conditions";

/**
 * A tool as a signed-in neighbour sees it (§6.1): name, category, condition, the lender's
 * first name and trusted badge, then the status and one action below the perforation. The
 * whole tag opens the tool's page (D21): the name's link stretches over it, and the name
 * underlines while the pointer is anywhere on the tag. `details` replaces the lender line where
 * the page says something more useful (My listings: who has it).
 */
export function ToolCard({
  tool,
  action,
  status = tool.status,
  details,
  linkName = true,
  headingLevel,
}: {
  tool: Pick<ToolView, "_id" | "name" | "category" | "condition" | "status" | "lender" | "isMine">;
  action?: ReactNode;
  status?: Status;
  details?: ReactNode;
  linkName?: boolean;
  headingLevel?: 2 | 3;
}) {
  return (
    <ToolTag
      name={
        linkName ? (
          <Link
            href={`/tools/${tool._id}` as Route}
            data-tag-link
            className="decoration-2 underline-offset-4 outline-none group-hover/tag:text-shed group-hover/tag:underline after:absolute after:inset-0 after:content-['']"
          >
            {tool.name}
          </Link>
        ) : (
          tool.name
        )
      }
      category={categoryBySlug(tool.category).label}
      removed={tool.status === "removed"}
      headingLevel={headingLevel}
      details={
        <>
          <p>{conditionLabel(tool.condition)}</p>
          {details ?? <LenderLine tool={tool} />}
        </>
      }
      footer={
        <>
          <StatusBadge status={status} />
          {action}
        </>
      }
    />
  );
}

export function LenderLine({ tool }: { tool: Pick<ToolView, "lender" | "isMine"> }) {
  if (tool.isMine) return <p>Your listing</p>;
  return (
    <p className="flex flex-wrap items-center gap-x-2 gap-y-1">
      Lent by {tool.lender.firstName}
      {tool.lender.isTrusted ? <TrustedBadge /> : null}
    </p>
  );
}
