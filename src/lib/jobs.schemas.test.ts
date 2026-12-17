import { describe, expect, it } from "vitest";

import { getRemainingSlots, hasOpenSlot, parseJobClaimResult } from "./job-utils";
import { jobCreateSchema, jobStatusSchema, jobUpdateSchema } from "./jobs.schemas";

const validJob = {
  title: "Community outreach",
  short_description: "Support a local public service event.",
  job_explanation: "Meet the team at the ward office before the event.",
  contacts: [{ name: "Asha Kumar", phone: "9876543210" }],
  category_ids: ["123e4567-e89b-12d3-a456-426614174002"],
  start_date: "2026-12-10",
  end_date: "2026-12-11",
  panchayath_id: "123e4567-e89b-12d3-a456-426614174000",
  ward_id: "123e4567-e89b-12d3-a456-426614174001",
  available_slots: 5,
};

describe("job management rules", () => {
  it("requires at least one available staff slot", () => {
    expect(jobCreateSchema.safeParse(validJob).success).toBe(true);
    expect(jobCreateSchema.safeParse({ ...validJob, available_slots: 0 }).success).toBe(false);
  });

  it("requires at least one contact and validates every contact phone as 10 digits", () => {
    expect(jobCreateSchema.safeParse(validJob).success).toBe(true);
    expect(jobCreateSchema.safeParse({ ...validJob, contacts: [] }).success).toBe(false);
    expect(
      jobCreateSchema.safeParse({
        ...validJob,
        contacts: [...validJob.contacts, { name: "Ravi Kumar", phone: "987654321" }],
      }).success,
    ).toBe(false);
    expect(
      jobCreateSchema.safeParse({
        ...validJob,
        contacts: [...validJob.contacts, { name: "Ravi Kumar", phone: "9876543210" }],
      }).success,
    ).toBe(true);
  });

  it("allows a completed job status and rejects a ward without a panchayath", () => {
    const jobId = "123e4567-e89b-12d3-a456-426614174003";
    expect(jobStatusSchema.safeParse({ job_id: jobId, status: "completed" }).success).toBe(true);
    expect(
      jobCreateSchema.safeParse({ ...validJob, panchayath_id: null, ward_id: validJob.ward_id }).success,
    ).toBe(false);
  });

  it("accepts a valid job update and rejects invalid dates or duplicate categories", () => {
    const update = { ...validJob, job_id: "123e4567-e89b-12d3-a456-426614174003" };
    expect(jobUpdateSchema.safeParse(update).success).toBe(true);
    expect(
      jobUpdateSchema.safeParse({ ...update, start_date: "2026-12-12", end_date: "2026-12-11" })
        .success,
    ).toBe(false);
    expect(
      jobUpdateSchema.safeParse({ ...update, category_ids: [...validJob.category_ids, ...validJob.category_ids] })
        .success,
    ).toBe(false);
  });

  it("shows one remaining slot when four of five places are taken", () => {
    expect(getRemainingSlots(5, 4)).toBe(1);
    expect(hasOpenSlot(5, 4)).toBe(true);
  });

  it("shows no remaining slots when five of five places are taken", () => {
    expect(getRemainingSlots(5, 5)).toBe(0);
    expect(hasOpenSlot(5, 5)).toBe(false);
  });

  it("never reports a negative number of remaining slots", () => {
    expect(getRemainingSlots(5, 7)).toBe(0);
    expect(hasOpenSlot(5, 7)).toBe(false);
  });

  it("distinguishes confirmed, repeated, unavailable, and unknown claim results", () => {
    expect(parseJobClaimResult("claimed")).toBe("claimed");
    expect(parseJobClaimResult("already_claimed")).toBe("already_claimed");
    expect(parseJobClaimResult("closed")).toBe("closed");
    expect(parseJobClaimResult("full")).toBe("full");
    expect(parseJobClaimResult("unexpected")).toBe("unknown");
  });
});