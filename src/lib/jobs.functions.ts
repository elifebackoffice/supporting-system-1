import { createServerFn } from "@tanstack/react-start";
import type { SupabaseClient } from "@supabase/supabase-js";
import { z } from "zod";

import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import type { Database } from "@/integrations/supabase/types";

import { asJobsClient, type JobsClient, type JobsDatabase, type JobContact, type JobStatus } from "./jobs.types";
import { parseJobContacts } from "./job-utils";
import {
  claimJobSchema,
  jobCreateSchema,
  jobStatusSchema,
  jobUpdateSchema,
} from "./jobs.schemas";

type BaseClient = SupabaseClient<Database>;

async function assertJobAdmin(supabase: BaseClient, userId: string) {
  const [admin, superAdmin] = await Promise.all([
    supabase.rpc("has_role", { _user_id: userId, _role: "admin" }),
    supabase.rpc("has_role", { _user_id: userId, _role: "super_admin" }),
  ]);
  if ((!admin.data || admin.error) && (!superAdmin.data || superAdmin.error)) {
    throw new Error("You do not have permission to manage jobs.");
  }
}

async function assertActiveStaff(supabase: JobsClient, userId: string) {
  const { data: isStaff, error: roleError } = await supabase.rpc("has_role", {
    _user_id: userId,
    _role: "staff",
  });
  if (roleError || !isStaff) throw new Error("An active staff account is required.");

  const { data: staff, error: staffError } = await supabase
    .from("staff_members")
    .select("user_id, is_active")
    .eq("user_id", userId)
    .maybeSingle();
  if (staffError || !staff?.is_active) throw new Error("An active staff account is required.");
}

function adminJobsClient(client: BaseClient): JobsClient {
  return client as unknown as SupabaseClient<JobsDatabase>;
}

export type AdminJob = {
  id: string;
  title: string;
  short_description: string;
  start_date: string;
  end_date: string;
  panchayath_id: string | null;
  ward_id: string | null;
  available_slots: number;
  current_applied_count: number;
  status: JobStatus;
  created_at: string;
  completed_at: string | null;
  location: string;
  category_names: string[];
  category_ids: string[];
  cash_reward_amount: number | null;
  cash_reward_variable: boolean;
  points_reward: number;
  department_id?: string | null;
  department_name?: string | null;

  creator: {
    full_name: string;
    mobile_number: string | null;
  } | null;

  details: {
    job_explanation: string;
    contact_person_name: string;
    contact_phone_number: string;
    contacts: JobContact[];
  } | null;
  applicants: {
    application_id: string;
    staff_id: string;
    full_name: string;
    mobile_number: string | null;
    applied_at: string;
    work_status: import("./jobs.types").StaffWorkStatus;
    remarks: string | null;
    status_updated_at: string | null;
    reward_approved_at: string | null;
    approved_cash_amount: number | null;
    approved_points_amount: number | null;
  }[];
};

export type WalletTransactionItem = {
  id: string;
  job_id: string;
  wallet_type: "cash" | "points";
  amount: number;
  created_at: string;
  job_title: string;
};

export const getStaffWalletTransactions = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const { data, error } = await context.supabase
      .from("wallet_transactions")
      .select(
        `
        id,
        job_id,
        wallet_type,
        amount,
        created_at,
        jobs:job_id (title)
      `,
      )
      .eq("staff_id", context.userId)
      .order("created_at", { ascending: false });

    if (error) throw new Error(error.message);

    return (data ?? []).map((tx) => ({
      id: tx.id,
      job_id: tx.job_id,
      wallet_type: tx.wallet_type as "cash" | "points",
      amount: Number(tx.amount),
      created_at: tx.created_at,
      job_title: (tx.jobs as { title: string } | null)?.title ?? "Job Reward",
    }));
  });

export type StaffJob = Omit<AdminJob, "applicants" | "creator"> & {
  is_claimed: boolean;
  application_id?: string;
  claimed_at?: string | null;
  details: AdminJob["details"];
  work_status?: import("./jobs.types").StaffWorkStatus;
  remarks?: string | null;
  status_updated_at?: string | null;
  reward_approved_at?: string | null;
  approved_cash_amount?: number | null;
  approved_points_amount?: number | null;
};

export const listDepartments = createServerFn({ method: "GET" }).handler(async () => {
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  const { data, error } = await (supabaseAdmin as any)
    .from("departments")
    .select("id, name, description")
    .order("name");

  if (error) throw new Error(error.message || "Failed to load departments.");

    return (data || []).map((dept: { id: string; name: string; description: string | null }) => ({
    id: dept.id,
    name: dept.name,
    description: dept.description ?? null,
      label: dept.description ? `${dept.name} (${dept.description})` : dept.name,
  }));
});

export const createDepartment = createServerFn({ method: "POST" })

  .middleware([requireSupabaseAuth])
  .inputValidator((input) =>
    z
      .object({
        name: z.string().trim().min(2, "Department name must be at least 2 characters.").max(100),
        description: z.string().trim().max(300).optional().nullable(),
      })
      .parse(input),
  )
  .handler(async ({ data, context }) => {
    await assertJobAdmin(context.supabase, context.userId);
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data: dept, error } = await (supabaseAdmin as any)

      .from("departments")
      .insert({
        name: data.name,
        description: data.description || null,
        created_by: context.userId,
      })
      .select("id, name")
      .single();

    if (error) throw new Error(error.message || "Could not create department.");
    return dept;
  });
export const updateDepartment = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input) =>
    z
      .object({
        id: z.string().uuid(),
        name: z.string().trim().min(2, "Department name must be at least 2 characters.").max(100),
        description: z.string().trim().max(300).optional().nullable(),
      })
      .parse(input),
  )
  .handler(async ({ data, context }) => {
    await assertJobAdmin(context.supabase, context.userId);
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data: dept, error } = await (supabaseAdmin as any)
      .from("departments")
      .update({
        name: data.name,
        ...(data.description !== undefined ? { description: data.description || null } : {}),
      })
      .eq("id", data.id)
      .select("id, name, description")
      .single();

    if (error) throw new Error(error.message || "Could not update department.");
    return dept;
  });

export const deleteDepartment = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input) => z.object({ id: z.string().uuid() }).parse(input))
  .handler(async ({ data, context }) => {
    await assertJobAdmin(context.supabase, context.userId);
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");

    const { error: staffLinkError } = await (supabaseAdmin as any)
      .from("staff_departments")
      .delete()
      .eq("department_id", data.id);
    if (staffLinkError) throw new Error(staffLinkError.message || "Could not clear staff links.");

    const { error } = await (supabaseAdmin as any)
      .from("departments")
      .delete()
      .eq("id", data.id);

    if (error) {
      throw new Error(
        error.code === "23503"
          ? "Cannot delete a department that is still linked to jobs."
          : error.message || "Could not delete department.",
      );
    }
    return { ok: true };
  });

  
export const setStaffDepartments = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input) =>
    z
      .object({
        user_id: z.string().uuid(),
        department_ids: z.array(z.string().uuid()),
      })
      .parse(input),
  )
    .handler(async ({ data, context }) => {
    await assertJobAdmin(context.supabase, context.userId);
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");

    const { error: deleteError } = await (supabaseAdmin as any)
      .from("staff_departments")
      .delete()
      .eq("user_id", data.user_id);
    if (deleteError) throw new Error(deleteError.message || "Could not clear existing departments.");

    if (data.department_ids.length > 0) {

      const rows = data.department_ids.map((department_id) => ({
        user_id: data.user_id,
        department_id,
      }));
      const { error } = await (supabaseAdmin as any).from("staff_departments").insert(rows);
      if (error) throw new Error(error.message || "Could not assign staff to departments.");
    }
    return { ok: true };
  });

export const getStaffAssignedDepartments = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input) => z.object({ user_id: z.string().uuid() }).parse(input))
  .handler(async ({ data, context }) => {
    if (data.user_id !== context.userId) {
      await assertJobAdmin(context.supabase, context.userId);
    }
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");

    const { data: rows, error } = await (supabaseAdmin as any)
      .from("staff_departments")
      .select("department_id, departments:department_id (id, name)")
      .eq("user_id", data.user_id);

    if (error) throw new Error("Could not load staff departments.");
    return (rows || []).map((r: any) => ({
      id: r.department_id,
      name: r.departments?.name ?? "Department",
    }));
  });

export const listAdminJobs = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }): Promise<AdminJob[]> => {
    await assertJobAdmin(context.supabase, context.userId);
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const db = adminJobsClient(supabaseAdmin);
    const { data: jobs, error: jobsError } = await db
      .from("jobs")
      .select("*")
      .order("created_at", { ascending: false });
    if (jobsError) throw new Error("Could not load jobs.");
    if (!jobs?.length) return [];

    const jobIds = jobs.map((job) => job.id);
    const wardIds = [
      ...new Set(jobs.map((job) => job.ward_id).filter((id): id is string => id !== null)),
    ];
    const panchayathIds = [
      ...new Set(jobs.map((job) => job.panchayath_id).filter((id): id is string => id !== null)),
    ];

    const [detailsResult, assignmentsResult, applicationsResult, panchayathsResult, wardsResult] =
      await Promise.all([
        db.from("job_private_details").select("*").in("job_id", jobIds),
        db.from("job_category_mappings").select("job_id, category_id").in("job_id", jobIds),
        db
          .from("job_applications")
          .select(
            "id, job_id, staff_id, created_at, work_status, remarks, status_updated_at, reward_approved_at, approved_cash_amount, approved_points_amount",
          )
          .in("job_id", jobIds)
          .eq("status", "applied"),
        panchayathIds.length
          ? db.from("panchayaths").select("id, name").in("id", panchayathIds)
          : Promise.resolve({ data: [], error: null }),
        wardIds.length
          ? db.from("wards").select("id, panchayath_id, ward_number, ward_name").in("id", wardIds)
          : Promise.resolve({ data: [], error: null }),
      ]);

    if (
      detailsResult.error ||
      assignmentsResult.error ||
      applicationsResult.error ||
      panchayathsResult.error ||
      wardsResult.error
    ) {
      throw new Error("Could not load job details.");
    }

    const categoryIds = [...new Set((assignmentsResult.data ?? []).map((row) => row.category_id))];
    const staffIds = [...new Set((applicationsResult.data ?? []).map((row) => row.staff_id))];
    const creatorIds = [
      ...new Set(jobs.map((j) => j.created_by).filter((id): id is string => Boolean(id))),
    ];
    const allProfileIds = [...new Set([...staffIds, ...creatorIds])];

    const departmentIds = [
      ...new Set(jobs.map((j: any) => j.department_id).filter((id): id is string => Boolean(id))),
    ];

    const [categoriesResult, profilesResult, departmentsResult] = await Promise.all([
      categoryIds.length
        ? db.from("job_categories").select("id, name").in("id", categoryIds)
        : Promise.resolve({ data: [], error: null }),
      allProfileIds.length
        ? db
            .from("profiles")
            .select("user_id, full_name, mobile_number")
            .in("user_id", allProfileIds)
        : Promise.resolve({ data: [], error: null }),
      departmentIds.length
        ? (supabaseAdmin as any).from("departments").select("id, name").in("id", departmentIds)
        : Promise.resolve({ data: [], error: null }),
    ]);

    if (categoriesResult.error || profilesResult.error) {
      throw new Error("Could not load job applicants and categories.");
    }

    const detailsByJob = new Map((detailsResult.data ?? []).map((item) => [item.job_id, item]));
    const categoryNameById = new Map(
      (categoriesResult.data ?? []).map((item) => [item.id, item.name]),
    );
    const panchayathById = new Map(
      (panchayathsResult.data ?? []).map((item) => [item.id, item.name]),
    );
    const wardById = new Map((wardsResult.data ?? []).map((item) => [item.id, item]));
    const profileById = new Map(
      (profilesResult.data ?? []).map((item) => [
        item.user_id,
        { full_name: item.full_name, mobile_number: item.mobile_number },
      ]),
    );
      const departmentNameById = new Map<string, string>(
      (departmentsResult.data ?? []).map((d: { id: string; name: string }) => [d.id, d.name]),
    );


    return jobs.map((job) => {
      const ward = job.ward_id ? wardById.get(job.ward_id) : undefined;
      const details = detailsByJob.get(job.id);
      const panchayathName = job.panchayath_id
        ? (panchayathById.get(job.panchayath_id) ?? "Panchayath")
        : "All Panchayaths";
      const wardName = job.ward_id
        ? `Ward ${ward?.ward_number ?? "—"}${ward?.ward_name ? ` · ${ward.ward_name}` : ""}`
        : "All Wards";

      return {
        id: job.id,
        title: job.title,
        short_description: job.short_description,
        start_date: job.start_date,
        end_date: job.end_date,
        created_at: job.created_at,
        completed_at: job.completed_at,
        panchayath_id: job.panchayath_id,
        ward_id: job.ward_id,
        available_slots: job.available_slots,
        current_applied_count: job.current_applied_count,
        status: job.status,
        location: `${panchayathName} · ${wardName}`,
        category_names: (assignmentsResult.data ?? [])
          .filter((assignment) => assignment.job_id === job.id)
          .map((assignment) => categoryNameById.get(assignment.category_id) ?? "Job category"),
        category_ids: (assignmentsResult.data ?? [])
          .filter((assignment) => assignment.job_id === job.id)
          .map((assignment) => assignment.category_id),
        cash_reward_amount: job.cash_reward_amount,
        cash_reward_variable: Boolean(job.cash_reward_variable),
        points_reward: job.points_reward ?? 0,
        department_id: (job as any).department_id ?? null,
        department_name: (job as any).department_id
          ? departmentNameById.get((job as any).department_id) ?? "Department"
          : null,
        creator: null,
        details: details
          ? {
              job_explanation: details.job_explanation,
              contact_person_name: details.contact_person_name,
              contact_phone_number: details.contact_phone_number,
              contacts: parseJobContacts(
                details.contacts,
                details.contact_person_name,
                details.contact_phone_number,
              ),
            }
          : null,
        applicants: (applicationsResult.data ?? [])
          .filter((application) => application.job_id === job.id)
          .map((application) => {
            const profile = profileById.get(application.staff_id);
            return {
              application_id: application.id,
              staff_id: application.staff_id,
              full_name: profile?.full_name ?? "Staff member",
              mobile_number: profile?.mobile_number ?? null,
              applied_at: application.created_at,
              work_status: (application.work_status as any) ?? "assigned",
              remarks: application.remarks ?? null,
              status_updated_at: application.status_updated_at ?? null,
              reward_approved_at: application.reward_approved_at ?? null,
              approved_cash_amount: application.approved_cash_amount ?? null,
              approved_points_amount: application.approved_points_amount ?? null,
            };
          }),
      };
    });
  });

export const approveStaffReward = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator(
    (input: { application_id: string; approved_cash_amount?: number | null }) => input,
  )
  .handler(async ({ data, context }) => {
    await assertJobAdmin(context.supabase, context.userId);
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { error } = await supabaseAdmin.rpc("approve_job_reward", {
      _job_application_id: data.application_id,
      _approver_id: context.userId,
      ...(data.approved_cash_amount != null
        ? { _approved_cash_amount: data.approved_cash_amount }
        : {}),
    });
    if (error) throw new Error(error.message);
    return { ok: true };
  });

export const getStaffWallet = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const { data, error } = await context.supabase
      .from("staff_wallets")
      .select("cash_balance, point_balance")
      .eq("staff_id", context.userId)
      .maybeSingle();
    if (error) throw new Error(error.message);
    return data ?? { cash_balance: 0, point_balance: 0 };
  });

export const createJob = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input) => jobCreateSchema.parse(input))
  .handler(async ({ data, context }) => {
    await assertJobAdmin(context.supabase, context.userId);
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const db = adminJobsClient(supabaseAdmin);
    const [categoriesResult, panchayathResult, wardResult] = await Promise.all([
      data.category_ids.length > 0
        ? db.from("job_categories").select("id").in("id", data.category_ids).eq("is_active", true)
        : Promise.resolve({ data: [], error: null }),
      data.panchayath_id
        ? db
            .from("panchayaths")
            .select("id")
            .eq("id", data.panchayath_id)
            .eq("is_active", true)
            .maybeSingle()
        : Promise.resolve({ data: null, error: null }),
      data.panchayath_id && data.ward_id
        ? db
            .from("wards")
            .select("id, panchayath_id")
            .eq("id", data.ward_id)
            .eq("is_active", true)
            .maybeSingle()
        : Promise.resolve({ data: null, error: null }),
    ]);

    if (
      (data.category_ids.length > 0 &&
        (categoriesResult.error || categoriesResult.data?.length !== data.category_ids.length)) ||
      (data.panchayath_id && (panchayathResult.error || !panchayathResult.data)) ||
      (data.ward_id &&
        (!data.panchayath_id ||
          wardResult.error ||
          !wardResult.data ||
          wardResult.data.panchayath_id !== data.panchayath_id))
    ) {
      throw new Error("Choose active categories and a ward in the selected panchayath.");
    }

    const { data: job, error: jobError } = await (db as any)
      .from("jobs")
      .insert({
        title: data.title,
        short_description: data.short_description,
        start_date: data.start_date,
        end_date: data.end_date,
        panchayath_id: data.panchayath_id ?? null,
        ward_id: data.ward_id ?? null,
        department_id: data.department_id ?? null,
        available_slots: data.available_slots,
        created_by: context.userId,
        cash_reward_amount: data.cash_reward_amount ?? null,
        cash_reward_variable: data.cash_reward_variable,
        points_reward: data.points_reward,
      })
      .select("id")
      .single();
    if (jobError || !job) throw new Error("Could not create this job.");

    const primaryContact = data.contacts[0];
    if (!primaryContact) throw new Error("Add at least one contact person.");

    const { error: detailsError } = await db.from("job_private_details").insert({
      job_id: job.id,
      job_explanation: data.job_explanation,
      contacts: data.contacts,
      contact_person_name: primaryContact.name,
      contact_phone_number: primaryContact.phone,
    });

    if (data.category_ids.length > 0) {
      const { error: assignmentsError } = await db
        .from("job_category_mappings")
        .insert(data.category_ids.map((category_id) => ({ job_id: job.id, category_id })));
      if (detailsError || assignmentsError) {
        await db.from("jobs").delete().eq("id", job.id);
        throw new Error("Could not finish saving the job. Please try again.");
      }
    } else if (detailsError) {
      await db.from("jobs").delete().eq("id", job.id);
      throw new Error("Could not finish saving the job details.");
    }

    return { ok: true };
  });

export const updateJob = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input) => jobUpdateSchema.parse(input))
  .handler(async ({ data, context }) => {
    await assertJobAdmin(context.supabase, context.userId);
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const db = adminJobsClient(supabaseAdmin);

    const { data: currentJob, error: currentJobError } = await db
      .from("jobs")
      .select("id, panchayath_id, ward_id, current_applied_count")
      .eq("id", data.job_id)
      .maybeSingle();
    if (currentJobError || !currentJob) throw new Error("Could not find this job.");
    if (data.available_slots < currentJob.current_applied_count) {
      throw new Error("Available slots cannot be lower than the number of staff who claimed this job.");
    }

    const primaryContact = data.contacts[0];
    if (!primaryContact) throw new Error("Add at least one contact person.");

    const [existingCategoriesResult, categoriesResult, panchayathResult, wardResult] =
      await Promise.all([
        db
          .from("job_category_mappings")
          .select("category_id")
          .eq("job_id", data.job_id),
        data.category_ids.length > 0
          ? db
              .from("job_categories")
              .select("id, is_active")
              .in("id", data.category_ids)
          : Promise.resolve({ data: [], error: null }),
        data.panchayath_id
          ? db
              .from("panchayaths")
              .select("id, is_active")
              .eq("id", data.panchayath_id)
              .maybeSingle()
          : Promise.resolve({ data: null, error: null }),
        data.panchayath_id && data.ward_id
          ? db
              .from("wards")
              .select("id, panchayath_id, is_active")
              .eq("id", data.ward_id)
              .maybeSingle()
          : Promise.resolve({ data: null, error: null }),
      ]);

    const currentCategoryIds = (existingCategoriesResult.data ?? []).map((row) => row.category_id);
    const currentCategorySet = new Set(currentCategoryIds);
    const validCategories = categoriesResult.data ?? [];
    if (
      existingCategoriesResult.error ||
      categoriesResult.error ||
      (data.category_ids.length > 0 && validCategories.length !== data.category_ids.length) ||
      validCategories.some((category) => !category.is_active && !currentCategorySet.has(category.id))
    ) {
      throw new Error("Choose active job categories. Existing inactive categories can be kept or removed.");
    }

    if (
      data.panchayath_id &&
      (panchayathResult.error ||
        !panchayathResult.data ||
        (!panchayathResult.data.is_active && data.panchayath_id !== currentJob.panchayath_id))
    ) {
      throw new Error("Choose an active panchayath.");
    }
    if (
      data.ward_id &&
      (!data.panchayath_id ||
        wardResult.error ||
        !wardResult.data ||
        wardResult.data.panchayath_id !== data.panchayath_id ||
        (!wardResult.data.is_active && data.ward_id !== currentJob.ward_id))
    ) {
      throw new Error("Choose an active ward in the selected panchayath.");
    }

    const { data: updatedJob, error: updateError } = await (db as any)
      .from("jobs")
      .update({
        title: data.title,
        short_description: data.short_description,
        start_date: data.start_date,
        end_date: data.end_date,
        panchayath_id: data.panchayath_id ?? null,
        ward_id: data.ward_id ?? null,
        department_id: data.department_id ?? null,
        available_slots: data.available_slots,
        cash_reward_amount: data.cash_reward_amount ?? null,
        cash_reward_variable: data.cash_reward_variable,
        points_reward: data.points_reward,
      })
      .eq("id", data.job_id)
      .select("id")
      .maybeSingle();
    if (updateError || !updatedJob) throw new Error("Could not update this job.");

    const { error: detailsError } = await db.from("job_private_details").upsert(
      {
        job_id: data.job_id,
        job_explanation: data.job_explanation,
        contacts: data.contacts,
        contact_person_name: primaryContact.name,
        contact_phone_number: primaryContact.phone,
      },
      { onConflict: "job_id" },
    );
    if (detailsError) throw new Error("The job was updated, but its private details could not be saved.");

    const categoriesToAdd = data.category_ids.filter((id) => !currentCategorySet.has(id));
    const nextCategorySet = new Set(data.category_ids);
    const categoriesToRemove = currentCategoryIds.filter((id) => !nextCategorySet.has(id));
    if (categoriesToAdd.length > 0) {
      const { error: insertError } = await db
        .from("job_category_mappings")
        .insert(categoriesToAdd.map((category_id) => ({ job_id: data.job_id, category_id })));
      if (insertError) throw new Error("The job was updated, but its categories could not be saved.");
    }
    if (categoriesToRemove.length > 0) {
      const { error: deleteError } = await db
        .from("job_category_mappings")
        .delete()
        .eq("job_id", data.job_id)
        .in("category_id", categoriesToRemove);
      if (deleteError) throw new Error("The job was updated, but its categories could not be saved.");
    }

    return { ok: true };
  });

export const updateJobStatus = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input) => jobStatusSchema.parse(input))
  .handler(async ({ data, context }) => {
    await assertJobAdmin(context.supabase, context.userId);
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const db = adminJobsClient(supabaseAdmin);

    const { data: job, error: jobError } = await db
      .from("jobs")
      .select("status, available_slots, current_applied_count, completed_at")
      .eq("id", data.job_id)
      .single();
    if (jobError || !job) throw new Error("Could not find this job.");

    if (data.status === "open" && job.current_applied_count >= job.available_slots) {
      throw new Error("Cannot open a fully staffed job. Increase available slots first.");
    }

    const update: { status: JobStatus; completed_at?: string | null } = {
      status: data.status,
    };

    if (data.status === "completed") {
      update.completed_at = new Date().toISOString();
    } else if (job.completed_at) {
      update.completed_at = null;
    }

    const { error } = await db.from("jobs").update(update).eq("id", data.job_id);
    if (error) throw new Error("Could not update the job status.");
    return { ok: true };
  });

export const updateStaffWorkStatusSchema = z
  .object({
    jobId: z.string().uuid("Invalid job ID"),
    workStatus: z.enum(["assigned", "in_progress", "completed", "unable_to_complete"]),
    remarks: z.string().max(1000, "Remarks must be 1000 characters or less").optional(),
  })
  .refine(
    (data) => {
      if (data.workStatus === "completed") {
        return typeof data.remarks === "string" && data.remarks.trim().length > 0;
      }
      return true;
    },
    {
      message: "Completion remarks are mandatory before marking this job as completed.",
      path: ["remarks"],
    },
  );

export const updateStaffJobStatus = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input) => updateStaffWorkStatusSchema.parse(input))
  .handler(async ({ data, context }) => {
    const db = asJobsClient(context.supabase);
    await assertActiveStaff(db, context.userId);

    const { data: updated, error } = await db
      .from("job_applications")
      .update({
        work_status: data.workStatus,
        remarks: data.remarks?.trim() || null,
        status_updated_at: new Date().toISOString(),
      })
      .eq("job_id", data.jobId)
      .eq("staff_id", context.userId)
      .select("id");

    if (error) {
      throw new Error(`Failed to update job status: ${error.message}`);
    }

    if (!updated?.length) {
      throw new Error(
        "Could not find your claimed record for this job. Please refresh and try again.",
      );
    }

    return { success: true };
  });

export const listStaffJobs = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }): Promise<StaffJob[]> => {
    const db = asJobsClient(context.supabase);
    await assertActiveStaff(db, context.userId);

    const { data: applications, error: applicationsError } = await db
      .from("job_applications")
      .select(
        "id, job_id, created_at, work_status, remarks, status_updated_at, reward_approved_at, approved_cash_amount, approved_points_amount",
      )
      .eq("staff_id", context.userId)
      .eq("status", "applied");

    if (applicationsError) throw new Error("Could not load your claimed jobs.");

    const appMap = new Map((applications ?? []).map((app) => [app.job_id, app]));
    const claimedIds = [...appMap.keys()];

    // Fetch the staff member's assigned departments
    const { data: myStaffDepts } = await (db as any)
      .from("staff_departments")
      .select("department_id")
      .eq("user_id", context.userId);
    const myDeptIds = new Set((myStaffDepts ?? []).map((r: any) => r.department_id));

    const [openJobsResult, claimedJobsResult] = await Promise.all([
      db.from("jobs").select("*").eq("status", "open").order("start_date"),
      claimedIds.length
        ? db.from("jobs").select("*").in("id", claimedIds)
        : Promise.resolve({ data: [], error: null }),
    ]);

    if (openJobsResult.error || claimedJobsResult.error) {
      throw new Error("Could not load jobs.");
    }

    // Department staff see jobs assigned to their department; regular jobs are visible to all staff
    const eligibleOpenJobs = (openJobsResult.data ?? []).filter((job: any) => {
      if (!job.department_id) return true;
      return myDeptIds.has(job.department_id);
    });

    const jobMap = new Map<string, (typeof openJobsResult.data)[number]>();
    for (const job of eligibleOpenJobs) jobMap.set(job.id, job);
    for (const job of claimedJobsResult.data ?? []) jobMap.set(job.id, job);

    const jobs = [...jobMap.values()];
    if (!jobs.length) return [];

    const jobIds = jobs.map((job) => job.id);
    const wardIds = [
      ...new Set(jobs.map((job) => job.ward_id).filter((id): id is string => id !== null)),
    ];
    const panchayathIds = [
      ...new Set(jobs.map((job) => job.panchayath_id).filter((id): id is string => id !== null)),
    ];

    const [assignmentsResult, detailsResult, panchayathsResult, wardsResult] = await Promise.all([
      db.from("job_category_mappings").select("job_id, category_id").in("job_id", jobIds),
      claimedIds.length
        ? db.from("job_private_details").select("*").in("job_id", claimedIds)
        : Promise.resolve({ data: [], error: null }),
      panchayathIds.length
        ? db.from("panchayaths").select("id, name").in("id", panchayathIds)
        : Promise.resolve({ data: [], error: null }),
      wardIds.length
        ? db.from("wards").select("id, panchayath_id, ward_number, ward_name").in("id", wardIds)
        : Promise.resolve({ data: [], error: null }),
    ]);

    if (
      assignmentsResult.error ||
      detailsResult.error ||
      panchayathsResult.error ||
      wardsResult.error
    ) {
      throw new Error("Could not load job information.");
    }

    const categoryIds = [
      ...new Set((assignmentsResult.data ?? []).map((assignment) => assignment.category_id)),
    ];
    const departmentIds = [
      ...new Set(jobs.map((j: any) => j.department_id).filter((id): id is string => Boolean(id))),
    ];

    const [categoriesResult, departmentsResult] = await Promise.all([
      categoryIds.length
        ? db.from("job_categories").select("id, name").in("id", categoryIds)
        : Promise.resolve({ data: [], error: null }),
      departmentIds.length
        ? (db as any).from("departments").select("id, name").in("id", departmentIds)
        : Promise.resolve({ data: [], error: null }),
    ]);

    if (categoriesResult.error) throw new Error("Could not load job categories.");

    const categoryNameById = new Map(
      (categoriesResult.data ?? []).map((item) => [item.id, item.name]),
    );
       const departmentNameById = new Map<string, string>(
      (departmentsResult.data ?? []).map((d: { id: string; name: string }) => [d.id, d.name]),
    );

    const detailsByJob = new Map((detailsResult.data ?? []).map((item) => [item.job_id, item]));
    const panchayathById = new Map(
      (panchayathsResult.data ?? []).map((item) => [item.id, item.name]),
    );
    const wardById = new Map((wardsResult.data ?? []).map((item) => [item.id, item]));

    return jobs.map((job) => {
      const ward = job.ward_id ? wardById.get(job.ward_id) : undefined;
      const details = detailsByJob.get(job.id);
      const panchayathName = job.panchayath_id
        ? (panchayathById.get(job.panchayath_id) ?? "Panchayath")
        : "All Panchayaths";
      const wardName = job.ward_id
        ? `Ward ${ward?.ward_number ?? "—"}${ward?.ward_name ? ` · ${ward.ward_name}` : ""}`
        : "All Wards";
      const app = appMap.get(job.id);

      return {
        id: job.id,
        title: job.title,
        short_description: job.short_description,
        start_date: job.start_date,
        end_date: job.end_date,
        panchayath_id: job.panchayath_id,
        ward_id: job.ward_id,
        available_slots: job.available_slots,
        current_applied_count: job.current_applied_count,
        status: job.status,
        created_at: job.created_at,
        completed_at: job.completed_at,
        location: `${panchayathName} · ${wardName}`,
        category_names: (assignmentsResult.data ?? [])
          .filter((assignment) => assignment.job_id === job.id)
          .map((assignment) => categoryNameById.get(assignment.category_id) ?? "Job category"),
        category_ids: (assignmentsResult.data ?? [])
          .filter((assignment) => assignment.job_id === job.id)
          .map((assignment) => assignment.category_id),
        cash_reward_amount: job.cash_reward_amount,
        cash_reward_variable: Boolean(job.cash_reward_variable),
        points_reward: job.points_reward ?? 0,
        department_id: (job as any).department_id ?? null,
        department_name: (job as any).department_id
          ? departmentNameById.get((job as any).department_id) ?? "Department"
          : null,
        details: details
          ? {
              job_explanation: details.job_explanation,
              contact_person_name: details.contact_person_name,
              contact_phone_number: details.contact_phone_number,
              contacts: parseJobContacts(
                details.contacts,
                details.contact_person_name,
                details.contact_phone_number,
              ),
            }
          : null,
        is_claimed: !!app,
        ...(app ? { application_id: app.id } : {}),
        claimed_at: app?.created_at ?? null,
        work_status: (app?.work_status as any) ?? "assigned",
        remarks: app?.remarks ?? null,
        status_updated_at: app?.status_updated_at ?? null,
        reward_approved_at: app?.reward_approved_at ?? null,
        approved_cash_amount: app?.approved_cash_amount ?? null,
        approved_points_amount: app?.approved_points_amount ?? null,
      };
    });
  });

export const claimJob = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input) => claimJobSchema.parse(input))
  .handler(async ({ data, context }) => {
    const db = asJobsClient(context.supabase);
    await assertActiveStaff(db, context.userId);

    const { data: result, error } = await context.supabase.rpc("claim_job_slot", {
      _job_id: data.job_id,
    });

    if (error) {
      throw new Error(error.message || "Could not claim this job. Refresh and try again.");
    }

    return { status: result };
  });

export const revokeStaffJobClaim = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input) => z.object({ jobId: z.string().uuid() }).parse(input))
  .handler(async ({ data, context }) => {
    const db = asJobsClient(context.supabase);
    await assertActiveStaff(db, context.userId);

    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");

    // 1. Verify existing application and ensure reward has not already been approved
    const { data: app, error: appErr } = await supabaseAdmin
      .from("job_applications")
      .select("id, reward_approved_at")
      .eq("job_id", data.jobId)
      .eq("staff_id", context.userId)
      .eq("status", "applied")
      .maybeSingle();

    if (appErr || !app) {
      throw new Error("Claim record not found or already revoked.");
    }

    if (app.reward_approved_at) {
      throw new Error("Cannot revoke a job whose reward has already been credited.");
    }

    // Record revocation event for analytics before removing claim
    await supabaseAdmin.from("staff_revocation_logs").insert({
      staff_id: context.userId,
      job_id: data.jobId,
      revoked_at: new Date().toISOString(),
    });

    const { error: delErr } = await supabaseAdmin
      .from("job_applications")
      .delete()
      .eq("id", app.id);

    if (delErr) {
      throw new Error(`Failed to revoke claim: ${delErr.message}`);
    }

    // 3. Decrement applied count and reopen the job if it was locked
    const { data: job } = await supabaseAdmin
      .from("jobs")
      .select("available_slots, current_applied_count, status")
      .eq("id", data.jobId)
      .maybeSingle();

    if (job) {
      const nextCount = Math.max(0, (job.current_applied_count || 1) - 1);
      const nextStatus = nextCount < job.available_slots ? "open" : job.status;

      await supabaseAdmin
        .from("jobs")
        .update({
          current_applied_count: nextCount,
          status: nextStatus as any,
        })
        .eq("id", data.jobId);
    }

    return { success: true };
  });
