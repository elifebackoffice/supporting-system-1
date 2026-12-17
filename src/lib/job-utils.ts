import type { JobContact } from "./jobs.types";

export function getRemainingSlots(availableSlots: number, appliedCount: number): number {
  return Math.max(0, availableSlots - appliedCount);
}

export function hasOpenSlot(availableSlots: number, appliedCount: number): boolean {
  return appliedCount < availableSlots;
}

export type JobClaimResult = "claimed" | "already_claimed" | "closed" | "full";

export type StaffRevokeAction = "revoke-claim" | "move-to-claimed";

export function parseJobContacts(
  value: unknown,
  fallbackName?: string | null,
  fallbackPhone?: string | null,
): JobContact[] {
  if (Array.isArray(value)) {
    const parsed = value.flatMap((entry): JobContact[] => {
      if (!entry || typeof entry !== "object" || Array.isArray(entry)) return [];
      const record = entry as Record<string, unknown>;
      const name = typeof record["name"] === "string" ? record["name"].trim() : "";
      const phone = typeof record["phone"] === "string" ? record["phone"].trim() : "";
      return name && phone ? [{ name, phone }] : [];
    });
    if (parsed.length > 0) return parsed;
  }

  const name = fallbackName?.trim() ?? "";
  const phone = fallbackPhone?.trim() ?? "";
  return name && phone ? [{ name, phone }] : [];
}

export function getStaffRevokeAction(workStatus?: string | null): StaffRevokeAction {
  return workStatus === "completed" ? "move-to-claimed" : "revoke-claim";
}

export function parseJobClaimResult(value: string): JobClaimResult | "unknown" {
  switch (value) {
    case "claimed":
    case "already_claimed":
    case "closed":
    case "full":
      return value;
    default:
      return "unknown";
  }
}