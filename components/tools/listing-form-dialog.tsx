"use client";

import { useState, type ReactNode } from "react";
import type { Route } from "next";
import { useRouter } from "next/navigation";
import { useMutation } from "convex/react";
import { toast } from "sonner";
import { api } from "@/convex/_generated/api";
import type { Id } from "@/convex/_generated/dataModel";
import { LIMITS, type CategorySlug, type Condition } from "@/convex/lib/validators";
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
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { describedBy, Field, FormError, SlowNotice } from "@/components/tools/field";
import { useAuthReady } from "@/hooks/use-auth-ready";
import { OFFLINE_MESSAGE, useOffline } from "@/hooks/use-connection";
import { errorMessage } from "@/lib/app-error";
import { CATEGORIES } from "@/lib/categories";
import { CONDITIONS } from "@/lib/conditions";

type Values = {
  name: string;
  category: CategorySlug | "";
  condition: Condition | "";
  description: string;
};
type Errors = Partial<Record<keyof Values, string>>;

const EMPTY: Values = { name: "", category: "", condition: "", description: "" };

/** Characters as the server counts them: code points, after trimming. */
const length = (text: string) => [...text.trim()].length;

/** The same limits the server enforces (convex/lib/validators.ts); the server still decides. */
function validate(values: Values): Errors {
  const errors: Errors = {};
  const { toolName, toolDescription } = LIMITS;
  if (length(values.name) < toolName.min) {
    errors.name = `The name needs at least ${toolName.min} characters.`;
  } else if (length(values.name) > toolName.max) {
    errors.name = `The name can be at most ${toolName.max} characters.`;
  }
  if (!values.category) errors.category = "Choose a category.";
  if (!values.condition) errors.condition = "Choose a condition.";
  if (length(values.description) < toolDescription.min) {
    errors.description = "Add a short description.";
  } else if (length(values.description) > toolDescription.max) {
    errors.description = `The description can be at most ${toolDescription.max} characters.`;
  }
  return errors;
}

/**
 * "List a tool" and "Edit": Name, Category, Condition, Description, in a dialog that
 * becomes a bottom sheet on phones. Fields are checked on blur and on submit; a refusal from
 * the server shows in the form and keeps what was typed.
 */
export function ListingFormDialog({
  tool,
  trigger,
}: {
  /** The listing to edit; without it the form lists a new tool. */
  tool?: {
    _id: Id<"tools">;
    name: string;
    category: CategorySlug;
    condition: Condition;
    description: string;
  };
  trigger: ReactNode;
}) {
  const initial: Values = tool
    ? {
        name: tool.name,
        category: tool.category,
        condition: tool.condition,
        description: tool.description,
      }
    : EMPTY;
  const [open, setOpen] = useState(false);
  const [values, setValues] = useState<Values>(initial);
  const [errors, setErrors] = useState<Errors>({});
  const [serverError, setServerError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const offline = useOffline(1500);
  const router = useRouter();
  const authReady = useAuthReady();
  const create = useMutation(api.tools.create);
  const update = useMutation(api.tools.update);

  const set = <K extends keyof Values>(key: K, value: Values[K]) =>
    setValues((current) => ({ ...current, [key]: value }));
  // On blur, show only the error for the field just left (and clear it once fixed). An untouched,
  // empty field waits for submit: the field has focus when the form opens, and an error appearing
  // as it loses focus would grow the dialog and move its close button away from the click.
  const checkField = (key: keyof Values) => {
    if (values[key].trim() === "" && !errors[key]) return;
    setErrors((current) => ({ ...current, [key]: validate(values)[key] }));
  };

  async function onSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setServerError(null);
    const found = validate(values);
    setErrors(found);
    if (Object.keys(found).length > 0) return;

    const fields = {
      name: values.name,
      category: values.category as CategorySlug,
      condition: values.condition as Condition,
      description: values.description,
    };
    if (offline) {
      setServerError(OFFLINE_MESSAGE);
      return;
    }
    setSaving(true);
    try {
      await authReady();
      if (tool) {
        await update({ toolId: tool._id, ...fields });
        toast.success("Changes saved");
      } else {
        const toolId = await create(fields);
        toast.success("Tool listed", {
          action: { label: "View", onClick: () => router.push(`/tools/${toolId}` as Route) },
        });
      }
      setOpen(false);
    } catch (error) {
      setServerError(errorMessage(error, tool ? "save your changes" : "list your tool"));
    } finally {
      setSaving(false);
    }
  }

  const prefix = tool ? `edit-${tool._id}` : "new-tool";
  const ids = {
    name: `${prefix}-name`,
    category: `${prefix}-category`,
    condition: `${prefix}-condition`,
    description: `${prefix}-description`,
  };

  return (
    <Dialog
      open={open}
      onOpenChange={(next) => {
        setOpen(next);
        if (next) {
          // Each opening starts from the listing as it is now.
          setValues(initial);
          setErrors({});
          setServerError(null);
        }
      }}
    >
      <DialogTrigger asChild>{trigger}</DialogTrigger>
      <DialogContent size="form">
        <DialogHeader>
          <DialogTitle>{tool ? `Edit ${tool.name}` : "List a tool"}</DialogTitle>
          <DialogDescription>
            {tool
              ? "Neighbours see your changes straight away."
              : "Neighbours see the name, category and condition on the board, and the description on its page."}
          </DialogDescription>
        </DialogHeader>
        <form onSubmit={onSubmit} noValidate className="space-y-5">
          <Field id={ids.name} label="Name" error={errors.name}>
            <Input
              {...describedBy(ids.name, { error: errors.name })}
              value={values.name}
              maxLength={LIMITS.toolName.max}
              autoComplete="off"
              placeholder="Cordless drill"
              onChange={(e) => set("name", e.target.value)}
              onBlur={() => checkField("name")}
            />
          </Field>

          <div className="grid gap-5 sm:grid-cols-2">
            <Field id={ids.category} label="Category" error={errors.category}>
              <Select
                value={values.category}
                onValueChange={(value) => {
                  set("category", value as CategorySlug);
                  setErrors((current) => ({ ...current, category: undefined }));
                }}
              >
                <SelectTrigger {...describedBy(ids.category, { error: errors.category })}>
                  <SelectValue placeholder="Choose a category" />
                </SelectTrigger>
                <SelectContent>
                  {CATEGORIES.map(({ slug, label }) => (
                    <SelectItem key={slug} value={slug}>
                      {label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </Field>
            <Field id={ids.condition} label="Condition" error={errors.condition}>
              <Select
                value={values.condition}
                onValueChange={(value) => {
                  set("condition", value as Condition);
                  setErrors((current) => ({ ...current, condition: undefined }));
                }}
              >
                <SelectTrigger {...describedBy(ids.condition, { error: errors.condition })}>
                  <SelectValue placeholder="Choose a condition" />
                </SelectTrigger>
                <SelectContent>
                  {CONDITIONS.map(({ value, label }) => (
                    <SelectItem key={value} value={value}>
                      {label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </Field>
          </div>

          <Field
            id={ids.description}
            label="Description"
            helper="What it is, what it's good for, anything a borrower should know."
            count={`${length(values.description)} / ${LIMITS.toolDescription.max}`}
            error={errors.description}
          >
            <Textarea
              {...describedBy(ids.description, { helper: true, error: errors.description })}
              value={values.description}
              maxLength={LIMITS.toolDescription.max + 50}
              onChange={(e) => set("description", e.target.value)}
              onBlur={() => checkField("description")}
            />
          </Field>

          <FormError message={serverError} />

          <DialogFooter>
            <Button type="button" variant="secondary" onClick={() => setOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" loading={saving}>
              {tool ? "Save changes" : "List a tool"}
            </Button>
          </DialogFooter>
          <SlowNotice active={saving} />
        </form>
      </DialogContent>
    </Dialog>
  );
}
