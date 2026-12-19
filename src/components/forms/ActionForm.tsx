"use client";

import { useActionState } from "react";
import type { ActionResult } from "@/modules/learning/actions";

type Action = (prev: ActionResult | null, fd: FormData) => Promise<ActionResult>;

/**
 * Runs a server action and announces its result accessibly.
 * `quiet` hides the success message and uses a compact outline button (for row actions like Move up).
 */
export function ActionForm({ action, children, submitLabel, className = "space-y-4", quiet = false, ariaLabel }: { action: Action; children?: React.ReactNode; submitLabel: string; className?: string; quiet?: boolean; ariaLabel?: string }) {
  const [state, run, pending] = useActionState(action, null);
  return (
    <form action={run} className={className}>
      {children}
      <button type="submit" disabled={pending} aria-label={ariaLabel} className={`${quiet ? "btn-outline min-h-[40px] px-4 text-sm" : "btn-primary"} disabled:opacity-60`}>{pending ? "Saving…" : submitLabel}</button>
      <div role="status" aria-live="polite">
        {state && !state.ok && <p className="font-bold text-[#B42318]">{state.error}</p>}
        {state?.ok && !quiet && <p className="font-bold text-teal-600">{state.message ?? "Saved."}</p>}
      </div>
    </form>
  );
}
