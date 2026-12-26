"use client";

import { useState } from "react";
import { useMutation } from "convex/react";
import { toast } from "sonner";
import { Clock } from "lucide-react";
import { api } from "@/convex/_generated/api";
import type { Id } from "@/convex/_generated/dataModel";
import { loanDatesProblem, MAX_LOAN_DAYS } from "@/convex/lib/dates";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { describedBy, Field, FormError, SlowNotice } from "@/components/tools/field";
import { useAuthReady } from "@/hooks/use-auth-ready";
import { OFFLINE_MESSAGE, useOffline } from "@/hooks/use-connection";
import { errorMessage } from "@/lib/app-error";
import { dateInputToUtc, daysInclusive, formatDay, localTodayInput } from "@/lib/dates";

const NOTE_MAX = 200;

/**
 * "Request to borrow" and its dialog: From and Until as native date inputs, an optional
 * note. Dates are checked with the server's own rules on blur and on submit; a refusal from the
 * server shows in the form and keeps what was typed. The tag shows "Requested" at once.
 */
export function RequestDialog({
  tool,
  primary = false,
}: {
  tool: { _id: Id<"tools">; name: string; lender: { firstName: string } };
  /** The full primary button (a tool's page) instead of the text button inside a tag. */
  primary?: boolean;
}) {
  const [open, setOpen] = useState(false);
  const [from, setFrom] = useState("");
  const [until, setUntil] = useState("");
  const [note, setNote] = useState("");
  const [datesError, setDatesError] = useState<string | null>(null);
  const [serverError, setServerError] = useState<string | null>(null);
  const [sending, setSending] = useState(false);
  const offline = useOffline(1500);

  const authReady = useAuthReady();
  const create = useMutation(api.requests.create).withOptimisticUpdate((store, { toolId }) => {
    const pending = store.getQuery(api.requests.myPendingToolIds, {});
    if (pending !== undefined && !pending.includes(toolId)) {
      store.setQuery(api.requests.myPendingToolIds, {}, [...pending, toolId]);
    }
  });

  function checkDates({ final }: { final: boolean }) {
    const start = dateInputToUtc(from);
    const end = dateInputToUtc(until);
    if (start === null || end === null) {
      // Only nag about a missing date once the person tries to send.
      const message = final ? "Choose both dates." : null;
      setDatesError(message);
      return null;
    }
    const problem = loanDatesProblem(start, end, Date.now());
    setDatesError(problem);
    return problem ? null : { start, end };
  }

  async function onSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setServerError(null);
    const dates = checkDates({ final: true });
    if (!dates) return;

    if (offline) {
      setServerError(OFFLINE_MESSAGE);
      return;
    }
    setSending(true);
    try {
      await authReady();
      await create({
        toolId: tool._id,
        startDate: dates.start,
        endDate: dates.end,
        note: note.trim() === "" ? undefined : note,
      });
      toast.success(`Request sent. ${tool.lender.firstName} will get an email.`);
      setOpen(false);
      setFrom("");
      setUntil("");
      setNote("");
    } catch (error) {
      setServerError(errorMessage(error, "send your request"));
    } finally {
      setSending(false);
    }
  }

  const today = localTodayInput();
  const chosen = chosenDates(from, until);
  const datesProps = describedBy("request-dates", { helper: true, error: datesError });

  return (
    <Dialog
      open={open}
      onOpenChange={(next) => {
        setOpen(next);
        if (!next) {
          setDatesError(null);
          setServerError(null);
        }
      }}
    >
      <DialogTrigger asChild>
        {primary ? (
          <Button>Request to borrow</Button>
        ) : (
          <Button variant="ghost" size="inline">
            Request to borrow
          </Button>
        )}
      </DialogTrigger>
      <DialogContent size="form">
        <DialogHeader>
          <DialogTitle>Borrow {tool.name}</DialogTitle>
          <DialogDescription>
            {tool.lender.firstName} decides, and you&apos;ll get an email either way.
          </DialogDescription>
        </DialogHeader>
        <form onSubmit={onSubmit} noValidate>
          <fieldset className="space-y-1.5">
            <legend className="sr-only">Dates</legend>
            <div className="grid gap-4 sm:grid-cols-2">
              <Field id="request-from" label="From">
                <Input
                  type="date"
                  min={today}
                  value={from}
                  onChange={(e) => setFrom(e.target.value)}
                  onBlur={() => checkDates({ final: false })}
                  required
                  {...datesProps}
                  id="request-from"
                />
              </Field>
              <Field id="request-until" label="Until">
                <Input
                  type="date"
                  min={from || today}
                  value={until}
                  onChange={(e) => setUntil(e.target.value)}
                  onBlur={() => checkDates({ final: false })}
                  required
                  {...datesProps}
                  id="request-until"
                />
              </Field>
            </div>
            {chosen ? (
              // As soon as both dates are valid, say what they add up to.
              <p
                id="request-dates-helper"
                className="flex flex-wrap items-center gap-x-2.5 gap-y-1 rounded-control bg-shed-tint px-3 py-2.5 font-bold text-shed"
              >
                <Clock size={18} strokeWidth={2} aria-hidden />
                {chosen.days} {chosen.days === 1 ? "day" : "days"}, back on {formatDay(chosen.end)}
                <span className="ml-auto text-sm font-normal text-ink-muted">
                  Up to {MAX_LOAN_DAYS} days
                </span>
              </p>
            ) : (
              <p id="request-dates-helper" className="text-sm text-ink-muted">
                Up to {MAX_LOAN_DAYS} days, counting both.
              </p>
            )}
            {datesError ? (
              <p id="request-dates-error" role="alert" className="text-sm text-danger">
                {datesError}
              </p>
            ) : null}
          </fieldset>

          <div className="mt-5">
            <Field
              id="request-note"
              label="Note for the lender (optional)"
              helper="Only the lender sees this."
              count={`${[...note].length} / ${NOTE_MAX}`}
            >
              <Textarea
                {...describedBy("request-note", { helper: true })}
                value={note}
                maxLength={NOTE_MAX}
                onChange={(e) => setNote(e.target.value)}
                placeholder="What it's for, when you'd pick it up"
              />
            </Field>
          </div>

          <FormError message={serverError} />

          <DialogFooter>
            <Button type="button" variant="secondary" onClick={() => setOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" loading={sending}>
              Send request
            </Button>
          </DialogFooter>
          <SlowNotice active={sending} />
        </form>
      </DialogContent>
    </Dialog>
  );
}

/** Both dates, when they're filled in and within the rules: their length and the return day. */
function chosenDates(from: string, until: string) {
  const start = dateInputToUtc(from);
  const end = dateInputToUtc(until);
  if (start === null || end === null || loanDatesProblem(start, end, Date.now())) return null;
  return { end, days: daysInclusive(start, end) };
}
