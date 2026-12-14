import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useState, useEffect } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import {
  listStaffJobs,
  claimJob,
  updateStaffJobStatus,
  getStaffWallet,
  getStaffWalletTransactions,
  type StaffJob,
  type WalletTransactionItem,
} from "@/lib/jobs.functions";
import type { StaffWorkStatus } from "@/lib/jobs.types";
import { getStaffProfileDetails, updateStaffOwnProfile } from "@/lib/backoffice.functions";

import { supabase } from "@/integrations/supabase/client";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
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

import {
  Briefcase,
  MapPin,
  Calendar,
  Phone,
  User,
  CheckCircle2,
  Clock,
  Clock3,
  Loader2,
  Filter,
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
} from "lucide-react";


import { Textarea } from "@/components/ui/textarea";
import {
  Calendar,
  MapPin,
  Phone,
  User,
  CheckCircle2,
  LogOut,
  Loader2,
  RotateCw,
  Clock3,
  FileText,
  IndianRupee,
  Award,
  Check,
  ChevronRight,
  History,
  ArrowUpRight,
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
          <Badge
            variant="outline"
            className="border-emerald-600/30 bg-emerald-50 text-emerald-700 text-[11px] font-semibold dark:bg-emerald-950/40 dark:text-emerald-400"
          >
            <IndianRupee className="mr-0.5 h-3 w-3" />
            {job.cash_reward_amount}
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
          <Badge
            variant="outline"
            className="border-amber-600/30 bg-amber-50 text-amber-700 text-[11px] font-semibold dark:bg-amber-950/40 dark:text-amber-400"
          >
            <Award className="mr-0.5 h-3 w-3" />
            {points} Pts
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
    <Card className="flex flex-col justify-between border-border/80 shadow-sm transition-shadow hover:shadow-md">
      <CardHeader className="pb-3">
        <div className="flex items-start justify-between gap-2">
          <CardTitle className="text-base font-semibold leading-snug">{job.title}</CardTitle>
          <Badge variant={remainingSlots > 0 ? "secondary" : "destructive"} className="shrink-0 text-xs">
            {remainingSlots > 0 ? `${remainingSlots} slot${remainingSlots > 1 ? "s" : ""} left` : "Filled"}
          </Badge>
        </div>
        <CardDescription className="line-clamp-2 text-xs text-muted-foreground">
          {job.short_description}
        </CardDescription>
      </CardHeader>

      <CardContent className="space-y-3 pb-3 text-xs">
        {job.category_names.length > 0 && (
          <div className="flex flex-wrap gap-1">
            {job.category_names.map((cat, i) => (
              <Badge key={i} variant="outline" className="px-1.5 py-0 text-[10px] font-normal">
                {cat}
              </Badge>
            ))}
          </div>
        )}

               <div className="grid grid-cols-1 gap-1.5 text-muted-foreground">
          <div className="flex items-center gap-1.5">
            <MapPin className="h-3.5 w-3.5 shrink-0 text-primary" />
            <span className="truncate">{job.location}</span>
          </div>
          <div className="flex items-center gap-1.5">
            <Calendar className="h-3.5 w-3.5 shrink-0 text-primary" />
            <span>
              {new Date(job.start_date).toLocaleDateString()} &ndash;{" "}
              {new Date(job.end_date).toLocaleDateString()}
            </span>
          </div>
        </div>

        {/* Payment / Reward Details */}
        <JobPaymentDetails job={job} />
      </CardContent>


      <CardFooter className="pt-2">
        <Button
          className="w-full"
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

function ClaimedJobCard({
  job,
  onOpenStatusModal,
}: {
  job: StaffJob;
  onOpenStatusModal: (job: StaffJob) => void;
}) {
  const isCompleted = job.work_status === "completed";

  return (
    <Card id={`job-${job.id}`} className="flex flex-col justify-between border-primary/20 bg-card/60 shadow-sm transition-shadow hover:shadow-md">
      <CardHeader className="pb-3">
        <div className="flex items-start justify-between gap-2">
          <CardTitle className="text-base font-semibold leading-snug">{job.title}</CardTitle>
          <div className="flex items-center gap-1.5 shrink-0">
            {isCompleted ? (
              <Badge variant="outline" className="border-emerald-600 bg-emerald-50 text-emerald-700 text-xs dark:bg-emerald-950/40 dark:text-emerald-400">
                <Check className="mr-1 h-3 w-3" /> Completed
              </Badge>
            ) : (
              <Badge variant="default" className="bg-emerald-600 text-xs hover:bg-emerald-700">
                <CheckCircle2 className="mr-1 h-3 w-3" /> Claimed
              </Badge>
            )}
          </div>
        </div>
        <CardDescription className="line-clamp-2 text-xs text-muted-foreground">
          {job.short_description}
        </CardDescription>
      </CardHeader>

      <CardContent className="space-y-3 pb-3 text-xs">
        {job.category_names.length > 0 && (
          <div className="flex flex-wrap gap-1">
            {job.category_names.map((cat, i) => (
              <Badge key={i} variant="outline" className="px-1.5 py-0 text-[10px] font-normal">
                {cat}
              </Badge>
            ))}
          </div>
        )}

        <div className="grid grid-cols-1 gap-1.5 text-muted-foreground">
          <div className="flex items-center gap-1.5">
            <MapPin className="h-3.5 w-3.5 shrink-0 text-primary" />
            <span className="truncate">{job.location}</span>
          </div>
          <div className="flex items-center gap-1.5">
            <Calendar className="h-3.5 w-3.5 shrink-0 text-primary" />
            <span>
              {new Date(job.start_date).toLocaleDateString()} &ndash;{" "}
              {new Date(job.end_date).toLocaleDateString()}
            </span>
          </div>
        </div>

        {/* Revealed Private Details */}
        {job.details ? (
          <div className="rounded-md border border-primary/20 bg-primary/5 p-3 space-y-2 text-foreground">
            <p className="font-semibold text-primary text-[11px] uppercase tracking-wider">
              Confidential Job Details
            </p>
            {job.details.job_explanation && (
              <p className="text-xs text-muted-foreground whitespace-pre-wrap">
                {job.details.job_explanation}
              </p>
            )}
            <div className="pt-1 border-t border-border/50 grid grid-cols-1 gap-1 text-xs">
              <div className="flex items-center gap-1.5">
                <User className="h-3.5 w-3.5 text-muted-foreground" />
                <span className="font-medium">{job.details.contact_person_name}</span>
              </div>
              <div className="flex items-center gap-1.5">
                <Phone className="h-3.5 w-3.5 text-muted-foreground" />
                <a
                  href={`tel:${job.details.contact_phone_number}`}
                  className="font-medium text-primary hover:underline"
                >
                  {job.details.contact_phone_number}
                </a>
              </div>
            </div>
          </div>
        ) : (
          <div className="rounded-md border bg-muted/40 p-2.5 text-xs text-muted-foreground">
            Loading contact details...
          </div>
        )}

        {/* Payment / Reward Details */}
        <JobPaymentDetails job={job} />

        {/* Work Status & Notes */}
        <div className="rounded-md border border-border/60 bg-muted/20 p-2.5 space-y-1.5">

        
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
    </Card>
  );
}

function StaffDashboardPage() {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const [checkingAuth, setCheckingAuth] = useState(true);
  const [activeTab, setActiveTab] = useState<"available" | "claimed" | "completed">("available");

  const [profileOpen, setProfileOpen] = useState(false);

  const { data: staffProfile, isLoading: loadingProfile } = useQuery({
    queryKey: ["staff-profile-details"],
    queryFn: () => getStaffProfileDetails(),
    enabled: !checkingAuth && profileOpen,
  });

  const [isEditingProfile, setIsEditingProfile] = useState(false);
  const [editFormData, setEditFormData] = useState({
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

  // Prepopulate form when profile loads or edit opens
  function startEditing() {
    if (!staffProfile) return;
    setEditFormData({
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

  // Job detail dialog state (opened from wallet transaction or card)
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

  // Status modal state
  const [selectedJob, setSelectedJob] = useState<StaffJob | null>(null);
  const [statusDialogOpen, setStatusDialogOpen] = useState(false);
  const [newStatus, setNewStatus] = useState<StaffWorkStatus>("assigned");
  const [remarks, setRemarks] = useState("");

  // Wallet history dialog state
  const [walletModalType, setWalletModalType] = useState<"cash" | "points" | null>(null);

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
    onSuccess: (res: any) => {
      if (res.status === "claimed") {
        toast.success("Job slot claimed! Contact details are revealed below.");
        queryClient.invalidateQueries({ queryKey: ["staff-jobs"] });

    } else {
        toast.error("Could not claim this slot. It might be full.");
      }
    },
    onError: (err: Error) => {
      toast.error(err.message || "Failed to claim job slot.");
    },
  });
        setActiveTab("claimed");
      } else if (res.status === "already_claimed") {
        toast.info("You have already claimed a slot for this job.");
        setActiveTab("claimed");
      } else if (res.status === "full") {
        toast.error("Sorry, all available slots for this job have been filled.");
        queryClient.invalidateQueries({ queryKey: ["staff-jobs"] });
      } else if (res.status === "closed") {
        toast.error("This job is no longer accepting claims.");
        queryClient.invalidateQueries({ queryKey: ["staff-jobs"] });
      } else {
        toast.error(`Unable to claim slot: ${res.status}`);
      }
    },
    onError: (err: any) => {
      toast.error(err.message || "Failed to claim job.");
    },
  });

  const updateStatusMutation = useMutation({
    mutationFn: () => {
      if (!selectedJob) throw new Error("No job selected.");
      return updateStaffJobStatus({
        data: {
          job_id: selectedJob.id,
          work_status: newStatus,
          remarks: remarks.trim() ? remarks.trim() : null,
        },
      });
    },
    onSuccess: () => {
      toast.success("Job status updated successfully.");
      queryClient.invalidateQueries({ queryKey: ["staff-jobs"] });
      setStatusDialogOpen(false);
      if (newStatus === "completed") {
        setActiveTab("completed");
      }
    },
    onError: (err: any) => {
      toast.error(err.message || "Failed to update job status.");
    },
  });

  function handleOpenStatusModal(job: StaffJob) {
    setSelectedJob(job);
    setNewStatus((job.work_status as StaffWorkStatus) ?? "assigned");
    setRemarks(job.remarks ?? "");
    setStatusDialogOpen(true);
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
      <header className="border-b bg-card">
        <div className="mx-auto flex h-16 max-w-5xl items-center justify-between px-4">
          <div>
            <div className="flex items-center gap-2">
              <h1 className="text-lg font-bold tracking-tight text-foreground">Staff Portal</h1>
              <Badge variant="outline" className="text-xs">
                Active Staff
              </Badge>
            </div>
            <p className="text-xs text-muted-foreground">View matching jobs and manage your assignments</p>
          </div>

          <div className="flex items-center gap-2">
            <Button
              variant="outline"
              size="sm"
              onClick={() => setProfileOpen(true)}
            >
              <User className="mr-1.5 h-3.5 w-3.5" />
              My Profile
            </Button>
            <Button
              variant="outline"
              size="sm"
              onClick={() => refetch()}
              disabled={isLoading || isRefetching}
            >
              <RotateCw className={`mr-1.5 h-3.5 w-3.5 ${isRefetching ? "animate-spin" : ""}`} />
              Refresh
            </Button>
            <Button variant="ghost" size="sm" onClick={handleSignOut} className="text-muted-foreground">
              <LogOut className="mr-1.5 h-3.5 w-3.5" />
              Sign Out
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

          {/* Job Details Modal (opened from Wallet History or Card) */}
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

              <div className="space-y-3 py-2 text-xs">
                {/* Location & Dates */}
                <div className="rounded-md border bg-muted/30 p-2.5 space-y-1.5 text-muted-foreground">
                  <div className="flex items-center gap-1.5">
                    <MapPin className="h-3.5 w-3.5 text-primary shrink-0" />
                    <span className="font-medium text-foreground">{viewingJob?.location}</span>
                  </div>
                  <div className="flex items-center gap-1.5">
                    <Calendar className="h-3.5 w-3.5 text-primary shrink-0" />
                    <span>
                      {viewingJob?.start_date ? new Date(viewingJob.start_date).toLocaleDateString() : ""} –{" "}
                      {viewingJob?.end_date ? new Date(viewingJob.end_date).toLocaleDateString() : ""}
                    </span>
                  </div>
                </div>

                {/* Confidential Job Explanation & Contact Details */}
                {viewingJob?.details ? (
                  <div className="rounded-md border border-primary/25 bg-primary/5 p-3 space-y-2">
                    <p className="font-semibold text-primary text-[11px] uppercase tracking-wider">
                      Confidential Job Details
                    </p>
                    {viewingJob.details.job_explanation && (
                      <p className="text-xs text-foreground/90 whitespace-pre-wrap leading-relaxed">
                        {viewingJob.details.job_explanation}
                      </p>
                    )}
                    <div className="pt-2 border-t border-border/50 space-y-1">
                      <div className="flex items-center gap-1.5">
                        <User className="h-3.5 w-3.5 text-muted-foreground" />
                        <span className="font-medium text-foreground">{viewingJob.details.contact_person_name}</span>
                      </div>
                      <div className="flex items-center gap-1.5">
                        <Phone className="h-3.5 w-3.5 text-muted-foreground" />
                        <a
                          href={`tel:${viewingJob.details.contact_phone_number}`}
                          className="font-medium text-primary hover:underline"
                        >
                          {viewingJob.details.contact_phone_number}
                        </a>
                      </div>
                    </div>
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
                    onOpenStatusModal={handleOpenStatusModal}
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
                    onOpenStatusModal={handleOpenStatusModal}
                  />
                ))}
              </div>
            )}
          </TabsContent>
        </Tabs>
      </main>

      {/* Status Update / Completion Dialog */}
      <Dialog open={statusDialogOpen} onOpenChange={setStatusDialogOpen}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Update Work Status</DialogTitle>
            <DialogDescription className="text-xs">
              {selectedJob?.title} &ndash; Keep your supervisor informed about task progress.
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-4 py-2">
            <div className="space-y-1.5">
              <label className="text-xs font-medium text-foreground">Status</label>
              <Select
                value={newStatus}
                onValueChange={(val) => setNewStatus(val as StaffWorkStatus)}
              >
                <SelectTrigger>
                  <SelectValue placeholder="Select status" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="assigned">Assigned / In Progress</SelectItem>
                  <SelectItem value="completed">Completed (Finished Work)</SelectItem>
                  <SelectItem value="cancelled">Cancelled / Unable to Complete</SelectItem>
                </SelectContent>
              </Select>
            </div>

            <div className="space-y-1.5">
              <label className="text-xs font-medium text-foreground">
                Remarks / Completion Notes (Optional)
              </label>
              <Textarea
                placeholder="Add any notes, findings, or proof of task completion..."
                value={remarks}
                onChange={(e) => setRemarks(e.target.value)}
                rows={3}
                className="text-xs"
              />
            </div>
          </div>

          <DialogFooter className="gap-2 sm:gap-0">
            <Button variant="outline" onClick={() => setStatusDialogOpen(false)}>
              Cancel
            </Button>
            <Button
              onClick={() => updateStatusMutation.mutate()}
              disabled={updateStatusMutation.isPending}
            >
              {updateStatusMutation.isPending ? "Saving..." : "Save Updates"}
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
              Your registration information, location jurisdiction, and selected preferences.
            </DialogDescription>
          </DialogHeader>

          {loadingProfile ? (
            <div className="flex flex-col items-center justify-center py-12 text-muted-foreground">
              <Loader2 className="h-8 w-8 animate-spin" />
              <p className="mt-2 text-xs">Loading profile information...</p>
            </div>
          ) : staffProfile ? (
            <div className="space-y-5 text-sm">
              {/* Personal Details */}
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

              {/* Work Availability & Payment */}
              <div className="rounded-lg border p-3.5 bg-muted/20 space-y-2">
                <h4 className="font-semibold text-xs tracking-wider uppercase text-muted-foreground">
                  Work Setup & Payment
                </h4>
                <div className="grid grid-cols-2 gap-2 text-xs">
                  <div><span className="text-muted-foreground">Work Mode:</span> <p className="font-medium capitalize">{staffProfile.work_mode || "—"}</p></div>
                  <div><span className="text-muted-foreground">Daily Time:</span> <p className="font-medium">{staffProfile.daily_availability || "—"}</p></div>
                  <div><span className="text-muted-foreground">Device:</span> <p className="font-medium capitalize">{staffProfile.available_device || "—"}</p></div>
                  <div><span className="text-muted-foreground">Internet:</span> <p className="font-medium capitalize">{staffProfile.internet_facility || "—"}</p></div>
                  <div className="col-span-2"><span className="text-muted-foreground">Payment Preference:</span> <p className="font-medium capitalize">{staffProfile.payment_preference || "—"}</p></div>
                </div>
              </div>
            </div>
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
    </div>
  );
}
