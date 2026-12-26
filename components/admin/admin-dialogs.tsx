"use client";

import { useState } from "react";
import { useMutation } from "convex/react";
import { toast } from "sonner";
import { api } from "@/convex/_generated/api";
import type { Id } from "@/convex/_generated/dataModel";
import { LIMITS } from "@/convex/lib/validators";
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
import { Textarea } from "@/components/ui/textarea";
import { describedBy, Field, FormError, SlowNotice } from "@/components/tools/field";
import { useAuthReady } from "@/hooks/use-auth-ready";
import { OFFLINE_MESSAGE, useOffline } from "@/hooks/use-connection";
import { errorMessage } from "@/lib/app-error";

const { min: REASON_MIN, max: REASON_MAX } = LIMITS.removalReason;

/**
 * "Remove listing", for an admin: it names the tool, asks why (the reason is kept, and shown to
 * other admins), and says what happens to the tool's requests and any loan.
 */
export function RemoveListingDialog({
  tool,
}: {
  tool: { _id: Id<"tools">; name: string; status: string };
}) {
  const authReady = useAuthReady();
  const remove = useMutation(api.tools.adminRemove);
  const offline = useOffline(1500);
  const [open, setOpen] = useState(false);
  const [reason, setReason] = useState("");
  const [reasonError, setReasonError] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const length = [...reason.trim()].length;

  function checkReason() {
    const problem =
      length < REASON_MIN ? `Give a reason of at least ${REASON_MIN} characters.` : null;
    setReasonError(problem);
    return !problem;
  }

  async function onRemove() {
    setError(null);
    if (!checkReason()) return;
    if (offline) {
      setError(OFFLINE_MESSAGE);
      return;
    }
    setBusy(true);
    try {
      await authReady();
      await remove({ toolId: tool._id, reason });
      toast.success("Listing removed");
      setOpen(false);
      setReason("");
    } catch (caught) {
      setError(errorMessage(caught, "remove the listing"));
    } finally {
      setBusy(false);
    }
  }

  return (
    <Dialog
      open={open}
      onOpenChange={(next) => {
        setOpen(next);
        if (!next) {
          setError(null);
          setReasonError(null);
        }
      }}
    >
      <DialogTrigger asChild>
        <Button variant="danger" size="dense">
          Remove listing
        </Button>
      </DialogTrigger>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Remove &lsquo;{tool.name}&rsquo;?</DialogTitle>
          <DialogDescription>
            It comes off the board. Requests waiting on it are declined and their borrowers told.
            {tool.status === "on_loan"
              ? " It's on loan right now; the loan carries on until it's returned."
              : null}
          </DialogDescription>
        </DialogHeader>
        <Field
          id={`remove-${tool._id}`}
          label="Reason"
          helper="Kept with the listing, for other admins."
          count={`${length} / ${REASON_MAX}`}
          error={reasonError}
        >
          <Textarea
            {...describedBy(`remove-${tool._id}`, { helper: true, error: reasonError })}
            value={reason}
            maxLength={REASON_MAX + 20}
            onChange={(e) => setReason(e.target.value)}
            // Empty and untouched waits for the button: the box has focus when the dialog opens,
            // and an error appearing as it loses focus would move the close button from the click.
            onBlur={() => {
              if (reason.trim() !== "" || reasonError) checkReason();
            }}
            placeholder="Unsafe listing, duplicate, not a tool…"
          />
        </Field>
        <FormError message={error} />
        <DialogFooter>
          <Button variant="secondary" onClick={() => setOpen(false)}>
            Keep it
          </Button>
          <Button variant="danger" loading={busy} onClick={onRemove}>
            Remove listing
          </Button>
        </DialogFooter>
        <SlowNotice active={busy} />
      </DialogContent>
    </Dialog>
  );
}

/** "Mark as returned" for an admin, closing a loan for a lender who has gone quiet. */
export function AdminReturnDialog({
  loan,
}: {
  loan: { _id: Id<"loans">; tool: { name: string }; lender: { firstName: string } };
}) {
  const authReady = useAuthReady();
  const markReturned = useMutation(api.loans.markReturned);
  const offline = useOffline(1500);
  const [open, setOpen] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function onConfirm() {
    setError(null);
    if (offline) {
      setError(OFFLINE_MESSAGE);
      return;
    }
    setBusy(true);
    try {
      await authReady();
      await markReturned({ loanId: loan._id });
      toast.success("Marked as returned");
      setOpen(false);
    } catch (caught) {
      setError(errorMessage(caught, "mark it as returned"));
    } finally {
      setBusy(false);
    }
  }

  return (
    <Dialog
      open={open}
      onOpenChange={(next) => {
        setOpen(next);
        if (!next) setError(null);
      }}
    >
      <DialogTrigger asChild>
        <Button variant="secondary" size="dense">
          Mark as returned
        </Button>
      </DialogTrigger>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Mark &lsquo;{loan.tool.name}&rsquo; as returned?</DialogTitle>
          <DialogDescription>
            This closes the loan for {loan.lender.firstName}, and records you as the one who closed
            it. The tool goes back on the board.
          </DialogDescription>
        </DialogHeader>
        <FormError message={error} />
        <DialogFooter>
          <Button variant="secondary" onClick={() => setOpen(false)}>
            Cancel
          </Button>
          <Button loading={busy} onClick={onConfirm}>
            Mark as returned
          </Button>
        </DialogFooter>
        <SlowNotice active={busy} />
      </DialogContent>
    </Dialog>
  );
}

/**
 * "Try again" on a notification that gave up: it names the email and who it's for, and says the
 * notification gets the usual five tries again.
 */
export function RetryNotificationDialog({
  notification,
}: {
  notification: { _id: Id<"outbox">; event: string; recipientFirstName: string };
}) {
  const authReady = useAuthReady();
  const retry = useMutation(api.automations.retry);
  const offline = useOffline(1500);
  const [open, setOpen] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const email = notification.event.toLowerCase();

  async function onConfirm() {
    setError(null);
    if (offline) {
      setError(OFFLINE_MESSAGE);
      return;
    }
    setBusy(true);
    try {
      await authReady();
      await retry({ outboxId: notification._id });
      toast.success("Notification queued");
      setOpen(false);
    } catch (caught) {
      setError(errorMessage(caught, "queue the notification"));
    } finally {
      setBusy(false);
    }
  }

  return (
    <Dialog
      open={open}
      onOpenChange={(next) => {
        setOpen(next);
        if (!next) setError(null);
      }}
    >
      <DialogTrigger asChild>
        <Button variant="secondary" size="dense">
          Try again
        </Button>
      </DialogTrigger>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>
            Send the {email} to {notification.recipientFirstName} again?
          </DialogTitle>
          <DialogDescription>
            It goes back in the outbox with five more tries, starting now. If n8n is still
            unreachable, it waits and retries as before.
          </DialogDescription>
        </DialogHeader>
        <FormError message={error} />
        <DialogFooter>
          <Button variant="secondary" onClick={() => setOpen(false)}>
            Cancel
          </Button>
          <Button loading={busy} onClick={onConfirm}>
            Try again
          </Button>
        </DialogFooter>
        <SlowNotice active={busy} />
      </DialogContent>
    </Dialog>
  );
}
