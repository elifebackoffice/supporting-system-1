import { useState, useEffect, type FormEvent } from "react";
import { createFileRoute, getRouteApi, redirect } from "@tanstack/react-router";
import { useQueryClient, useSuspenseQuery } from "@tanstack/react-query";
import { format } from "date-fns";
import {
  Award,
  BarChart3,
  CalendarDays,
  CheckCircle2,
  Clock3,
  Eye,
  IndianRupee,
  Info,
  KeyRound,
  Lock,
  Pencil,
  Phone,
  Plus,
  Search,
  Trash2,
  UserRoundCheck,
  UserRoundX,
  Wallet,
} from "lucide-react";
import { useServerFn } from "@tanstack/react-start";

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
  adminResetStaffPassword,
  deleteStaffMember,
  approveStaffMember,
} from "@/lib/backoffice.functions";
import type { StaffDirectoryMember } from "@/lib/backoffice.functions";
import { canAccessModule, staffCreateSchema } from "@/lib/backoffice.schemas";
import { supabase } from "@/integrations/supabase/client";
import { cn } from "@/lib/utils";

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

  // Performance modal states
  const [performanceStaff, setPerformanceStaff] = useState<StaffDirectoryMember | null>(null);
  const [performanceJobs, setPerformanceJobs] = useState<StaffAssignmentSummary[]>([]);
  const [loadingPerformanceJobs, setLoadingPerformanceJobs] = useState(false);
  const [staffWallet, setStaffWallet] = useState<StaffWalletData | null>(null);
  const [walletTransactions, setWalletTransactions] = useState<StaffWalletTransaction[]>([]);
  const [selectedJobDetail, setSelectedJobDetail] = useState<StaffAssignmentSummary | null>(null);

  const [approvingUserId, setApprovingUserId] = useState<string | null>(null);

  const [search, setSearch] = useState("");
  const [panchayathFilter, setPanchayathFilter] = useState("all");
  const [wardFilter, setWardFilter] = useState("all");
  const [categoryFilter, setCategoryFilter] = useState("all");
  const [statusFilter, setStatusFilter] = useState("all");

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

  const panchayathName = (id: string) =>
    locations.panchayaths.find((p) => p.id === id)?.name ?? "—";
  const wardName = (id: string) => {
    const ward = locations.wards.find((w) => w.id === id);
    return ward ? String(ward.ward_number) : "—";
  };
  const categoryName = (id: string) =>
    categories.find((c) => c.id === id)?.name ?? "—";

  useEffect(() => {
    if (!performanceStaff) {
      setPerformanceJobs([]);
      setStaffWallet(null);
      setWalletTransactions([]);
      setSelectedJobDetail(null);
      return;
    }

    setLoadingPerformanceJobs(true);

    Promise.all([
      // 1. Fetch staff claimed jobs with remarks and private details
      supabase
        .from("job_applications")
        .select(`
          id,
          job_id,
          status,
          work_status,
          remarks,
          status_updated_at,
          created_at,
          reward_approved_at,
          approved_cash_amount,
          approved_points_amount,
          jobs (
            id,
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
        `)
        .eq("staff_id", performanceStaff.user_id)
        .order("created_at", { ascending: false }),

      // 2. Fetch staff wallet balances
      supabase
        .from("staff_wallets")
        .select("cash_balance, point_balance")
        .eq("staff_id", performanceStaff.user_id)
        .maybeSingle(),

      // 3. Fetch staff wallet reward transaction history
      supabase
        .from("wallet_transactions")
        .select(`
          id,
          wallet_type,
          amount,
          created_at,
          jobs (
            title
          )
        `)
        .eq("staff_id", performanceStaff.user_id)
        .order("created_at", { ascending: false }),
    ]).then(([jobsRes, walletRes, txRes]) => {
      setLoadingPerformanceJobs(false);

      if (jobsRes.data) {
        setPerformanceJobs(
          jobsRes.data.map((row: any) => ({
            job_id: row.job_id,
            title: row.jobs?.title ?? "Unknown job",
            short_description: row.jobs?.short_description ?? null,
            start_date: row.jobs?.start_date ?? null,
            end_date: row.jobs?.end_date ?? null,
            panchayath_name: row.jobs?.panchayath_id ? panchayathName(row.jobs.panchayath_id) : "—",
            ward_number: row.jobs?.ward_id ? wardName(row.jobs.ward_id) : "—",
            work_status: row.work_status ?? "assigned",
            work_type: row.jobs?.panchayath_id ? panchayathName(row.jobs.panchayath_id) : "—",
            applied_at: row.created_at,
            remarks: row.remarks ?? null,
            status_updated_at: row.status_updated_at ?? null,
            reward_approved_at: row.reward_approved_at ?? null,
            approved_cash_amount: row.approved_cash_amount ?? null,
            approved_points_amount: row.approved_points_amount ?? null,
            cash_reward_amount: row.jobs?.cash_reward_amount ?? null,
            cash_reward_variable: row.jobs?.cash_reward_variable ?? false,
            points_reward: row.jobs?.points_reward ?? null,
            private_details: Array.isArray(row.jobs?.job_private_details)
              ? row.jobs.job_private_details[0] ?? null
              : row.jobs?.job_private_details ?? null,
          }))
        );
      }

      if (walletRes.data) {
        setStaffWallet({
          cash_balance: Number(walletRes.data.cash_balance ?? 0),
          point_balance: Number(walletRes.data.point_balance ?? 0),
        });
      } else {
        setStaffWallet({ cash_balance: 0, point_balance: 0 });
      }

      if (txRes.data) {
        setWalletTransactions(
          txRes.data.map((tx: any) => ({
            id: tx.id,
            wallet_type: tx.wallet_type,
            amount: Number(tx.amount ?? 0),
            created_at: tx.created_at,
            job_title: tx.jobs?.title ?? "Reward Credit",
          }))
        );
      } else {
        setWalletTransactions([]);
      }
    });
  }, [performanceStaff]);

  const availableWards = locations.wards.filter((w) => w.panchayath_id === selectedPanchayath);
  const filterWards = locations.wards.filter((w) => w.panchayath_id === panchayathFilter);
  const editAvailableWards = locations.wards.filter((w) => w.panchayath_id === editPanchayath);

  const filteredStaff = staff.filter((member) => {
    if (panchayathFilter !== "all" && member.panchayath_id !== panchayathFilter) return false;
    if (wardFilter !== "all" && member.ward_id !== wardFilter) return false;
    if (
      categoryFilter !== "all" &&
      member.job_category_id !== categoryFilter &&
      !member.selected_categories?.some((category) => category.id === categoryFilter)
    ) {
      return false;
    }
    if (statusFilter === "active" && !member.is_active) return false;
    if (statusFilter === "inactive" && member.is_active) return false;
    if (statusFilter === "pending" && member.approval_status !== "pending") return false;
    if (!search.trim()) return true;
    const q = search.toLowerCase();
    return (
      member.full_name.toLowerCase().includes(q) ||
      member.mobile_number.includes(q) ||
      panchayathName(member.panchayath_id).toLowerCase().includes(q) ||
      categoryName(member.job_category_id).toLowerCase().includes(q) ||
      member.selected_categories?.some((category) => category.name.toLowerCase().includes(q))
    );
  });

  async function toggleStatus(member: StaffDirectoryMember) {
    await changeStaffStatus({
      data: { user_id: member.user_id, is_active: !member.is_active },
    });
    await Promise.all([
      queryClient.invalidateQueries({ queryKey: staffDirectoryQueryOptions.queryKey }),
      queryClient.invalidateQueries({ queryKey: dashboardMetricsQueryOptions.queryKey }),
    ]);
  }

  async function handleApprove(member: StaffDirectoryMember) {
    setApprovingUserId(member.user_id);
    try {
      await approveStaff({
        data: { user_id: member.user_id },
      });
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: staffDirectoryQueryOptions.queryKey }),
        queryClient.invalidateQueries({ queryKey: dashboardMetricsQueryOptions.queryKey }),
      ]);
    } catch (err: any) {
      alert(err.message || "Failed to approve staff member.");
    } finally {
      setApprovingUserId(null);
    }
  }

  async function handleCreateStaff(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setErrorMessage(null);
    const form = e.currentTarget;
    const formData = new FormData(form);
    const result = staffCreateSchema.safeParse({
      full_name: String(formData.get("full_name") ?? ""),
      mobile_number: String(formData.get("mobile_number") ?? ""),
      date_of_birth: dob ? format(dob, "yyyy-MM-dd") : "",
      panchayath_id: selectedPanchayath,
      ward_id: selectedWard,
      job_category_id: selectedCategory,
      password: String(formData.get("password") ?? ""),
      confirm_password: String(formData.get("confirm_password") ?? ""),
    });
    if (!result.success) {
      setErrorMessage(result.error.issues[0]?.message ?? "Check the staff details and try again.");
      return;
    }
    setBusy(true);
    try {
      await createStaff({ data: result.data });
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: staffDirectoryQueryOptions.queryKey }),
        queryClient.invalidateQueries({ queryKey: dashboardMetricsQueryOptions.queryKey }),
      ]);
      setOpen(false);
      form.reset();
      setDob(undefined);
      setSelectedPanchayath("");
      setSelectedWard("");
      setSelectedCategory("");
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
          job_category_id: editCategoryIds[0],
          category_ids: editCategoryIds,
        } as any,
      });
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: staffDirectoryQueryOptions.queryKey }),
        queryClient.invalidateQueries({ queryKey: dashboardMetricsQueryOptions.queryKey }),
      ]);
      setEditingMember(null);
    } catch (err: any) {
      setEditError(err.message || "Could not update staff member.");
    } finally {
      setEditBusy(false);
    }
  }

  async function handleResetPassword(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (!resetMember) return;
    setResetError(null);
    if (!newPassword || newPassword.length < 6) {
      setResetError("Password must be at least 6 characters.");
      return;
    }
    if (newPassword !== confirmPassword) {
      setResetError("Passwords do not match.");
      return;
    }
    setResetBusy(true);
    try {
      await resetPassword({
        data: { user_id: resetMember.user_id, new_password: newPassword },
      });
      setResetMember(null);
      setNewPassword("");
      setConfirmPassword("");
    } catch (err: any) {
      setResetError(err.message || "Could not reset password.");
    } finally {
      setResetBusy(false);
    }
  }

  async function handleDeleteStaff() {
    if (!deletingMember) return;
    setDeleteError(null);
    setDeleteBusy(true);
    try {
      await removeStaff({ data: { user_id: deletingMember.user_id } });
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: staffDirectoryQueryOptions.queryKey }),
        queryClient.invalidateQueries({ queryKey: dashboardMetricsQueryOptions.queryKey }),
      ]);
      setDeletingMember(null);
    } catch (err: any) {
      setDeleteError(err.message || "Could not delete staff member.");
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

      <Card>
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Staff Member</TableHead>
              <TableHead>Mobile</TableHead>
              <TableHead>Location</TableHead>
              <TableHead>Job Category</TableHead>
              <TableHead>Status</TableHead>
              <TableHead className="text-right">Actions</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {filteredStaff.length === 0 ? (
              <TableRow>
                <TableCell colSpan={6}>
                  <EmptyState
                    title="No staff members found"
                    description="No staff match the current filter criteria."
                  />
                </TableCell>
              </TableRow>
            ) : (
              filteredStaff.map((member) => (
                <TableRow key={member.user_id}>
                  <TableCell>
                    <div className="font-medium">{member.full_name}</div>
                    {member.date_of_birth && (
                      <div className="text-xs text-muted-foreground">
                        DOB: {format(new Date(member.date_of_birth), "dd MMM yyyy")}
                      </div>
                    )}
                  </TableCell>
                  <TableCell className="font-mono text-sm">
                    +91 {member.mobile_number}
                  </TableCell>
                  <TableCell>
                    <div>{panchayathName(member.panchayath_id)}</div>
                    <div className="text-xs text-muted-foreground">
                      Ward {wardName(member.ward_id)}
                    </div>
                  </TableCell>
                  <TableCell>
                    <div className="flex flex-wrap gap-1 max-w-xs">
                      {member.selected_categories && member.selected_categories.length > 0 ? (
                        member.selected_categories.map((cat) => (
                          <Badge key={cat.id} variant="secondary" className="text-xs px-1.5 py-0.5">
                            {cat.name}
                          </Badge>
                        ))
                      ) : (
                        <span className="text-sm">{categoryName(member.job_category_id)}</span>
                      )}
                    </div>
                  </TableCell>
                  <TableCell>
                    {member.approval_status === "pending" ? (
                      <Badge
                        variant="outline"
                        className="border-amber-500 text-amber-700 bg-amber-50 dark:bg-amber-950/40 dark:text-amber-300"
                      >
                        Pending Approval
                      </Badge>
                    ) : (
                      <Badge variant={member.is_active ? "secondary" : "outline"}>
                        {member.is_active ? "Active" : "Inactive"}
                      </Badge>
                    )}
                  </TableCell>
                  <TableCell className="text-right">
                    <div className="flex items-center justify-end gap-1">
                      {canManageStaff && member.approval_status === "pending" && (
                        <Button
                          variant="default"
                          size="sm"
                          className="bg-emerald-600 hover:bg-emerald-700 text-white h-8 px-2.5 gap-1 text-xs font-medium"
                          title="Approve staff registration"
                          disabled={approvingUserId === member.user_id}
                          onClick={() => void handleApprove(member)}
                        >
                          <CheckCircle2 className="size-3.5" />
                          {approvingUserId === member.user_id ? "Approving..." : "Approve"}
                        </Button>
                      )}
                      <Button
                        variant="ghost"
                        size="icon"
                        title="View staff performance"
                        aria-label={`View performance for ${member.full_name}`}
                        onClick={() => setPerformanceStaff(member)}
                      >
                        <BarChart3 className="size-4" />
                      </Button>
                      {canManageStaff && (
                        <>
                          <Button
                            variant="ghost"
                            size="icon"
                            title="Edit staff details"
                            onClick={() => startEdit(member)}
                          >
                            <Pencil className="size-4" />
                          </Button>
                          <Button
                            variant="ghost"
                            size="icon"
                            title="Reset password"
                            onClick={() => {
                              setResetMember(member);
                              setResetError(null);
                              setNewPassword("");
                              setConfirmPassword("");
                            }}
                          >
                            <KeyRound className="size-4" />
                          </Button>
                          <Button
                            variant="ghost"
                            size="icon"
                            title={member.is_active ? "Deactivate" : "Activate"}
                            onClick={() => void toggleStatus(member)}
                          >
                            {member.is_active ? (
                              <UserRoundX className="size-4" />
                            ) : (
                              <UserRoundCheck className="size-4" />
                            )}
                          </Button>
                          <Button
                            variant="ghost"
                            size="icon"
                            title="Delete staff member"
                            className="text-destructive hover:text-destructive hover:bg-destructive/10"
                            onClick={() => {
                              setDeletingMember(member);
                              setDeleteError(null);
                            }}
                          >
                            <Trash2 className="size-4" />
                          </Button>
                        </>
                      )}
                    </div>
                  </TableCell>
                </TableRow>
              ))
            )}
          </TableBody>
        </Table>
      </Card>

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

              {/* Performance & Wallet Metrics Grid */}
              <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-6 gap-3">
                <Card className="p-3">
                  <div className="flex items-center gap-1.5 text-muted-foreground text-xs font-medium">
                    <Clock3 className="size-3.5 text-primary" />
                    Total Jobs
                  </div>
                  <p className="text-xl font-bold mt-1">{performanceJobs.length}</p>
                </Card>

                <Card className="p-3">
                  <div className="flex items-center gap-1.5 text-muted-foreground text-xs font-medium">
                    <CheckCircle2 className="size-3.5 text-emerald-600" />
                    Completed
                  </div>
                  <p className="text-xl font-bold mt-1">{completedCount}</p>
                </Card>

                <Card className="p-3">
                  <div className="flex items-center gap-1.5 text-muted-foreground text-xs font-medium">
                    <Award className="size-3.5 text-amber-600" />
                    Completion
                  </div>
                  <p className="text-xl font-bold mt-1">{completionRate}%</p>
                </Card>

                <Card className="p-3">
                  <div className="flex items-center gap-1.5 text-muted-foreground text-xs font-medium">
                    <Clock3 className="size-3.5 text-blue-600" />
                    In Progress
                  </div>
                  <p className="text-xl font-bold mt-1">{inProgressCount}</p>
                </Card>

                {/* Cash Wallet Card */}
                <Card className="p-3 bg-emerald-50/60 dark:bg-emerald-950/20 border-emerald-200/70">
                  <div className="flex items-center gap-1.5 text-emerald-800 dark:text-emerald-400 text-xs font-medium">
                    <IndianRupee className="size-3.5" />
                    Cash Wallet
                  </div>
                  <p className="text-xl font-bold text-emerald-700 dark:text-emerald-300 mt-1">
                    ₹{staffWallet?.cash_balance ?? 0}
                  </p>
                </Card>

                {/* Point Wallet Card */}
                <Card className="p-3 bg-purple-50/60 dark:bg-purple-950/20 border-purple-200/70">
                  <div className="flex items-center gap-1.5 text-purple-800 dark:text-purple-400 text-xs font-medium">
                    <Award className="size-3.5" />
                    Point Wallet
                  </div>
                  <p className="text-xl font-bold text-purple-700 dark:text-purple-300 mt-1">
                    {staffWallet?.point_balance ?? 0} pts
                  </p>
                </Card>
              </div>

              {/* Job Assignment History Table */}
              <div className="space-y-3">
                <div className="flex items-center justify-between">
                  <h4 className="font-semibold text-sm">Job Assignment History</h4>
                  <span className="text-xs text-muted-foreground">
                    Click any job row to view details & staff remarks
                  </span>
                </div>

                {loadingPerformanceJobs ? (
                  <div className="text-sm text-muted-foreground py-8 text-center">
                    Loading job history…
                  </div>
                ) : performanceJobs.length === 0 ? (
                  <div className="text-sm text-muted-foreground py-8 text-center rounded-lg border border-dashed">
                    No jobs claimed or assigned yet.
                  </div>
                ) : (
                  <div className="rounded-md border overflow-hidden">
                    <Table>
                      <TableHeader>
                        <TableRow>
                          <TableHead>Job Title</TableHead>
                          <TableHead>Location</TableHead>
                          <TableHead>Status</TableHead>
                          <TableHead>Approved Reward</TableHead>
                          <TableHead className="text-right">Applied Date</TableHead>
                          <TableHead className="w-10"></TableHead>
                        </TableRow>
                      </TableHeader>
                      <TableBody>
                        {performanceJobs.map((job) => (
                          <TableRow
                            key={job.job_id}
                            className="cursor-pointer hover:bg-muted/60 transition-colors"
                            onClick={() => setSelectedJobDetail(job)}
                          >
                            <TableCell>
                              <div className="font-medium text-sm hover:underline">{job.title}</div>
                              {job.remarks && (
                                <p className="text-[11px] text-muted-foreground truncate max-w-xs mt-0.5">
                                  <span className="font-medium text-foreground">Remarks:</span> {job.remarks}
                                </p>
                              )}
                            </TableCell>
                            <TableCell className="text-xs text-muted-foreground">
                              {job.work_type ?? "—"}
                            </TableCell>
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
                            <TableCell className="text-xs font-medium">
                              {job.approved_cash_amount || job.approved_points_amount ? (
                                <span className="text-emerald-700 dark:text-emerald-400">
                                  {job.approved_cash_amount ? `₹${job.approved_cash_amount}` : ""}
                                  {job.approved_cash_amount && job.approved_points_amount ? " + " : ""}
                                  {job.approved_points_amount ? `${job.approved_points_amount} pts` : ""}
                                </span>
                              ) : job.work_status === "completed" ? (
                                <span className="text-amber-600 dark:text-amber-400 text-[11px]">
                                  Pending approval
                                </span>
                              ) : (
                                <span className="text-muted-foreground">—</span>
                              )}
                            </TableCell>
                            <TableCell className="text-right text-xs text-muted-foreground">
                              {job.applied_at ? format(new Date(job.applied_at), "dd MMM yyyy") : "—"}
                            </TableCell>
                            <TableCell className="text-right">
                              <Button
                                variant="ghost"
                                size="icon"
                                className="size-7"
                                title="View details"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  setSelectedJobDetail(job);
                                }}
                              >
                                <Eye className="size-3.5 text-muted-foreground" />
                              </Button>
                            </TableCell>
                          </TableRow>
                        ))}
                      </TableBody>
                    </Table>
                  </div>
                )}
              </div>

              {/* Payment & Point Credits History Card */}
              <div className="space-y-3 pt-2">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <Wallet className="size-4 text-primary" />
                    <h4 className="font-semibold text-sm">Payment & Point Credits History</h4>
                  </div>
                  <span className="text-xs text-muted-foreground">
                    Direct wallet transactions approved by admin
                  </span>
                </div>

                {walletTransactions.length === 0 ? (
                  <div className="text-xs text-muted-foreground py-6 text-center border border-dashed rounded-md">
                    No payment or point credits recorded for this staff member yet.
                  </div>
                ) : (
                  <div className="rounded-md border overflow-hidden max-h-56 overflow-y-auto">
                    <Table>
                      <TableHeader>
                        <TableRow>
                          <TableHead className="text-xs">Date</TableHead>
                          <TableHead className="text-xs">Job Title</TableHead>
                          <TableHead className="text-xs">Wallet Type</TableHead>
                          <TableHead className="text-xs text-right">Amount Credited</TableHead>
                        </TableRow>
                      </TableHeader>
                      <TableBody>
                        {walletTransactions.map((tx) => (
                          <TableRow key={tx.id}>
                            <TableCell className="text-xs text-muted-foreground">
                              {format(new Date(tx.created_at), "dd MMM yyyy, hh:mm a")}
                            </TableCell>
                            <TableCell className="text-xs font-medium">
                              {tx.job_title}
                            </TableCell>
                            <TableCell className="text-xs">
                              <Badge
                                variant={tx.wallet_type === "cash" ? "secondary" : "outline"}
                                className="text-[10px] capitalize px-1.5 py-0.5"
                              >
                                {tx.wallet_type === "cash" ? "Cash (₹)" : "Points"}
                              </Badge>
                            </TableCell>
                            <TableCell className="text-xs font-bold text-right">
                              {tx.wallet_type === "cash" ? (
                                <span className="text-emerald-700 dark:text-emerald-400">
                                  +₹{tx.amount}
                                </span>
                              ) : (
                                <span className="text-purple-700 dark:text-purple-400">
                                  +{tx.amount} pts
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
                    {selectedJobDetail.start_date || "—"} to {selectedJobDetail.end_date || "—"}
                  </span>
                </div>
              </div>

              {/* Staff Completion Remarks */}
              <div className="rounded-lg border bg-muted/40 p-3 space-y-1.5">
                <div className="flex items-center justify-between">
                  <span className="font-semibold text-xs uppercase tracking-wide text-muted-foreground flex items-center gap-1.5">
                    <Info className="size-3.5 text-primary" />
                    Staff Remarks / Completion Proof
                  </span>
                  {selectedJobDetail.status_updated_at && (
                    <span className="text-[11px] text-muted-foreground">
                      Updated {format(new Date(selectedJobDetail.status_updated_at), "dd MMM, hh:mm a")}
                    </span>
                  )}
                </div>
                <p className="text-sm whitespace-pre-wrap leading-relaxed text-foreground bg-background/60 p-2.5 rounded border">
                  {selectedJobDetail.remarks || (
                    <span className="italic text-muted-foreground">No completion remarks entered by staff yet.</span>
                  )}
                </p>
              </div>

              {/* Reward Details */}
              <div className="rounded-md border p-2.5 space-y-1.5 text-xs">
                <div className="flex items-center justify-between">
                  <span className="font-semibold text-foreground">Compensation / Reward</span>
                  {selectedJobDetail.reward_approved_at ? (
                    <Badge variant="secondary" className="text-[10px] text-emerald-700 bg-emerald-100 dark:bg-emerald-950/60">
                      Approved & Credited
                    </Badge>
                  ) : selectedJobDetail.work_status === "completed" ? (
                    <Badge variant="outline" className="text-[10px] text-amber-600 border-amber-500">
                      Awaiting Admin Approval
                    </Badge>
                  ) : (
                    <span className="text-muted-foreground">Pending job completion</span>
                  )}
                </div>
                <div className="flex flex-wrap gap-4 pt-1">
                  <div>
                    <span className="text-muted-foreground">Job Reward: </span>
                    <span className="font-medium">
                      {selectedJobDetail.cash_reward_amount
                        ? `₹${selectedJobDetail.cash_reward_amount}${selectedJobDetail.cash_reward_variable ? " (Variable)" : ""}`
                        : "No cash"}
                      {selectedJobDetail.points_reward ? ` • ${selectedJobDetail.points_reward} pts` : ""}
                    </span>
                  </div>
                  {(selectedJobDetail.approved_cash_amount || selectedJobDetail.approved_points_amount) && (
                    <div>
                      <span className="text-muted-foreground">Approved: </span>
                      <span className="font-bold text-emerald-600 dark:text-emerald-400">
                        {selectedJobDetail.approved_cash_amount ? `₹${selectedJobDetail.approved_cash_amount}` : ""}
                        {selectedJobDetail.approved_points_amount ? ` ${selectedJobDetail.approved_points_amount} pts` : ""}
                      </span>
                    </div>
                  )}
                </div>
              </div>

              {/* Confidential / Private Job Instructions */}
              {selectedJobDetail.private_details && (
                <div className="rounded-md border p-3 space-y-2 text-xs bg-primary/5 border-primary/20">
                  <div className="flex items-center gap-1.5 font-semibold text-foreground">
                    <Lock className="size-3.5 text-primary" />
                    Confidential Job Instructions
                  </div>

                  {selectedJobDetail.private_details.contact_person_name && (
                    <div className="flex items-center gap-2">
                      <span className="text-muted-foreground">Supervisor Contact:</span>
                      <span className="font-medium">{selectedJobDetail.private_details.contact_person_name}</span>
                      {selectedJobDetail.private_details.contact_phone_number && (
                        <a
                          href={`tel:${selectedJobDetail.private_details.contact_phone_number}`}
                          className="inline-flex items-center gap-1 text-primary hover:underline font-mono"
                        >
                          <Phone className="size-3" />
                          {selectedJobDetail.private_details.contact_phone_number}
                        </a>
                      )}
                    </div>
                  )}

                  {selectedJobDetail.private_details.job_explanation && (
                    <p className="text-muted-foreground whitespace-pre-wrap leading-relaxed mt-1">
                      {selectedJobDetail.private_details.job_explanation}
                    </p>
                  )}
                </div>
              )}
            </div>
          )}

          <DialogFooter>
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => setSelectedJobDetail(null)}
            >
              Close
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Edit Staff Dialog */}
      <Dialog open={!!editingMember} onOpenChange={(open) => !open && setEditingMember(null)}>
        <DialogContent className="sm:max-w-md">
          <form onSubmit={handleSaveEdit}>
            <DialogHeader>
              <DialogTitle>Edit Staff Member</DialogTitle>
              <DialogDescription>
                Update personal, location, and assigned categories for {editingMember?.full_name}.
              </DialogDescription>
            </DialogHeader>
            <div className="space-y-4 py-4">
              <FormField id="edit-full-name" label="Full Name">
                <Input
                  id="edit-full-name"
                  value={editFullName}
                  onChange={(e) => setEditFullName(e.target.value)}
                  placeholder="Staff member full name"
                  required
                />
              </FormField>

              <FormField id="edit-mobile-number" label="Mobile Number">
                <Input
                  id="edit-mobile-number"
                  value={editMobile}
                  disabled
                  className="bg-muted text-muted-foreground"
                />
              </FormField>

              <FormField id="edit-date-of-birth" label="Date of Birth">
                <Popover>
                  <PopoverTrigger asChild>
                    <Button
                      id="edit-date-of-birth"
                      variant="outline"
                      className="w-full justify-start text-left font-normal"
                    >
                      <CalendarDays className="mr-2 size-4" />
                      {editDob ? format(editDob, "PPP") : "Select date of birth"}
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

              <div className="grid grid-cols-2 gap-3">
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

              <FormField id="edit-job-categories" label="Job Categories">
                <div className="flex flex-wrap gap-2 pt-1">
                  {categories.map((c) => {
                    const isSelected = editCategoryIds.includes(c.id);
                    return (
                      <button
                        key={c.id}
                        type="button"
                        onClick={() => {
                          setEditCategoryIds((prev) =>
                            prev.includes(c.id)
                              ? prev.filter((id) => id !== c.id)
                              : [...prev, c.id]
                          );
                        }}
                        className={cn(
                          "inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-medium border transition-colors cursor-pointer",
                          isSelected
                            ? "bg-primary text-primary-foreground border-primary shadow-xs"
                            : "bg-background text-muted-foreground border-input hover:bg-accent hover:text-accent-foreground"
                        )}
                      >
                        {isSelected ? (
                          <CheckCircle2 className="size-3.5" />
                        ) : (
                          <span className="size-3.5 rounded-full border border-muted-foreground/40 inline-block" />
                        )}
                        {c.name}
                      </button>
                    );
                  })}
                </div>
                <p className="text-xs text-muted-foreground mt-1.5">
                  Click categories to toggle them. Selected: {editCategoryIds.length}
                </p>
              </FormField>

              {editError && <InlineError message={editError} />}
            </div>
            <DialogFooter>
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
                Assign a new password for {resetMember?.full_name} (+91 {resetMember?.mobile_number}).
              </DialogDescription>
            </DialogHeader>
            <div className="space-y-4 py-4">
              <FormField id="reset-new-password" label="New Password">
                <Input
                  id="reset-new-password"
                  type="password"
                  value={newPassword}
                  onChange={(e) => setNewPassword(e.target.value)}
                  placeholder="Minimum 6 characters"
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

      {/* Delete Confirmation Alert Dialog */}
      <AlertDialog
        open={!!deletingMember}
        onOpenChange={(open) => {
          if (!open) {
            setDeletingMember(null);
            setDeleteError(null);
          }
        }}
      >
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Delete Staff Member</AlertDialogTitle>
            <AlertDialogDescription>
              Are you sure you want to permanently delete{" "}
              <span className="font-semibold text-foreground">{deletingMember?.full_name}</span> (+91{" "}
              {deletingMember?.mobile_number})? This action cannot be undone.
            </AlertDialogDescription>
          </AlertDialogHeader>
          {deleteError && (
            <div className="px-1">
              <InlineError message={deleteError} />
            </div>
          )}
          <AlertDialogFooter>
            <AlertDialogCancel disabled={deleteBusy}>Cancel</AlertDialogCancel>
            <AlertDialogAction
              className="bg-destructive hover:bg-destructive/90 text-destructive-foreground"
              disabled={deleteBusy}
              onClick={(e) => {
                e.preventDefault();
                void handleDeleteStaff();
              }}
            >
              {deleteBusy ? "Deleting…" : "Delete Staff"}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      {/* Add Staff Dialog */}
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="sm:max-w-md">
          <form onSubmit={handleCreateStaff}>
            <DialogHeader>
              <DialogTitle>Add Staff Member</DialogTitle>
              <DialogDescription>
                Register local workforce for assigned panchayaths and categories.
              </DialogDescription>
            </DialogHeader>
            <div className="space-y-4 py-4">
              <FormField id="staff-full-name" label="Full Name">
                <Input id="staff-full-name" name="full_name" placeholder="Staff member full name" required />
              </FormField>
              <FormField id="staff-mobile-number" label="Mobile Number">
                <div className="flex">
                  <span className="inline-flex items-center rounded-l-md border border-r-0 border-input bg-muted px-3 text-sm text-muted-foreground">
                    +91
                  </span>
                  <Input
                    id="staff-mobile-number"
                    name="mobile_number"
                    type="tel"
                    maxLength={10}
                    placeholder="9876543210"
                    className="rounded-l-none"
                    required
                  />
                </div>
              </FormField>
              <FormField id="staff-date-of-birth" label="Date of Birth">
                <Popover>
                  <PopoverTrigger asChild>
                    <Button
                      id="staff-date-of-birth"
                      variant="outline"
                      className="w-full justify-start text-left font-normal"
                    >
                      <CalendarDays className="mr-2 size-4" />
                      {dob ? format(dob, "PPP") : "Select date of birth"}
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
              <div className="grid grid-cols-2 gap-3">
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
              <div className="grid grid-cols-2 gap-3">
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
            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => setOpen(false)} disabled={busy}>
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
