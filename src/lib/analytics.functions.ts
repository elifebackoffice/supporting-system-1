import { createServerFn } from "@tanstack/react-start";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";

export type StaffLoginStreak = {
  staffId: string;
  fullName: string;
  mobileNumber: string;
  panchayathName: string;
  wardNumber: number | null;
  approvalStatus: string;
  isActive: boolean;
  totalLogins: number;
  lastSignedInAt: string | null;
  isLoggedInToday: boolean;
  isLoggedInThisWeek: boolean;
};

export type StaffSpeedMetric = {
  staffId: string;
  fullName: string;
  mobileNumber: string;
  completedJobsCount: number;
  avgTurnaroundHours: number;
  fastestHours: number | null;
  slowestHours: number | null;
};

export type StaffRevokeMetric = {
  staffId: string;
  fullName: string;
  mobileNumber: string;
  totalClaims: number;
  revokedCount: number;
  unableToCompleteCount: number;
  completedCount: number;
  revokeRatePct: number;
};

export type StaffAnalyticsDashboardData = {
  kpis: {
    totalStaff: number;
    activeApprovedStaff: number;
    loggedTodayCount: number;
    loggedThisWeekCount: number;
    dormantStaffCount: number;
    avgCompletionHours: number;
    overallRevokeRatePct: number;
    totalJobsCompleted: number;
    totalJobsClaimed: number;
    totalCashCredited: number;
    totalPointsCredited: number;
    pendingRewardApprovals: number;
  };
  loginActivity: StaffLoginStreak[];
  speedMetrics: StaffSpeedMetric[];
  revokeMetrics: StaffRevokeMetric[];
};

export const getStaffAnalyticsData = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");

    // Verify caller is admin or super_admin
    const { data: userRole } = await supabaseAdmin
      .from("user_roles")
      .select("role")
      .eq("user_id", context.userId)
      .maybeSingle();

    if (!userRole || (userRole.role !== "admin" && userRole.role !== "super_admin")) {
      throw new Error("Unauthorized access to analytics.");
    }

    const now = new Date();
    const oneDayAgo = new Date(now.getTime() - 24 * 60 * 60 * 1000).toISOString();
    const sevenDaysAgo = new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000).toISOString();
    const fourteenDaysAgo = new Date(now.getTime() - 14 * 24 * 60 * 60 * 1000).toISOString();

    // 1. Fetch all staff members with profiles & panchayaths
       // 1. Fetch all staff members and profiles separately
    const [{ data: staffRows }, { data: profileRows }] = await Promise.all([
      supabaseAdmin
        .from("staff_members")
        .select(`
          user_id,
          ward_number,
          approval_status,
          is_active,
          panchayaths(name)
        `),
      supabaseAdmin
        .from("profiles")
        .select("user_id, full_name, mobile_number"),
    ]);

    const staffList = staffRows || [];
    const profileMap = new Map((profileRows || []).map((p) => [p.user_id, p]));


    // 2. Fetch all login activity
    const { data: loginLogs } = await supabaseAdmin
      .from("staff_login_activity")
      .select("staff_id, signed_in_at")
      .order("signed_in_at", { ascending: false });

    // 3. Fetch all job applications
    const { data: applications } = await supabaseAdmin
      .from("job_applications")
      .select("id, staff_id, job_id, status, work_status, created_at, status_updated_at, reward_approved_at, approved_cash_amount, approved_points_amount");

    // 4. Fetch all revocation logs
    const { data: revocationLogs } = await supabaseAdmin
      .from("staff_revocation_logs")
      .select("id, staff_id, job_id, revoked_at");

    const appList = applications || [];
    const revList = revocationLogs || [];
    const logList = loginLogs || [];

    // Map logins by staff_id
    const loginsByStaff = new Map<string, { total: number; latest: string | null; today: boolean; thisWeek: boolean }>();
    for (const log of logList) {
      const entry = loginsByStaff.get(log.staff_id) || { total: 0, latest: null, today: false, thisWeek: false };
      entry.total += 1;
      if (!entry.latest || log.signed_in_at > entry.latest) {
        entry.latest = log.signed_in_at;
      }
      if (log.signed_in_at >= oneDayAgo) entry.today = true;
      if (log.signed_in_at >= sevenDaysAgo) entry.thisWeek = true;
      loginsByStaff.set(log.staff_id, entry);
    }

    // Build login streaks array
       // Build login streaks array
    const loginActivity: StaffLoginStreak[] = staffList.map((s) => {
      const login = loginsByStaff.get(s.user_id) || { total: 0, latest: null, today: false, thisWeek: false };
      const profile = profileMap.get(s.user_id);
      const panchayath = Array.isArray(s.panchayaths) ? s.panchayaths[0] : s.panchayaths;

      return {
        staffId: s.user_id,
        fullName: profile?.full_name || "Unknown Staff",
        mobileNumber: profile?.mobile_number || "—",
        panchayathName: panchayath?.name || "—",
        wardNumber: s.ward_number,
        approvalStatus: s.approval_status || "approved",
        isActive: s.is_active ?? true,
        totalLogins: login.total,
        lastSignedInAt: login.latest,
        isLoggedInToday: login.today,
        isLoggedInThisWeek: login.thisWeek,
      };
    }).sort((a, b) => (b.lastSignedInAt || "").localeCompare(a.lastSignedInAt || ""));


    // Calculate turnaround speed metrics
    const completedApps = appList.filter((a) => a.work_status === "completed" && a.status_updated_at && a.created_at);
    const speedByStaff = new Map<string, number[]>();
    let totalCompletedTurnaroundHours = 0;

    for (const app of completedApps) {
      const created = new Date(app.created_at).getTime();
      const completed = new Date(app.status_updated_at!).getTime();
      const hours = Math.max(0.1, (completed - created) / (1000 * 60 * 60));
      totalCompletedTurnaroundHours += hours;

      const staffHours = speedByStaff.get(app.staff_id) || [];
      staffHours.push(hours);
      speedByStaff.set(app.staff_id, staffHours);
    }

    const speedMetrics: StaffSpeedMetric[] = [];
    for (const [staffId, hoursArr] of speedByStaff.entries()) {
      const staffInfo = loginActivity.find((s) => s.staffId === staffId);
      if (!staffInfo) continue;
      const sum = hoursArr.reduce((acc, h) => acc + h, 0);
      const avg = sum / hoursArr.length;
      speedMetrics.push({
        staffId,
        fullName: staffInfo.fullName,
        mobileNumber: staffInfo.mobileNumber,
        completedJobsCount: hoursArr.length,
        avgTurnaroundHours: Math.round(avg * 10) / 10,
        fastestHours: Math.round(Math.min(...hoursArr) * 10) / 10,
        slowestHours: Math.round(Math.max(...hoursArr) * 10) / 10,
      });
    }
    speedMetrics.sort((a, b) => a.avgTurnaroundHours - b.avgTurnaroundHours);

    // Calculate revocation & drop-off metrics
    const revokesByStaff = new Map<string, number>();
    for (const rev of revList) {
      revokesByStaff.set(rev.staff_id, (revokesByStaff.get(rev.staff_id) || 0) + 1);
    }

    const revokeMetrics: StaffRevokeMetric[] = staffList.map((s) => {
      const profile = Array.isArray(s.profiles) ? s.profiles[0] : s.profiles;
      const staffApps = appList.filter((a) => a.staff_id === s.user_id);
      const revoked = revokesByStaff.get(s.user_id) || 0;
      const unable = staffApps.filter((a) => a.work_status === "unable_to_complete").length;
      const completed = staffApps.filter((a) => a.work_status === "completed").length;
      const totalAttempted = staffApps.length + revoked;
      const totalDropped = revoked + unable;
      const rate = totalAttempted > 0 ? Math.round((totalDropped / totalAttempted) * 100) : 0;

      return {
        staffId: s.user_id,
        fullName: profile?.full_name || "Unknown Staff",
        mobileNumber: profile?.mobile_number || "—",
        totalClaims: totalAttempted,
        revokedCount: revoked,
        unableToCompleteCount: unable,
        completedCount: completed,
        revokeRatePct: rate,
      };
    }).filter((m) => m.totalClaims > 0).sort((a, b) => b.revokeRatePct - a.revokeRatePct);

    // High-level operational KPIs
    const totalStaff = staffList.length;
    const activeApprovedStaff = staffList.filter((s) => s.is_active && s.approval_status === "approved").length;
    const loggedTodayCount = loginActivity.filter((s) => s.isLoggedInToday).length;
    const loggedThisWeekCount = loginActivity.filter((s) => s.isLoggedInThisWeek).length;
    const dormantStaffCount = loginActivity.filter((s) => !s.lastSignedInAt || s.lastSignedInAt < fourteenDaysAgo).length;

    const avgCompletionHours = completedApps.length > 0 
      ? Math.round((totalCompletedTurnaroundHours / completedApps.length) * 10) / 10 
      : 0;

    const totalClaimsAll = appList.length + revList.length;
    const totalDroppedAll = revList.length + appList.filter((a) => a.work_status === "unable_to_complete").length;
    const overallRevokeRatePct = totalClaimsAll > 0 ? Math.round((totalDroppedAll / totalClaimsAll) * 100) : 0;

    const totalCashCredited = appList.reduce((sum, a) => sum + (a.approved_cash_amount || 0), 0);
    const totalPointsCredited = appList.reduce((sum, a) => sum + (a.approved_points_amount || 0), 0);
    const pendingRewardApprovals = appList.filter((a) => a.work_status === "completed" && !a.reward_approved_at).length;

    return {
      kpis: {
        totalStaff,
        activeApprovedStaff,
        loggedTodayCount,
        loggedThisWeekCount,
        dormantStaffCount,
        avgCompletionHours,
        overallRevokeRatePct,
        totalJobsCompleted: completedApps.length,
        totalJobsClaimed: appList.length,
        totalCashCredited,
        totalPointsCredited,
        pendingRewardApprovals,
      },
      loginActivity,
      speedMetrics,
      revokeMetrics,
    };
  });
