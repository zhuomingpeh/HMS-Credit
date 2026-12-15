export type FollowUpKind = "lead" | "applicant";
export type FollowUpAction = "attempted" | "contacted" | "closed" | "reopen";
export type FollowUpState = {
  outcome: "idle" | "success" | "error";
  message: string;
  recordStatus?: string;
};

export function validFollowUpTarget(kind: unknown, id: unknown): boolean {
  return (kind === "lead" || kind === "applicant") && typeof id === "string" && /^[A-Za-z0-9_-]{1,100}$/.test(id);
}

export function validFollowUpAction(value: unknown): value is FollowUpAction {
  return typeof value === "string" && ["attempted", "contacted", "closed", "reopen"].includes(value);
}
