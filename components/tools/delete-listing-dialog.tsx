"use client";

import { useState } from "react";
import { useMutation } from "convex/react";
import { toast } from "sonner";
import { api } from "@/convex/_generated/api";
import type { Id } from "@/convex/_generated/dataModel";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { FormError, SlowNotice } from "@/components/tools/field";
import { useAuthReady } from "@/hooks/use-auth-ready";
import { OFFLINE_MESSAGE, useOffline } from "@/hooks/use-connection";
import { errorMessage } from "@/lib/app-error";

/** The confirm behind "Delete listing": it names the tool and says what happens next. */
export function DeleteListingDialog({
  tool,
  open,
  onOpenChange,
}: {
  tool: { _id: Id<"tools">; name: string };
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  const authReady = useAuthReady();
  const remove = useMutation(api.tools.remove);
  const [deleting, setDeleting] = useState(false);
  const offline = useOffline(1500);
  const [error, setError] = useState<string | null>(null);

  async function onDelete() {
    setError(null);
    if (offline) {
      setError(OFFLINE_MESSAGE);
      return;
    }
    setDeleting(true);
    try {
      await authReady();
      await remove({ toolId: tool._id });
      toast.success("Listing deleted");
      onOpenChange(false);
    } catch (caught) {
      setError(errorMessage(caught, "delete the listing"));
    } finally {
      setDeleting(false);
    }
  }

  return (
    <Dialog
      open={open}
      onOpenChange={(next) => {
        if (!next) setError(null);
        onOpenChange(next);
      }}
    >
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Delete &lsquo;{tool.name}&rsquo;?</DialogTitle>
          <DialogDescription>
            It comes off the board. Anyone waiting to hear about it is told it isn&apos;t available.
          </DialogDescription>
        </DialogHeader>
        <FormError message={error} />
        <DialogFooter>
          <Button variant="secondary" onClick={() => onOpenChange(false)}>
            Keep it
          </Button>
          <Button variant="danger" loading={deleting} onClick={onDelete}>
            Delete listing
          </Button>
        </DialogFooter>
        <SlowNotice active={deleting} />
      </DialogContent>
    </Dialog>
  );
}
