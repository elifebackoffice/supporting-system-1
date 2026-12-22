import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { useState, useEffect } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import {
  listStaffJobs,
  claimJob,
  updateStaffJobStatus,
  revokeStaffJobClaim,
  getStaffWallet,
  getStaffWalletTransactions,
  type StaffJob,
  type WalletTransactionItem,
} from "@/lib/jobs.functions";
import type { StaffWorkStatus } from "@/lib/jobs.types";
import { getStaffRevokeAction } from "@/lib/job-utils";
import {
  getStaffProfileDetails,
  updateStaffOwnProfile,
  listMyStaffSkills,
  addMyStaffSkill,
  removeMyStaffSkill,
} from "@/lib/backoffice.functions";
import {
  listStaffNotifications,
  markStaffNotificationRead,
  getMissedJobsAlerts,
  type StaffNotificationItem,
  type MissedJobAlert,
} from "@/lib/notifications.functions";

import { supabase } from "@/integrations/supabase/client";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import {
  Briefcase,
    Building2,
  MapPin,
  Calendar,
  Phone,
  User,
  CheckCircle2,
  Clock,
  Clock3,
  Loader2,
  Filter,
  Lock,
  LogOut,
  Layers,
  Wallet,
  Coins,
  IndianRupee,
  Award,
  Sparkles,
  Check,
  ChevronRight,
  History,
  ArrowUpRight,
    Bell,
  AlertCircle,
  Inbox,

  RotateCw,
  Camera,
  Maximize2,
  Plus,
  X,
  MessageSquare,
  Undo2,
} from "lucide-react";

import { toast } from "sonner";

export const Route = createFileRoute("/staff/")({
  component: StaffDashboardPage,
  head: () => ({
    meta: [
      { title: "Staff Dashboard | Employment Portal" },
      { name: "description", content: "View and claim targeted staff job opportunities." },
      { property: "og:title", content: "Staff Dashboard | Employment Portal" },
      { property: "og:description", content: "View and claim targeted staff job opportunities." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
});

function JobPaymentDetails({ job }: { job: StaffJob }) {
  const hasCash = job.cash_reward_amount !== null && job.cash_reward_amount !== undefined;
  const isVariable = Boolean(job.cash_reward_variable);
  const points = job.points_reward ?? 0;
  const hasAnyReward = hasCash || isVariable || points > 0;

  return (
    <div className="rounded-md border border-border/60 bg-muted/20 p-2.5 space-y-1.5">
      <div className="flex items-center justify-between text-xs font-medium text-foreground">
        <span className="flex items-center gap-1 text-muted-foreground">
          <Coins className="h-3.5 w-3.5 text-primary" />
          Payment / Reward
        </span>
      </div>
      <div className="flex flex-wrap items-center gap-1.5 pt-0.5">
        {hasCash && (
          <Badge variant="secondary" className="gap-1 bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border border-emerald-500/30 text-xs font-bold px-2 py-0.5">
            <IndianRupee className="h-3.5 w-3.5" />
            <span>₹{job.cash_reward_amount?.toLocaleString()}</span>
          </Badge>
        )}
        {isVariable && (
          <Badge
            variant="outline"
            className="border-sky-600/30 bg-sky-50 text-sky-700 text-[11px] font-semibold dark:bg-sky-950/40 dark:text-sky-400"
          >
            Variable Cash
          </Badge>
        )}
        {points > 0 && (
          <Badge variant="secondary" className="gap-1 bg-amber-500/15 text-amber-700 dark:text-amber-300 border border-amber-500/30 text-xs font-bold px-2 py-0.5">
            <Award className="h-3.5 w-3.5" />
            <span>{points.toLocaleString()} Points</span>
          </Badge>
        )}
        {!hasAnyReward && (
          <span className="text-[11px] text-muted-foreground italic">No reward specified</span>
        )}
      </div>

      {job.reward_approved_at && (
        <div className="text-[10px] text-emerald-600 dark:text-emerald-400 font-medium pt-1 border-t border-border/40 flex items-center justify-between">
          <span>Reward Credited:</span>
          <span>
            {job.approved_cash_amount ? `₹${job.approved_cash_amount} ` : ""}
            {job.approved_points_amount ? `${job.approved_points_amount} Pts` : ""}
          </span>
        </div>
      )}
    </div>
  );
}
function StaffJobCard({
  job,
  onClaim,
  isClaiming,
}: {
  job: StaffJob;
  onClaim: (id: string) => void;
  isClaiming: boolean;
}) {
   const remainingSlots = Math.max(0, job.available_slots - job.current_applied_count);

  return (
    <Card className="flex flex-col justify-between border-2 border-emerald-500/30 bg-gradient-to-b from-card via-card to-emerald-500/10 shadow-sm transition-all duration-200 hover:shadow-lg hover:border-emerald-500/50 rounded-xl overflow-hidden dark:from-card dark:to-emerald-950/20 dark:border-emerald-500/30">
      <CardHeader className="pb-2.5 bg-gradient-to-r from-emerald-500/10 via-muted/20 to-transparent border-b border-border/40">
        <div className="flex items-start justify-between gap-2">
          <div className="space-y-1">
            <CardTitle className="text-base font-bold leading-snug">{job.title}</CardTitle>
            {job.department_name && (
              <Badge variant="outline" className="border-emerald-500/40 text-emerald-700 dark:text-emerald-400 bg-emerald-500/10 text-[10px] gap-1 px-1.5 py-0">
                <Building2 className="size-2.5" />
                {job.department_name}
              </Badge>
            )}
          </div>
          <Badge variant={remainingSlots > 0 ? "secondary" : "destructive"} className="shrink-0 text-xs font-semibold">
            {remainingSlots > 0 ? `${remainingSlots} slot${remainingSlots > 1 ? "s" : ""} left` : "Filled"}
          </Badge>
        </div>
        <CardDescription className="line-clamp-2 text-xs text-muted-foreground mt-1">
          {job.short_description}
        </CardDescription>
      </CardHeader>


             <div className="flex items-start justify-between gap-2">
          <div className="space-y-1">
            <CardTitle className="text-base font-bold leading-snug">{job.title}</CardTitle>
            {job.department_name && (
              <Badge variant="outline" className="border-emerald-500/40 text-emerald-700 dark:text-emerald-400 bg-emerald-500/10 text-[10px] gap-1 px-1.5 py-0">
                <Building2 className="size-2.5" />
                {job.department_name}
              </Badge>
            )}
          </div>
          <Badge variant={remainingSlots > 0 ? "secondary" : "destructive"} className="shrink-0 text-xs font-semibold">
            {remainingSlots > 0 ? `${remainingSlots} slot${remainingSlots > 1 ? "s" : ""} left` : "Filled"}
          </Badge>
        </div>
 

      <CardContent className="space-y-3 pb-3 text-xs">
        {/* Highlighted Start and End Dates with Emerald/Green Theme */}
        <div className="flex items-center justify-between rounded-lg border border-emerald-500/25 bg-emerald-500/10 px-2.5 py-1.5 text-xs font-medium dark:bg-emerald-950/30 dark:border-emerald-500/30">
          <div className="flex items-center gap-1.5 text-emerald-600 dark:text-emerald-400 font-semibold">
            <Calendar className="h-3.5 w-3.5 shrink-0" />
            <span className="text-[11px] uppercase tracking-wider">Duration</span>
          </div>
          <div className="flex items-center gap-1.5 text-xs font-semibold">
            <span className="rounded bg-background px-1.5 py-0.5 border border-border/80 shadow-xs text-foreground">
              {new Date(job.start_date).toLocaleDateString()}
            </span>
            <span className="text-muted-foreground font-normal text-[11px]">to</span>
            <span className="rounded bg-background px-1.5 py-0.5 border border-emerald-500/40 shadow-xs text-emerald-600 dark:text-emerald-400 font-bold">
              {new Date(job.end_date).toLocaleDateString()}
            </span>
          </div>
        </div>

        {/* Location */}
        <div className="flex items-center gap-1.5 text-muted-foreground">
          <MapPin className="h-3.5 w-3.5 shrink-0 text-emerald-600 dark:text-emerald-400" />
          <span className="truncate">{job.location}</span>
        </div>

        {/* Payment / Reward Details */}
        <JobPaymentDetails job={job} />
      </CardContent>

      <CardFooter className="pt-2 border-t border-border/40">
        <Button
          className="w-full bg-emerald-600 text-white hover:bg-emerald-700 shadow-sm"
          size="sm"
          onClick={() => onClaim(job.id)}
          disabled={isClaiming || remainingSlots === 0}
        >
          {isClaiming ? (
            <>
              <Loader2 className="mr-1.5 h-3.5 w-3.5 animate-spin" />
              Claiming...
            </>
          ) : (
            "Interested (Claim Slot)"
          )}
        </Button>
           </CardFooter>
    </Card>
  );
}

function JobDurationCounter({

  claimedAt,
  completedAt,
  isCompleted,
}: {
  claimedAt?: string | null;
  completedAt?: string | null;
  isCompleted: boolean;
}) {
  const [now, setNow] = useState<Date>(() => new Date());

  useEffect(() => {
    if (isCompleted || !claimedAt) return;
    const interval = setInterval(() => setNow(new Date()), 1000);
    return () => clearInterval(interval);
  }, [isCompleted, claimedAt]);

  if (!claimedAt) return null;

  const start = new Date(claimedAt).getTime();
  const end = isCompleted && completedAt ? new Date(completedAt).getTime() : now.getTime();
  const diffMs = Math.max(0, end - start);

  const totalSeconds = Math.floor(diffMs / 1000);
  const days = Math.floor(totalSeconds / 86400);
  const hours = Math.floor((totalSeconds % 86400) / 3600);
  const minutes = Math.floor((totalSeconds % 3600) / 60);
  const seconds = totalSeconds % 60;

  const pad = (n: number) => String(n).padStart(2, "0");

  if (isCompleted) {
    return (
      <div className="rounded-xl border border-emerald-500/30 bg-gradient-to-r from-emerald-500/10 via-teal-500/10 to-emerald-500/5 p-3 shadow-sm dark:from-emerald-950/40 dark:to-teal-950/30">
        <div className="flex items-center justify-between gap-2 mb-1.5">
          <span className="flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-emerald-700 dark:text-emerald-400">
            <CheckCircle2 className="h-4 w-4 text-emerald-600 dark:text-emerald-400" />
            Total Work Duration
          </span>
          <Badge className="bg-emerald-600 hover:bg-emerald-700 text-white font-semibold text-[10px] px-2 py-0.5">
            Finished
          </Badge>
        </div>
        <div className="flex items-baseline justify-center gap-2 py-1 font-mono">
          {days > 0 && (
            <div className="flex items-baseline gap-0.5 text-emerald-800 dark:text-emerald-300">
              <span className="text-xl font-black">{days}</span>
              <span className="text-xs font-semibold text-muted-foreground uppercase">d</span>
            </div>
          )}
          <span className="text-2xl font-black tracking-widest text-emerald-900 dark:text-emerald-200">
            {pad(hours)}:{pad(minutes)}:{pad(seconds)}
          </span>
        </div>
      </div>
    );
  }

  return (
    <div className="rounded-xl border-2 border-indigo-500/30 bg-gradient-to-br from-indigo-500/10 via-purple-500/10 to-pink-500/5 p-3.5 shadow-sm dark:from-indigo-950/40 dark:via-purple-950/40 dark:to-pink-950/20">
      {/* Top Header Label */}
      <div className="flex items-center justify-between gap-2 mb-2">
        <div className="flex items-center gap-2">
          <span className="relative flex h-2.5 w-2.5">
            <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-rose-400 opacity-75" />
            <span className="relative inline-flex rounded-full h-2.5 w-2.5 bg-rose-500" />
          </span>
          <span className="text-[11px] font-black tracking-wider uppercase text-indigo-700 dark:text-indigo-300 flex items-center gap-1">
            <Clock className="h-3.5 w-3.5" /> Time Elapsed
          </span>
        </div>
        <span className="text-[10px] font-semibold text-muted-foreground bg-background/80 dark:bg-card/80 px-2 py-0.5 rounded-full border border-border/50">
          Live Counting
        </span>
      </div>

      {/* Stopwatch Counter Display */}
      <div className="flex items-center justify-center gap-2">
        {days > 0 && (
          <div className="flex flex-col items-center justify-center rounded-lg bg-indigo-600 dark:bg-indigo-500 text-white px-2.5 py-1 min-w-[48px] shadow-sm">
            <span className="text-lg font-black font-mono leading-tight">{days}</span>
            <span className="text-[9px] font-bold uppercase tracking-wider opacity-90">Days</span>
          </div>
        )}

        <div className="flex items-center gap-1.5 rounded-xl bg-background/90 dark:bg-card/90 px-3.5 py-2 border border-indigo-500/20 shadow-inner">
          {/* Hours */}
          <div className="flex flex-col items-center min-w-[32px]">
            <span className="text-xl sm:text-2xl font-black font-mono leading-none text-foreground">
              {pad(hours)}
            </span>
            <span className="text-[8px] font-semibold text-muted-foreground uppercase tracking-widest mt-0.5">
              HRS
            </span>
          </div>

          <span className="text-xl font-bold text-indigo-500 animate-pulse pb-2">:</span>

          {/* Minutes */}
          <div className="flex flex-col items-center min-w-[32px]">
            <span className="text-xl sm:text-2xl font-black font-mono leading-none text-foreground">
              {pad(minutes)}
            </span>
            <span className="text-[8px] font-semibold text-muted-foreground uppercase tracking-widest mt-0.5">
              MIN
            </span>
          </div>

          <span className="text-xl font-bold text-pink-500 animate-pulse pb-2">:</span>

          {/* Seconds */}
          <div className="flex flex-col items-center min-w-[32px]">
            <span className="text-xl sm:text-2xl font-black font-mono leading-none text-pink-600 dark:text-pink-400">
              {pad(seconds)}
            </span>
            <span className="text-[8px] font-semibold text-pink-600/80 dark:text-pink-400/80 uppercase tracking-widest mt-0.5">
              SEC
            </span>
          </div>
        </div>
      </div>
    </div>
  );
}

function ClaimedJobCard({
  job,
  tab,
  onOpenRemarks,
  onMarkCompleted,
  onRevoke,
}: {
  job: StaffJob;
  tab: "claimed" | "completed";
  onOpenRemarks: (job: StaffJob) => void;
  onMarkCompleted?: (job: StaffJob) => void;
  onRevoke: (job: StaffJob) => void;
}) {
  const isCompleted = tab === "completed" || job.work_status === "completed";

    return (
    <Card
      id={`job-${job.id}`}
      className="flex flex-col justify-between border-2 border-blue-500/30 bg-gradient-to-b from-card via-card to-blue-500/10 shadow-sm transition-all duration-200 hover:shadow-lg hover:border-blue-500/50 rounded-xl overflow-hidden dark:from-card dark:to-blue-950/20 dark:border-blue-400/30"
    >
      <CardHeader className="pb-2.5 bg-gradient-to-r from-blue-500/10 via-muted/20 to-transparent border-b border-border/40">
        <div className="flex items-start justify-between gap-2">
          <div className="space-y-1">
            <CardTitle className="text-base font-bold leading-snug">{job.title}</CardTitle>
            {job.department_name && (
              <Badge variant="outline" className="border-blue-500/40 text-blue-700 dark:text-blue-400 bg-blue-500/10 text-[10px] gap-1 px-1.5 py-0">
                <Building2 className="size-2.5" />
                {job.department_name}
              </Badge>
            )}
          </div>
          {isCompleted ? (
            <Badge variant="outline" className="border-emerald-600 bg-emerald-100 text-emerald-800 text-xs font-bold dark:bg-emerald-950/60 dark:text-emerald-300">
              <Check className="mr-1 h-3.5 w-3.5" /> Completed
            </Badge>
          ) : (
            <Badge className="bg-blue-600 text-white text-xs font-bold hover:bg-blue-700 shadow-sm">
              <CheckCircle2 className="mr-1 h-3.5 w-3.5" /> In Progress
            </Badge>
          )}
        </div>
        <CardDescription className="line-clamp-2 text-xs text-muted-foreground mt-1">
          {job.short_description}
        </CardDescription>
      </CardHeader>


        <div className="flex items-start justify-between gap-2">
          <div className="space-y-1">
            <CardTitle className="text-base font-bold leading-snug">{job.title}</CardTitle>
            {job.department_name && (
              <Badge variant="outline" className="border-blue-500/40 text-blue-700 dark:text-blue-400 bg-blue-500/10 text-[10px] gap-1 px-1.5 py-0">
                <Building2 className="size-2.5" />
                {job.department_name}
              </Badge>
            )}
          </div>
          {isCompleted ? (

      
      <CardContent className="space-y-3 pb-3 text-xs">
        {/* Highlighted Start and End Dates with Blue Theme */}
        <div className="flex items-center justify-between rounded-lg border border-blue-500/25 bg-blue-500/10 px-2.5 py-1.5 text-xs font-medium dark:bg-blue-950/30 dark:border-blue-400/30">
          <div className="flex items-center gap-1.5 text-blue-600 dark:text-blue-400 font-semibold">
            <Calendar className="h-3.5 w-3.5 shrink-0" />
            <span className="text-[11px] uppercase tracking-wider">Duration</span>
          </div>
          <div className="flex items-center gap-1.5 text-xs font-semibold">
            <span className="rounded bg-background px-1.5 py-0.5 border border-border/80 shadow-xs text-foreground">
              {new Date(job.start_date).toLocaleDateString()}
            </span>
            <span className="text-muted-foreground font-normal text-[11px]">to</span>
            <span className="rounded bg-background px-1.5 py-0.5 border border-blue-500/40 shadow-xs text-blue-600 dark:text-blue-400 font-bold">
              {new Date(job.end_date).toLocaleDateString()}
            </span>
          </div>
        </div>

        {/* Location */}
        <div className="flex items-center gap-1.5 text-muted-foreground">
          <MapPin className="h-3.5 w-3.5 shrink-0 text-blue-600 dark:text-blue-400" />
          <span className="truncate">{job.location}</span>
        </div>

        {/* Revealed Private Details */}
        {job.details ? (
          <div className="rounded-lg border border-blue-500/20 bg-blue-500/5 p-3.5 space-y-2.5 text-foreground overflow-hidden w-full min-w-0 dark:border-blue-400/20 dark:bg-blue-950/20">
            <div className="flex items-center justify-between gap-2 border-b border-blue-500/10 pb-1.5 dark:border-blue-400/10">
              <p className="font-semibold text-blue-600 dark:text-blue-400 text-[11px] uppercase tracking-wider flex items-center gap-1.5">
                <Lock className="h-3 w-3 shrink-0" />
                Confidential Job Details
              </p>
            </div>

            {job.details.job_explanation && (
              <div className="text-xs text-muted-foreground leading-relaxed whitespace-pre-wrap break-words max-h-48 overflow-y-auto rounded bg-background/50 p-2 border border-border/40">
                {job.details.job_explanation}
              </div>
            )}

                       {/* Confidential Contacts List */}
            <div className="pt-1 space-y-1.5 text-xs">
              {job.details.contacts && job.details.contacts.length > 0 ? (
                job.details.contacts.map((contact, idx) => (
                  <div
                    key={idx}
                    className="flex flex-wrap items-center justify-between gap-1.5 border-t border-border/40 pt-1.5 first:border-0 first:pt-0"
                  >
                    <div className="flex items-center gap-1.5 min-w-0">
                      <User className="h-3.5 w-3.5 text-muted-foreground shrink-0" />
                      <span className="font-medium truncate">{contact.name}</span>
                    </div>
                    {contact.phone && (
                      <div className="flex items-center gap-1.5 shrink-0">
                        <Phone className="h-3.5 w-3.5 text-muted-foreground shrink-0" />
                        <a
                          href={`tel:${contact.phone}`}
                          className="font-mono font-medium text-blue-600 dark:text-blue-400 hover:underline"
                        >
                          {contact.phone}
                        </a>
                      </div>
                    )}
                  </div>
                ))
              ) : (
                <>
                  {job.details.contact_person_name && (
                    <div className="flex items-center gap-2 min-w-0">
                      <User className="h-3.5 w-3.5 text-muted-foreground shrink-0" />
                      <span className="font-medium truncate">{job.details.contact_person_name}</span>
                    </div>
                  )}
                  {job.details.contact_phone_number && (
                    <div className="flex items-center gap-2 min-w-0">
                      <Phone className="h-3.5 w-3.5 text-muted-foreground shrink-0" />
                      <a
                        href={`tel:${job.details.contact_phone_number}`}
                        className="font-medium text-blue-600 dark:text-blue-400 hover:underline truncate"
                      >
                        {job.details.contact_phone_number}
                      </a>
                    </div>
                  )}
                </>
              )}
            </div>
          </div>
        ) : (
          <div className="rounded-md border bg-muted/40 p-2.5 text-xs text-muted-foreground">
            Detailed instructions and contact information will appear here when available.
          </div>
        )}

        {/* Payment / Reward Details */}
        <JobPaymentDetails job={job} />

        {/* Live Elapsed Time Counter */}
        <JobDurationCounter
          claimedAt={job.claimed_at ?? null}
          completedAt={job.status_updated_at ?? null}
          isCompleted={isCompleted}
        />

        {/* Work Status & Notes */}
        <div className="rounded-md border border-border/60 bg-muted/20 p-2.5 space-y-1.5">
          <div className="flex items-center justify-between text-xs">
            <span className="text-muted-foreground">Work Status:</span>
            <Badge variant="secondary" className="capitalize text-[11px]">
              {job.work_status ? job.work_status.replace("_", " ") : "Assigned"}
            </Badge>
          </div>
          {job.remarks && (
            <div className="text-[11px] text-muted-foreground">
              <span className="font-medium text-foreground">Notes:</span> {job.remarks}
            </div>
          )}
          {job.status_updated_at && (
            <div className="flex items-center gap-1 text-[10px] text-muted-foreground">
              <Clock3 className="h-3 w-3" />
              Updated {new Date(job.status_updated_at).toLocaleDateString()}
            </div>
          )}
        </div>
      </CardContent>


      <CardFooter className="pt-2 border-t border-border/40 grid grid-cols-1 gap-2">
        {tab === "claimed" ? (
          <div className="grid grid-cols-3 gap-1.5 w-full">
            {/* 1. Remarks */}
            <Button
              variant="outline"
              size="sm"
              className="text-xs h-8 px-2"
              onClick={() => onOpenRemarks(job)}
            >
              <MessageSquare className="mr-1 h-3.5 w-3.5" />
              Remarks
            </Button>

            {/* 2. Completed */}
            <Button
              variant="default"
              size="sm"
              className="bg-emerald-600 hover:bg-emerald-700 text-white text-xs h-8 px-2"
              onClick={() => onMarkCompleted?.(job)}
            >
              <Check className="mr-1 h-3.5 w-3.5" />
              Completed
            </Button>

            {/* 3. Revoke */}
            <Button
              variant="outline"
              size="sm"
              className="text-destructive hover:bg-destructive/10 text-xs h-8 px-2"
              onClick={() => onRevoke(job)}
            >
              <Undo2 className="mr-1 h-3.5 w-3.5" />
              Revoke
            </Button>
          </div>
        ) : (
          <div className="grid grid-cols-2 gap-2 w-full">
            {/* 1. Remarks */}
            <Button
              variant="outline"
              size="sm"
              className="text-xs h-8"
              onClick={() => onOpenRemarks(job)}
            >
              <MessageSquare className="mr-1.5 h-3.5 w-3.5" />
              Remarks
            </Button>

            {/* 2. Revoke */}
            <Button
              variant="outline"
              size="sm"
              className="text-destructive hover:bg-destructive/10 text-xs h-8"
              onClick={() => onRevoke(job)}
            >
              <Undo2 className="mr-1.5 h-3.5 w-3.5" />
              Revoke
            </Button>
          </div>
        )}
      </CardFooter>
    </Card>
  );
}

function StaffDashboardPage() {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const [checkingAuth, setCheckingAuth] = useState(true);
  const [activeTab, setActiveTab] = useState<"available" | "claimed" | "completed">("available");

  const [profileOpen, setProfileOpen] = useState(false);
  const [lightboxOpen, setLightboxOpen] = useState(false);
  const [uploadingPhoto, setUploadingPhoto] = useState(false);

  const { data: staffProfile, isLoading: loadingProfile } = useQuery({
    queryKey: ["staff-profile-details"],
    queryFn: () => getStaffProfileDetails(),
    enabled: !checkingAuth,
  });
  const [newSkill, setNewSkill] = useState("");
  const listOwnSkills = useServerFn(listMyStaffSkills);
  const addOwnSkill = useServerFn(addMyStaffSkill);
  const removeOwnSkill = useServerFn(removeMyStaffSkill);
  const { data: staffSkills = [], isLoading: loadingStaffSkills } = useQuery({
    queryKey: ["staff-profile-skills"],
    queryFn: () => listOwnSkills(),
    enabled: !checkingAuth,
  });
  const addStaffSkillMutation = useMutation({
    mutationFn: addOwnSkill,
    onSuccess: () => {
      setNewSkill("");
      void queryClient.invalidateQueries({ queryKey: ["staff-profile-skills"] });
      toast.success("Skill added to your profile.");
    },
    onError: (error) => toast.error(error instanceof Error ? error.message : "Could not add skill."),
  });
  const removeStaffSkillMutation = useMutation({
    mutationFn: removeOwnSkill,
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ["staff-profile-skills"] });
      toast.success("Skill removed from your profile.");
    },
    onError: (error) => toast.error(error instanceof Error ? error.message : "Could not remove skill."),
  });

    const [notificationsOpen, setNotificationsOpen] = useState(false);

  const listMyNotifications = useServerFn(listStaffNotifications);
  const markReadFn = useServerFn(markStaffNotificationRead);
  const listMissedJobs = useServerFn(getMissedJobsAlerts);

  const { data: staffNotifications = [], refetch: refetchNotifications } = useQuery({
    queryKey: ["staff-notifications"],
    queryFn: () => listMyNotifications(),
    enabled: !checkingAuth,
  });

  const { data: missedJobs = [] } = useQuery({
    queryKey: ["staff-missed-jobs"],
    queryFn: () => listMissedJobs(),
    enabled: !checkingAuth,
  });

  const markReadMutation = useMutation({
    mutationFn: markReadFn,
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ["staff-notifications"] });
    },
  });

  const unreadCount = staffNotifications.filter((n) => !n.is_read).length;


  const [isEditingProfile, setIsEditingProfile] = useState(false);
  const [editFormData, setEditFormData] = useState({
    avatar_url: "",
    full_address: "",
    whatsapp_number: "",
    marital_status: "married",
    education: "Plus Two",
    work_mode: "both",
    available_device: "both",
    internet_facility: "yes",
    daily_availability: "3-4 Hours",
    previous_experience: "fresher",
    payment_preference: "upi",
    job_preferences: [] as string[],
  });

  function startEditing() {
    if (!staffProfile) return;
    setEditFormData({
      avatar_url: staffProfile.avatar_url || "",
      full_address: staffProfile.full_address || "",
      whatsapp_number: staffProfile.whatsapp_number || "",
      marital_status: staffProfile.marital_status || "married",
      education: staffProfile.education || "Plus Two",
      work_mode: staffProfile.work_mode || "both",
      available_device: staffProfile.available_device || "both",
      internet_facility: staffProfile.internet_facility || "yes",
      daily_availability: staffProfile.daily_availability || "3-4 Hours",
      previous_experience: staffProfile.previous_experience || "fresher",
      payment_preference: staffProfile.payment_preference || "upi",
      job_preferences: Array.isArray(staffProfile.selected_categories) ? staffProfile.selected_categories : [],
    });
    setIsEditingProfile(true);
  }

  async function handlePhotoSelected(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;

    if (file.size > 5 * 1024 * 1024) {
      toast.error("Please select an image smaller than 5MB.");
      return;
    }

    try {
      setUploadingPhoto(true);

      const compressedBlob = await new Promise<Blob>((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = (event) => {
          const img = new Image();
          img.onload = () => {
            const canvas = document.createElement("canvas");
            let width = img.width;
            let height = img.height;
            const maxDim = 800;
            if (width > maxDim || height > maxDim) {
              if (width > height) {
                height = Math.round((height * maxDim) / width);
                width = maxDim;
              } else {
                width = Math.round((width * maxDim) / height);
                height = maxDim;
              }
            }
            canvas.width = width;
            canvas.height = height;
            const ctx = canvas.getContext("2d");
            if (!ctx) return reject(new Error("Canvas context error"));
            ctx.drawImage(img, 0, 0, width, height);
            canvas.toBlob(
              (blob) => {
                if (blob) resolve(blob);
                else reject(new Error("Compression failed"));
              },
              "image/jpeg",
              0.85,
            );
          };
          img.onerror = () => reject(new Error("Failed to load image"));
          img.src = event.target?.result as string;
        };
        reader.onerror = () => reject(new Error("Failed to read file"));
        reader.readAsDataURL(file);
      });

      const { data: authData } = await supabase.auth.getUser();
      const userId = authData?.user?.id;
      if (!userId) throw new Error("Not authenticated");

      const filePath = `${userId}/avatar-${Date.now()}.jpg`;
      const { error: uploadError } = await supabase.storage
        .from("staff-profile-images")
        .upload(filePath, compressedBlob, {
          upsert: true,
          contentType: "image/jpeg",
        });

      if (uploadError) throw uploadError;

      const { data: signedData, error: signError } = await supabase.storage
        .from("staff-profile-images")
        .createSignedUrl(filePath, 60 * 60 * 24 * 365);

      if (signError || !signedData?.signedUrl) throw signError || new Error("Failed to get photo URL");

      setEditFormData((prev) => ({ ...prev, avatar_url: signedData.signedUrl }));
      toast.success("Photo uploaded! Click 'Save Changes' to update your profile.");
    } catch (err: any) {
      toast.error(err.message || "Failed to upload photo.");
    } finally {
      setUploadingPhoto(false);
    }
  }

  const saveProfileMutation = useMutation({
    mutationFn: () => updateStaffOwnProfile({ data: editFormData }),
    onSuccess: () => {
      toast.success("Profile updated successfully!");
      setIsEditingProfile(false);
      queryClient.invalidateQueries({ queryKey: ["staff-profile-details"] });
    },
    onError: (err: any) => {
      toast.error(err.message || "Failed to update profile.");
    },
  });

  const [viewingJob, setViewingJob] = useState<StaffJob | null>(null);

  function handleViewJobDetails(jobId: string) {
    setWalletModalType(null);
    const job = jobs.find((j) => j.id === jobId);
    if (job) {
      setTimeout(() => setViewingJob(job), 100);
    } else {
      toast.info("Job details not found in the current list.");
    }
  }

  const [selectedJob, setSelectedJob] = useState<StaffJob | null>(null);
  const isRevokingCompleted =
    getStaffRevokeAction(selectedJob?.work_status) === "move-to-claimed";
  const [remarksDialogOpen, setRemarksDialogOpen] = useState(false);
  const [revokeDialogOpen, setRevokeDialogOpen] = useState(false);
  const [remarks, setRemarks] = useState("");

  const [walletModalType, setWalletModalType] = useState<"cash" | "points" | null>(null);

const [completeDialogOpen, setCompleteDialogOpen] = useState(false);
const [completingJob, setCompletingJob] = useState<StaffJob | null>(null);
const [completionRemarks, setCompletionRemarks] = useState("");

const handleOpenCompleteDialog = (job: StaffJob) => {
  setCompletingJob(job);
  setCompletionRemarks(job.remarks ?? "");
  setCompleteDialogOpen(true);
};


  useEffect(() => {
    async function checkAuth() {
      const {
        data: { session },
      } = await supabase.auth.getSession();
      if (!session) {
        navigate({ to: "/staff/login" });
        return;
      }
      setCheckingAuth(false);
    }
    checkAuth();
  }, [navigate]);

  const {
    data: jobs = [],
    isLoading,
    isRefetching,
    refetch,
  } = useQuery({
    queryKey: ["staff-jobs"],
    queryFn: () => listStaffJobs(),
    enabled: !checkingAuth,
    staleTime: 10_000,
  });

  const { data: wallet } = useQuery({
    queryKey: ["staff-wallet"],
    queryFn: () => getStaffWallet(),
    enabled: !checkingAuth,
    staleTime: 30_000,
  });

  const {
    data: transactions = [],
    isLoading: loadingTransactions,
  } = useQuery<WalletTransactionItem[]>({
    queryKey: ["staff-wallet-transactions"],
    queryFn: () => getStaffWalletTransactions(),
    enabled: !checkingAuth && walletModalType !== null,
  });

  const claimMutation = useMutation({
    mutationFn: (jobId: string) => claimJob({ data: { job_id: jobId } }),
    onSuccess: async (res: any) => {
      if (res?.status === "claimed") {
        toast.success("Job slot claimed! Contact details are revealed below.");
        await queryClient.invalidateQueries({ queryKey: ["staff-jobs"] });
        setActiveTab("claimed");
      } else if (res?.status === "already_claimed") {
        toast.info("You have already claimed a slot for this job.");
        setActiveTab("claimed");
      } else if (res?.status === "full") {
        toast.error("Sorry, all available slots for this job have been filled.");
        await queryClient.invalidateQueries({ queryKey: ["staff-jobs"] });
      } else if (res?.status === "closed") {
        toast.error("This job is no longer accepting claims.");
        await queryClient.invalidateQueries({ queryKey: ["staff-jobs"] });
      } else {
        toast.error(`Unable to claim slot: ${res?.status ?? "unknown"}`);
      }
    },
    onError: (err: any) => {
      toast.error(err.message || "Failed to claim job slot.");
    },
  });

  const updateJobStatus = useServerFn(updateStaffJobStatus);
  const revokeJob = useServerFn(revokeStaffJobClaim);

 const markCompletedMutation = useMutation({
  mutationFn: ({ jobId, remarks }: { jobId: string; remarks: string }) =>
    updateJobStatus({
      data: {
        jobId,
        workStatus: "completed",
        remarks: remarks.trim(),
      },
    }),
  onSuccess: () => {
    toast.success("Job marked as completed with remarks!");
    void queryClient.invalidateQueries({ queryKey: ["staff-jobs"] });
    setCompleteDialogOpen(false);
    setCompletingJob(null);
    setCompletionRemarks("");
    setActiveTab("completed");
  },
  onError: (err: any) => {
    toast.error(err.message || "Failed to mark job as completed.");
  },
});


  const saveRemarksMutation = useMutation({
    mutationFn: ({ jobId, text }: { jobId: string; text: string }) =>
      updateJobStatus({
        data: {
          jobId,
          workStatus: (selectedJob?.work_status as StaffWorkStatus) ?? "assigned",
          remarks: text,
        },
      }),
    onSuccess: () => {
      toast.success("Remarks updated successfully.");
      void queryClient.invalidateQueries({ queryKey: ["staff-jobs"] });
      setRemarksDialogOpen(false);
      setSelectedJob(null);
    },
    onError: (err: any) => {
      toast.error(err.message || "Failed to update remarks.");
    },
  });

  const revokeJobMutation = useMutation({
    mutationFn: (jobId: string) => revokeJob({ data: { jobId } }),
    onSuccess: () => {
      toast.success("Job claim revoked. The slot is available again.");
      void queryClient.invalidateQueries({ queryKey: ["staff-jobs"] });
      setRevokeDialogOpen(false);
      setSelectedJob(null);
    },
    onError: (err: any) => {
      toast.error(err.message || "Failed to revoke job claim.");
    },
  });

  const revertToClaimedMutation = useMutation({
    mutationFn: (jobId: string) =>
      updateJobStatus({
        data: {
          jobId,
          workStatus: "assigned",
        },
      }),
    onSuccess: () => {
      toast.success("Job moved back to Claimed tab.");
      void queryClient.invalidateQueries({ queryKey: ["staff-jobs"] });
      setRevokeDialogOpen(false);
      setSelectedJob(null);
      setActiveTab("claimed");
    },
    onError: (err: any) => {
      toast.error(err.message || "Failed to move job back to claimed.");
    },
  });

  function handleOpenRemarks(job: StaffJob) {
    setSelectedJob(job);
    setRemarks(job.remarks ?? "");
    setRemarksDialogOpen(true);
  }

  function handleOpenRevokeDialog(job: StaffJob) {
    setSelectedJob(job);
    setRevokeDialogOpen(true);
  }

  async function handleSignOut() {
    await supabase.auth.signOut();
    navigate({ to: "/staff/login" });
  }

  if (checkingAuth) {
    return (
      <div className="flex min-h-screen items-center justify-center">
        <Loader2 className="mr-2 h-6 w-6 animate-spin text-muted-foreground" />
        <span className="text-muted-foreground">Verifying staff session...</span>
      </div>
    );
  }

  const availableJobs = jobs.filter((j) => !j.is_claimed && j.status === "open");
  const activeClaimedJobs = jobs.filter((j) => j.is_claimed && j.work_status !== "completed");
  const completedJobs = jobs.filter((j) => j.is_claimed && j.work_status === "completed");

  const filteredTransactions = transactions.filter((t) => t.wallet_type === walletModalType);

  return (
    <div className="min-h-screen bg-background">
      <header className="sticky top-0 z-30 border-b bg-card/95 backdrop-blur supports-[backdrop-filter]:bg-card/80">
        <div className="mx-auto flex h-16 max-w-5xl items-center justify-between px-3 sm:px-4">
          {/* Brand & Status */}
          <div className="min-w-0 pr-2">
            <div className="flex items-center gap-2">
              <h1 className="truncate text-base font-bold tracking-tight text-foreground sm:text-lg">
                Staff Portal
              </h1>
              <Badge
                variant="outline"
                className="hidden border-emerald-500/30 bg-emerald-500/10 text-[10px] text-emerald-600 sm:inline-flex dark:text-emerald-400"
              >
                Active
              </Badge>
            </div>
            <p className="hidden text-xs text-muted-foreground sm:block">
              View matching jobs and manage your assignments
            </p>
          </div>

          {/* Action Controls & Gradient Profile */}
          <div className="flex items-center gap-1.5 sm:gap-2">
            {/* Prominent Gradient Profile Button */}
            <button
              type="button"
              onClick={() => {
                setIsEditingProfile(false);
                setProfileOpen(true);
              }}
              className="group relative flex items-center gap-2 rounded-full border border-purple-500/30 bg-gradient-to-r from-violet-600 via-indigo-600 to-purple-600 p-1 text-white shadow-sm transition-all hover:scale-105 hover:shadow-md hover:ring-2 hover:ring-purple-400/40 active:scale-95 sm:px-3 sm:py-1.5"
              title="Open My Profile"
            >
              <div className="relative">
                {staffProfile?.avatar_url ? (
                  <img
                    src={staffProfile.avatar_url}
                    alt={staffProfile.full_name || "Profile"}
                    className="h-8 w-8 rounded-full object-cover ring-2 ring-white/60 shadow-sm"
                  />
                ) : (
                  <div className="flex h-8 w-8 items-center justify-center rounded-full bg-white/20 text-xs font-bold text-white ring-2 ring-white/40 backdrop-blur-sm">
                    {staffProfile?.full_name ? (
                      staffProfile.full_name.charAt(0).toUpperCase()
                    ) : (
                      <User className="h-4 w-4" />
                    )}
                  </div>
                )}
                {/* Active Indicator Dot */}
                <span className="absolute bottom-0 right-0 h-2.5 w-2.5 rounded-full border-2 border-white bg-emerald-400 shadow-sm" />
              </div>

              <div className="hidden text-left sm:block">
                <p className="text-xs font-semibold leading-none text-white">
                  {staffProfile?.full_name?.split(" ")[0] || "My Profile"}
                </p>
                <p className="text-[10px] text-white/80">View Details</p>
              </div>
            </button>
                          {/* Notification Bell Button */}
            <Button
              variant="outline"
              size="sm"
              onClick={() => setNotificationsOpen(true)}
              className="relative h-9 w-9 p-0 sm:h-9 sm:w-auto sm:px-2.5"
              title="Notifications & Alerts"
            >
              <Bell className="h-3.5 w-3.5 sm:mr-1.5" />
              <span className="hidden sm:inline">Alerts</span>
              {unreadCount > 0 && (
                <span className="absolute -top-1 -right-1 flex h-4 min-w-4 items-center justify-center rounded-full bg-rose-600 px-1 text-[10px] font-bold text-white shadow-sm animate-pulse">
                  {unreadCount}
                </span>
              )}
            </Button>

            
            {/* Refresh Button */}
            <Button
              variant="outline"
              size="sm"
              onClick={() => refetch()}
              disabled={isLoading || isRefetching}
              className="h-9 w-9 p-0 sm:h-9 sm:w-auto sm:px-2.5"
              title="Refresh Jobs"
            >
              <RotateCw className={`h-3.5 w-3.5 ${isRefetching ? "animate-spin" : ""} sm:mr-1.5`} />
              <span className="hidden sm:inline">Refresh</span>
            </Button>

            {/* Sign Out Button */}
            <Button
              variant="ghost"
              size="sm"
              onClick={handleSignOut}
              className="h-9 w-9 p-0 text-muted-foreground hover:text-destructive sm:h-9 sm:w-auto sm:px-2.5"
              title="Sign Out"
            >
              <LogOut className="h-3.5 w-3.5 sm:mr-1.5" />
              <span className="hidden sm:inline">Sign Out</span>
            </Button>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-5xl px-4 py-6">
        {/* Clickable Wallets Grid */}
        <div className="mb-6 grid grid-cols-1 gap-4 sm:grid-cols-2">
          {/* Cash Wallet Card */}
          <Card
            onClick={() => setWalletModalType("cash")}
            className="group relative cursor-pointer border-border/80 bg-gradient-to-br from-card to-muted/20 shadow-sm transition-all hover:border-emerald-500/50 hover:shadow-md"
          >
            <CardHeader className="pb-2">
              <div className="flex items-center justify-between">
                <CardDescription className="flex items-center gap-1.5 text-xs font-medium uppercase tracking-wider text-muted-foreground">
                  <IndianRupee className="h-3.5 w-3.5 text-emerald-600" /> Cash Wallet
                </CardDescription>
                <span className="flex items-center gap-1 text-[11px] font-medium text-emerald-600 opacity-80 group-hover:opacity-100">
                  <History className="h-3 w-3" /> View History <ChevronRight className="h-3 w-3 transition-transform group-hover:translate-x-0.5" />
                </span>
              </div>
              <CardTitle className="text-2xl font-bold tracking-tight text-foreground">
                ₹{wallet?.cash_balance?.toLocaleString("en-IN", { minimumFractionDigits: 2 }) ?? "0.00"}
              </CardTitle>
            </CardHeader>
            <CardContent>
              <p className="text-xs text-muted-foreground">Direct earnings credited upon admin task approval.</p>
            </CardContent>
          </Card>

          {/* Point Wallet Card */}
          <Card
            onClick={() => setWalletModalType("points")}
            className="group relative cursor-pointer border-border/80 bg-gradient-to-br from-card to-muted/20 shadow-sm transition-all hover:border-amber-500/50 hover:shadow-md"
          >
            <CardHeader className="pb-2">
              <div className="flex items-center justify-between">
                <CardDescription className="flex items-center gap-1.5 text-xs font-medium uppercase tracking-wider text-muted-foreground">
                  <Award className="h-3.5 w-3.5 text-amber-500" /> Point Wallet
                </CardDescription>
                <span className="flex items-center gap-1 text-[11px] font-medium text-amber-600 opacity-80 group-hover:opacity-100">
                  <History className="h-3 w-3" /> View History <ChevronRight className="h-3 w-3 transition-transform group-hover:translate-x-0.5" />
                </span>
              </div>
              <CardTitle className="text-2xl font-bold tracking-tight text-foreground">
                {wallet?.point_balance ?? 0} <span className="text-sm font-normal text-muted-foreground">Points</span>
              </CardTitle>
            </CardHeader>
            <CardContent>
              <p className="text-xs text-muted-foreground">Accumulated performance &amp; activity points.</p>
            </CardContent>
          </Card>
        </div>

        {/* Jobs Tabs */}
        <Tabs value={activeTab} onValueChange={(val) => setActiveTab(val as "available" | "claimed" | "completed")}>
          <TabsList className="grid w-full grid-cols-3 sm:w-[480px]">
            <TabsTrigger value="available">
              Available ({availableJobs.length})
            </TabsTrigger>
            <TabsTrigger value="claimed">
              Claimed ({activeClaimedJobs.length})
            </TabsTrigger>
            <TabsTrigger value="completed">
              Completed ({completedJobs.length})
            </TabsTrigger>
          </TabsList>

          {/* Job Details Modal */}
          <Dialog open={!!viewingJob} onOpenChange={(open) => !open && setViewingJob(null)}>
            <DialogContent className="max-w-md">
              <DialogHeader>
                <div className="flex items-center gap-2">
                  <Badge variant="outline" className="text-xs">
                    {viewingJob?.work_status === "completed" ? "Completed Job" : "Claimed Job"}
                  </Badge>
                  {viewingJob?.approved_cash_amount && (
                    <Badge variant="secondary" className="bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 text-xs font-semibold">
                      Paid ₹{viewingJob.approved_cash_amount}
                    </Badge>
                  )}
                </div>
                <DialogTitle className="text-base font-bold text-foreground mt-1">
                  {viewingJob?.title}
                </DialogTitle>
                <DialogDescription className="text-xs text-muted-foreground">
                  {viewingJob?.short_description}
                </DialogDescription>
              </DialogHeader>

              <div className="space-y-3 py-2">
              {viewingJob?.details ? (
                <div className="pt-2 border-t border-border/50 space-y-2">
                      <p className="text-[11px] font-semibold text-muted-foreground uppercase tracking-wide">
                        Contact Person(s)
                      </p>
                      {viewingJob.details.contacts && viewingJob.details.contacts.length > 0 ? (
                        viewingJob.details.contacts.map((contact, idx) => (
                          <div
                            key={idx}
                            className="flex flex-wrap items-center justify-between gap-2 text-xs bg-background/60 rounded p-2 border border-border/30"
                          >
                            <div className="flex items-center gap-1.5">
                              <User className="h-3.5 w-3.5 text-muted-foreground shrink-0" />
                              <span className="font-medium text-foreground">{contact.name}</span>
                            </div>
                            {contact.phone && (
                              <div className="flex items-center gap-1.5">
                                <Phone className="h-3.5 w-3.5 text-muted-foreground shrink-0" />
                                <a
                                  href={`tel:${contact.phone}`}
                                  className="font-mono font-medium text-primary hover:underline"
                                >
                                  {contact.phone}
                                </a>
                              </div>
                            )}
                          </div>
                        ))
                      ) : (
                        <div className="space-y-1">
                          {viewingJob.details.contact_person_name && (
                            <div className="flex items-center gap-1.5">
                              <User className="h-3.5 w-3.5 text-muted-foreground" />
                              <span className="font-medium text-foreground">
                                {viewingJob.details.contact_person_name}
                              </span>
                            </div>
                          )}
                          {viewingJob.details.contact_phone_number && (
                            <div className="flex items-center gap-1.5">
                              <Phone className="h-3.5 w-3.5 text-muted-foreground" />
                              <a
                                href={`tel:${viewingJob.details.contact_phone_number}`}
                                className="font-medium text-primary hover:underline"
                              >
                                {viewingJob.details.contact_phone_number}
                              </a>
                            </div>
                          )}
                        </div>
                      )}
                    </div>

                ) : (
                  <div className="rounded-md border bg-muted/40 p-2.5 text-xs text-muted-foreground">
                    No contact details available.
                  </div>
                )}

                {/* Work Notes / Remarks */}
                {viewingJob?.remarks && (
                  <div className="rounded-md border bg-muted/20 p-2.5 text-xs">
                    <span className="font-medium text-foreground">Completion Notes:</span>
                    <p className="mt-0.5 text-muted-foreground">{viewingJob.remarks}</p>
                  </div>
                )}
              </div>

              <DialogFooter className="flex-row justify-between sm:justify-between gap-2">
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => {
                    const targetJob = viewingJob;
                    setViewingJob(null);
                    setWalletModalType(null);
                    if (targetJob) {
                      setActiveTab(targetJob.work_status === "completed" ? "completed" : "claimed");
                      setTimeout(() => {
                        const el = document.getElementById(`job-${targetJob.id}`);
                        el?.scrollIntoView({ behavior: "smooth", block: "center" });
                      }, 150);
                    }
                  }}
                >
                  View in Tab List
                </Button>
                <Button size="sm" onClick={() => setViewingJob(null)}>
                  Close
                </Button>
              </DialogFooter>
            </DialogContent>
          </Dialog>

          {/* TAB 1: AVAILABLE JOBS */}
          <TabsContent value="available" className="mt-4">
            {isLoading ? (
              <div className="flex h-48 items-center justify-center">
                <Loader2 className="mr-2 h-5 w-5 animate-spin text-muted-foreground" />
                <span className="text-xs text-muted-foreground">Loading available jobs...</span>
              </div>
            ) : availableJobs.length === 0 ? (
              <div className="rounded-lg border border-dashed p-8 text-center">
                <p className="text-sm font-medium text-muted-foreground">No available jobs at the moment</p>
                <p className="mt-1 text-xs text-muted-foreground/80">
                  Check back later or contact your supervisor to update your location and categories.
                </p>
              </div>
            ) : (
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
                {availableJobs.map((job) => (
                  <StaffJobCard
                    key={job.id}
                    job={job}
                    onClaim={(id) => claimMutation.mutate(id)}
                    isClaiming={claimMutation.isPending && claimMutation.variables === job.id}
                  />
                ))}
              </div>
            )}
          </TabsContent>

          {/* TAB 2: CLAIMED ACTIVE JOBS */}
          <TabsContent value="claimed" className="mt-4">
            {isLoading ? (
              <div className="flex h-48 items-center justify-center">
                <Loader2 className="mr-2 h-5 w-5 animate-spin text-muted-foreground" />
                <span className="text-xs text-muted-foreground">Loading claimed jobs...</span>
              </div>
            ) : activeClaimedJobs.length === 0 ? (
              <div className="rounded-lg border border-dashed p-8 text-center">
                <p className="text-sm font-medium text-muted-foreground">No active claimed jobs</p>
                <p className="mt-1 text-xs text-muted-foreground/80">
                  Switch to the "Available" tab to browse and claim opportunities matching your profile.
                </p>
              </div>
            ) : (
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
                {activeClaimedJobs.map((job) => (
                  <ClaimedJobCard
  key={job.id}
  job={job}
  tab="claimed"
  onOpenRemarks={handleOpenRemarks}
  onMarkCompleted={handleOpenCompleteDialog}
  onRevoke={handleOpenRevokeDialog}
/>

                ))}
              </div>
            )}
          </TabsContent>

          {/* TAB 3: COMPLETED JOBS */}
          <TabsContent value="completed" className="mt-4">
            {isLoading ? (
              <div className="flex h-48 items-center justify-center">
                <Loader2 className="mr-2 h-5 w-5 animate-spin text-muted-foreground" />
                <span className="text-xs text-muted-foreground">Loading completed jobs...</span>
              </div>
            ) : completedJobs.length === 0 ? (
              <div className="rounded-lg border border-dashed p-8 text-center">
                <p className="text-sm font-medium text-muted-foreground">No completed jobs yet</p>
                <p className="mt-1 text-xs text-muted-foreground/80">
                  When you finish your tasks on claimed jobs, mark them as completed to move them here.
                </p>
              </div>
            ) : (
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
                {completedJobs.map((job) => (
                  <ClaimedJobCard
                    key={job.id}
                    job={job}
                    tab="completed"
                    onOpenRemarks={handleOpenRemarks}
                    onRevoke={handleOpenRevokeDialog}
                  />
                ))}
              </div>
            )}
          </TabsContent>
        </Tabs>
      </main>

      {/* Remarks Modal Dialog */}
            {/* Remarks Modal Dialog */}
      <Dialog open={remarksDialogOpen} onOpenChange={setRemarksDialogOpen}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <MessageSquare className="h-5 w-5 text-primary" />
              Job Remarks &amp; Notes
            </DialogTitle>
            <DialogDescription className="text-xs">
              {selectedJob?.title} &ndash; Keep notes, findings, or task progress updated for your supervisor.
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-3 py-2">
            <Textarea
              placeholder="Enter your remarks, updates, or completion findings here..."
              value={remarks}
              onChange={(e) => setRemarks(e.target.value)}
              rows={4}
              className="text-xs"
            />
          </div>

          <DialogFooter className="gap-2 sm:gap-0">
            <Button
              variant="outline"
              size="sm"
              onClick={() => setRemarksDialogOpen(false)}
              disabled={saveRemarksMutation.isPending}
            >
              Cancel
            </Button>
            <Button
              size="sm"
              onClick={() => {
                if (selectedJob) {
                  saveRemarksMutation.mutate({ jobId: selectedJob.id, text: remarks });
                }
              }}
              disabled={saveRemarksMutation.isPending}
            >
              {saveRemarksMutation.isPending ? (
                <>
                  <Loader2 className="mr-1.5 h-3.5 w-3.5 animate-spin" />
                  Saving...
                </>
              ) : (
                "Save Remarks"
              )}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Complete Job Confirmation Dialog (Must be outside remarksDialogOpen) */}
      <Dialog open={completeDialogOpen} onOpenChange={setCompleteDialogOpen}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2 text-emerald-600 dark:text-emerald-400">
              <CheckCircle2 className="h-5 w-5" />
              Complete Job
            </DialogTitle>
            <DialogDescription className="text-xs">
              {completingJob?.title} &ndash; You must add completion remarks or notes before marking this job as completed for admin approval.
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-2 py-2">
            <label className="text-xs font-semibold text-foreground flex items-center justify-between">
              <span>
                Completion Remarks / Findings <span className="text-destructive">*</span>
              </span>
              <span className="text-[11px] text-muted-foreground font-normal">
                {completionRemarks.trim().length} / 1000
              </span>
            </label>
            <Textarea
              placeholder="Describe the work done, customer feedback, or key observations (required)..."
              value={completionRemarks}
              onChange={(e) => setCompletionRemarks(e.target.value)}
              rows={4}
              className="text-xs"
            />
            {!completionRemarks.trim() && (
              <p className="text-[11px] text-destructive font-medium">
                Remarks are mandatory to complete this job.
              </p>
            )}
          </div>

          <DialogFooter className="gap-2 sm:gap-0">
            <Button
              variant="outline"
              size="sm"
              onClick={() => setCompleteDialogOpen(false)}
              disabled={markCompletedMutation.isPending}
            >
              Cancel
            </Button>
            <Button
              size="sm"
              className="bg-emerald-600 hover:bg-emerald-700 text-white"
              disabled={!completionRemarks.trim() || markCompletedMutation.isPending}
              onClick={() => {
                if (!completingJob) return;
                if (!completionRemarks.trim()) {
                  toast.error("Remarks are required before marking the job as completed.");
                  return;
                }
                markCompletedMutation.mutate({
                  jobId: completingJob.id,
                  remarks: completionRemarks,
                });
              }}
            >
              {markCompletedMutation.isPending ? (
                <>
                  <Loader2 className="mr-1.5 h-3.5 w-3.5 animate-spin" />
                  Completing...
                </>
              ) : (
                "Confirm & Complete Job"
              )}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Revoke Claim Confirmation Dialog */}
      <Dialog open={revokeDialogOpen} onOpenChange={setRevokeDialogOpen}>

        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2 text-destructive">
              <Undo2 className="h-5 w-5" />
              {isRevokingCompleted ? "Move Job Back to Claimed?" : "Revoke Job Claim"}
            </DialogTitle>
            <DialogDescription className="text-xs">
              {isRevokingCompleted ? (
                <>
                  Are you sure you want to revert <strong>{selectedJob?.title}</strong>? This will
                  move the job back to your <strong>Claimed</strong> tab so you can continue
                  working on it.
                </>
              ) : (
                <>
                  Are you sure you want to revoke your claim for <strong>{selectedJob?.title}</strong>?
                  This will release your slot back to the available jobs pool.
                </>
              )}
            </DialogDescription>
          </DialogHeader>

          <DialogFooter className="gap-2 sm:gap-0">
            <Button
              variant="outline"
              size="sm"
              onClick={() => setRevokeDialogOpen(false)}
              disabled={revokeJobMutation.isPending || revertToClaimedMutation.isPending}
            >
              Cancel
            </Button>
            <Button
              variant={isRevokingCompleted ? "default" : "destructive"}
              size="sm"
              onClick={() => {
                if (!selectedJob) return;
                if (isRevokingCompleted) {
                  revertToClaimedMutation.mutate(selectedJob.id);
                } else {
                  revokeJobMutation.mutate(selectedJob.id);
                }
              }}
              disabled={
                !selectedJob || revokeJobMutation.isPending || revertToClaimedMutation.isPending
              }
            >
              {isRevokingCompleted ? (
                revertToClaimedMutation.isPending ? (
                  <>
                    <Loader2 className="mr-1.5 h-3.5 w-3.5 animate-spin" />
                    Moving to Claimed...
                  </>
                ) : (
                  "Move to Claimed"
                )
              ) : revokeJobMutation.isPending ? (
                <>
                  <Loader2 className="mr-1.5 h-3.5 w-3.5 animate-spin" />
                  Revoking...
                </>
              ) : (
                "Confirm Revoke"
              )}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Wallet Transaction History Dialog */}
      <Dialog open={walletModalType !== null} onOpenChange={(open) => !open && setWalletModalType(null)}>
        <DialogContent className="sm:max-w-lg">
          <DialogHeader>
            <div className="flex items-center gap-2">
              {walletModalType === "cash" ? (
                <div className="flex h-8 w-8 items-center justify-center rounded-full bg-emerald-100 text-emerald-600 dark:bg-emerald-950/50">
                  <IndianRupee className="h-4 w-4" />
                </div>
              ) : (
                <div className="flex h-8 w-8 items-center justify-center rounded-full bg-amber-100 text-amber-600 dark:bg-amber-950/50">
                  <Award className="h-4 w-4" />
                </div>
              )}
              <div>
                <DialogTitle>
                  {walletModalType === "cash" ? "Cash Wallet History" : "Point Wallet History"}
                </DialogTitle>
                <DialogDescription className="text-xs">
                  {walletModalType === "cash"
                    ? "Direct earnings credited upon task completion."
                    : "Points credited upon task performance evaluation."}
                </DialogDescription>
              </div>
            </div>
          </DialogHeader>

          {/* Current balance header badge */}
          <div className="flex items-center justify-between rounded-lg border bg-muted/30 p-3 text-xs">
            <span className="text-muted-foreground">Current Balance:</span>
            <span className="text-base font-bold text-foreground">
              {walletModalType === "cash"
                ? `₹${wallet?.cash_balance?.toLocaleString("en-IN", { minimumFractionDigits: 2 }) ?? "0.00"}`
                : `${wallet?.point_balance ?? 0} Points`}
            </span>
          </div>

          <div className="max-h-80 overflow-y-auto space-y-2 py-1">
            {loadingTransactions ? (
              <div className="flex h-32 items-center justify-center">
                <Loader2 className="mr-2 h-4 w-4 animate-spin text-muted-foreground" />
                <span className="text-xs text-muted-foreground">Loading history...</span>
              </div>
            ) : filteredTransactions.length === 0 ? (
              <div className="rounded-md border border-dashed p-6 text-center">
                <p className="text-xs font-medium text-muted-foreground">No transactions recorded yet</p>
                <p className="mt-1 text-[11px] text-muted-foreground/70">
                  Earnings and rewards appear here once an administrator approves your completed tasks.
                </p>
              </div>
            ) : (
              filteredTransactions.map((tx) => (
                <div
                  key={tx.id}
                  onClick={() => handleViewJobDetails(tx.job_id)}
                  className="group flex cursor-pointer items-center justify-between rounded-md border p-2.5 transition-all hover:border-primary/40 hover:bg-muted/50"
                  title="Click to view full job details"
                >
                  <div className="space-y-0.5">
                    <div className="flex items-center gap-1.5">
                      <p className="text-xs font-medium text-foreground group-hover:text-primary transition-colors">
                        {tx.job_title}
                      </p>
                      <span className="text-[10px] text-muted-foreground opacity-60 group-hover:opacity-100 flex items-center">
                        View Job <ChevronRight className="h-2.5 w-2.5 ml-0.5" />
                      </span>
                    </div>
                    <p className="text-[10px] text-muted-foreground">
                      {new Date(tx.created_at).toLocaleDateString("en-IN", {
                        day: "numeric",
                        month: "short",
                        year: "numeric",
                        hour: "2-digit",
                        minute: "2-digit",
                      })}
                    </p>
                  </div>
                  <div className="flex items-center gap-1 text-xs font-semibold">
                    <ArrowUpRight className="h-3 w-3 text-emerald-600" />
                    {tx.wallet_type === "cash" ? (
                      <span className="text-emerald-600">
                        +₹{tx.amount.toLocaleString("en-IN", { minimumFractionDigits: 2 })}
                      </span>
                    ) : (
                      <span className="text-amber-600">+{tx.amount} Points</span>
                    )}
                  </div>
                </div>
              ))
            )}
          </div>

          <DialogFooter>
            <Button variant="outline" size="sm" onClick={() => setWalletModalType(null)}>
              Close
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Staff Profile Details Dialog */}
      <Dialog open={profileOpen} onOpenChange={setProfileOpen}>
        <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-xl">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2 text-lg">
              <User className="h-5 w-5 text-primary" /> Staff Profile Details
            </DialogTitle>
            <DialogDescription>
              {isEditingProfile
                ? "Update your photo, contact details, address, and work preferences below."
                : "Your registration information, location jurisdiction, and selected preferences."}
            </DialogDescription>
          </DialogHeader>

          {loadingProfile ? (
            <div className="flex flex-col items-center justify-center py-12 text-muted-foreground">
              <Loader2 className="h-8 w-8 animate-spin" />
              <p className="mt-2 text-xs">Loading profile information...</p>
            </div>
          ) : staffProfile ? (
            isEditingProfile ? (
              /* --- EDIT PROFILE MODE --- */
              <div className="space-y-4 py-1 text-sm">
                {/* Photo Upload in Edit Mode */}
                <div className="flex flex-col items-center justify-center rounded-xl border border-dashed bg-muted/20 p-4 text-center">
                  <div className="relative">
                    {editFormData.avatar_url || staffProfile?.avatar_url ? (
                      <img
                        src={editFormData.avatar_url || staffProfile?.avatar_url}
                        alt="Profile preview"
                        className="h-20 w-20 rounded-full object-cover ring-2 ring-primary/40 shadow-sm"
                      />
                    ) : (
                      <div className="flex h-20 w-20 items-center justify-center rounded-full bg-muted text-muted-foreground ring-2 ring-border">
                        <User className="h-8 w-8" />
                      </div>
                    )}

                    <label
                      htmlFor="avatar-upload"
                      className="absolute bottom-0 right-0 flex h-7 w-7 cursor-pointer items-center justify-center rounded-full bg-primary text-primary-foreground shadow hover:bg-primary/90 transition-colors"
                      title="Upload photo"
                    >
                      {uploadingPhoto ? (
                        <Loader2 className="h-3.5 w-3.5 animate-spin" />
                      ) : (
                        <Camera className="h-3.5 w-3.5" />
                      )}
                    </label>
                    <input
                      id="avatar-upload"
                      type="file"
                      accept="image/*"
                      className="hidden"
                      disabled={uploadingPhoto}
                      onChange={handlePhotoSelected}
                    />
                  </div>
                  <label htmlFor="avatar-upload" className="mt-2 text-xs font-semibold text-primary hover:underline cursor-pointer">
                    {uploadingPhoto ? "Uploading..." : "Change Profile Photo"}
                  </label>
                  <p className="text-[11px] text-muted-foreground">Supports JPG / PNG (under 5MB)</p>
                </div>

                <div className="rounded-md border border-amber-200 bg-amber-50 p-2.5 text-xs text-amber-800 dark:border-amber-900/40 dark:bg-amber-950/20 dark:text-amber-300">
                  Name, Mobile Number, DOB, and Panchayath / Ward cannot be changed directly. Contact your admin for location or name updates.
                </div>

                {/* Full Address */}
                <div className="space-y-1.5">
                  <label className="text-xs font-semibold text-muted-foreground uppercase">
                    Full Address (പൂർണ്ണ വിലാസം) *
                  </label>
                  <Textarea
                    rows={3}
                    className="text-xs"
                    value={editFormData.full_address}
                    onChange={(e) => setEditFormData({ ...editFormData, full_address: e.target.value })}
                    placeholder="House name, street, post office..."
                  />
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                  {/* WhatsApp */}
                  <div className="space-y-1">
                    <label className="font-semibold text-muted-foreground">WhatsApp Number</label>
                    <div className="flex items-center">
                      <span className="inline-flex h-9 items-center rounded-l-md border border-r-0 border-input bg-muted px-2.5 text-xs text-muted-foreground">
                        +91
                      </span>
                      <Input
                        className="rounded-l-none h-9 text-xs"
                        maxLength={10}
                        value={editFormData.whatsapp_number}
                        onChange={(e) =>
                          setEditFormData({ ...editFormData, whatsapp_number: e.target.value.replace(/\D/g, "") })
                        }
                        placeholder="10-digit number"
                      />
                    </div>
                  </div>

                  {/* Education */}
                  <div className="space-y-1">
                    <label className="font-semibold text-muted-foreground">Educational Qualification</label>
                    <Select
                      value={editFormData.education}
                      onValueChange={(val) => setEditFormData({ ...editFormData, education: val })}
                    >
                      <SelectTrigger className="h-9 text-xs"><SelectValue /></SelectTrigger>
                      <SelectContent>
                        <SelectItem value="SSLC">SSLC (10th Standard)</SelectItem>
                        <SelectItem value="Plus Two">Plus Two / Higher Secondary</SelectItem>
                        <SelectItem value="Diploma">Diploma / Polytechnic</SelectItem>
                        <SelectItem value="Degree / Graduate">Degree / Graduate</SelectItem>
                        <SelectItem value="Post Graduate">Post Graduate (PG)</SelectItem>
                        <SelectItem value="Other">Other</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>

                  {/* Marital Status */}
                  <div className="space-y-1">
                    <label className="font-semibold text-muted-foreground">Marital Status</label>
                    <Select
                      value={editFormData.marital_status}
                      onValueChange={(val) => setEditFormData({ ...editFormData, marital_status: val })}
                    >
                      <SelectTrigger className="h-9 text-xs"><SelectValue /></SelectTrigger>
                      <SelectContent>
                        <SelectItem value="married">Married (വിവാഹിത)</SelectItem>
                        <SelectItem value="unmarried">Unmarried (അവിവാഹിത)</SelectItem>
                        <SelectItem value="divorced">Divorced (വിവാഹമോചിത)</SelectItem>
                        <SelectItem value="widow">Widow (വിധവ)</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>

                  {/* Daily Availability */}
                  <div className="space-y-1">
                    <label className="font-semibold text-muted-foreground">Daily Available Time</label>
                    <Select
                      value={editFormData.daily_availability}
                      onValueChange={(val) => setEditFormData({ ...editFormData, daily_availability: val })}
                    >
                      <SelectTrigger className="h-9 text-xs"><SelectValue /></SelectTrigger>
                      <SelectContent>
                        <SelectItem value="1-2 Hours">1 - 2 Hours / Day</SelectItem>
                        <SelectItem value="3-4 Hours">3 - 4 Hours / Day</SelectItem>
                        <SelectItem value="5-6 Hours">5 - 6 Hours / Day</SelectItem>
                        <SelectItem value="Full Time">Full Time</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>

                  {/* Device */}
                  <div className="space-y-1">
                    <label className="font-semibold text-muted-foreground">Available Device</label>
                    <Select
                      value={editFormData.available_device}
                      onValueChange={(val) => setEditFormData({ ...editFormData, available_device: val })}
                    >
                      <SelectTrigger className="h-9 text-xs"><SelectValue /></SelectTrigger>
                      <SelectContent>
                        <SelectItem value="smartphone">Smartphone Only</SelectItem>
                        <SelectItem value="computer">Computer / Laptop</SelectItem>
                        <SelectItem value="both">Both Smartphone & PC</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>

                  {/* Internet */}
                  <div className="space-y-1">
                    <label className="font-semibold text-muted-foreground">Internet Facility</label>
                    <Select
                      value={editFormData.internet_facility}
                      onValueChange={(val) => setEditFormData({ ...editFormData, internet_facility: val })}
                    >
                      <SelectTrigger className="h-9 text-xs"><SelectValue /></SelectTrigger>
                      <SelectContent>
                        <SelectItem value="yes">Yes (Available)</SelectItem>
                        <SelectItem value="no">No</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>

                  {/* Work Mode */}
                  <div className="space-y-1">
                    <label className="font-semibold text-muted-foreground">Preferred Work Mode</label>
                    <Select
                      value={editFormData.work_mode}
                      onValueChange={(val) => setEditFormData({ ...editFormData, work_mode: val })}
                    >
                      <SelectTrigger className="h-9 text-xs"><SelectValue /></SelectTrigger>
                      <SelectContent>
                        <SelectItem value="online">Work from Home (Online)</SelectItem>
                        <SelectItem value="offline">Office / Field (Offline)</SelectItem>
                        <SelectItem value="both">Both (Online & Offline)</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>

                  {/* Previous Experience */}
                  <div className="space-y-1">
                    <label className="font-semibold text-muted-foreground">Previous Experience</label>
                    <Select
                      value={editFormData.previous_experience}
                      onValueChange={(val) => setEditFormData({ ...editFormData, previous_experience: val })}
                    >
                      <SelectTrigger className="h-9 text-xs"><SelectValue /></SelectTrigger>
                      <SelectContent>
                        <SelectItem value="fresher">Fresher (തുടക്കക്കാരി)</SelectItem>
                        <SelectItem value="less_than_1">Less than 1 Year</SelectItem>
                        <SelectItem value="1_to_3">1 to 3 Years</SelectItem>
                        <SelectItem value="more_than_3">More than 3 Years</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>

                  {/* Payment Preference */}
                  <div className="col-span-1 sm:col-span-2 space-y-1">
                    <label className="font-semibold text-muted-foreground">Payment Preference</label>
                    <Select
                      value={editFormData.payment_preference}
                      onValueChange={(val) => setEditFormData({ ...editFormData, payment_preference: val })}
                    >
                      <SelectTrigger className="h-9 text-xs"><SelectValue /></SelectTrigger>
                      <SelectContent>
                        <SelectItem value="upi">UPI / GPay / PhonePe</SelectItem>
                        <SelectItem value="bank">Bank Account Transfer</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                </div>
              </div>
            ) : (
              /* --- VIEW PROFILE MODE --- */
              <div className="space-y-5 text-sm">
                {/* Profile Photo Header Card */}
                <div className="flex flex-col items-center justify-center rounded-xl border bg-gradient-to-b from-muted/40 to-muted/10 p-5 text-center">
                  <div
                    className="relative group cursor-pointer"
                    onClick={() => {
                      if (staffProfile.avatar_url) setLightboxOpen(true);
                    }}
                  >
                    {staffProfile.avatar_url ? (
                      <div className="relative">
                        <img
                          src={staffProfile.avatar_url}
                          alt={staffProfile.full_name || "Staff Photo"}
                          className="h-24 w-24 rounded-full object-cover ring-4 ring-background shadow-md transition-transform duration-200 group-hover:scale-105"
                        />
                        <div className="absolute inset-0 flex items-center justify-center rounded-full bg-black/40 opacity-0 transition-opacity group-hover:opacity-100">
                          <Maximize2 className="h-5 w-5 text-white" />
                        </div>
                      </div>
                    ) : (
                      <div className="flex h-24 w-24 items-center justify-center rounded-full bg-primary/10 text-2xl font-bold text-primary ring-4 ring-background shadow-md">
                        {staffProfile.full_name ? (
                          staffProfile.full_name.charAt(0).toUpperCase()
                        ) : (
                          <User className="h-10 w-10 text-muted-foreground" />
                        )}
                      </div>
                    )}
                  </div>
                  <h3 className="mt-2.5 text-base font-bold text-foreground">
                    {staffProfile.full_name || "Staff Member"}
                  </h3>
                  <p className="text-xs text-muted-foreground">+91 {staffProfile.mobile_number || "—"}</p>
                  {staffProfile.avatar_url && (
                    <button
                      type="button"
                      onClick={() => setLightboxOpen(true)}
                      className="mt-1.5 inline-flex items-center gap-1 text-[11px] font-medium text-primary hover:underline"
                    >
                      <Maximize2 className="h-3 w-3" /> Click photo to enlarge
                    </button>
                  )}
                </div>

                {/* Staff rank */}
                <div className="rounded-lg border border-amber-300/60 bg-gradient-to-r from-amber-500/10 via-orange-500/10 to-rose-500/10 p-3.5">
                  <div className="flex items-center gap-2">
                    <Award className="h-4 w-4 text-amber-600" />
                    <h4 className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">My Rank</h4>
                  </div>
                  {staffProfile.rank ? (
                    <Badge className="mt-2 border-amber-300 bg-amber-100 text-amber-900 dark:border-amber-800 dark:bg-amber-950 dark:text-amber-200">
                      {staffProfile.rank}
                    </Badge>
                  ) : (
                    <p className="mt-2 text-xs text-muted-foreground">Your rank has not been assigned yet.</p>
                  )}
                </div>

                {/* Personal Information */}
                <div className="rounded-lg border p-3.5 bg-muted/20 space-y-2">
                  <h4 className="font-semibold text-xs tracking-wider uppercase text-muted-foreground">
                    Personal Information
                  </h4>
                  <div className="grid grid-cols-2 gap-2 text-xs">
                    <div><span className="text-muted-foreground">Name:</span> <p className="font-medium">{staffProfile.full_name || "—"}</p></div>
                    <div><span className="text-muted-foreground">Mobile:</span> <p className="font-medium">+91 {staffProfile.mobile_number || "—"}</p></div>
                    <div><span className="text-muted-foreground">WhatsApp:</span> <p className="font-medium">{staffProfile.whatsapp_number ? `+91 ${staffProfile.whatsapp_number}` : "—"}</p></div>
                    <div><span className="text-muted-foreground">Email:</span> <p className="font-medium">{staffProfile.email || "—"}</p></div>
                    <div><span className="text-muted-foreground">DOB:</span> <p className="font-medium">{staffProfile.date_of_birth || "—"}</p></div>
                    <div><span className="text-muted-foreground">Marital Status:</span> <p className="font-medium capitalize">{staffProfile.marital_status || "—"}</p></div>
                    <div className="col-span-2"><span className="text-muted-foreground">Education:</span> <p className="font-medium">{staffProfile.education || "—"}</p></div>
                  </div>
                </div>

                {/* Location & Jurisdiction */}
                <div className="rounded-lg border p-3.5 bg-muted/20 space-y-2">
                  <h4 className="font-semibold text-xs tracking-wider uppercase text-muted-foreground">
                    Address & Location
                  </h4>
                  <div className="grid grid-cols-2 gap-2 text-xs">
                    <div className="col-span-2"><span className="text-muted-foreground">Address:</span> <p className="font-medium">{staffProfile.full_address || "—"}</p></div>
                    <div><span className="text-muted-foreground">Panchayath:</span> <p className="font-medium">{staffProfile.panchayath_name || "—"}</p></div>
                    <div><span className="text-muted-foreground">Ward No:</span> <p className="font-medium">{staffProfile.ward_number || "—"}</p></div>
                    <div><span className="text-muted-foreground">District:</span> <p className="font-medium capitalize">{staffProfile.district || "—"}</p></div>
                  </div>
                </div>

                {/* Selected Job Categories */}
                <div className="rounded-lg border p-3.5 bg-muted/20 space-y-2">
                  <h4 className="font-semibold text-xs tracking-wider uppercase text-muted-foreground">
                    Selected Job Categories
                  </h4>
                  <div className="flex flex-wrap gap-1.5 pt-1">
                    {staffProfile.selected_categories && staffProfile.selected_categories.length > 0 ? (
                      staffProfile.selected_categories.map((cat, idx) => (
                        <Badge key={idx} variant="secondary" className="text-xs">
                          {typeof cat === "string" ? cat : (cat as any)?.name || String(cat)}
                        </Badge>
                      ))
                    ) : staffProfile.primary_category ? (
                      <Badge variant="secondary" className="text-xs">
                        {staffProfile.primary_category}
                      </Badge>
                    ) : (
                      <p className="text-xs text-muted-foreground">No specific category selected.</p>
                    )}
                  </div>
                </div>

                {/* Skills */}
                <div className="rounded-lg border border-violet-200/70 bg-violet-500/5 p-3.5 space-y-3 dark:border-violet-900">
                  <div className="flex items-center gap-2">
                    <Sparkles className="h-4 w-4 text-violet-600" />
                    <h4 className="font-semibold text-xs tracking-wider uppercase text-muted-foreground">My Skills</h4>
                  </div>
                  <form
                    className="flex gap-2"
                    onSubmit={(event) => {
                      event.preventDefault();
                      if (newSkill.trim()) addStaffSkillMutation.mutate({ data: { skill_name: newSkill } });
                    }}
                  >
                    <Input
                      value={newSkill}
                      onChange={(event) => setNewSkill(event.target.value)}
                      maxLength={60}
                      placeholder="Add a skill (e.g. Data entry)"
                      aria-label="Add a skill"
                      className="h-9 text-xs"
                    />
                    <Button
                      type="submit"
                      size="sm"
                      disabled={!newSkill.trim() || addStaffSkillMutation.isPending}
                      className="shrink-0 gap-1.5"
                    >
                      <Plus className="h-3.5 w-3.5" />
                      Add
                    </Button>
                  </form>
                  {loadingStaffSkills ? (
                    <p className="text-xs text-muted-foreground">Loading your skills…</p>
                  ) : staffSkills.length > 0 ? (
                    <div className="flex flex-wrap gap-2">
                      {staffSkills.map((skill) => (
                        <div key={skill.id} className="inline-flex items-center gap-1 rounded-full border border-violet-300/70 bg-background px-2.5 py-1 text-xs dark:border-violet-800">
                          <span>{skill.skill_name}</span>
                          <Button
                            type="button"
                            variant="ghost"
                            size="icon"
                            aria-label={`Remove ${skill.skill_name}`}
                            className="size-5 rounded-full text-muted-foreground hover:text-destructive"
                            disabled={removeStaffSkillMutation.isPending}
                            onClick={() => removeStaffSkillMutation.mutate({ data: { id: skill.id } })}
                          >
                            <X className="size-3" />
                          </Button>
                        </div>
                      ))}
                    </div>
                  ) : (
                    <p className="text-xs text-muted-foreground">Add skills to help admins understand your experience.</p>
                  )}
                </div>

                {/* Work Setup & Payment */}
                <div className="rounded-lg border p-3.5 bg-muted/20 space-y-2">
                  <h4 className="font-semibold text-xs tracking-wider uppercase text-muted-foreground">
                    Work Setup &amp; Payment
                  </h4>
                  <div className="grid grid-cols-2 gap-2 text-xs">
                    <div><span className="text-muted-foreground">Work Mode:</span> <p className="font-medium capitalize">{staffProfile.work_mode || "—"}</p></div>
                    <div><span className="text-muted-foreground">Daily Time:</span> <p className="font-medium">{staffProfile.daily_availability || "—"}</p></div>
                    <div><span className="text-muted-foreground">Device:</span> <p className="font-medium capitalize">{staffProfile.available_device || "—"}</p></div>
                    <div><span className="text-muted-foreground">Internet:</span> <p className="font-medium capitalize">{staffProfile.internet_facility || "—"}</p></div>
                    <div><span className="text-muted-foreground">Experience:</span> <p className="font-medium capitalize">{staffProfile.previous_experience ? staffProfile.previous_experience.replace(/_/g, " ") : "—"}</p></div>
                    <div className="col-span-2"><span className="text-muted-foreground">Payment Preference:</span> <p className="font-medium capitalize">{staffProfile.payment_preference || "—"}</p></div>
                  </div>
                </div>
              </div>
            )
          ) : (
            <p className="text-sm text-muted-foreground">Unable to load profile details.</p>
          )}

          <DialogFooter>
            {isEditingProfile ? (
              <>
                <Button variant="outline" size="sm" onClick={() => setIsEditingProfile(false)}>
                  Cancel
                </Button>
                <Button
                  size="sm"
                  onClick={() => saveProfileMutation.mutate()}
                  disabled={saveProfileMutation.isPending}
                >
                  {saveProfileMutation.isPending ? "Saving..." : "Save Changes"}
                </Button>
              </>
            ) : (
              <>
                <Button variant="outline" size="sm" onClick={startEditing}>
                  Edit Profile
                </Button>
                <Button variant="ghost" size="sm" onClick={() => setProfileOpen(false)}>
                  Close
                </Button>
              </>
            )}
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Staff Notification Center Dialog */}
      <Dialog open={notificationsOpen} onOpenChange={setNotificationsOpen}>
        <DialogContent className="max-w-xl max-h-[85vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <Bell className="h-5 w-5 text-primary" /> Notifications & Alerts
            </DialogTitle>
            <DialogDescription>
              View announcements sent by administrators and alerts for jobs you missed.
            </DialogDescription>
          </DialogHeader>

          <Tabs defaultValue="announcements" className="w-full">
            <TabsList className="grid w-full grid-cols-2">
              <TabsTrigger value="announcements" className="relative gap-1.5">
                Admin Notices
                {unreadCount > 0 && (
                  <span className="ml-1 rounded-full bg-rose-600 px-1.5 py-0.2 text-[10px] font-bold text-white">
                    {unreadCount}
                  </span>
                )}
              </TabsTrigger>
              <TabsTrigger value="missed" className="gap-1.5">
                Missed Jobs
                {missedJobs.length > 0 && (
                  <span className="ml-1 rounded-full bg-amber-600 px-1.5 py-0.2 text-[10px] font-bold text-white">
                    {missedJobs.length}
                  </span>
                )}
              </TabsTrigger>
            </TabsList>

            {/* Tab 1: Admin Announcements */}
            <TabsContent value="announcements" className="space-y-3 pt-3">
              {staffNotifications.length === 0 ? (
                <div className="py-8 text-center text-sm text-muted-foreground flex flex-col items-center gap-2">
                  <Inbox className="h-8 w-8 text-muted-foreground/40" />
                  No announcements from admin right now.
                </div>
              ) : (
                staffNotifications.map((notif) => (
                  <div
                    key={notif.id}
                    className={`rounded-lg border p-3.5 transition-all ${
                      notif.is_read
                        ? "bg-card/60 border-border/60 text-muted-foreground"
                        : "bg-card border-primary/40 shadow-sm"
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-2">
                        <span className="font-semibold text-foreground text-sm">{notif.title}</span>
                        {notif.priority === "urgent" && <Badge variant="destructive" className="text-[10px]">Urgent</Badge>}
                        {notif.priority === "important" && <Badge className="bg-amber-600 text-white text-[10px]">Important</Badge>}
                      </div>
                      <span className="text-[11px] text-muted-foreground">
                        {new Date(notif.created_at).toLocaleDateString()}
                      </span>
                    </div>

                    <p className="mt-1.5 text-xs text-foreground/90 whitespace-pre-line leading-relaxed">
                      {notif.message}
                    </p>

                    {!notif.is_read && (
                      <div className="mt-2.5 flex justify-end">
                        <Button
                          size="sm"
                          variant="ghost"
                          className="h-7 text-xs text-primary hover:text-primary/80"
                          onClick={() => markReadMutation.mutate({ data: { notification_id: notif.id } })}
                          disabled={markReadMutation.isPending}
                        >
                          Mark as read
                        </Button>
                      </div>
                    )}
                  </div>
                ))
              )}
            </TabsContent>

            {/* Tab 2: You Missed This Job Alerts */}
            <TabsContent value="missed" className="space-y-3 pt-3">
              {missedJobs.length === 0 ? (
                <div className="py-8 text-center text-sm text-muted-foreground flex flex-col items-center gap-2">
                  <Check className="h-8 w-8 text-emerald-500/60" />
                  You haven&apos;t missed any recent job opportunities in your categories!
                </div>
              ) : (
                missedJobs.map((job) => (
                  <div
                    key={job.id}
                    className="rounded-lg border border-amber-500/30 bg-amber-500/5 p-3.5 dark:bg-amber-950/20"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <div className="flex items-center gap-1.5">
                          <AlertCircle className="h-4 w-4 text-amber-600 dark:text-amber-400 shrink-0" />
                          <span className="font-semibold text-sm text-foreground">{job.title}</span>
                        </div>
                        <p className="text-xs text-muted-foreground mt-0.5">
                          Alert: You missed this job opportunity ({job.reason}).
                        </p>
                      </div>
                      <Badge variant="outline" className="border-amber-500/40 text-amber-700 dark:text-amber-400 text-[10px]">
                        {job.reason}
                      </Badge>
                    </div>

                    <div className="mt-2.5 flex flex-wrap items-center gap-3 text-xs text-muted-foreground border-t border-border/40 pt-2">
                      <span className="flex items-center gap-1 font-medium text-foreground">
                        <IndianRupee className="h-3 w-3 text-emerald-600" /> ₹{job.reward_cash}
                        {job.reward_points > 0 && <span className="text-muted-foreground">+{job.reward_points} pts</span>}
                      </span>
                      <span className="ml-auto text-[11px] opacity-75">
                        Closed: {new Date(job.closed_at).toLocaleDateString()}
                      </span>
                    </div>
                  </div>
                ))
              )}
            </TabsContent>
          </Tabs>

          <DialogFooter>
            <Button variant="outline" size="sm" onClick={() => setNotificationsOpen(false)}>
              Close
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>


      
      {/* Lightbox / Full-screen Photo Dialog */}
      <Dialog open={lightboxOpen} onOpenChange={setLightboxOpen}>
        <DialogContent className="max-w-md border-none bg-black/90 p-3 text-white shadow-2xl sm:max-w-lg backdrop-blur-md">
          <div className="flex flex-col items-center justify-center p-2">
            <img
              src={staffProfile?.avatar_url || ""}
              alt={staffProfile?.full_name || "Profile Photo"}
              className="max-h-[75vh] w-auto max-w-full rounded-lg object-contain shadow-2xl"
            />
            <p className="mt-3 text-xs text-zinc-300 font-medium">
              {staffProfile?.full_name || "Profile Photo"}
            </p>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}
