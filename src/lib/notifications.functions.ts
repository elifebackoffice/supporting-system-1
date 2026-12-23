import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";

export interface StaffNotificationItem {
  id: string;
  created_by: string | null;
  target_type: "all" | "category" | "staff";
  target_id: string | null;
  title: string;
  message: string;
  priority: "normal" | "important" | "urgent";
  created_at: string;
  sender_name?: string;
  is_read: boolean;
}

export interface MissedJobAlert {
  id: string;
  title: string;
  description: string;
  reason: "All slots filled" | "Job closed";
  reward_cash: number;
  reward_points: number;
  closed_at: string;
  panchayath_name?: string;
  ward_number?: number;
}

// 1. Admin sends notification to staff
export const sendStaffNotification = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input) =>
    z
      .object({
        title: z.string().trim().min(1, "Title is required").max(120),
        message: z.string().trim().min(1, "Message is required").max(1000),
        priority: z.enum(["normal", "important", "urgent"]).default("normal"),
        target_type: z.enum(["all", "category", "staff"]).default("all"),
        target_id: z
          .string()
          .uuid()
          .nullable()
          .optional()
          .or(z.literal(""))
          .transform((val) => (val ? val : null)),
      })
      .parse(input),
  )
  .handler(async ({ context, data }) => {
    const supabase = context.supabase as any;
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");

    // Verify admin role or staff manager permission
    const [{ data: isSuperAdmin }, { data: isAdmin }, { data: canManageStaff }] = await Promise.all([
      supabase.rpc("has_role", { _user_id: context.userId, _role: "super_admin" }),
      supabase.rpc("has_role", { _user_id: context.userId, _role: "admin" }),
      supabase.rpc("has_permission", { _user_id: context.userId, _permission: "staff:manage" }),
    ]);

    if (!isSuperAdmin && !isAdmin && !canManageStaff) {
      throw new Error("You do not have permission to send notifications.");
    }

    // Verify creator profile exists, or default to null to avoid FK constraint violation
    let creatorId: string | null = context.userId;
    const { data: profile } = await supabaseAdmin
      .from("profiles")
      .select("user_id")
      .eq("user_id", context.userId)
      .maybeSingle();

    if (!profile) {
      creatorId = null;
    }

    const { error } = await supabaseAdmin.from("staff_notifications").insert({
      created_by: creatorId,
      title: data.title,
      message: data.message,
      priority: data.priority,
      target_type: data.target_type,
      target_id: data.target_id || null,
    });

    if (error) {
      throw new Error(`Failed to send notification: ${error.message}`);
    }

    return { success: true };
  });


// 2. Admin lists all sent notifications
export const listAdminNotifications = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const supabase = context.supabase as any;

    const { data, error } = await supabase
      .from("staff_notifications")
      .select("id, created_by, target_type, target_id, title, message, priority, created_at")
      .order("created_at", { ascending: false })
      .limit(50);

    if (error) throw new Error(error.message);

    const senderIds = [...new Set((data ?? []).map((n: any) => n.created_by).filter(Boolean))];
    const profiles = senderIds.length
      ? await supabase.from("profiles").select("user_id, full_name").in("user_id", senderIds)
      : { data: [] };

    const profileMap = new Map((profiles.data ?? []).map((p: any) => [p.user_id, p.full_name]));

    return (data ?? []).map((item: any) => ({
      ...item,
      sender_name: profileMap.get(item.created_by) || "Administrator",
    }));
  });

// 3. Staff lists their notifications with read status
export const listStaffNotifications = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }): Promise<StaffNotificationItem[]> => {
    const supabase = context.supabase as any;

    // Get staff's assigned categories
    const { data: userCategories } = await supabase
      .from("staff_job_categories")
      .select("category_id")
      .eq("user_id", context.userId);

    const categoryIds = (userCategories ?? []).map((c: any) => c.category_id);

    // Fetch notifications
    const { data: notifications, error } = await supabase
      .from("staff_notifications")
      .select("id, created_by, target_type, target_id, title, message, priority, created_at")
      .order("created_at", { ascending: false })
      .limit(40);

    if (error) throw new Error(error.message);

    // Filter relevant notifications for this staff member
    const relevant = (notifications ?? []).filter((n: any) => {
      if (n.target_type === "all") return true;
      if (n.target_type === "staff" && n.target_id === context.userId) return true;
      if (n.target_type === "category" && categoryIds.includes(n.target_id)) return true;
      return false;
    });

    if (!relevant.length) return [];

    // Get read receipts
    const notificationIds = relevant.map((n: any) => n.id);
    const { data: reads } = await supabase
      .from("staff_notification_reads")
      .select("notification_id")
      .eq("user_id", context.userId)
      .in("notification_id", notificationIds);

    const readSet = new Set((reads ?? []).map((r: any) => r.notification_id));

    return relevant.map((n: any) => ({
      ...n,
      is_read: readSet.has(n.id),
    }));
  });

// 4. Staff marks notification as read
export const markStaffNotificationRead = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .validator(z.object({ notification_id: z.string().uuid() }))
  .handler(async ({ context, data }) => {
    const supabase = context.supabase as any;

    await supabase.from("staff_notification_reads").upsert(
      {
        notification_id: data.notification_id,
        user_id: context.userId,
      },
      { onConflict: "notification_id,user_id" },
    );

    return { success: true };
  });

// 5. Staff missed jobs alerts (jobs they were eligible for, but slots filled or window closed)
export const getMissedJobsAlerts = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }): Promise<MissedJobAlert[]> => {
    const supabase = context.supabase as any;
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");

    // 1. Get this staff member's claimed job IDs, assigned categories, and primary category
    const [{ data: claims }, { data: staffCats }, { data: staffMember }] = await Promise.all([
      supabase
        .from("job_applications")
        .select("job_id")
        .eq("staff_id", context.userId),
      supabase
        .from("staff_job_categories")
        .select("category_id")
        .eq("user_id", context.userId),
      supabase
        .from("staff_members")
        .select("job_category_id")
        .eq("user_id", context.userId)
        .maybeSingle(),
    ]);

    const claimedJobIds = new Set<string>((claims ?? []).map((c: any) => c.job_id));
    const myCategoryIds = new Set<string>((staffCats ?? []).map((c: any) => c.category_id));

    if (staffMember?.job_category_id) {
      myCategoryIds.add(staffMember.job_category_id);
    }

    if (myCategoryIds.size === 0) return [];

    // 2. Read non-private summary columns for recent jobs (bypasses RLS that hides unclaimed closed jobs)
    const fourteenDaysAgo = new Date(Date.now() - 14 * 24 * 60 * 60 * 1000).toISOString();

    const { data: recentJobs, error: jobsError } = await supabaseAdmin
      .from("jobs")
      .select(
        "id, title, short_description, status, available_slots, current_applied_count, cash_reward_amount, points_reward, completed_at, updated_at, department_id, ward_number",
      )
      .gte("updated_at", fourteenDaysAgo)
      .order("updated_at", { ascending: false })
      .limit(50);

    if (jobsError) {
      throw new Error(`Failed to load missed jobs: ${jobsError.message}`);
    }

    // 3. Keep only unclaimed category jobs that are closed or have no slots left
    const candidateJobs = (recentJobs ?? []).filter((job: any) => {
      if (claimedJobIds.has(job.id)) return false;
      if (job.department_id) return false;
      const remainingSlots = Number(job.available_slots ?? 0) - Number(job.current_applied_count ?? 0);
      return job.status !== "open" || remainingSlots <= 0;
    });

    if (!candidateJobs.length) return [];

    // 4. Match against job_category_mappings
    const candidateIds = candidateJobs.map((j: any) => j.id);
    const { data: jobMappings, error: mappingsError } = await supabaseAdmin
      .from("job_category_mappings")
      .select("job_id, category_id")
      .in("job_id", candidateIds);

    if (mappingsError) {
      throw new Error(`Failed to load missed job categories: ${mappingsError.message}`);
    }

    const matchingJobIds = new Set<string>();
    for (const mapping of jobMappings ?? []) {
      if (myCategoryIds.has(mapping.category_id)) {
        matchingJobIds.add(mapping.job_id);
      }
    }

    const missed = candidateJobs
      .filter((job: any) => matchingJobIds.has(job.id))
      .slice(0, 25);

    return missed.map((job: any) => {
      const remainingSlots = Number(job.available_slots ?? 0) - Number(job.current_applied_count ?? 0);
      return {
        id: job.id,
        title: job.title,
        description: job.short_description ?? "",
        reason: (remainingSlots <= 0 ? "All slots filled" : "Job closed") as MissedJobAlert["reason"],
        reward_cash: Number(job.cash_reward_amount ?? 0),
        reward_points: Number(job.points_reward ?? 0),
        closed_at: job.completed_at ?? job.updated_at,
        ...(job.ward_number != null ? { ward_number: job.ward_number } : {}),
      };
    });
  });

