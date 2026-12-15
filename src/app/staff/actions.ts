"use server";

import { revalidatePath } from "next/cache";
import { requireStaff } from "@/lib/staff";
import { prisma } from "@/lib/prisma";
import { validFollowUpAction, validFollowUpTarget, type FollowUpState } from "@/lib/followUp";

type FollowUpWrite = {
  where: { id: string; status?: "CLOSED" | { not: "CONTACTED" | "CLOSED" }; firstContactAt?: null; firstContactAttemptAt?: null };
  data: { status?: "NEW" | "CONTACTED" | "CLOSED"; firstContactAt?: Date; firstContactAttemptAt?: Date };
};

export async function saveFollowUp(_previous: FollowUpState, form: FormData): Promise<FollowUpState> {
  // Keep authentication outside the catch so Next's login redirect is preserved.
  const email = await requireStaff();
  const id = form.get("id"), kind = form.get("kind"), action = form.get("action");
  if (!validFollowUpTarget(kind, id) || typeof id !== "string" || !validFollowUpAction(action) ||
      ["id", "kind", "action"].some(key => form.getAll(key).length !== 1)) {
    return { outcome: "error", message: "Invalid follow-up request. Refresh the page and try again." };
  }

  let result: FollowUpState | undefined;
  for (let attempt = 0; attempt < 3; attempt++) {
    try {
      result = await prisma.$transaction(async tx => {
        const selection = { where: { id }, select: { status: true } } as const;
        const row = kind === "lead" ? await tx.lead.findUnique(selection) : await tx.applicant.findUnique(selection);
        const model = { updateMany: (args: FollowUpWrite) => kind === "lead" ? tx.lead.updateMany(args) : tx.applicant.updateMany(args) };
        if (!row) return { outcome: "error" as const, message: "Record unavailable. Return to the application list." };
        if (row.status === "CLOSED" && (action === "attempted" || action === "contacted")) {
          return { outcome: "error" as const, message: "Reopen this record before recording contact." };
        }
        let changed = 0;
        let status = row.status;
        const now = new Date();
        if (action === "attempted") {
          changed += (await model.updateMany({ where: { id, firstContactAttemptAt: null }, data: { firstContactAttemptAt: now } })).count;
        } else if (action === "contacted") {
          // A successful contact is its own event. Never invent an earlier attempt.
          changed += (await model.updateMany({ where: { id, firstContactAt: null }, data: { firstContactAt: now } })).count;
          changed += (await model.updateMany({ where: { id, status: { not: "CONTACTED" } }, data: { status: "CONTACTED" } })).count;
          status = "CONTACTED";
        } else if (action === "closed") {
          changed += (await model.updateMany({ where: { id, status: { not: "CLOSED" } }, data: { status: "CLOSED" } })).count;
          status = "CLOSED";
        } else if (row.status === "CLOSED") {
          changed += (await model.updateMany({ where: { id, status: "CLOSED" }, data: { status: "NEW" } })).count;
          status = "NEW";
        }
        if (changed) await tx.staffAudit.create({ data: {
          email, recordId: id, action: `FOLLOW_UP_${kind === "lead" ? "LEAD" : "APPLICANT"}_${action.toUpperCase()}`,
        } });
        return { outcome: "success" as const, recordStatus: status, message: changed ? "Follow-up saved." : "Already recorded. No changes needed." };
      }, { isolationLevel: "Serializable" });
      break;
    } catch (error) {
      // Retry serialization conflicts; never expose database errors or record data.
      if (attempt < 2 && typeof error === "object" && error !== null && "code" in error && error.code === "P2034") continue;
      return { outcome: "error", message: "Follow-up could not be saved. Please try again." };
    }
  }
  if (!result) return { outcome: "error", message: "Follow-up could not be saved. Please try again." };
  if (result.outcome === "success") {
    try {
      revalidatePath(`/staff/${kind}/${id}`);
      revalidatePath("/staff");
    } catch {
      return { ...result, message: "Follow-up saved. Refresh the page to see the latest details." };
    }
  }
  return result;
}
