import { describe, expect, it } from "vitest";

import { getStaffRevokeAction, parseJobContacts } from "./job-utils";

describe("staff job revoke action", () => {
  it("moves completed jobs back to Claimed instead of releasing the slot", () => {
    expect(getStaffRevokeAction("completed")).toBe("move-to-claimed");
  });

  it("releases a claim for a job that is not completed", () => {
    expect(getStaffRevokeAction("assigned")).toBe("revoke-claim");
  });
});

describe("job contact details", () => {
  it("reads multiple contacts and keeps compatibility with the original single-contact fields", () => {
    expect(
      parseJobContacts([
        { name: "Asha Kumar", phone: "9876543210" },
        { name: "Ravi Menon", phone: "9123456789" },
      ]),
    ).toEqual([
      { name: "Asha Kumar", phone: "9876543210" },
      { name: "Ravi Menon", phone: "9123456789" },
    ]);
    expect(parseJobContacts([], "Asha Kumar", "9876543210")).toEqual([
      { name: "Asha Kumar", phone: "9876543210" },
    ]);
  });
});