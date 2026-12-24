"use client";

import { useId, useState, type ReactNode } from "react";
import {
  createColumnHelper,
  createPaginatedRowModel,
  rowPaginationFeature,
  tableFeatures,
  useTable,
  type ColumnDef,
  type PaginationState,
} from "@tanstack/react-table";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { Skeleton } from "@/components/skeletons";
import { Button } from "@/components/ui/button";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Table,
  TableBody,
  TableCaption,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { cn } from "@/lib/utils";

/*
 * The admin data table: TanStack Table for columns and pagination, our table primitives for the
 * markup. Rows come from a live, cursor-paged Convex list; the table pages through the rows
 * loaded so far, and asks Convex for the next block only when someone pages past them. From
 * 1024px it is a real <table>; below that each row is a stacked card with the column labels.
 */

/** Per-column display hints: the label on phones, right alignment, the card's title cell. */
type AdminColumnMeta = { label?: string; align?: "end"; primary?: boolean };

export const adminTableFeatures = tableFeatures({
  rowPaginationFeature,
  paginatedRowModel: createPaginatedRowModel(),
  columnMeta: {} as AdminColumnMeta,
});

/** Column helper for a table of `T`, typed with the admin table's features. */
export function adminColumns<T extends object>() {
  return createColumnHelper<typeof adminTableFeatures, T>();
}

/**
 * One column of a table of `T`. Columns hold different value types, so a list of them is typed
 * with `any` for the value, as TanStack recommends; `adminColumns().accessor` still types each one.
 */
// eslint-disable-next-line @typescript-eslint/no-explicit-any
export type AdminColumnDef<T extends object> = ColumnDef<typeof adminTableFeatures, T, any>;

const PAGE_SIZES = [10, 20, 50] as const;

export function AdminDataTable<T extends { _id: string }>({
  caption,
  columns,
  rows,
  stale,
  canLoadMore,
  loadingMore,
  loadMore,
  empty,
  resetKey,
}: {
  /** What the table lists, for screen readers ("Listed tools"). */
  caption: string;
  columns: AdminColumnDef<T>[];
  /** null while the first page loads. */
  rows: T[] | null;
  stale: boolean;
  canLoadMore: boolean;
  loadingMore: boolean;
  loadMore: (count: number) => void;
  empty: ReactNode;
  /** Changes when the rows are for a different filter: the table goes back to its first page. */
  resetKey?: string;
}) {
  const [pagination, setPagination] = useState<PaginationState>({ pageIndex: 0, pageSize: 10 });
  const sizeLabelId = useId();
  // React's "adjust state when a value changes" pattern, during render rather than in an effect.
  const [seenKey, setSeenKey] = useState(resetKey);
  if (seenKey !== resetKey) {
    setSeenKey(resetKey);
    setPagination((current) => ({ ...current, pageIndex: 0 }));
  }
  const data = rows ?? noRows;
  const table = useTable({
    features: adminTableFeatures,
    columns,
    data: data as T[],
    getRowId: (row) => row._id,
    state: { pagination },
    onPaginationChange: setPagination,
    // Live updates change the rows; they mustn't send the admin back to page 1.
    autoResetPageIndex: false,
  });

  if (rows === null) return <TableSkeleton />;
  // An empty result on screen while the next filter loads would read as the answer, so show the
  // skeleton instead; rows already on screen stay, faded, until the new ones arrive.
  if (rows.length === 0) return stale ? <TableSkeleton /> : <>{empty}</>;

  const { pageIndex, pageSize } = pagination;
  const pageRows = table.getRowModel().rows;
  const first = pageIndex * pageSize + 1;
  const last = pageIndex * pageSize + pageRows.length;
  const hasNextLoaded = table.getCanNextPage();
  const canGoNext = hasNextLoaded || canLoadMore;

  function next() {
    // Past the loaded rows: fetch one more page from Convex, then show it as it arrives.
    if (!hasNextLoaded && canLoadMore) loadMore(pageSize);
    setPagination((current) => ({ ...current, pageIndex: current.pageIndex + 1 }));
  }

  const headers = table.getHeaderGroups()[0]?.headers ?? [];

  return (
    <div
      aria-busy={stale || loadingMore || undefined}
      className={cn("space-y-3 transition-opacity duration-150", stale && "opacity-50")}
    >
      {/* Desktop: the table. */}
      <div className="hidden lg:block">
        <Table>
          <TableCaption>{caption}</TableCaption>
          <TableHeader>
            <TableRow className="hover:bg-transparent">
              {headers.map((header) => (
                <TableHead
                  key={header.id}
                  className={cn(header.column.columnDef.meta?.align === "end" && "text-right")}
                >
                  {header.isPlaceholder ? null : <table.FlexRender header={header} />}
                </TableHead>
              ))}
            </TableRow>
          </TableHeader>
          <TableBody>
            {pageRows.length === 0 ? (
              <TableRow>
                <TableCell colSpan={headers.length}>
                  <Skeleton className="h-5 w-48" />
                </TableCell>
              </TableRow>
            ) : (
              pageRows.map((row) => (
                <TableRow key={row.id}>
                  {row.getAllCells().map((cell) => (
                    <TableCell
                      key={cell.id}
                      className={cn(cell.column.columnDef.meta?.align === "end" && "text-right")}
                    >
                      <table.FlexRender cell={cell} />
                    </TableCell>
                  ))}
                </TableRow>
              ))
            )}
          </TableBody>
        </Table>
      </div>

      {/* Phones and tablets: the same rows, stacked, each value with its column's label. */}
      <ul className="space-y-3 lg:hidden" aria-label={caption}>
        {pageRows.map((row) => (
          <li key={row.id} className="rounded-panel border border-line bg-surface p-4">
            {/* The title cell heads the card; only label-and-value pairs go in the list. */}
            {row
              .getAllCells()
              .filter((cell) => cell.column.columnDef.meta?.primary)
              .map((cell) => (
                <div key={cell.id} className="mb-3 font-display text-h3">
                  <table.FlexRender cell={cell} />
                </div>
              ))}
            <dl className="grid grid-cols-[auto_minmax(0,1fr)] items-center gap-x-4 gap-y-2.5">
              {row.getAllCells().map((cell) => {
                const meta = cell.column.columnDef.meta;
                if (meta?.primary) return null;
                return (
                  <div key={cell.id} className="contents">
                    {meta?.label ? (
                      <dt className="text-sm font-bold text-ink-muted">{meta.label}</dt>
                    ) : (
                      <dt className="sr-only">Actions</dt>
                    )}
                    <dd className={cn(!meta?.label && "col-span-2", "min-w-0")}>
                      <table.FlexRender cell={cell} />
                    </dd>
                  </div>
                );
              })}
            </dl>
          </li>
        ))}
      </ul>

      <nav
        aria-label={`${caption}, pages`}
        className="flex flex-wrap items-center justify-between gap-3"
      >
        <div className="flex items-center gap-2 text-sm text-ink-muted">
          {/* A generated id: the caption has spaces, which an id can't. */}
          <span id={sizeLabelId}>Rows per page</span>
          <Select
            value={String(pageSize)}
            onValueChange={(value) => setPagination({ pageIndex: 0, pageSize: Number(value) })}
          >
            <SelectTrigger aria-labelledby={sizeLabelId} className="h-10 w-20">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {PAGE_SIZES.map((size) => (
                <SelectItem key={size} value={String(size)}>
                  {size}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
        <div className="flex items-center gap-3">
          <p className="text-sm text-ink-muted tabular-nums" aria-live="polite">
            {pageRows.length > 0 ? `Rows ${first}–${last}` : "Loading…"}
          </p>
          <Button
            variant="secondary"
            size="icon"
            className="size-10"
            disabled={!table.getCanPreviousPage()}
            onClick={() => table.previousPage()}
          >
            <ChevronLeft aria-hidden />
            <span className="sr-only">Previous page</span>
          </Button>
          <Button
            variant="secondary"
            size="icon"
            className="size-10"
            disabled={!canGoNext || loadingMore}
            onClick={next}
          >
            <ChevronRight aria-hidden />
            <span className="sr-only">Next page</span>
          </Button>
        </div>
      </nav>
    </div>
  );
}

const noRows: never[] = [];

function TableSkeleton() {
  return (
    <div role="status" className="space-y-2">
      <span className="sr-only">Loading</span>
      <Skeleton className="h-11 w-full rounded-panel" />
      {Array.from({ length: 5 }, (_, i) => (
        <Skeleton key={i} className="h-13 w-full" />
      ))}
    </div>
  );
}
