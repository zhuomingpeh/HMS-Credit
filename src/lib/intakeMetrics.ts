import "server-only";
import { prisma } from "./prisma";
import type { Prisma } from "@/generated/prisma/client";

export const PLACEMENTS = ["home", "calculator", "application", "loan-page"] as const;
export type IntakePlacement = typeof PLACEMENTS[number];
export function intakePlacement(value: unknown): IntakePlacement {
  return PLACEMENTS.includes(value as IntakePlacement) ? value as IntakePlacement : "application";
}
export function intakeEnvironment(channel: "manual" | "myinfo") {
  if (process.env.VERCEL_ENV !== "production") return process.env.VERCEL_ENV === "preview" ? "preview" : "development";
  return channel === "myinfo" && process.env.SINGPASS_ENV !== "production" ? "staging" : "production";
}
type MetricInput = { channel: "manual" | "myinfo"; event: "submitted_new" | "submitted_repeat" | "start_failed" | "callback_failed" | "save_failed" | "notification_failed"; placement?: unknown; environment?: string };

// Submission metrics share the application's transaction: rolled-back saves never count.
export async function incrementIntakeMetric(tx: Pick<Prisma.TransactionClient, "intakeMetric">, input: MetricInput, now = new Date()) {
  const day = new Date(new Date(now.getTime() + 8 * 3600000).toISOString().slice(0, 10) + "T00:00:00.000Z");
  const environment = input.environment ?? intakeEnvironment(input.channel);
  const placement = intakePlacement(input.placement);
  const data = { day, channel: input.channel, event: input.event, environment, placement };
  const key = [day.toISOString().slice(0, 10), data.channel, data.event, environment, placement].join(":");
  await tx.intakeMetric.upsert({ where: { key }, create: { key, ...data }, update: { count: { increment: 1 } } });
}

// Observability must not turn an upstream error or a saved application into an outage.
export async function recordIntakeMetric(input: MetricInput) {
  try { await incrementIntakeMetric(prisma, input); }
  catch { console.error("Private intake metric unavailable"); }
}

export async function intakeActivity(now = new Date()) {
  const today = new Date(new Date(now.getTime() + 8 * 3600000).toISOString().slice(0, 10) + "T00:00:00.000Z");
  const since = new Date(today.getTime() - 29 * 86400000);
  const rows = await prisma.intakeMetric.findMany({ where: { environment: "production", day: { gte: since, lte: today } }, orderBy: { day: "desc" } });
  return { rows, since };
}
