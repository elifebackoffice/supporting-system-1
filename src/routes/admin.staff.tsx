import { useState, useEffect, type FormEvent } from "react";
import { createFileRoute, getRouteApi, redirect } from "@tanstack/react-router";
import { useMutation, useQuery, useQueryClient, useSuspenseQuery } from "@tanstack/react-query";
import { format } from "date-fns";
import {
  Award,
  BarChart3,
  Briefcase,
  CalendarDays,
  CheckCircle2,
  ChevronDown,
  Clock3,
  CreditCard,
  Eye,
  GraduationCap,
  IndianRupee,
  Info,
  KeyRound,
  Loader2,
  Lock,
  Mail,
  MapPin,
  Maximize2,
  MessageSquare,
  Pencil,
  Phone,
  Plus,
  Search,
  Smartphone,
  Tag,
  Trash2,
  User,
  UserRoundCheck,
  UserRoundX,
  Wallet,
  Wifi,
} from "lucide-react";

import { useServerFn } from "@tanstack/react-start";
import { Building2 } from "lucide-react";
import { listDepartments } from "@/lib/jobs.functions";

import {
  AdminPageHeader,
  EmptyState,
  FormField,
  InlineError,
} from "@/components/admin/admin-shared";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Calendar } from "@/components/ui/calendar";
import { Card } from "@/components/ui/card";
import {
  Collapsible,
  CollapsibleContent,
  CollapsibleTrigger,
} from "@/components/ui/collapsible";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { Input } from "@/components/ui/input";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { categoriesQueryOptions, locationsQueryOptions } from "@/lib/admin-data";
import { dashboardMetricsQueryOptions, staffDirectoryQueryOptions } from "@/lib/admin-queries";
import {
  createStaffAccount,
  updateStaffStatus,
  updateStaffMember,
  updateStaffRank,
  adminResetStaffPassword,
  deleteStaffMember,
  approveStaffMember,
  getStaffFullDetailsAdmin,
} from "@/lib/backoffice.functions";
import type { StaffDirectoryMember, StaffFullDetails } from "@/lib/backoffice.functions";
import { canAccessModule, staffCreateSchema } from "@/lib/backoffice.schemas";
import { supabase } from "@/integrations/supabase/client";
import { cn } from "@/lib/utils";
import { toast } from "sonner";

type StaffAssignmentSummary = {
  job_id: string;
  title: string;
  short_description?: string | null;
  start_date?: string | null;
  end_date?: string | null;
  panchayath_name?: string;
  ward_number?: string;
  work_status: string;
  work_type: string;
  applied_at: string;
  remarks: string | null;
  status_updated_at: string | null;
  reward_approved_at: string | null;
  approved_cash_amount: number | null;
  approved_points_amount: number | null;
  cash_reward_amount: number | null;
  cash_reward_variable?: boolean | null;
  points_reward: number | null;
  private_details?: {
    job_explanation: string | null;
    contact_person_name: string | null;
    contact_phone_number: string | null;
  } | null;
};

type StaffWalletData = {
  cash_balance: number;
  point_balance: number;
};

type StaffWalletTransaction = {
  id: string;
  wallet_type: string;
  amount: number;
  created_at: string;
  job_title?: string;
};

export const Route = createFileRoute("/admin/staff")({
  beforeLoad: async () => {
    const { data } = await supabase.auth.getSession();
    if (!data.session) {
      throw redirect({ to: "/login" });
    }
  },
  loader: async ({ context }) => {
    const [locations, categories, staff] = await Promise.all([
      context.queryClient.ensureQueryData(locationsQueryOptions),
      context.queryClient.ensureQueryData(categoriesQueryOptions),
      context.queryClient.ensureQueryData(staffDirectoryQueryOptions),
    ]);
    return { locations, categories, staff };
  },
  component: AdminStaffPage,
});

function calculateAge(dateOfBirth: string | null): string {
  if (!dateOfBirth) return "Not provided";
  const birthDate = new Date(dateOfBirth);
  if (!Number.isFinite(birthDate.getTime())) return "Not provided";
  const today = new Date();
  let age = today.getFullYear() - birthDate.getFullYear();
  const monthDifference = today.getMonth() - birthDate.getMonth();
  if (monthDifference < 0 || (monthDifference === 0 && today.getDate() < birthDate.getDate())) {
    age -= 1;
  }
  return `${age} years`;
}

function profileValue(value: string | null | undefined): string {
  if (!value?.trim()) return "Not provided";
  const labels: Record<string, string> = {
    wfh: "Work from home",
    office: "Office",
    both: "Both",
    smartphone: "Smartphone",
    computer: "Computer",
    yes: "Available",
    no: "Not available",
    upi: "UPI",
    bank_account: "Bank account",
    married: "Married",
    unmarried: "Unmarried",
    divorced: "Divorced",
    widow: "Widowed",
    experienced: "Experienced",
    fresher: "Fresher",
  };
  const normalized = value.trim().toLowerCase();
  return labels[normalized] ?? value.replaceAll("_", " ").replace(/\b\w/g, (letter) => letter.toUpperCase());
}

function profileDate(value: string | null | undefined): string {
  if (!value) return "Not provided";
  const date = new Date(value);
  return Number.isFinite(date.getTime()) ? format(date, "dd MMMM yyyy") : "Not provided";
}

export function AdminStaffPage() {
  const { access } = getRouteApi("/admin").useRouteContext();
  const canManageStaff = canAccessModule(access.role, access.permissions, "staff:manage");
  const queryClient = useQueryClient();

  const { data: locations } = useSuspenseQuery(locationsQueryOptions);
  const { data: categories } = useSuspenseQuery(categoriesQueryOptions);
  const { data: staff } = useSuspenseQuery(staffDirectoryQueryOptions);

  const [open, setOpen] = useState(false);
  const [editingMember, setEditingMember] = useState<StaffDirectoryMember | null>(null);
  const [editFullName, setEditFullName] = useState("");
  const [editMobile, setEditMobile] = useState("");
  const [editDob, setEditDob] = useState<Date | undefined>(undefined);
  const [editPanchayath, setEditPanchayath] = useState("");
  const [editWard, setEditWard] = useState("");
  const [editCategoryIds, setEditCategoryIds] = useState<string[]>([]);
  const [editError, setEditError] = useState<string | null>(null);
  const [editBusy, setEditBusy] = useState(false);

  const [resetMember, setResetMember] = useState<StaffDirectoryMember | null>(null);
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [resetError, setResetError] = useState<string | null>(null);
  const [resetBusy, setResetBusy] = useState(false);

  const [deletingMember, setDeletingMember] = useState<StaffDirectoryMember | null>(null);
  const [deleteError, setDeleteError] = useState<string | null>(null);
  const [deleteBusy, setDeleteBusy] = useState(false);

  const [performanceStaff, setPerformanceStaff] = useState<StaffDirectoryMember | null>(null);
  const [detailsMember, setDetailsMember] = useState<StaffDirectoryMember | null>(null);
  const [lightboxPhoto, setLightboxPhoto] = useState<string | null>(null);
  const [rankDraft, setRankDraft] = useState("");
  const [performanceJobs, setPerformanceJobs] = useState<StaffAssignmentSummary[]>([]);
  const [loadingPerformanceJobs, setLoadingPerformanceJobs] = useState(false);
  const [selectedJobDetail, setSelectedJobDetail] = useState<StaffAssignmentSummary | null>(null);
  const [staffWallet, setStaffWallet] = useState<StaffWalletData | null>(null);
  const [walletTransactions, setWalletTransactions] = useState<StaffWalletTransaction[]>([]);
  const [loadingWallet, setLoadingWallet] = useState(false);

  const [approvingUserId, setApprovingUserId] = useState<string | null>(null);

  const [search, setSearch] = useState("");
  const [panchayathFilter, setPanchayathFilter] = useState("all");
  const [wardFilter, setWardFilter] = useState("all");
  const [categoryFilter, setCategoryFilter] = useState("all");
  const [statusFilter, setStatusFilter] = useState("all");

  // Track expanded cards for the collapse model
  const [expandedIds, setExpandedIds] = useState<Record<string, boolean>>({});

  const [dob, setDob] = useState<Date | undefined>(undefined);
  const [selectedPanchayath, setSelectedPanchayath] = useState("");
  const [selectedWard, setSelectedWard] = useState("");
  const [selectedCategory, setSelectedCategory] = useState("");
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const createStaff = useServerFn(createStaffAccount);
  const changeStaffStatus = useServerFn(updateStaffStatus);
  const editStaff = useServerFn(updateStaffMember);
  const resetPassword = useServerFn(adminResetStaffPassword);
  const removeStaff = useServerFn(deleteStaffMember);
  const approveStaff = useServerFn(approveStaffMember);
  const saveStaffRank = useServerFn(updateStaffRank);
  const fetchStaffFullDetails = useServerFn(getStaffFullDetailsAdmin);
  const {
    data: fullDetails,
    isPending: loadingFullDetails,
    error: fullDetailsError,
  } = useQuery<StaffFullDetails>({
    queryKey: ["backoffice", "staff-full-details", detailsMember?.user_id],
    enabled: detailsMember !== null,
    queryFn: () => {
      if (!detailsMember) throw new Error("Choose a staff member first.");
      return fetchStaffFullDetails({ data: { user_id: detailsMember.user_id } });
    },
  });
  const updateRankMutation = useMutation({
    mutationFn: (input: { data: { user_id: string; rank: string } }) => saveStaffRank(input),
    onSuccess: (_result, variables) => {
      const rank = variables.data.rank;
      setPerformanceStaff((current) => current ? { ...current, rank } : current);
      void queryClient.invalidateQueries({ queryKey: ["backoffice", "staff"] });
      if (performanceStaff) {
        void queryClient.invalidateQueries({
          queryKey: ["backoffice", "staff-full-details", performanceStaff.user_id],
        });
      }
      toast.success(rank ? "Staff rank updated." : "Staff rank removed.");
    },
    onError: (error) => toast.error(error instanceof Error ? error.message : "Could not update rank."),
  });

  function toggleExpand(id: string) {
    setExpandedIds((prev) => ({ ...prev, [id]: !prev[id] }));
  }

  function expandAll() {
    const all: Record<string, boolean> = {};
    filteredStaff.forEach((m) => {
      all[m.user_id] = true;
    });
    setExpandedIds(all);
  }

  function collapseAll() {
    setExpandedIds({});
  }

  useEffect(() => {
    setRankDraft(performanceStaff?.rank ?? "");
    if (!performanceStaff) {
      setPerformanceJobs([]);
      setStaffWallet(null);
      setWalletTransactions([]);
      setSelectedJobDetail(null);
      return;
    }

    setLoadingPerformanceJobs(true);
    setLoadingWallet(true);

    // 1. Fetch Job Application History
    supabase
      .from("job_applications")
      .select(
        `
        job_id,
        status,
        work_status,
        created_at,
        remarks,
        status_updated_at,
        reward_approved_at,
        approved_cash_amount,
        approved_points_amount,
        jobs (
          title,
          short_description,
          start_date,
          end_date,
          panchayath_id,
          ward_id,
          cash_reward_amount,
          cash_reward_variable,
          points_reward,
          job_private_details (
            job_explanation,
            contact_person_name,
            contact_phone_number
          )
        )
      `
      )
      .eq("staff_id", performanceStaff.user_id)
      .order("created_at", { ascending: false })
      .then(({ data, error }) => {
        if (error || !data) {
          setPerformanceJobs([]);
        } else {
          const mapped: StaffAssignmentSummary[] = data.map((row: any) => {
            const j = row.jobs;
            const p = j?.panchayath_id ? panchayathName(j.panchayath_id) : "—";
            const w = j?.ward_id ? wardName(j.ward_id) : "—";
            const priv = Array.isArray(j?.job_private_details)
              ? j.job_private_details[0]
              : j?.job_private_details;

            return {
              job_id: row.job_id,
              title: j?.title ?? "Untitled Job",
              short_description: j?.short_description ?? null,
              start_date: j?.start_date ?? null,
              end_date: j?.end_date ?? null,
              panchayath_name: p,
              ward_number: String(w),
              work_status: row.work_status ?? row.status ?? "applied",
              work_type: p !== "—" ? `${p} (W${w})` : "General",
              applied_at: row.created_at,
              remarks: row.remarks ?? null,
              status_updated_at: row.status_updated_at ?? null,
              reward_approved_at: row.reward_approved_at ?? null,
              approved_cash_amount: row.approved_cash_amount ?? null,
              approved_points_amount: row.approved_points_amount ?? null,
              cash_reward_amount: j?.cash_reward_amount ?? null,
              cash_reward_variable: j?.cash_reward_variable ?? null,
              points_reward: j?.points_reward ?? null,
              private_details: priv
                ? {
                    job_explanation: priv.job_explanation ?? null,
                    contact_person_name: priv.contact_person_name ?? null,
                    contact_phone_number: priv.contact_phone_number ?? null,
                  }
                : null,
            };
          });
          setPerformanceJobs(mapped);
        }
        setLoadingPerformanceJobs(false);
      });

    // 2. Fetch Live Wallet Balances
    supabase
      .from("staff_wallets" as any)
      .select("cash_balance, point_balance")
      .eq("staff_id", performanceStaff.user_id)
      .maybeSingle()
      .then(({ data }) => {
        if (data) {
          setStaffWallet({
            cash_balance: (data as any).cash_balance ?? 0,
            point_balance: (data as any).point_balance ?? 0,
          });
        } else {
          setStaffWallet({ cash_balance: 0, point_balance: 0 });
        }
      });

    // 3. Fetch Wallet Transaction History
    supabase
      .from("wallet_transactions" as any)
      .select("id, wallet_type, amount, created_at, job_id, jobs(title)")
      .eq("staff_id", performanceStaff.user_id)
      .order("created_at", { ascending: false })
      .limit(20)
      .then(({ data }) => {
        if (data && Array.isArray(data)) {
          setWalletTransactions(
            data.map((tx: any) => ({
              id: tx.id,
              wallet_type: tx.wallet_type,
              amount: Number(tx.amount),
              created_at: tx.created_at,
              job_title: tx.jobs?.title ?? "Job Reward",
            }))
          );
        } else {
          setWalletTransactions([]);
        }
        setLoadingWallet(false);
      });
  }, [performanceStaff]);

  const availableWards = locations.wards.filter((w) => w.panchayath_id === selectedPanchayath);
  const filterWards = locations.wards.filter((w) => w.panchayath_id === panchayathFilter);
  const editAvailableWards = locations.wards.filter((w) => w.panchayath_id === editPanchayath);

  function panchayathName(id: string) {
    return locations.panchayaths.find((p) => p.id === id)?.name ?? "Unknown";
  }

  function wardName(id: string) {
    return locations.wards.find((w) => w.id === id)?.ward_number ?? "?";
  }

  function categoryName(id: string | null) {
    if (!id) return "General";
    return categories.find((c) => c.id === id)?.name ?? "Unknown";
  }

  const filteredStaff = staff.filter((member) => {
    const q = search.toLowerCase();
    const matchSearch =
      member.full_name.toLowerCase().includes(q) || member.mobile_number.includes(q);
    const matchP = panchayathFilter === "all" || member.panchayath_id === panchayathFilter;
    const matchW = wardFilter === "all" || member.ward_id === wardFilter;
    const matchC =
      categoryFilter === "all" ||
      (member.selected_categories && member.selected_categories.some((c) => c.id === categoryFilter)) ||
      member.job_category_id === categoryFilter;
    const matchS =
      statusFilter === "all" ||
      (statusFilter === "pending" && member.approval_status === "pending") ||
      (statusFilter === "active" && member.is_active && member.approval_status !== "pending") ||
      (statusFilter === "inactive" && !member.is_active && member.approval_status !== "pending");
    return matchSearch && matchP && matchW && matchC && matchS;
  });
  const { data: departments = [] } = useQuery({
    queryKey: ["admin-departments"],
    queryFn: () => listDepartments(),
  });

  const [selectedDepartments, setSelectedDepartments] = useState<string[]>([]);
  const [editDepartmentIds, setEditDepartmentIds] = useState<string[]>([]);

  
  async function toggleStatus(member: StaffDirectoryMember) {
    try {
      await changeStaffStatus({
        data: { user_id: member.user_id, is_active: !member.is_active },
      });
      await queryClient.invalidateQueries({ queryKey: staffDirectoryQueryOptions.queryKey });
      await queryClient.invalidateQueries({ queryKey: dashboardMetricsQueryOptions.queryKey });
    } catch (err: any) {
      alert(err.message || "Failed to update status");
    }
  }

  async function handleApprove(member: StaffDirectoryMember) {
    setApprovingUserId(member.user_id);
    try {
      await approveStaff({
        data: { user_id: member.user_id },
      });
      await queryClient.invalidateQueries({ queryKey: staffDirectoryQueryOptions.queryKey });
      await queryClient.invalidateQueries({ queryKey: dashboardMetricsQueryOptions.queryKey });
    } catch (err: any) {
      alert(err.message || "Failed to approve staff member.");
    } finally {
      setApprovingUserId(null);
    }
  }

  async function handleCreateStaff(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setErrorMessage(null);
    setBusy(true);

    const form = new FormData(e.currentTarget);
      const raw = {
      full_name: form.get("full_name") as string,
      mobile_number: form.get("mobile_number") as string,
      panchayath_id: selectedPanchayath,
      ward_id: selectedWard,
      job_category_id: selectedCategory || undefined,
      department_ids: selectedDepartments,
      password: form.get("password") as string,
      date_of_birth: dob ? format(dob, "yyyy-MM-dd") : undefined,
    };


    const confirmPassword = form.get("confirm_password") as string;
    if (raw.password !== confirmPassword) {
      setErrorMessage("Passwords do not match.");
      setBusy(false);
      return;
    }

    const parsed = staffCreateSchema.safeParse(raw);
    if (!parsed.success) {
      setErrorMessage(parsed.error.issues[0]?.message || "Invalid input.");
      setBusy(false);
      return;
    }

    try {
      await createStaff({ data: parsed.data });
      await queryClient.invalidateQueries({ queryKey: staffDirectoryQueryOptions.queryKey });
      await queryClient.invalidateQueries({ queryKey: dashboardMetricsQueryOptions.queryKey });
            setOpen(false);
      setDob(undefined);
      setSelectedPanchayath("");
      setSelectedWard("");
      setSelectedCategory("");
      setSelectedDepartments([]);

    } catch (err: any) {
      setErrorMessage(err.message || "Could not register staff member.");
    } finally {
      setBusy(false);
    }
  }

  function startEdit(member: StaffDirectoryMember) {
    setEditingMember(member);
    setEditFullName(member.full_name);
    setEditMobile(member.mobile_number);
    setEditDob(member.date_of_birth ? new Date(member.date_of_birth) : undefined);
    setEditPanchayath(member.panchayath_id);
    setEditWard(member.ward_id);
        setEditDepartmentIds((member.selected_departments ?? []).map((d) => d.id));

    const initialCategories =
      member.selected_categories && member.selected_categories.length > 0
        ? member.selected_categories.map((c) => c.id)
        : member.job_category_id
        ? [member.job_category_id]
        : [];
    setEditCategoryIds(initialCategories);
    setEditError(null);
  }

  async function handleSaveEdit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (!editingMember) return;
    setEditError(null);
    const fullName = editFullName.trim();
    if (!fullName) {
      setEditError("Full name is required.");
      return;
    }
    if (!editPanchayath) {
      setEditError("Please select a panchayath.");
      return;
    }
    if (!editWard) {
      setEditError("Please select a ward.");
      return;
    }
    if (editCategoryIds.length === 0) {
      setEditError("Please select at least one job category.");
      return;
    }
    setEditBusy(true);
    try {
    await editStaff({
      data: {
        user_id: editingMember.user_id,
        full_name: fullName,
        date_of_birth: editDob ? format(editDob, "yyyy-MM-dd") : null,
        panchayath_id: editPanchayath,
        ward_id: editWard,
        job_category_id: editCategoryIds[0] ?? null,
        category_ids: editCategoryIds,
        department_ids: editDepartmentIds,
      },
    });

      await queryClient.invalidateQueries({ queryKey: staffDirectoryQueryOptions.queryKey });
      await queryClient.invalidateQueries({ queryKey: dashboardMetricsQueryOptions.queryKey });
      setEditingMember(null);
    } catch (err: any) {
      setEditError(err.message || "Failed to update staff member.");
    } finally {
      setEditBusy(false);
    }
  }

  function toggleEditCategory(categoryId: string) {
    setEditCategoryIds((prev) =>
      prev.includes(categoryId) ? prev.filter((id) => id !== categoryId) : [...prev, categoryId]
    );
  }

  async function handleResetPassword(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (!resetMember) return;
    setResetError(null);

    if (newPassword.length < 8) {
      setResetError("Password must be at least 8 characters.");
      return;
    }
    if (newPassword !== confirmPassword) {
      setResetError("Passwords do not match.");
      return;
    }

    setResetBusy(true);
    try {
      await resetPassword({
        data: {
          user_id: resetMember.user_id,
          password: newPassword,
        },
      });
      setResetMember(null);
      setNewPassword("");
      setConfirmPassword("");
    } catch (err: any) {
      setResetError(err.message || "Failed to reset password.");
    } finally {
      setResetBusy(false);
    }
  }

  async function handleDeleteStaff() {
    if (!deletingMember) return;
    setDeleteError(null);
    setDeleteBusy(true);
    try {
      await removeStaff({
        data: {
          user_id: deletingMember.user_id,
        },
      });
      await queryClient.invalidateQueries({ queryKey: staffDirectoryQueryOptions.queryKey });
      await queryClient.invalidateQueries({ queryKey: dashboardMetricsQueryOptions.queryKey });
      setDeletingMember(null);
    } catch (err: any) {
      setDeleteError(err.message || "Failed to delete staff member.");
    } finally {
      setDeleteBusy(false);
    }
  }

  const completedCount = performanceJobs.filter((j) => j.work_status === "completed").length;
  const inProgressCount = performanceJobs.filter((j) => j.work_status === "in_progress").length;
  const completionRate =
    performanceJobs.length > 0
      ? Math.round((completedCount / performanceJobs.length) * 100)
      : 0;

  return (
    <div className="space-y-6">
      <AdminPageHeader
        title="Staff Directory"
        description="Registered local workforce across panchayaths and wards."
        action={
          canManageStaff && (
            <Button
              onClick={() => {
                setErrorMessage(null);
                setDob(undefined);
                setSelectedPanchayath("");
                setSelectedWard("");
                setSelectedCategory("");
                setOpen(true);
              }}
            >
              <Plus className="mr-2 size-4" />
              Add Staff Member
            </Button>
          )
        }
      />

      {/* Filter Toolbar */}
      <Card className="p-4 space-y-4">
        <div className="grid grid-cols-1 md:grid-cols-5 gap-3">
          <div className="relative md:col-span-1">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 size-4 text-muted-foreground" />
            <Input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search by name, mobile…"
              className="pl-9"
            />
          </div>

          <Select
            value={panchayathFilter}
            onValueChange={(val) => {
              setPanchayathFilter(val);
              setWardFilter("all");
            }}
          >
            <SelectTrigger>
              <SelectValue placeholder="All Panchayaths" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All Panchayaths</SelectItem>
              {locations.panchayaths.map((p) => (
                <SelectItem key={p.id} value={p.id}>
                  {p.name}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>

          <Select value={wardFilter} onValueChange={setWardFilter} disabled={panchayathFilter === "all"}>
            <SelectTrigger>
              <SelectValue placeholder="All Wards" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All Wards</SelectItem>
              {filterWards.map((w) => (
                <SelectItem key={w.id} value={w.id}>
                  Ward {w.ward_number}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>

          <Select value={categoryFilter} onValueChange={setCategoryFilter}>
            <SelectTrigger>
              <SelectValue placeholder="All Categories" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All Categories</SelectItem>
              {categories.map((c) => (
                <SelectItem key={c.id} value={c.id}>
                  {c.name}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>

          <Select value={statusFilter} onValueChange={setStatusFilter}>
            <SelectTrigger>
              <SelectValue placeholder="All Status" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All Status</SelectItem>
              <SelectItem value="active">Active</SelectItem>
              <SelectItem value="inactive">Inactive</SelectItem>
              <SelectItem value="pending">Pending Approval</SelectItem>
            </SelectContent>
          </Select>
        </div>
      </Card>

      {/* Directory Count & Collapse Controls */}
      <div className="flex flex-wrap items-center justify-between gap-3 px-1">
        <p className="text-sm text-muted-foreground font-medium">
          Showing <span className="text-foreground font-semibold">{filteredStaff.length}</span> staff member{filteredStaff.length === 1 ? "" : "s"}
        </p>
        <div className="flex items-center gap-2">
          <Button
            variant="ghost"
            size="sm"
            onClick={expandAll}
            className="text-xs h-8 text-muted-foreground hover:text-foreground"
          >
            Expand All
          </Button>
          <span className="text-muted-foreground/40 text-xs">|</span>
          <Button
            variant="ghost"
            size="sm"
            onClick={collapseAll}
            className="text-xs h-8 text-muted-foreground hover:text-foreground"
          >
            Collapse All
          </Button>
        </div>
      </div>

      {/* Staff Directory - Expandable Cards (Collapse Model) */}
      <div className="space-y-3">
        {filteredStaff.length === 0 ? (
          <Card className="p-8">
            <EmptyState
              title="No staff members found"
              description="No staff match the current filter criteria."
            />
          </Card>
        ) : (
          filteredStaff.map((member) => {
            const isExpanded = !!expandedIds[member.user_id];
            const hasMultipleCategories =
              member.selected_categories && member.selected_categories.length > 0;

            return (
              <Card
                key={member.user_id}
                className={cn(
                  "transition-all duration-200 border shadow-xs overflow-hidden",
                  isExpanded ? "ring-1 ring-primary/25 bg-card" : "hover:border-primary/30"
                )}
              >
                <Collapsible
                  open={isExpanded}
                  onOpenChange={() => toggleExpand(member.user_id)}
                >
                  {/* Collapsed Header / Summary Bar */}
                  <div className="p-4 flex flex-col md:flex-row md:items-center justify-between gap-3">
                    <div className="flex items-start sm:items-center gap-3 min-w-0">
                      {/* Avatar initial badge */}
                      <div className="size-10 rounded-full bg-primary/10 text-primary font-semibold flex items-center justify-center shrink-0 text-sm">
                        {member.full_name.charAt(0).toUpperCase()}
                      </div>

                      <div className="min-w-0 space-y-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="font-semibold text-foreground truncate">
                            {member.full_name}
                          </span>
                          {member.approval_status === "pending" ? (
                            <Badge
                              variant="outline"
                              className="border-amber-500 text-amber-700 bg-amber-50 dark:bg-amber-950/40 dark:text-amber-300 text-xs px-2 py-0.5"
                            >
                              Pending Approval
                            </Badge>
                          ) : (
                            <Badge
                              variant={member.is_active ? "secondary" : "outline"}
                              className="text-xs px-2 py-0.5"
                            >
                              {member.is_active ? "Active" : "Inactive"}
                            </Badge>
                          )}
                        </div>

                        <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-muted-foreground">
                          <span className="font-mono flex items-center gap-1 text-foreground/80">
                            <Phone className="size-3 text-muted-foreground shrink-0" />
                            +91 {member.mobile_number}
                          </span>
                          <span>&bull;</span>
                          <span className="flex items-center gap-1">
                            <MapPin className="size-3 text-muted-foreground shrink-0" />
                            {panchayathName(member.panchayath_id)}, Ward {wardName(member.ward_id)}
                          </span>
                          {member.date_of_birth && (
                            <>
                              <span className="hidden sm:inline">&bull;</span>
                              <span className="hidden sm:inline text-muted-foreground">
                                DOB: {format(new Date(member.date_of_birth), "dd MMM yyyy")}
                              </span>
                            </>
                          )}
                        </div>
                      </div>
                    </div>

                    {/* Quick Actions & Expand Toggle */}
                    <div className="flex items-center gap-1.5 self-end md:self-auto shrink-0 pt-2 md:pt-0 border-t md:border-t-0 border-border/50 w-full md:w-auto justify-end">
                      <Button
                        variant="outline"
                        size="sm"
                        className="h-8 px-2.5 gap-1.5 text-xs text-primary border-primary/20 hover:bg-primary/10"
                        title={`View full profile for ${member.full_name}`}
                        aria-label={`View full profile for ${member.full_name}`}
                        onClick={(event) => {
                          event.stopPropagation();
                          setDetailsMember(member);
                        }}
                      >
                        <User className="size-3.5" />
                        <span className="hidden sm:inline">Full Profile</span>
                      </Button>
                      {canManageStaff && member.approval_status === "pending" && (
                        <Button
                          variant="default"
                          size="sm"
                          className="bg-emerald-600 hover:bg-emerald-700 text-white h-8 px-3 gap-1.5 text-xs font-medium shadow-xs"
                          title="Approve staff registration"
                          disabled={approvingUserId === member.user_id}
                          onClick={(e) => {
                            e.stopPropagation();
                            void handleApprove(member);
                          }}
                        >
                          <CheckCircle2 className="size-3.5" />
                          {approvingUserId === member.user_id ? "Approving…" : "Approve"}
                        </Button>
                      )}

                      <Button
                        variant="outline"
                        size="sm"
                        className="h-8 px-2.5 gap-1.5 text-xs"
                        title="View staff performance & rewards"
                        onClick={(e) => {
                          e.stopPropagation();
                          setPerformanceStaff(member);
                        }}
                      >
                        <BarChart3 className="size-3.5 text-primary" />
                        <span className="hidden sm:inline">Performance</span>
                      </Button>

                      <CollapsibleTrigger asChild>
                        <Button
                          variant="ghost"
                          size="sm"
                          className="h-8 px-2.5 gap-1 text-xs text-muted-foreground hover:text-foreground"
                          aria-label={isExpanded ? "Collapse details" : "Expand details"}
                        >
                          <span>{isExpanded ? "Hide" : "Details"}</span>
                          <ChevronDown
                            className={cn(
                              "size-4 transition-transform duration-200",
                              isExpanded && "rotate-180"
                            )}
                          />
                        </Button>
                      </CollapsibleTrigger>
                    </div>
                  </div>

                  {/* Expanded Content Drawer */}
                  <CollapsibleContent>
                    <div className="border-t bg-muted/20 p-4 space-y-4">
                      {/* Categories section */}
                      <div className="space-y-1.5">
                        <div className="flex items-center gap-1.5 text-xs font-medium text-muted-foreground">
                          <Tag className="size-3.5" />
                          <span>Assigned Job Categories</span>
                        </div>
                        <div className="flex flex-wrap gap-1.5">
                          {hasMultipleCategories ? (
                            member.selected_categories!.map((cat) => (
                              <Badge
                                key={cat.id}
                                variant="secondary"
                                className="text-xs px-2 py-0.5 bg-background border"
                              >
                                {cat.name}
                              </Badge>
                            ))
                          ) : member.job_category_id ? (
                            <Badge variant="secondary" className="text-xs px-2 py-0.5 bg-background border">
                              {categoryName(member.job_category_id)}
                            </Badge>
                          ) : (
                            <span className="text-xs text-muted-foreground italic">
                              No categories assigned
                            </span>
                          )}
                                             </div>
                      </div>

                      {/* Departments section */}
                      <div className="space-y-1.5">
                        <div className="flex items-center gap-1.5 text-xs font-medium text-muted-foreground">
                          <Building2 className="size-3.5" />
                          <span>Assigned Departments</span>
                        </div>
                        <div className="flex flex-wrap gap-1.5">
                          {member.selected_departments && member.selected_departments.length > 0 ? (
                            member.selected_departments.map((dept) => (
                              <Badge
                                key={dept.id}
                                variant="outline"
                                className="text-xs px-2 py-0.5 gap-1"
                              >
                                <Building2 className="size-3" />
                                {dept.name}
                              </Badge>
                            ))
                          ) : (
                            <span className="text-xs text-muted-foreground italic">
                              No departments assigned
                            </span>
                          )}
                        </div>
                      </div>

                      {/* Staff Metadata Grid */}

                      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 p-3 rounded-lg border bg-background/50 text-xs">
                        <div>
                          <span className="text-muted-foreground block mb-0.5">Assigned Location</span>
                          <p className="font-medium text-foreground">
                            {panchayathName(member.panchayath_id)}, Ward {wardName(member.ward_id)}
                          </p>
                        </div>
                        <div>
                          <span className="text-muted-foreground block mb-0.5">Date of Birth</span>
                          <p className="font-medium text-foreground">
                            {member.date_of_birth
                              ? format(new Date(member.date_of_birth), "dd MMMM yyyy")
                              : "Not provided"}
                          </p>
                        </div>
                        <div>
                          <span className="text-muted-foreground block mb-0.5">Account Status</span>
                          <p className="font-medium text-foreground capitalize">
                            {member.approval_status === "pending"
                              ? "Pending Admin Approval"
                              : member.is_active
                              ? "Active & Approved"
                              : "Inactive"}
                          </p>
                        </div>
                      </div>

                      {/* Action Toolbar */}
                      <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-border/40">
                        <div className="text-xs text-muted-foreground">
                          Staff ID: <span className="font-mono">{member.user_id.slice(0, 8)}…</span>
                        </div>

                        <div className="flex flex-wrap items-center gap-1.5">
                          <Button
                            variant="outline"
                            size="sm"
                            className="h-8 text-xs gap-1.5"
                            onClick={() => setDetailsMember(member)}
                          >
                            <Eye className="size-3.5" />
                            Full Profile
                          </Button>
                          {canManageStaff && (
                            <>
                              <Button
                                variant="outline"
                                size="sm"
                                className="h-8 text-xs gap-1.5"
                                onClick={() => startEdit(member)}
                              >
                                <Pencil className="size-3.5" />
                                Edit
                              </Button>
                              <Button
                                variant="outline"
                                size="sm"
                                className="h-8 text-xs gap-1.5"
                                onClick={() => {
                                  setResetMember(member);
                                  setResetError(null);
                                  setNewPassword("");
                                  setConfirmPassword("");
                                }}
                              >
                                <KeyRound className="size-3.5" />
                                Reset Password
                              </Button>
                              <Button
                                variant="outline"
                                size="sm"
                                className="h-8 text-xs gap-1.5"
                                onClick={() => void toggleStatus(member)}
                              >
                                {member.is_active ? (
                                  <>
                                    <UserRoundX className="size-3.5 text-amber-600" />
                                    Deactivate
                                  </>
                                ) : (
                                  <>
                                    <UserRoundCheck className="size-3.5 text-emerald-600" />
                                    Activate
                                  </>
                                )}
                              </Button>
                              <Button
                                variant="ghost"
                                size="sm"
                                className="h-8 text-xs gap-1.5 text-destructive hover:text-destructive hover:bg-destructive/10"
                                onClick={() => {
                                  setDeletingMember(member);
                                  setDeleteError(null);
                                }}
                              >
                                <Trash2 className="size-3.5" />
                                Delete
                              </Button>
                            </>
                          )}
                        </div>
                      </div>
                    </div>
                  </CollapsibleContent>
                </Collapsible>
              </Card>
            );
          })
        )}
      </div>

      {/* Staff Performance & Wallets Dialog */}
      <Dialog
        open={!!performanceStaff}
        onOpenChange={(isOpen) => {
          if (!isOpen) {
            setPerformanceStaff(null);
            setPerformanceJobs([]);
            setStaffWallet(null);
            setWalletTransactions([]);
            setSelectedJobDetail(null);
          }
        }}
      >
        <DialogContent className="max-w-4xl max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>Staff Performance & Rewards</DialogTitle>
            <DialogDescription>
              Job assignment history, completion remarks, and live wallet credits for {performanceStaff?.full_name}.
            </DialogDescription>
          </DialogHeader>

          {performanceStaff && (
            <div className="space-y-6 py-2">
              {/* Profile Bar */}
              <div className="rounded-lg border bg-muted/40 p-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <p className="font-semibold">{performanceStaff.full_name}</p>
                    <p className="text-sm text-muted-foreground">
                      +91 {performanceStaff.mobile_number} &bull; {panchayathName(performanceStaff.panchayath_id)}, Ward {wardName(performanceStaff.ward_id)}
                    </p>
                  </div>
                  <Badge variant={performanceStaff.is_active ? "secondary" : "outline"}>
                    {performanceStaff.is_active ? "Active" : "Inactive"}
                  </Badge>
                </div>
              </div>

              <div className="grid gap-3 md:grid-cols-2">
                <Card className="space-y-3 border-amber-300/60 bg-gradient-to-br from-amber-500/10 via-orange-500/5 to-rose-500/10 p-4 dark:border-amber-900">
                  <div className="flex items-center gap-2">
                    <Award className="size-4 text-amber-600" />
                    <h4 className="text-sm font-semibold">Staff Rank</h4>
                  </div>
                  {canManageStaff ? (
                    <div className="flex gap-2">
                      <Input
                        value={rankDraft}
                        onChange={(event) => setRankDraft(event.target.value)}
                        maxLength={40}
                        placeholder="e.g. Gold, Senior, Level 1"
                        aria-label={`Rank for ${performanceStaff.full_name}`}
                      />
                      <Button
                        type="button"
                        size="sm"
                        disabled={updateRankMutation.isPending || rankDraft.trim() === (performanceStaff.rank ?? "")}
                        onClick={() => updateRankMutation.mutate({ data: { user_id: performanceStaff.user_id, rank: rankDraft } })}
                      >
                        {updateRankMutation.isPending ? "Saving…" : "Save"}
                      </Button>
                    </div>
                  ) : (
                    <Badge className="border-amber-300 bg-amber-100 text-amber-900 dark:border-amber-800 dark:bg-amber-950 dark:text-amber-200">
                      {performanceStaff.rank || "Not assigned"}
                    </Badge>
                  )}
                  <p className="text-xs text-muted-foreground">
                    {canManageStaff ? "Only staff managers can assign or change this rank." : "Read-only rank; only staff managers can change it."}
                  </p>
                </Card>

                <Card className="space-y-3 p-4">
                  <div className="flex items-center gap-2">
                    <Tag className="size-4 text-primary" />
                    <h4 className="text-sm font-semibold">Staff Skills</h4>
                  </div>
                  {performanceStaff.skills.length ? (
                    <div className="flex flex-wrap gap-1.5">
                      {performanceStaff.skills.map((skill) => (
                        <Badge key={skill} variant="secondary">{skill}</Badge>
                      ))}
                    </div>
                  ) : (
                    <p className="text-xs text-muted-foreground">This staff member has not added any skills yet.</p>
                  )}
                </Card>
              </div>

              {/* Wallet Balances Card Grid */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <Card className="p-4 bg-emerald-50/50 dark:bg-emerald-950/20 border-emerald-200 dark:border-emerald-800">
                  <div className="flex items-center justify-between">
                    <div>
                      <p className="text-xs font-medium text-emerald-800 dark:text-emerald-300">
                        Cash Wallet Balance
                      </p>
                      <p className="text-2xl font-bold text-emerald-900 dark:text-emerald-100 mt-1">
                        ₹{(staffWallet?.cash_balance ?? 0).toLocaleString("en-IN")}
                      </p>
                    </div>
                    <div className="size-10 rounded-full bg-emerald-100 dark:bg-emerald-900 flex items-center justify-center text-emerald-700 dark:text-emerald-300">
                      <IndianRupee className="size-5" />
                    </div>
                  </div>
                  <p className="text-xs text-emerald-700 dark:text-emerald-400 mt-2">
                    Credited from completed & verified direct-payment jobs.
                  </p>
                </Card>

                <Card className="p-4 bg-blue-50/50 dark:bg-blue-950/20 border-blue-200 dark:border-blue-800">
                  <div className="flex items-center justify-between">
                    <div>
                      <p className="text-xs font-medium text-blue-800 dark:text-blue-300">
                        Point Wallet Balance
                      </p>
                      <p className="text-2xl font-bold text-blue-900 dark:text-blue-100 mt-1">
                        {(staffWallet?.point_balance ?? 0).toLocaleString("en-IN")}{" "}
                        <span className="text-sm font-normal text-muted-foreground">pts</span>
                      </p>
                    </div>
                    <div className="size-10 rounded-full bg-blue-100 dark:bg-blue-900 flex items-center justify-center text-blue-700 dark:text-blue-300">
                      <Award className="size-5" />
                    </div>
                  </div>
                  <p className="text-xs text-blue-700 dark:text-blue-400 mt-2">
                    Accumulated points from verified point-based tasks.
                  </p>
                </Card>
              </div>

              {/* KPI Performance Metrics */}
              <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
                <Card className="p-3">
                  <div className="flex items-center gap-2 text-muted-foreground text-xs font-medium">
                    <CalendarDays className="size-4 text-primary" />
                    Total Assigned
                  </div>
                  <p className="text-2xl font-bold mt-1">{performanceJobs.length}</p>
                </Card>

                <Card className="p-3">
                  <div className="flex items-center gap-2 text-muted-foreground text-xs font-medium">
                    <CheckCircle2 className="size-4 text-emerald-600" />
                    Completed
                  </div>
                  <p className="text-2xl font-bold mt-1">
                    {performanceJobs.filter((j) => j.work_status === "completed").length}
                  </p>
                </Card>

                <Card className="p-3">
                  <div className="flex items-center gap-2 text-muted-foreground text-xs font-medium">
                    <Award className="size-4 text-amber-600" />
                    Completion Rate
                  </div>
                  <p className="text-2xl font-bold mt-1">
                    {performanceJobs.length > 0
                      ? `${Math.round(
                          (performanceJobs.filter((j) => j.work_status === "completed").length /
                            performanceJobs.length) *
                            100
                        )}%`
                      : "0%"}
                  </p>
                </Card>

                <Card className="p-3">
                  <div className="flex items-center gap-2 text-muted-foreground text-xs font-medium">
                    <Clock3 className="size-4 text-blue-600" />
                    In Progress
                  </div>
                  <p className="text-2xl font-bold mt-1">
                    {performanceJobs.filter((j) => j.work_status === "in_progress").length}
                  </p>
                </Card>
              </div>

              {/* Interactive Job Assignment History */}
              <div className="space-y-3">
                <div className="flex items-center justify-between">
                  <h4 className="font-semibold text-sm">Job Assignment History</h4>
                  <span className="text-xs text-muted-foreground">
                    Click any job to view remarks & confidential details
                  </span>
                </div>
                {loadingPerformanceJobs ? (
                  <div className="text-sm text-muted-foreground py-4 text-center">
                    Loading job history…
                  </div>
                ) : performanceJobs.length === 0 ? (
                  <p className="text-sm text-muted-foreground text-center py-4 border rounded-md">
                    No jobs claimed or assigned yet.
                  </p>
                ) : (
                  <div className="border rounded-md overflow-hidden">
                    <Table>
                      <TableHeader>
                        <TableRow>
                          <TableHead>Job Title</TableHead>
                          <TableHead>Location</TableHead>
                          <TableHead>Status</TableHead>
                          <TableHead>Reward</TableHead>
                          <TableHead>Assigned Date</TableHead>
                          <TableHead className="text-right">Action</TableHead>
                        </TableRow>
                      </TableHeader>
                      <TableBody>
                        {performanceJobs.map((job) => (
                          <TableRow
                            key={job.job_id}
                            className="cursor-pointer hover:bg-muted/50 transition-colors"
                            onClick={() => setSelectedJobDetail(job)}
                          >
                            <TableCell className="font-medium">
                              <div>{job.title}</div>
                              {job.remarks && (
                                <p className="text-xs text-muted-foreground truncate max-w-xs mt-0.5">
                                  Remarks: {job.remarks}
                                </p>
                              )}
                            </TableCell>
                            <TableCell className="text-xs">{job.work_type ?? "—"}</TableCell>
                            <TableCell>
                              <Badge
                                variant={
                                  job.work_status === "completed"
                                    ? "secondary"
                                    : job.work_status === "in_progress"
                                      ? "default"
                                      : "outline"
                                }
                                className="capitalize text-xs"
                              >
                                {job.work_status.replace("_", " ")}
                              </Badge>
                            </TableCell>
                            <TableCell className="text-xs">
                              {job.reward_approved_at ? (
                                <div className="space-y-0.5">
                                  {job.approved_cash_amount != null && job.approved_cash_amount > 0 && (
                                    <span className="font-semibold text-emerald-600 block">
                                      ₹{job.approved_cash_amount}
                                    </span>
                                  )}
                                  {job.approved_points_amount != null && job.approved_points_amount > 0 && (
                                    <span className="font-semibold text-blue-600 block">
                                      {job.approved_points_amount} pts
                                    </span>
                                  )}
                                </div>
                              ) : (
                                <span className="text-muted-foreground">Pending verify</span>
                              )}
                            </TableCell>
                            <TableCell className="text-xs text-muted-foreground">
                              {job.applied_at ? format(new Date(job.applied_at), "dd MMM yyyy") : "—"}
                            </TableCell>
                            <TableCell className="text-right">
                              <Button
                                variant="ghost"
                                size="sm"
                                className="h-7 text-xs gap-1"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  setSelectedJobDetail(job);
                                }}
                              >
                                <Eye className="size-3.5" />
                                Details
                              </Button>
                            </TableCell>
                          </TableRow>
                        ))}
                      </TableBody>
                    </Table>
                  </div>
                )}
              </div>

              {/* Wallet Transaction History Table */}
              <div className="space-y-3 pt-2">
                <div className="flex items-center justify-between">
                  <h4 className="font-semibold text-sm flex items-center gap-2">
                    <Wallet className="size-4 text-primary" />
                    Reward Credit Logs
                  </h4>
                  <span className="text-xs text-muted-foreground">Latest transactions</span>
                </div>

                {loadingWallet ? (
                  <div className="text-sm text-muted-foreground py-4 text-center">
                    Loading transactions…
                  </div>
                ) : walletTransactions.length === 0 ? (
                  <p className="text-sm text-muted-foreground text-center py-4 border rounded-md">
                    No reward transactions recorded yet.
                  </p>
                ) : (
                  <div className="border rounded-md overflow-hidden">
                    <Table>
                      <TableHeader>
                        <TableRow>
                          <TableHead>Date</TableHead>
                          <TableHead>Job / Description</TableHead>
                          <TableHead>Wallet Type</TableHead>
                          <TableHead className="text-right">Credited Amount</TableHead>
                        </TableRow>
                      </TableHeader>
                      <TableBody>
                        {walletTransactions.map((tx) => (
                          <TableRow key={tx.id}>
                            <TableCell className="text-xs text-muted-foreground">
                              {format(new Date(tx.created_at), "dd MMM yyyy, HH:mm")}
                            </TableCell>
                            <TableCell className="font-medium text-xs">
                              {tx.job_title}
                            </TableCell>
                            <TableCell>
                              <Badge
                                variant={tx.wallet_type === "cash" ? "secondary" : "outline"}
                                className="text-xs capitalize"
                              >
                                {tx.wallet_type === "cash" ? "Cash (₹)" : "Points"}
                              </Badge>
                            </TableCell>
                            <TableCell className="text-right font-bold text-xs">
                              {tx.wallet_type === "cash" ? (
                                <span className="text-emerald-600">
                                  +₹{tx.amount.toLocaleString("en-IN")}
                                </span>
                              ) : (
                                <span className="text-blue-600">
                                  +{tx.amount.toLocaleString("en-IN")} pts
                                </span>
                              )}
                            </TableCell>
                          </TableRow>
                        ))}
                      </TableBody>
                    </Table>
                  </div>
                )}
              </div>
            </div>
          )}
        </DialogContent>
      </Dialog>

      {/* Selected Job Details & Remarks Modal */}
      <Dialog
        open={!!selectedJobDetail}
        onOpenChange={(open) => !open && setSelectedJobDetail(null)}
      >
        <DialogContent className="max-w-lg">
          <DialogHeader>
            <div className="flex items-center justify-between gap-2 pr-4">
              <DialogTitle className="text-lg">{selectedJobDetail?.title}</DialogTitle>
              <Badge
                variant={
                  selectedJobDetail?.work_status === "completed"
                    ? "secondary"
                    : selectedJobDetail?.work_status === "in_progress"
                      ? "default"
                      : "outline"
                }
                className="capitalize text-xs shrink-0"
              >
                {selectedJobDetail?.work_status.replace("_", " ")}
              </Badge>
            </div>
            <DialogDescription>
              Claimed on{" "}
              {selectedJobDetail?.applied_at
                ? format(new Date(selectedJobDetail.applied_at), "PPP")
                : "—"}
            </DialogDescription>
          </DialogHeader>

          {selectedJobDetail && (
            <div className="space-y-4 py-2 text-sm">
              {/* Location & Dates */}
              <div className="grid grid-cols-2 gap-2 text-xs rounded-md border p-2.5 bg-muted/20">
                <div>
                  <span className="text-muted-foreground block">Location</span>
                  <span className="font-medium text-foreground">
                    {selectedJobDetail.panchayath_name}, Ward {selectedJobDetail.ward_number}
                  </span>
                </div>
                <div>
                  <span className="text-muted-foreground block">Timeline</span>
                  <span className="font-medium text-foreground">
                    {selectedJobDetail.start_date
                      ? `${format(new Date(selectedJobDetail.start_date), "dd MMM")} - ${
                          selectedJobDetail.end_date
                            ? format(new Date(selectedJobDetail.end_date), "dd MMM yyyy")
                            : "Ongoing"
                        }`
                      : "Flexible"}
                  </span>
                </div>
              </div>

              {/* Public Description */}
              {selectedJobDetail.short_description && (
                <div className="space-y-1">
                  <span className="text-xs font-semibold text-muted-foreground flex items-center gap-1">
                    <Info className="size-3.5" />
                    Job Description
                  </span>
                  <p className="text-xs text-foreground bg-muted/30 p-2.5 rounded-md border">
                    {selectedJobDetail.short_description}
                  </p>
                </div>
              )}

              {/* Staff Completion Remarks */}
              <div className="space-y-1">
                <span className="text-xs font-semibold text-muted-foreground">Staff Remarks</span>
                {selectedJobDetail.remarks ? (
                  <p className="text-xs font-medium text-foreground bg-muted/40 p-2.5 rounded-md border whitespace-pre-wrap">
                    {selectedJobDetail.remarks}
                  </p>
                ) : (
                  <p className="text-xs text-muted-foreground italic bg-muted/20 p-2 rounded-md">
                    No completion remarks recorded.
                  </p>
                )}
              </div>

              {/* Reward Status Card */}
              <div className="rounded-md border p-3 bg-muted/20 space-y-2">
                <div className="flex items-center justify-between text-xs">
                  <span className="font-semibold text-muted-foreground">Reward Credit Status</span>
                  {selectedJobDetail.reward_approved_at ? (
                    <Badge variant="secondary" className="text-emerald-700 bg-emerald-50 border-emerald-300">
                      Credited
                    </Badge>
                  ) : (
                    <Badge variant="outline" className="text-amber-700 bg-amber-50 border-amber-300">
                      Pending Verification
                    </Badge>
                  )}
                </div>
                <div className="flex items-center gap-4 text-xs">
                  {selectedJobDetail.approved_cash_amount != null ? (
                    <span className="font-bold text-emerald-600">
                      ₹{selectedJobDetail.approved_cash_amount} (Cash Wallet)
                    </span>
                  ) : selectedJobDetail.cash_reward_amount ? (
                    <span className="text-muted-foreground">
                      Expected Cash: ₹{selectedJobDetail.cash_reward_amount}
                      {selectedJobDetail.cash_reward_variable ? " (Variable)" : ""}
                    </span>
                  ) : null}

                  {selectedJobDetail.approved_points_amount != null ? (
                    <span className="font-bold text-blue-600">
                      {selectedJobDetail.approved_points_amount} pts (Point Wallet)
                    </span>
                  ) : selectedJobDetail.points_reward ? (
                    <span className="text-muted-foreground">
                      Expected Points: {selectedJobDetail.points_reward} pts
                    </span>
                  ) : null}
                </div>
              </div>

              {/* Confidential Job Details */}
              {selectedJobDetail.private_details && (
                <div className="rounded-md border border-amber-200 dark:border-amber-900 bg-amber-50/50 dark:bg-amber-950/20 p-3 space-y-2">
                  <div className="flex items-center gap-1.5 text-xs font-semibold text-amber-900 dark:text-amber-200">
                    <Lock className="size-3.5 text-amber-600" />
                    Confidential Job Instructions
                  </div>
                  {selectedJobDetail.private_details.job_explanation && (
                    <p className="text-xs text-amber-950 dark:text-amber-100 whitespace-pre-wrap">
                      {selectedJobDetail.private_details.job_explanation}
                    </p>
                  )}
                  {(selectedJobDetail.private_details.contact_person_name ||
                    selectedJobDetail.private_details.contact_phone_number) && (
                    <div className="pt-2 border-t border-amber-200/50 dark:border-amber-800 text-xs flex items-center justify-between">
                      <span className="text-muted-foreground">Supervisor / Contact:</span>
                      <span className="font-medium">
                        {selectedJobDetail.private_details.contact_person_name ?? "—"}{" "}
                        {selectedJobDetail.private_details.contact_phone_number && (
                          <span className="font-mono text-foreground ml-1">
                            ({selectedJobDetail.private_details.contact_phone_number})
                          </span>
                        )}
                      </span>
                    </div>
                  )}
                </div>
              )}
            </div>
          )}
          <DialogFooter>
            <Button variant="outline" size="sm" onClick={() => setSelectedJobDetail(null)}>
              Close
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

          {/* Edit Staff Dialog */}
      <Dialog open={!!editingMember} onOpenChange={(open) => !open && setEditingMember(null)}>
        <DialogContent className="flex max-h-[90vh] flex-col gap-0 overflow-hidden p-0 sm:max-w-lg">
          <form onSubmit={handleSaveEdit} className="flex min-h-0 flex-1 flex-col">
            <DialogHeader className="shrink-0 border-b px-6 py-4">
              <DialogTitle>Edit Staff Member</DialogTitle>
              <DialogDescription>
                Update staff profile, location assignment, and job categories.
              </DialogDescription>
            </DialogHeader>

            <div className="min-h-0 flex-1 space-y-5 overflow-y-auto px-6 py-4">
              {/* Basic Details */}
              <div className="space-y-3">
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <FormField id="edit-full-name" label="Full Name">
                    <Input
                      id="edit-full-name"
                      value={editFullName}
                      onChange={(e) => setEditFullName(e.target.value)}
                      placeholder="e.g. Rahul Kumar"
                      required
                    />
                  </FormField>

                  <FormField id="edit-mobile" label="Mobile Number">
                    <Input
                      id="edit-mobile"
                      value={`+91 ${editMobile}`}
                      disabled
                      className="cursor-not-allowed bg-muted text-muted-foreground"
                    />
                  </FormField>
                </div>

                <FormField id="edit-dob" label="Date of Birth">
                  <Popover>
                    <PopoverTrigger asChild>
                      <Button
                        type="button"
                        variant="outline"
                        className={cn(
                          "w-full justify-start text-left font-normal",
                          !editDob && "text-muted-foreground",
                        )}
                      >
                        <CalendarDays className="mr-2 size-4" />
                        {editDob ? format(editDob, "PPP") : "Select date"}
                      </Button>
                    </PopoverTrigger>
                    <PopoverContent className="w-auto p-0" align="start">
                      <Calendar
                        mode="single"
                        selected={editDob}
                        onSelect={setEditDob}
                        captionLayout="dropdown"
                        fromYear={1950}
                        toYear={new Date().getFullYear()}
                      />
                    </PopoverContent>
                  </Popover>
                </FormField>
              </div>

              {/* Location & Assignments */}
              <div className="space-y-4 border-t pt-4">
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <FormField id="edit-panchayath" label="Panchayath">
                    <Select
                      value={editPanchayath}
                      onValueChange={(val) => {
                        setEditPanchayath(val);
                        setEditWard("");
                      }}
                    >
                      <SelectTrigger id="edit-panchayath">
                        <SelectValue placeholder="Select" />
                      </SelectTrigger>
                      <SelectContent>
                        {locations.panchayaths.map((p) => (
                          <SelectItem key={p.id} value={p.id}>
                            {p.name}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </FormField>

                  <FormField id="edit-ward" label="Ward">
                    <Select
                      value={editWard}
                      onValueChange={setEditWard}
                      disabled={!editPanchayath}
                    >
                      <SelectTrigger id="edit-ward">
                        <SelectValue placeholder="Select" />
                      </SelectTrigger>
                      <SelectContent>
                        {editAvailableWards.map((w) => (
                          <SelectItem key={w.id} value={w.id}>
                            Ward {w.ward_number}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </FormField>
                </div>

                <FormField
                  id="edit-staff-departments"
                  label="Assigned Departments (Optional)"
                  hint="Staff will see exclusive jobs created for their assigned departments."
                >
                  {departments.length === 0 ? (
                    <p className="pt-1 text-xs text-muted-foreground">
                      No departments created yet. Add one from the Departments page.
                    </p>
                  ) : (
                    <div className="flex flex-wrap gap-2 pt-1">
                      {departments.map((d: { id: string; name: string }) => {
                        const isSelected = editDepartmentIds.includes(d.id);
                        return (
                          <button
                            key={d.id}
                            type="button"
                            onClick={() =>
                              setEditDepartmentIds((prev) =>
                                prev.includes(d.id)
                                  ? prev.filter((id) => id !== d.id)
                                  : [...prev, d.id],
                              )
                            }
                            className={cn(
                              "inline-flex cursor-pointer items-center gap-1.5 rounded-md border px-3 py-1.5 text-xs font-medium transition-colors",
                              isSelected
                                ? "border-primary bg-primary text-primary-foreground shadow-xs"
                                : "border-input bg-background text-muted-foreground hover:bg-accent hover:text-accent-foreground",
                            )}
                          >
                            <Building2 className="size-3.5" />
                            {d.name}
                          </button>
                        );
                      })}
                    </div>
                  )}
                </FormField>

                {/* Multiple Job Categories Selector */}
                <FormField
                  id="edit-job-categories"
                  label="Job Categories (Multiple)"
                  hint="Staff will receive jobs matching any of their selected categories."
                >
                  <div className="flex flex-wrap gap-2 pt-1">
                    {categories.map((c) => {
                      const isSelected = editCategoryIds.includes(c.id);
                      return (
                        <button
                          key={c.id}
                          type="button"
                          onClick={() => toggleEditCategory(c.id)}
                          className={cn(
                            "inline-flex cursor-pointer items-center gap-1.5 rounded-md border px-3 py-1.5 text-xs font-medium transition-colors",
                            isSelected
                              ? "border-primary bg-primary text-primary-foreground shadow-xs"
                              : "border-input bg-background text-muted-foreground hover:bg-accent hover:text-accent-foreground",
                          )}
                        >
                          {isSelected ? (
                            <CheckCircle2 className="size-3.5" />
                          ) : (
                            <span className="inline-block size-3.5 rounded-full border border-muted-foreground/40" />
                          )}
                          {c.name}
                        </button>
                      );
                    })}
                  </div>
                  <p className="mt-1.5 text-xs text-muted-foreground">
                    Click categories to toggle them. Selected: {editCategoryIds.length}
                  </p>
                </FormField>
              </div>

              {editError && <InlineError message={editError} />}
            </div>

            <DialogFooter className="shrink-0 border-t bg-muted/20 px-6 py-3">
              <Button
                type="button"
                variant="outline"
                onClick={() => setEditingMember(null)}
                disabled={editBusy}
              >
                Cancel
              </Button>
              <Button type="submit" disabled={editBusy}>
                {editBusy ? "Saving…" : "Save Changes"}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>


      {/* Reset Password Dialog */}
      <Dialog open={!!resetMember} onOpenChange={(open) => !open && setResetMember(null)}>
        <DialogContent className="sm:max-w-md">
          <form onSubmit={handleResetPassword}>
            <DialogHeader>
              <DialogTitle>Reset Password</DialogTitle>
              <DialogDescription>
                Set a new password for {resetMember?.full_name} (+91 {resetMember?.mobile_number}).
              </DialogDescription>
            </DialogHeader>
            <div className="space-y-4 py-4">
              <FormField id="reset-new-password" label="New Password">
                <Input
                  id="reset-new-password"
                  type="password"
                  value={newPassword}
                  onChange={(e) => setNewPassword(e.target.value)}
                  placeholder="Min. 8 characters"
                  required
                />
              </FormField>
              <FormField id="reset-confirm-password" label="Confirm Password">
                <Input
                  id="reset-confirm-password"
                  type="password"
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  placeholder="Re-enter password"
                  required
                />
              </FormField>
              {resetError && <InlineError message={resetError} />}
            </div>
            <DialogFooter>
              <Button
                type="button"
                variant="outline"
                onClick={() => setResetMember(null)}
                disabled={resetBusy}
              >
                Cancel
              </Button>
              <Button type="submit" disabled={resetBusy}>
                {resetBusy ? "Resetting…" : "Reset Password"}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* Delete Staff Confirmation Dialog */}
      <AlertDialog
        open={!!deletingMember}
        onOpenChange={(isOpen) => {
          if (!isOpen && !deleteBusy) {
            setDeletingMember(null);
            setDeleteError(null);
          }
        }}
      >
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Delete Staff Member</AlertDialogTitle>
            <AlertDialogDescription>
              Are you sure you want to delete <strong>{deletingMember?.full_name}</strong> (+91{" "}
              {deletingMember?.mobile_number})? This will permanently remove their profile, category
              assignments, and login account. This action cannot be undone.
            </AlertDialogDescription>
          </AlertDialogHeader>
          {deleteError && (
            <div className="py-2">
              <InlineError message={deleteError} />
            </div>
          )}
          <AlertDialogFooter>
            <AlertDialogCancel disabled={deleteBusy}>Cancel</AlertDialogCancel>
            <AlertDialogAction
              onClick={(e) => {
                e.preventDefault();
                void handleDeleteStaff();
              }}
              disabled={deleteBusy}
              className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
            >
              {deleteBusy ? "Deleting…" : "Delete Staff"}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      {/* Add Staff Dialog */}

      {/* Staff Full Profile Details Dialog */}
      <Dialog
        open={detailsMember !== null}
        onOpenChange={(isOpen) => {
          if (!isOpen) setDetailsMember(null);
        }}
      >
        <DialogContent className="max-w-3xl max-h-[90vh] overflow-y-auto p-0 gap-0">
          <div className="p-6 pb-4 border-b bg-muted/20">
            <DialogHeader>
              <DialogTitle className="text-xl">Staff Profile & Credentials</DialogTitle>
              <DialogDescription>
                Comprehensive personal, educational, location, work facility, and payment details.
              </DialogDescription>
            </DialogHeader>
          </div>

          <div className="p-6 space-y-6">
            {loadingFullDetails ? (
              <div className="py-16 flex flex-col items-center justify-center gap-3 text-muted-foreground">
                <Loader2 className="size-8 animate-spin text-primary" />
                <p className="text-sm font-medium">Loading full staff profile…</p>
              </div>
            ) : fullDetailsError ? (
              <div className="p-4 rounded-lg border border-destructive/20 bg-destructive/10 text-destructive text-sm">
                Failed to load full staff profile:{" "}
                {fullDetailsError instanceof Error ? fullDetailsError.message : "Unknown error"}
              </div>
            ) : fullDetails ? (
              <>
                {/* Hero Header Card */}
                <div className="rounded-xl border bg-card p-4 sm:p-5 shadow-xs flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
                  <div className="flex items-center gap-4">
                    {fullDetails.avatar_url ? (
                      <button
                        type="button"
                        onClick={() => setLightboxPhoto(fullDetails.avatar_url)}
                        className="relative group size-16 sm:size-20 rounded-full overflow-hidden border-2 border-primary/20 hover:border-primary transition-all shadow-xs shrink-0 cursor-pointer"
                        title="Click to view full photo"
                      >
                        <img
                          src={fullDetails.avatar_url}
                          alt={fullDetails.full_name}
                          className="size-full object-cover"
                        />
                        <div className="absolute inset-0 bg-black/40 opacity-0 group-hover:opacity-100 flex items-center justify-center transition-opacity">
                          <Maximize2 className="size-5 text-white" />
                        </div>
                      </button>
                    ) : (
                      <div className="size-16 sm:size-20 rounded-full bg-gradient-to-br from-primary/15 via-primary/10 to-muted border flex items-center justify-center text-primary font-bold text-2xl shrink-0">
                        {fullDetails.full_name.slice(0, 2).toUpperCase()}
                      </div>
                    )}
                    <div className="space-y-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <h3 className="text-lg sm:text-xl font-bold tracking-tight">
                          {fullDetails.full_name}
                        </h3>
                        <Badge variant={fullDetails.is_active ? "default" : "secondary"}>
                          {fullDetails.is_active ? "Active Account" : "Inactive"}
                        </Badge>
                        {fullDetails.rank && (
                          <Badge
                            variant="outline"
                            className="bg-amber-500/10 text-amber-700 dark:text-amber-300 border-amber-500/30 font-medium"
                          >
                            <Award className="size-3 mr-1" />
                            {fullDetails.rank}
                          </Badge>
                        )}
                        <Badge variant="outline" className="capitalize">
                          {fullDetails.approval_status}
                        </Badge>
                      </div>
                      <p className="text-xs text-muted-foreground font-mono">
                        Staff ID: {fullDetails.user_id}
                      </p>
                      <p className="text-xs text-muted-foreground">
                        Registered on {profileDate(fullDetails.created_at)}
                      </p>
                    </div>
                  </div>

                  {/* Quick Action Contact Buttons */}
                  <div className="flex sm:flex-col gap-2 w-full sm:w-auto shrink-0">
                    {fullDetails.mobile_number && (
                      <Button asChild size="sm" variant="outline" className="flex-1 sm:flex-none justify-start">
                        <a href={`tel:+91${fullDetails.mobile_number}`}>
                          <Phone className="size-3.5 mr-2 text-emerald-600" />
                          +91 {fullDetails.mobile_number}
                        </a>
                      </Button>
                    )}
                    {fullDetails.whatsapp_number && (
                      <Button asChild size="sm" variant="outline" className="flex-1 sm:flex-none justify-start">
                        <a
                          href={`https://wa.me/91${fullDetails.whatsapp_number.replace(/\D/g, "")}`}
                          target="_blank"
                          rel="noreferrer"
                        >
                          <MessageSquare className="size-3.5 mr-2 text-emerald-500" />
                          WhatsApp
                        </a>
                      </Button>
                    )}
                  </div>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  {/* 1. Personal Information */}
                  <div className="rounded-xl border bg-card p-4 space-y-3">
                    <div className="flex items-center gap-2 font-semibold text-sm border-b pb-2 text-foreground">
                      <User className="size-4 text-primary" />
                      <h4>Personal Information</h4>
                    </div>
                    <dl className="grid grid-cols-2 gap-2.5 text-xs">
                      <div>
                        <dt className="text-muted-foreground">Full Name</dt>
                        <dd className="font-medium text-foreground mt-0.5">
                          {fullDetails.full_name || "Not provided"}
                        </dd>
                      </div>
                      <div>
                        <dt className="text-muted-foreground">Mobile Number</dt>
                        <dd className="font-medium text-foreground mt-0.5 font-mono">
                          {fullDetails.mobile_number ? `+91 ${fullDetails.mobile_number}` : "Not provided"}
                        </dd>
                      </div>
                      <div>
                        <dt className="text-muted-foreground">WhatsApp Number</dt>
                        <dd className="font-medium text-foreground mt-0.5 font-mono">
                          {fullDetails.whatsapp_number ? `+91 ${fullDetails.whatsapp_number}` : "Not provided"}
                        </dd>
                      </div>
                      <div>
                        <dt className="text-muted-foreground">Email Address</dt>
                        <dd className="font-medium text-foreground mt-0.5 truncate" title={fullDetails.email || undefined}>
                          {fullDetails.email ? (
                            <a href={`mailto:${fullDetails.email}`} className="text-primary hover:underline flex items-center gap-1">
                              <Mail className="size-3 inline shrink-0" />
                              {fullDetails.email}
                            </a>
                          ) : (
                            "Not provided"
                          )}
                        </dd>
                      </div>
                      <div>
                        <dt className="text-muted-foreground">Date of Birth</dt>
                        <dd className="font-medium text-foreground mt-0.5">
                          {profileDate(fullDetails.date_of_birth)}
                        </dd>
                      </div>
                      <div>
                        <dt className="text-muted-foreground">Calculated Age</dt>
                        <dd className="font-medium text-foreground mt-0.5">
                          {calculateAge(fullDetails.date_of_birth)}
                        </dd>
                      </div>
                      <div>
                        <dt className="text-muted-foreground">Marital Status</dt>
                        <dd className="font-medium text-foreground mt-0.5">
                          {profileValue(fullDetails.marital_status)}
                        </dd>
                      </div>
                      <div>
                        <dt className="text-muted-foreground">Account Status</dt>
                        <dd className="font-medium text-foreground mt-0.5 capitalize">
                          {fullDetails.approval_status}
                        </dd>
                      </div>
                    </dl>
                  </div>

                  {/* 2. Educational Qualification & Skills */}
                  <div className="rounded-xl border bg-card p-4 space-y-3">
                    <div className="flex items-center gap-2 font-semibold text-sm border-b pb-2 text-foreground">
                      <GraduationCap className="size-4 text-primary" />
                      <h4>Education & Skills</h4>
                    </div>
                    <div className="space-y-2.5 text-xs">
                      <div>
                        <span className="text-muted-foreground block mb-0.5">
                          Highest Educational Qualification
                        </span>
                        <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md bg-primary/10 text-primary font-medium">
                          <GraduationCap className="size-3.5" />
                          {profileValue(fullDetails.education)}
                        </div>
                      </div>

                      <div>
                        <span className="text-muted-foreground block mb-1">Staff Skills</span>
                        {fullDetails.skills.length > 0 ? (
                          <div className="flex flex-wrap gap-1.5">
                            {fullDetails.skills.map((skill) => (
                              <Badge key={skill} variant="secondary" className="text-[11px] font-normal">
                                {skill}
                              </Badge>
                            ))}
                          </div>
                        ) : (
                          <p className="text-muted-foreground italic">No skills recorded yet</p>
                        )}
                      </div>

                      <div>
                        <span className="text-muted-foreground block mb-1">
                          Assigned / Preferred Job Categories
                        </span>
                        {fullDetails.selected_categories.length > 0 ? (
                          <div className="flex flex-wrap gap-1.5">
                            {fullDetails.selected_categories.map((cat) => (
                              <Badge key={cat} variant="outline" className="text-[11px] font-normal bg-muted/50">
                                <Tag className="size-2.5 mr-1" />
                                {cat}
                              </Badge>
                            ))}
                          </div>
                        ) : (
                          <p className="text-muted-foreground italic">No job categories assigned</p>
                        )}
                      </div>
                    </div>
                  </div>

                  {/* 3. Address & Location Assignment */}
                  <div className="rounded-xl border bg-card p-4 space-y-3">
                    <div className="flex items-center gap-2 font-semibold text-sm border-b pb-2 text-foreground">
                      <MapPin className="size-4 text-primary" />
                      <h4>Address & Location Assignment</h4>
                    </div>
                    <dl className="grid grid-cols-2 gap-2.5 text-xs">
                      <div className="col-span-2">
                        <dt className="text-muted-foreground">Full Address</dt>
                        <dd className="font-medium text-foreground mt-0.5 whitespace-pre-wrap">
                          {fullDetails.full_address || "Not provided"}
                        </dd>
                      </div>
                      <div>
                        <dt className="text-muted-foreground">Panchayath</dt>
                        <dd className="font-medium text-foreground mt-0.5">
                          {fullDetails.panchayath_name || "Not assigned"}
                        </dd>
                      </div>
                      <div>
                        <dt className="text-muted-foreground">Ward Number</dt>
                        <dd className="font-medium text-foreground mt-0.5">
                          {fullDetails.ward_number ? `Ward ${fullDetails.ward_number}` : "Not assigned"}
                        </dd>
                      </div>
                      <div>
                        <dt className="text-muted-foreground">District</dt>
                        <dd className="font-medium text-foreground mt-0.5">
                          {fullDetails.district || "Not provided"}
                        </dd>
                      </div>
                    </dl>
                  </div>

                  {/* 4. Work Facilities & Preferences */}
                  <div className="rounded-xl border bg-card p-4 space-y-3">
                    <div className="flex items-center gap-2 font-semibold text-sm border-b pb-2 text-foreground">
                      <Briefcase className="size-4 text-primary" />
                      <h4>Work Facilities & Preferences</h4>
                    </div>
                    <dl className="grid grid-cols-2 gap-2.5 text-xs">
                      <div>
                        <dt className="text-muted-foreground">Preferred Work Mode</dt>
                        <dd className="font-medium text-foreground mt-0.5">
                          {profileValue(fullDetails.work_mode)}
                        </dd>
                      </div>
                      <div>
                        <dt className="text-muted-foreground">Available Device</dt>
                        <dd className="font-medium text-foreground mt-0.5 flex items-center gap-1">
                          <Smartphone className="size-3 text-muted-foreground" />
                          {profileValue(fullDetails.available_device)}
                        </dd>
                      </div>
                      <div>
                        <dt className="text-muted-foreground">Internet Facility</dt>
                        <dd className="font-medium text-foreground mt-0.5 flex items-center gap-1">
                          <Wifi className="size-3 text-muted-foreground" />
                          {profileValue(fullDetails.internet_facility)}
                        </dd>
                      </div>
                      <div>
                        <dt className="text-muted-foreground">Daily Availability</dt>
                        <dd className="font-medium text-foreground mt-0.5">
                          {profileValue(fullDetails.daily_availability)}
                        </dd>
                      </div>
                      <div>
                        <dt className="text-muted-foreground">Previous Experience</dt>
                        <dd className="font-medium text-foreground mt-0.5">
                          {profileValue(fullDetails.previous_experience)}
                        </dd>
                      </div>
                      <div>
                        <dt className="text-muted-foreground">Payment Preference</dt>
                        <dd className="font-medium text-foreground mt-0.5 flex items-center gap-1">
                          <CreditCard className="size-3 text-muted-foreground" />
                          {profileValue(fullDetails.payment_preference)}
                        </dd>
                      </div>
                    </dl>
                  </div>
                </div>
              </>
            ) : null}
          </div>

          <DialogFooter className="p-4 border-t bg-muted/10 flex items-center justify-between sm:justify-between gap-2">
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => {
                if (detailsMember) {
                  const target = detailsMember;
                  setDetailsMember(null);
                  setPerformanceStaff(target);
                }
              }}
            >
              <BarChart3 className="size-3.5 mr-1.5 text-primary" />
              View Performance & Wallets
            </Button>
            <Button
              type="button"
              variant="secondary"
              size="sm"
              onClick={() => setDetailsMember(null)}
            >
              Close
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Photo Lightbox Dialog */}
      <Dialog
        open={lightboxPhoto !== null}
        onOpenChange={(isOpen) => {
          if (!isOpen) setLightboxPhoto(null);
        }}
      >
        <DialogContent className="max-w-md p-2 bg-background/95 backdrop-blur border">
          <div className="relative aspect-square w-full rounded-lg overflow-hidden bg-black flex items-center justify-center">
            {lightboxPhoto && (
              <img
                src={lightboxPhoto}
                alt="Enlarged staff profile"
                className="size-full object-contain"
              />
            )}
          </div>
        </DialogContent>
      </Dialog>

      
           <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="flex max-h-[90vh] flex-col gap-0 overflow-hidden p-0 sm:max-w-lg">
          <form onSubmit={handleCreateStaff} className="flex min-h-0 flex-1 flex-col">
            <DialogHeader className="shrink-0 border-b px-6 py-4">
              <DialogTitle>Add Staff Member</DialogTitle>
              <DialogDescription>
                Register a new field staff account with ward assignment.
              </DialogDescription>
            </DialogHeader>

            <div className="min-h-0 flex-1 space-y-5 overflow-y-auto px-6 py-4">
              {/* Basic Details */}
              <div className="space-y-3">
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <FormField id="staff-name" label="Full Name">
                    <Input
                      id="staff-name"
                      name="full_name"
                      placeholder="e.g. Rahul Kumar"
                      required
                    />
                  </FormField>
                  <FormField
                    id="staff-mobile"
                    label="Mobile Number"
                    hint="10-digit Indian mobile number."
                  >
                    <div className="flex">
                      <span className="inline-flex items-center rounded-l-md border border-r-0 border-input bg-muted px-3 text-sm text-muted-foreground">
                        +91
                      </span>
                      <Input
                        id="staff-mobile"
                        name="mobile_number"
                        placeholder="9876543210"
                        maxLength={10}
                        className="rounded-l-none font-mono"
                        required
                      />
                    </div>
                  </FormField>
                </div>

                <FormField id="staff-dob" label="Date of Birth">
                  <Popover>
                    <PopoverTrigger asChild>
                      <Button
                        type="button"
                        variant="outline"
                        className={cn(
                          "w-full justify-start text-left font-normal",
                          !dob && "text-muted-foreground",
                        )}
                      >
                        <CalendarDays className="mr-2 size-4" />
                        {dob ? format(dob, "PPP") : "Select date"}
                      </Button>
                    </PopoverTrigger>
                    <PopoverContent className="w-auto p-0" align="start">
                      <Calendar
                        mode="single"
                        selected={dob}
                        onSelect={setDob}
                        captionLayout="dropdown"
                        fromYear={1950}
                        toYear={new Date().getFullYear()}
                      />
                    </PopoverContent>
                  </Popover>
                </FormField>
              </div>

              {/* Location & Category */}
              <div className="space-y-3 border-t pt-4">
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <FormField id="staff-panchayath" label="Panchayath">
                    <Select
                      value={selectedPanchayath}
                      onValueChange={(val) => {
                        setSelectedPanchayath(val);
                        setSelectedWard("");
                      }}
                    >
                      <SelectTrigger id="staff-panchayath">
                        <SelectValue placeholder="Select" />
                      </SelectTrigger>
                      <SelectContent>
                        {locations.panchayaths.map((p) => (
                          <SelectItem key={p.id} value={p.id}>
                            {p.name}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </FormField>
                  <FormField id="staff-ward" label="Ward">
                    <Select
                      value={selectedWard}
                      onValueChange={setSelectedWard}
                      disabled={!selectedPanchayath}
                    >
                      <SelectTrigger id="staff-ward">
                        <SelectValue placeholder="Select" />
                      </SelectTrigger>
                      <SelectContent>
                        {availableWards.map((w) => (
                          <SelectItem key={w.id} value={w.id}>
                            Ward {w.ward_number}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </FormField>
                </div>

                <FormField id="staff-primary-category" label="Job Category">
                  <Select value={selectedCategory} onValueChange={setSelectedCategory}>
                    <SelectTrigger id="staff-primary-category">
                      <SelectValue placeholder="Select job category" />
                    </SelectTrigger>
                    <SelectContent>
                      {categories.map((c) => (
                        <SelectItem key={c.id} value={c.id}>
                          {c.name}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </FormField>

                <FormField
                  id="staff-departments"
                  label="Assigned Departments (Optional)"
                  hint="Assign to one or more departments to grant access to department-specific jobs."
                >
                  {departments.length === 0 ? (
                    <p className="pt-1 text-xs text-muted-foreground">
                      No departments created yet. Add one from the Departments page.
                    </p>
                  ) : (
                    <div className="flex flex-wrap gap-2 pt-1">
                      {departments.map((d: { id: string; name: string }) => {
                        const isSelected = selectedDepartments.includes(d.id);
                        return (
                          <button
                            key={d.id}
                            type="button"
                            onClick={() =>
                              setSelectedDepartments((prev) =>
                                prev.includes(d.id)
                                  ? prev.filter((id) => id !== d.id)
                                  : [...prev, d.id],
                              )
                            }
                            className={cn(
                              "inline-flex cursor-pointer items-center gap-1.5 rounded-md border px-3 py-1.5 text-xs font-medium transition-colors",
                              isSelected
                                ? "border-primary bg-primary text-primary-foreground shadow-xs"
                                : "border-input bg-background text-muted-foreground hover:bg-accent hover:text-accent-foreground",
                            )}
                          >
                            <Building2 className="size-3.5" />
                            {d.name}
                          </button>
                        );
                      })}
                    </div>
                  )}
                </FormField>
              </div>

              {/* Account Credentials */}
              <div className="grid grid-cols-1 gap-3 border-t pt-4 sm:grid-cols-2">
                <FormField id="staff-password" label="Password">
                  <Input id="staff-password" type="password" name="password" required />
                </FormField>
                <FormField id="staff-confirm-password" label="Confirm Password">
                  <Input
                    id="staff-confirm-password"
                    type="password"
                    name="confirm_password"
                    required
                  />
                </FormField>
              </div>

              {errorMessage && <InlineError message={errorMessage} />}
            </div>

            <DialogFooter className="shrink-0 border-t bg-muted/20 px-6 py-3">
              <Button
                type="button"
                variant="outline"
                onClick={() => setOpen(false)}
                disabled={busy}
              >
                Cancel
              </Button>
              <Button type="submit" disabled={busy}>
                {busy ? "Registering…" : "Register Staff"}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

    </div>
  );
}
