import { describe, expect, it } from "vitest";

import {
  canAccessModule,
  firstSuperAdminSchema,
  mobileLoginSchema,
  normalizeAdminPermissions,
  superAdminLoginSchema,
  canManageAdminAccounts,
  canAccessStaffDashboard,
  isStandardAdmin,
  staffCreateSchema,
  staffFullDetailsSchema,
  staffSkillInputSchema,
  staffRankUpdateSchema,
} from "./backoffice.schemas";

const validStaff = {
  full_name: "Asha Kumar",
  mobile_number: "9876543210",
  date_of_birth: "1994-06-12",
  panchayath_id: "123e4567-e89b-12d3-a456-426614174000",
  ward_id: "123e4567-e89b-12d3-a456-426614174001",
  job_category_id: "123e4567-e89b-12d3-a456-426614174002",
  password: "secure-pass-1",
  confirm_password: "secure-pass-1",
};

describe("back-office access and form rules", () => {
  it("requires exactly 10 digits for mobile-number sign-in", () => {
    expect(
      mobileLoginSchema.safeParse({ mobile_number: "9876543210", password: "pass" }).success,
    ).toBe(true);
    expect(
      mobileLoginSchema.safeParse({ mobile_number: "987654321", password: "pass" }).success,
    ).toBe(false);
    expect(
      mobileLoginSchema.safeParse({ mobile_number: "98765432101", password: "pass" }).success,
    ).toBe(false);
  });

  it("accepts Super Admin email sign-in and rejects a malformed email", () => {
    expect(
      superAdminLoginSchema.safeParse({ email: "admin@example.com", password: "pass" }).success,
    ).toBe(true);
    expect(
      superAdminLoginSchema.safeParse({ email: "not-an-email", password: "pass" }).success,
    ).toBe(false);
  });

  it("keeps mobile sign-in for standard Admins only", () => {
    expect(isStandardAdmin("admin")).toBe(true);
    expect(isStandardAdmin("super_admin")).toBe(false);
    expect(isStandardAdmin("staff")).toBe(false);
  });

  it("allows the staff dashboard only for active staff accounts", () => {
    expect(canAccessStaffDashboard("staff", true)).toBe(true);
    expect(canAccessStaffDashboard("staff", false)).toBe(false);
    expect(canAccessStaffDashboard("admin", true)).toBe(false);
  });

  it("accepts first Super Admin details without collecting an email", () => {
    expect(
      firstSuperAdminSchema.safeParse({
        full_name: "Asha Kumar",
        mobile_number: "9876543210",
        password: "secure-pass-1",
        confirm_password: "secure-pass-1",
      }).success,
    ).toBe(true);
  });

  it("accepts a 10-digit mobile number and rejects other lengths", () => {
    expect(staffCreateSchema.safeParse(validStaff).success).toBe(true);
    expect(staffCreateSchema.safeParse({ ...validStaff, mobile_number: "987654321" }).success).toBe(
      false,
    );
    expect(
      staffCreateSchema.safeParse({ ...validStaff, mobile_number: "98765432101" }).success,
    ).toBe(false);
  });

  it("rejects staff passwords that do not match", () => {
    expect(
      staffCreateSchema.safeParse({ ...validStaff, confirm_password: "different-pass" }).success,
    ).toBe(false);
  });

  it("grants staff viewing when staff management is selected", () => {
    expect(normalizeAdminPermissions(["staff:manage"])).toEqual(["staff:manage", "staff:view"]);
    expect(canAccessModule("admin", ["staff:manage"], "staff:view")).toBe(true);
    expect(canAccessModule("admin", [], "locations:manage")).toBe(false);
    expect(canAccessModule("super_admin", [], "categories:manage")).toBe(true);
  });

  it("gives Super Admins every dashboard section and administrator management", () => {
    const sections = ["staff:view", "categories:manage", "locations:manage"] as const;
    expect(sections.every((permission) => canAccessModule("super_admin", [], permission))).toBe(
      true,
    );
    expect(canManageAdminAccounts("super_admin")).toBe(true);
    expect(canManageAdminAccounts("admin")).toBe(false);
  });

  it("trims staff-entered skills and rejects empty or overly long names", () => {
    expect(staffSkillInputSchema.parse({ skill_name: "  Data entry  " })).toEqual({
      skill_name: "Data entry",
    });
    expect(staffSkillInputSchema.safeParse({ skill_name: "   " }).success).toBe(false);
    expect(staffSkillInputSchema.safeParse({ skill_name: "x".repeat(61) }).success).toBe(false);
  });

  it("normalizes an empty admin-assigned rank to no rank and enforces rank permissions", () => {
    const user_id = "123e4567-e89b-12d3-a456-426614174000";
    expect(staffRankUpdateSchema.parse({ user_id, rank: "  Gold  " })).toEqual({
      user_id,
      rank: "Gold",
    });
    expect(staffRankUpdateSchema.parse({ user_id, rank: "  " }).rank).toBeNull();
    expect(staffRankUpdateSchema.safeParse({ user_id, rank: "x".repeat(41) }).success).toBe(false);
    expect(canAccessModule("super_admin", [], "staff:manage")).toBe(true);
    expect(canAccessModule("admin", ["staff:manage"], "staff:manage")).toBe(true);
    expect(canAccessModule("admin", ["staff:view"], "staff:manage")).toBe(false);
    expect(canAccessModule("staff", [], "staff:manage")).toBe(false);
  });

  it("requires a valid staff account id when requesting full profile details", () => {
    expect(
      staffFullDetailsSchema.safeParse({ user_id: "123e4567-e89b-12d3-a456-426614174000" }).success,
    ).toBe(true);
    expect(staffFullDetailsSchema.safeParse({ user_id: "not-a-uuid" }).success).toBe(false);
  });
});
