import { useState } from "react";
import { createFileRoute } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import {
  Activity,
  AlertTriangle,
  Award,
  Calendar,
  CheckCircle2,
  Clock,
  Coins,
  Gauge,
  IndianRupee,
  RefreshCw,
  Search,
  UserCheck,
  Users,
  Zap,
} from "lucide-react";

import { AdminPageHeader } from "@/components/admin/admin-shared";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { getStaffAnalyticsData } from "@/lib/analytics.functions";

export const Route = createFileRoute("/admin/analytics")({
  head: () => ({
    meta: [
      { title: "Elife Operations | Staff Analytics" },
      {
        name: "description",
        content: "Staff login activity, turnaround speed, claim revocation rate, and performance metrics.",
      },
      { property: "og:title", content: "Elife Operations | Staff Analytics" },
      {
        property: "og:description",
        content: "Staff login activity, turnaround speed, claim revocation rate, and performance metrics.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: AdminAnalyticsPage,
});

function AdminAnalyticsPage() {
  const [search, setSearch] = useState("");

  const { data, isLoading, isRefetching, refetch } = useQuery({
    queryKey: ["admin", "staff-analytics"],
    queryFn: () => getStaffAnalyticsData(),
    staleTime: 15_000,
  });

  const kpis = data?.kpis;
  const loginActivity = data?.loginActivity || [];
  const speedMetrics = data?.speedMetrics || [];
  const revokeMetrics = data?.revokeMetrics || [];

  const filterText = search.toLowerCase().trim();

  const filteredLogins = loginActivity.filter(
    (s) =>
      s.fullName.toLowerCase().includes(filterText) ||
      s.mobileNumber.includes(filterText) ||
      s.panchayathName.toLowerCase().includes(filterText),
  );

  const filteredSpeed = speedMetrics.filter(
    (s) => s.fullName.toLowerCase().includes(filterText) || s.mobileNumber.includes(filterText),
  );

  const filteredRevoke = revokeMetrics.filter(
    (s) => s.fullName.toLowerCase().includes(filterText) || s.mobileNumber.includes(filterText),
  );

  return (
    <div className="space-y-6">
      <AdminPageHeader
        title="Staff Analytics & KPIs"
        description="Monitor staff sign-in frequency, turnaround completion speed, claim revocation rates, and wallet payouts."
        action={
          <Button
            variant="outline"
            size="sm"
            onClick={() => refetch()}
            disabled={isRefetching || isLoading}
            className="gap-2"
          >
            <RefreshCw className={`h-4 w-4 ${isRefetching ? "animate-spin text-primary" : ""}`} />
            Refresh Data
          </Button>
        }
      />

      {/* TOP OPERATIONAL KPIS */}
      <section className="grid grid-cols-2 gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <Card className="rounded-lg shadow-none">
          <CardContent className="p-4">
            <div className="flex items-center justify-between text-muted-foreground">
              <span className="text-xs font-medium uppercase tracking-wider">Active Today (24h)</span>
              <UserCheck className="h-4 w-4 text-emerald-600" />
            </div>
            <div className="mt-2 flex items-baseline gap-2">
              <span className="text-2xl font-bold tabular-nums">{kpis?.loggedTodayCount ?? "—"}</span>
              <span className="text-xs text-muted-foreground">
                of {kpis?.activeApprovedStaff ?? "—"} approved staff
              </span>
            </div>
            <p className="mt-1 text-[11px] text-muted-foreground">
              {kpis?.loggedThisWeekCount ?? 0} signed in this week
            </p>
          </CardContent>
        </Card>

        <Card className="rounded-lg shadow-none">
          <CardContent className="p-4">
            <div className="flex items-center justify-between text-muted-foreground">
              <span className="text-xs font-medium uppercase tracking-wider">Avg Turnaround Speed</span>
              <Clock className="h-4 w-4 text-blue-600" />
            </div>
            <div className="mt-2 flex items-baseline gap-2">
              <span className="text-2xl font-bold tabular-nums">
                {kpis ? `${kpis.avgCompletionHours}h` : "—"}
              </span>
              <span className="text-xs text-muted-foreground">claim to complete</span>
            </div>
            <p className="mt-1 text-[11px] text-muted-foreground">
              {kpis?.totalJobsCompleted ?? 0} completed jobs tracked
            </p>
          </CardContent>
        </Card>

        <Card className="rounded-lg shadow-none">
          <CardContent className="p-4">
            <div className="flex items-center justify-between text-muted-foreground">
              <span className="text-xs font-medium uppercase tracking-wider">Revocation Rate</span>
              <AlertTriangle className="h-4 w-4 text-amber-600" />
            </div>
            <div className="mt-2 flex items-baseline gap-2">
              <span className="text-2xl font-bold tabular-nums">
                {kpis ? `${kpis.overallRevokeRatePct}%` : "—"}
              </span>
              <span className="text-xs text-muted-foreground">claims released/failed</span>
            </div>
            <p className="mt-1 text-[11px] text-muted-foreground">
              Total claims: {kpis?.totalJobsClaimed ?? 0}
            </p>
          </CardContent>
        </Card>

        <Card className="rounded-lg shadow-none">
          <CardContent className="p-4">
            <div className="flex items-center justify-between text-muted-foreground">
              <span className="text-xs font-medium uppercase tracking-wider">Wallet Payouts</span>
              <IndianRupee className="h-4 w-4 text-primary" />
            </div>
            <div className="mt-2 flex items-baseline gap-2">
              <span className="text-2xl font-bold tabular-nums text-emerald-700 dark:text-emerald-400">
                ₹{(kpis?.totalCashCredited ?? 0).toLocaleString("en-IN")}
              </span>
              <span className="text-xs text-muted-foreground">
                + {(kpis?.totalPointsCredited ?? 0).toLocaleString()} pts
              </span>
            </div>
            <p className="mt-1 text-[11px] text-muted-foreground">
              {kpis?.pendingRewardApprovals ?? 0} completions awaiting approval
            </p>
          </CardContent>
        </Card>
      </section>

      {/* SEARCH BAR */}
      <div className="relative max-w-sm">
        <Search className="absolute left-2.5 top-2.5 h-4 w-4 text-muted-foreground" />
        <Input
          placeholder="Filter staff by name, phone, or location..."
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          className="pl-9 text-sm"
        />
      </div>

      {/* ANALYTICS TABS */}
      <Tabs defaultValue="logins" className="w-full">
        <TabsList className="grid w-full grid-cols-3 max-w-md">
          <TabsTrigger value="logins" className="gap-2 text-xs">
            <Activity className="h-3.5 w-3.5" />
            Logins & Activity
          </TabsTrigger>
          <TabsTrigger value="speed" className="gap-2 text-xs">
            <Gauge className="h-3.5 w-3.5" />
            Turnaround Speed
          </TabsTrigger>
          <TabsTrigger value="revocations" className="gap-2 text-xs">
            <AlertTriangle className="h-3.5 w-3.5" />
            Revoke & Drop-off
          </TabsTrigger>
        </TabsList>

        {/* TAB 1: LOGINS & ACTIVITY */}
        <TabsContent value="logins" className="mt-4">
          <Card className="rounded-lg shadow-none">
            <CardHeader className="p-4 pb-2">
              <CardTitle className="text-base font-semibold">Continuous Staff Logins & Presence</CardTitle>
              <CardDescription className="text-xs">
                Staff members sorted by most recent sign-in activity.
              </CardDescription>
            </CardHeader>
            <CardContent className="p-0">
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead className="border-b bg-muted/40 text-muted-foreground">
                    <tr>
                      <th className="px-4 py-2.5 font-medium">Staff Member</th>
                      <th className="px-4 py-2.5 font-medium">Location</th>
                      <th className="px-4 py-2.5 font-medium">Status</th>
                      <th className="px-4 py-2.5 font-medium">Lifetime Logins</th>
                      <th className="px-4 py-2.5 font-medium">Last Signed In</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y">
                    {filteredLogins.length === 0 ? (
                      <tr>
                        <td colSpan={5} className="p-6 text-center text-muted-foreground">
                          No staff sign-in activity recorded yet.
                        </td>
                      </tr>
                    ) : (
                      filteredLogins.map((s) => (
                        <tr key={s.staffId} className="hover:bg-muted/30">
                          <td className="px-4 py-3">
                            <div className="font-semibold text-foreground">{s.fullName}</div>
                            <div className="text-[11px] text-muted-foreground font-mono">{s.mobileNumber}</div>
                          </td>
                          <td className="px-4 py-3">
                            <div>{s.panchayathName}</div>
                            {s.wardNumber ? (
                              <div className="text-[11px] text-muted-foreground">Ward {s.wardNumber}</div>
                            ) : null}
                          </td>
                          <td className="px-4 py-3">
                            {s.isLoggedInToday ? (
                              <Badge className="bg-emerald-600 hover:bg-emerald-600 text-white text-[10px]">
                                Active Today
                              </Badge>
                            ) : s.isLoggedInThisWeek ? (
                              <Badge variant="secondary" className="text-[10px]">
                                This Week
                              </Badge>
                            ) : (
                              <Badge variant="outline" className="text-[10px] text-muted-foreground">
                                Inactive
                              </Badge>
                            )}
                          </td>
                          <td className="px-4 py-3 font-semibold tabular-nums">{s.totalLogins}</td>
                          <td className="px-4 py-3 text-muted-foreground">
                            {s.lastSignedInAt
                              ? new Date(s.lastSignedInAt).toLocaleString("en-IN", {
                                  month: "short",
                                  day: "numeric",
                                  hour: "2-digit",
                                  minute: "2-digit",
                                })
                              : "Never"}
                          </td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>
            </CardContent>
          </Card>
        </TabsContent>

        {/* TAB 2: SPEED & TURNAROUND */}
        <TabsContent value="speed" className="mt-4">
          <Card className="rounded-lg shadow-none">
            <CardHeader className="p-4 pb-2">
              <CardTitle className="text-base font-semibold">Completion Speed Leaderboard</CardTitle>
              <CardDescription className="text-xs">
                Average hours elapsed between claiming a job and marking it completed.
              </CardDescription>
            </CardHeader>
            <CardContent className="p-0">
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead className="border-b bg-muted/40 text-muted-foreground">
                    <tr>
                      <th className="px-4 py-2.5 font-medium">Staff Member</th>
                      <th className="px-4 py-2.5 font-medium">Jobs Completed</th>
                      <th className="px-4 py-2.5 font-medium">Avg Turnaround</th>
                      <th className="px-4 py-2.5 font-medium">Fastest Completion</th>
                      <th className="px-4 py-2.5 font-medium">Slowest Completion</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y">
                    {filteredSpeed.length === 0 ? (
                      <tr>
                        <td colSpan={5} className="p-6 text-center text-muted-foreground">
                          No completed jobs to calculate turnaround speed.
                        </td>
                      </tr>
                    ) : (
                      filteredSpeed.map((s) => (
                        <tr key={s.staffId} className="hover:bg-muted/30">
                          <td className="px-4 py-3">
                            <div className="font-semibold text-foreground">{s.fullName}</div>
                            <div className="text-[11px] text-muted-foreground font-mono">{s.mobileNumber}</div>
                          </td>
                          <td className="px-4 py-3 font-semibold tabular-nums">{s.completedJobsCount}</td>
                          <td className="px-4 py-3">
                            <Badge
                              variant="outline"
                              className={
                                s.avgTurnaroundHours <= 12
                                  ? "border-emerald-500 text-emerald-600 bg-emerald-50 dark:bg-emerald-950/30"
                                  : "border-blue-500 text-blue-600"
                              }
                            >
                              {s.avgTurnaroundHours} hrs
                            </Badge>
                          </td>
                          <td className="px-4 py-3 text-muted-foreground">
                            {s.fastestHours !== null ? `${s.fastestHours} hrs` : "—"}
                          </td>
                          <td className="px-4 py-3 text-muted-foreground">
                            {s.slowestHours !== null ? `${s.slowestHours} hrs` : "—"}
                          </td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>
            </CardContent>
          </Card>
        </TabsContent>

        {/* TAB 3: REVOCATIONS & DROP-OFFS */}
        <TabsContent value="revocations" className="mt-4">
          <Card className="rounded-lg shadow-none">
            <CardHeader className="p-4 pb-2">
              <CardTitle className="text-base font-semibold">Claim Revocations & Drop-off Rates</CardTitle>
              <CardDescription className="text-xs">
                Staff members with high claim release rates or unable-to-complete flags.
              </CardDescription>
            </CardHeader>
            <CardContent className="p-0">
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead className="border-b bg-muted/40 text-muted-foreground">
                    <tr>
                      <th className="px-4 py-2.5 font-medium">Staff Member</th>
                      <th className="px-4 py-2.5 font-medium">Total Claimed</th>
                      <th className="px-4 py-2.5 font-medium">Completed</th>
                      <th className="px-4 py-2.5 font-medium">Revoked / Released</th>
                      <th className="px-4 py-2.5 font-medium">Revoke Rate</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y">
                    {filteredRevoke.length === 0 ? (
                      <tr>
                        <td colSpan={5} className="p-6 text-center text-muted-foreground">
                          No claims or revocations on record.
                        </td>
                      </tr>
                    ) : (
                      filteredRevoke.map((s) => (
                        <tr key={s.staffId} className="hover:bg-muted/30">
                          <td className="px-4 py-3">
                            <div className="font-semibold text-foreground">{s.fullName}</div>
                            <div className="text-[11px] text-muted-foreground font-mono">{s.mobileNumber}</div>
                          </td>
                          <td className="px-4 py-3 font-semibold tabular-nums">{s.totalClaims}</td>
                          <td className="px-4 py-3 text-emerald-600 font-semibold tabular-nums">
                            {s.completedCount}
                          </td>
                          <td className="px-4 py-3 text-amber-600 tabular-nums">
                            {s.revokedCount + s.unableToCompleteCount}
                          </td>
                          <td className="px-4 py-3">
                            <Badge
                              variant="outline"
                              className={
                                s.revokeRatePct > 30
                                  ? "border-red-500 text-red-600 bg-red-50 dark:bg-red-950/30"
                                  : s.revokeRatePct > 15
                                    ? "border-amber-500 text-amber-600"
                                    : "border-muted text-muted-foreground"
                              }
                            >
                              {s.revokeRatePct}%
                            </Badge>
                          </td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>
    </div>
  );
}
