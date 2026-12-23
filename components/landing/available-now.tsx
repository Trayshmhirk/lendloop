import Link from "next/link";
import { cacheLife } from "next/cache";
import { ArrowRight } from "lucide-react";
import { fetchQuery } from "convex/nextjs";
import { api } from "@/convex/_generated/api";
import { StatusBadge } from "@/components/status-badge";
import { TagGrid } from "@/components/tag-grid";
import { ToolTag } from "@/components/tool-tag";
import { TagAction } from "@/components/site/landing-auth-action";
import { categoryBySlug } from "@/lib/categories";

/*
 * "Available right now" (§8.1, decision D14): the newest available tools, name and category
 * only, read on the server and cached for a few minutes. The landing page stays static, with
 * no Convex client; a new listing appears here within minutes. With no tools, or with Convex
 * out of reach (a CI build has no backend), the section is left out: never an empty box.
 */
async function readAvailableTools() {
  "use cache";
  cacheLife("minutes");
  try {
    return await fetchQuery(api.tools.listPublic, {});
  } catch {
    return [];
  }
}

export async function AvailableNow() {
  const tools = await readAvailableTools();
  if (tools.length === 0) return null;

  return (
    <section
      id="available"
      aria-labelledby="available-title"
      className="scroll-mt-16 border-t border-line bg-surface"
    >
      <div className="mx-auto max-w-6xl px-4 py-14 sm:px-6 lg:px-8 lg:py-20">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <h2
              id="available-title"
              className="text-[1.625rem] leading-tight font-bold lg:text-[2rem]"
            >
              Available right now
            </h2>
            <p className="mt-2 max-w-[60ch] text-lg text-ink-muted">
              The newest tools on the board. Open one to see who&apos;s lending and ask to borrow
              it.
            </p>
          </div>
          <Link
            href="/tools"
            prefetch={false}
            className="inline-flex min-h-11 items-center gap-1.5 font-bold text-shed underline-offset-4 hover:underline"
          >
            Browse all tools
            <ArrowRight size={16} strokeWidth={2} aria-hidden />
          </Link>
        </div>
        <TagGrid className="mt-8 lg:mt-10">
          {tools.map((tool) => (
            <ToolTag
              key={tool._id}
              name={tool.name}
              category={categoryBySlug(tool.category).label}
              footer={
                <>
                  <StatusBadge status="available" />
                  <TagAction toolId={tool._id} toolName={tool.name} />
                </>
              }
            />
          ))}
        </TagGrid>
      </div>
    </section>
  );
}
