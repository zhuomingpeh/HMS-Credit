import { LOAN_TYPES } from "./loans";

export const APPLICATION_PLACEMENTS = ["home", "calculator", "application", "loan-page"] as const;
export type ApplicationPlacement = typeof APPLICATION_PLACEMENTS[number];
export type ApplicationContext = { loanAmount?: number; loanType?: string; placement?: ApplicationPlacement };

/** Accept query parameters, Next searchParams, or draft data; discard ambiguous/invalid fields. */
export function parseApplicationContext(input: URLSearchParams | Record<string, unknown>): ApplicationContext {
  const get = (key: string): unknown => input instanceof URLSearchParams
    ? (input.getAll(key).length === 1 ? input.get(key) : undefined) : input[key];
  const rawAmount = get("loanAmount");
  const amount = typeof rawAmount === "number" ? rawAmount
    : typeof rawAmount === "string" && /^\d{3,7}$/.test(rawAmount) ? Number(rawAmount) : NaN;
  const loanType = get("loanType");
  const placement = get("placement");
  return {
    ...(Number.isSafeInteger(amount) && amount >= 500 && amount <= 1_000_000 ? { loanAmount: amount } : {}),
    ...(typeof loanType === "string" && LOAN_TYPES.some(loan => loan.name === loanType) ? { loanType } : {}),
    ...(typeof placement === "string" && APPLICATION_PLACEMENTS.includes(placement as ApplicationPlacement)
      ? { placement: placement as ApplicationPlacement } : {}),
  };
}

/** A fixed relative destination: no caller-controlled origin, path, or arbitrary query keys. */
export function buildApplyUrl(context: ApplicationContext, options: { singpassError?: boolean } = {}): string {
  const safe = parseApplicationContext(context);
  const query = new URLSearchParams();
  if (safe.loanAmount !== undefined) query.set("loanAmount", String(safe.loanAmount));
  if (safe.loanType) query.set("loanType", safe.loanType);
  if (safe.placement) query.set("placement", safe.placement);
  if (options.singpassError) query.set("singpassError", "1");
  return `/apply${query.size ? `?${query}` : ""}`;
}
