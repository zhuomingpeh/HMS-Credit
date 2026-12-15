"use client";

import { useActionState } from "react";
import { saveFollowUp } from "./actions";
import type { FollowUpKind, FollowUpState } from "@/lib/followUp";
import "./module.css";

const initialState: FollowUpState = { outcome: "idle", message: "" };

export default function FollowUpForm({ id, kind, status }: { id: string; kind: FollowUpKind; status: string }) {
  const [state, action, pending] = useActionState(saveFollowUp, initialState);
  const closed = (state.recordStatus ?? status) === "CLOSED";
  return <form action={action} aria-label="Update follow-up" aria-busy={pending}>
    <input type="hidden" name="id" value={id} />
    <input type="hidden" name="kind" value={kind} />
    <div className="staff-follow-up-actions">
      {closed ? <button type="submit" name="action" value="reopen" disabled={pending}>Reopen follow-up</button> : <>
        <button type="submit" name="action" value="attempted" disabled={pending}>Record contact attempt</button>
        <button type="submit" name="action" value="contacted" disabled={pending}>Mark contacted</button>
        <button type="submit" name="action" value="closed" disabled={pending}>Close follow-up</button>
      </>}
    </div>
    <p className="staff-follow-up-feedback" role="status" aria-live="polite" data-error={state.outcome === "error"}>
      {pending ? "Saving follow-up…" : state.message}
    </p>
  </form>;
}
