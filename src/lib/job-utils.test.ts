import { describe, expect, it } from "vitest";

import { getStaffRevokeAction } from "./job-utils";

describe("staff job revoke action", () => {
  it("moves completed jobs back to Claimed instead of releasing the slot", () => {
    expect(getStaffRevokeAction("completed")).toBe("move-to-claimed");
  });

  it("releases a claim for a job that is not completed", () => {
    expect(getStaffRevokeAction("assigned")).toBe("revoke-claim");
  });
});