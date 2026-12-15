"use client";

import { useActionState } from "react";
import { useFormStatus } from "react-dom";
import { submitLead, type LeadFormState } from "@/lib/actions/lead";

function SubmitButton() {
  const { pending } = useFormStatus();
  return (
    <button type="submit" className="button" disabled={pending} style={{ width: "100%" }}>
      {pending ? "Sending enquiry…" : "Send enquiry"}
    </button>
  );
}

const initialState: LeadFormState = { ok: false };

export function LeadForm({ loanType, initialAmount, placement = "application" }: { loanType?: string; initialAmount?: number; placement?: "home" | "calculator" | "application" | "loan-page" }) {
  const [state, action] = useActionState<LeadFormState, FormData>(submitLead, initialState);

  if (state.ok) {
    return (
      <div className="submission-done" role="status" aria-live="polite">
        <div className="submission-done-icon">✓</div>
        <h2>Thanks — we&apos;ve got your details</h2>
        <p>Our team will call or WhatsApp you shortly. You can also reach us directly at +65 6333 9061.</p>
      </div>
    );
  }

  return (
    <form action={action}>
      <input type="hidden" name="placement" value={placement} />
      <p className="form-requirements">All fields are required.</p>
      <div className="staff-sr-only" aria-hidden="true"><label>Leave this blank<input name="website" type="text" tabIndex={-1} autoComplete="off" /></label></div>
      {state.error && <div className="error-banner" role="alert">{state.error}</div>}
      {loanType && <input type="hidden" name="loanType" value={loanType} />}

      <div className="field">
        <label htmlFor="name">Name</label>
        <input id="name" name="name" type="text" required maxLength={150} autoComplete="name" />
      </div>

      <div className="field">
        <label htmlFor="phone">Phone</label>
        <input id="phone" name="phone" type="tel" required maxLength={30} autoComplete="tel" placeholder="9123 4567" />
      </div>

      <div className="field">
        <label htmlFor="email">Email</label>
        <input id="email" name="email" type="email" required maxLength={254} autoComplete="email" />
      </div>

      <fieldset className="field residency-field">
        <legend>Residency status</legend>
        <div className="radio-row">
          <label className="radio-option">
            <input type="radio" name="residency" value="SG_PR" required /> Singaporean/PR
          </label>
          <label className="radio-option">
            <input type="radio" name="residency" value="FOREIGNER" /> Foreigner
          </label>
        </div>
      </fieldset>

      <div className="field">
        <label htmlFor="loanAmount">Requested loan amount (S$)</label>
        <input id="loanAmount" name="loanAmount" type="number" min={500} max={1000000} step={1} defaultValue={initialAmount} required aria-describedby="loanAmountHelp" />
        <small id="loanAmountHelp" className="field-help">S$500–S$1,000,000, in whole dollars.</small>
      </div>

      <SubmitButton />
      <p className="form-privacy-note">By submitting, you agree to be contacted about this enquiry as described in our <a href="/privacy">Privacy Policy</a>. Submission does not guarantee approval.</p>
    </form>
  );
}
