export function getRemainingSlots(availableSlots: number, appliedCount: number): number {
  return Math.max(0, availableSlots - appliedCount);
}

export function hasOpenSlot(availableSlots: number, appliedCount: number): boolean {
  return appliedCount < availableSlots;
}

export type JobClaimResult = "claimed" | "already_claimed" | "closed" | "full";

export type StaffRevokeAction = "revoke-claim" | "move-to-claimed";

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