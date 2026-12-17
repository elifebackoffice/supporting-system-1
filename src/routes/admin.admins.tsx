import { useState, type FormEvent } from "react";
import { createFileRoute, redirect } from "@tanstack/react-router";
import { useQuery, useQueryClient, useSuspenseQuery } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import {
  Info,
  Pencil,
  Plus,
  Search,
  ShieldCheck,
  UserCheck,
  UserPlus,
  UserRoundCog,
} from "lucide-react";

import {
  AdminPageHeader,
  EmptyState,
  FormField,
  InlineError,
} from "@/components/admin/admin-shared";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Checkbox } from "@/components/ui/checkbox";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Switch } from "@/components/ui/switch";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
  adminAccountsQueryOptions,
  dashboardMetricsQueryOptions,
  staffDirectoryQueryOptions,
} from "@/lib/admin-queries";
import {
  createAdminAccount,
  createAdminFromStaff,
  getCurrentUserAccess,
  updateAdminAccount,
} from "@/lib/backoffice.functions";
import {
  ADMIN_PERMISSIONS,
  adminCreateSchema,
  canManageAdminAccounts,
  normalizeAdminPermissions,
  type AdminPermission,
} from "@/lib/backoffice.schemas";

const permissionLabels: Record<AdminPermission, string> = {
  "staff:view": "View staff",
  "staff:manage": "Manage staff",
  "categories:manage": "Manage categories",
  "locations:manage": "Manage locations",
};

export const Route = createFileRoute("/admin/admins")({
  beforeLoad: ({ context }) => {
    const access = (context as any).access;
    if (!access || !canManageAdminAccounts(access.role)) {
      throw redirect({ to: "/admin" });
    }
  },

  loader: ({ context }) => context.queryClient.ensureQueryData(adminAccountsQueryOptions),
  head: () => ({
    meta: [
      { title: "Elife Operations | Administrators" },
      {
        name: "description",
        content: "Create administrator accounts and manage their back-office access.",
      },
      { property: "og:title", content: "Elife Operations | Administrators" },
      {
        property: "og:description",
        content: "Create administrator accounts and manage their back-office access.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: AdminsPage,
});

function AdminsPage() {
  const { data: admins } = useSuspenseQuery(adminAccountsQueryOptions);
  const { data: staffList = [] } = useQuery(staffDirectoryQueryOptions);
  const queryClient = useQueryClient();
  const createAdmin = useServerFn(createAdminAccount);
  const createFromStaff = useServerFn(createAdminFromStaff);
  const updateAdmin = useServerFn(updateAdminAccount);

  const [search, setSearch] = useState("");
  const [open, setOpen] = useState(false);
  const [editing, setEditing] = useState<(typeof admins)[number] | null>(null);
  const [createMode, setCreateMode] = useState<"staff" | "new">("staff");
  const [selectedStaffId, setSelectedStaffId] = useState("");
  const [permissions, setPermissions] = useState<AdminPermission[]>([]);
  const [active, setActive] = useState(true);
  const [errorMessage, setErrorMessage] = useState("");
  const [busy, setBusy] = useState(false);

  // Filter out staff who are already administrators
  const currentAdminUserIds = new Set(admins.map((a) => a.user_id));
  const eligibleStaff = staffList.filter((s) => !currentAdminUserIds.has(s.user_id) && s.is_active);
  const selectedStaffMember = eligibleStaff.find((s) => s.user_id === selectedStaffId);

  const filtered = admins.filter((admin) =>
    `${admin.full_name} ${admin.mobile_number}`.toLowerCase().includes(search.trim().toLowerCase()),
  );

  function startCreate() {
    setEditing(null);
    setCreateMode("staff");
    setSelectedStaffId("");
    setPermissions([]);
    setActive(true);
    setErrorMessage("");
    setOpen(true);
  }

  function startEdit(admin: (typeof admins)[number]) {
    setEditing(admin);
    setPermissions([...admin.permissions]);
    setActive(admin.is_active);
    setErrorMessage("");
    setOpen(true);
  }

  function togglePermission(permission: AdminPermission, checked: boolean) {
    setPermissions((current) => {
      let next = checked
        ? [...current, permission]
        : current.filter((value) => value !== permission);
      if (permission === "staff:manage" && checked && !next.includes("staff:view"))
        next = [...next, "staff:view"];
      if (permission === "staff:view" && !checked)
        next = next.filter((value) => value !== "staff:manage");
      return normalizeAdminPermissions(next);
    });
  }

  async function saveAdmin(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setErrorMessage("");

    // Editing an existing administrator
    if (editing) {
      const formData = new FormData(event.currentTarget);
      const fullName = String(formData.get("full_name") ?? "").trim();
      const mobileNumber = String(formData.get("mobile_number") ?? "");

      setBusy(true);
      try {
        await updateAdmin({
          data: {
            user_id: editing.user_id,
            full_name: fullName,
            mobile_number: mobileNumber,
            permissions,
            is_active: active,
          },
        });
        await queryClient.invalidateQueries({ queryKey: adminAccountsQueryOptions.queryKey });
        setOpen(false);
      } catch (error) {
        setErrorMessage(
          error instanceof Error ? error.message : "Could not update this administrator.",
        );
      } finally {
        setBusy(false);
      }
      return;
    }

    // Creating by selecting from staff (Uses same username & password)
    if (createMode === "staff") {
      if (!selectedStaffId) {
        setErrorMessage("Please select a staff member to assign as administrator.");
        return;
      }
      setBusy(true);
      try {
        await createFromStaff({
          data: {
            user_id: selectedStaffId,
            permissions,
          },
        });
        await Promise.all([
          queryClient.invalidateQueries({ queryKey: adminAccountsQueryOptions.queryKey }),
          queryClient.invalidateQueries({ queryKey: dashboardMetricsQueryOptions.queryKey }),
        ]);
        setOpen(false);
      } catch (error) {
        setErrorMessage(
          error instanceof Error ? error.message : "Could not assign administrator role.",
        );
      } finally {
        setBusy(false);
      }
      return;
    }

    // Creating a brand new account
    const formData = new FormData(event.currentTarget);
    const fullName = String(formData.get("full_name") ?? "").trim();
    const mobileNumber = String(formData.get("mobile_number") ?? "");

    const result = adminCreateSchema.safeParse({
      full_name: fullName,
      mobile_number: mobileNumber,
      password: String(formData.get("password") ?? ""),
      confirm_password: String(formData.get("confirm_password") ?? ""),
      permissions,
    });
    if (!result.success) {
      setErrorMessage(result.error.issues[0]?.message ?? "Check the administrator details.");
      return;
    }

    setBusy(true);
    try {
      await createAdmin({ data: result.data });
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: adminAccountsQueryOptions.queryKey }),
        queryClient.invalidateQueries({ queryKey: dashboardMetricsQueryOptions.queryKey }),
      ]);
      setOpen(false);
    } catch (error) {
      setErrorMessage(
        error instanceof Error ? error.message : "Could not create this administrator.",
      );
    } finally {
      setBusy(false);
    }
  }

  return (
    <>
      <AdminPageHeader
        title="Administrators"
        description="Create team accounts and assign exactly the sections they need."
        action={
          <Button onClick={startCreate}>
            <Plus aria-hidden="true" />
            Create admin
          </Button>
        }
      />
      <div className="mb-4 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="relative w-full sm:max-w-sm">
          <Search
            className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground"
            aria-hidden="true"
          />
          <Input
            className="pl-9"
            aria-label="Search administrators"
            placeholder="Search name or mobile"
            value={search}
            onChange={(event) => setSearch(event.target.value)}
          />
        </div>
        <p className="text-sm text-muted-foreground">{filtered.length} administrators</p>
      </div>
      {errorMessage && (
        <div className="mb-4">
          <InlineError message={errorMessage} />
        </div>
      )}
      {filtered.length === 0 ? (
        <EmptyState
          title={search ? "No matching administrators" : "No administrators yet"}
          description={
            search ? "Try another search." : "Create an administrator account to delegate access."
          }
        />
      ) : (
        <>
          <div className="hidden md:block">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Administrator</TableHead>
                  <TableHead>Access</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead className="w-20 text-right">Action</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {filtered.map((admin) => (
                  <TableRow key={admin.user_id}>
                    <TableCell>
                      <div className="flex items-center gap-2">
                        <span className="font-medium">{admin.full_name}</span>
                        <Badge variant="outline">Admin</Badge>
                      </div>
                      <div className="text-xs text-muted-foreground">+91 {admin.mobile_number}</div>
                    </TableCell>
                    <TableCell>
                      <div className="flex max-w-[500px] flex-wrap gap-1">
                        {admin.permissions.length ? (
                          admin.permissions.map((permission) => (
                            <Badge key={permission} variant="outline">
                              {permissionLabels[permission]}
                            </Badge>
                          ))
                        ) : (
                          <span className="text-sm text-muted-foreground">
                            No sections assigned
                          </span>
                        )}
                      </div>
                    </TableCell>
                    <TableCell>
                      <Badge variant={admin.is_active ? "secondary" : "outline"}>
                        {admin.is_active ? "Active" : "Inactive"}
                      </Badge>
                    </TableCell>
                    <TableCell>
                      <Button
                        variant="ghost"
                        size="icon"
                        aria-label={`Edit ${admin.full_name}`}
                        onClick={() => startEdit(admin)}
                      >
                        <Pencil aria-hidden="true" />
                      </Button>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>
          <div className="space-y-3 md:hidden">
            {filtered.map((admin) => (
              <Card key={admin.user_id} className="rounded-md p-4 shadow-none">
                <div className="flex items-start justify-between gap-3">
                  <div className="flex min-w-0 items-start gap-3">
                    <div className="grid size-9 shrink-0 place-items-center rounded-md bg-muted">
                      <UserRoundCog className="size-4" aria-hidden="true" />
                    </div>
                    <div className="min-w-0">
                      <h2 className="truncate font-medium">{admin.full_name}</h2>
                      <p className="text-sm text-muted-foreground">+91 {admin.mobile_number}</p>
                      <Badge className="mt-1" variant="outline">
                        Admin
                      </Badge>
                    </div>
                  </div>
                  <Badge variant={admin.is_active ? "secondary" : "outline"}>
                    {admin.is_active ? "Active" : "Inactive"}
                  </Badge>
                </div>
                <div className="mt-3 flex flex-wrap gap-1">
                  {admin.permissions.map((permission) => (
                    <Badge key={permission} variant="outline">
                      {permissionLabels[permission]}
                    </Badge>
                  ))}
                </div>
                <div className="mt-3 flex justify-end border-t pt-2">
                  <Button size="sm" variant="ghost" onClick={() => startEdit(admin)}>
                    <Pencil aria-hidden="true" />
                    Edit access
                  </Button>
                </div>
              </Card>
            ))}
          </div>
        </>
      )}

      <Dialog
        open={open}
        onOpenChange={(nextOpen) => {
          setOpen(nextOpen);
          if (!nextOpen) setEditing(null);
        }}
      >
        <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-xl">
          <DialogHeader>
            <DialogTitle>{editing ? "Edit administrator" : "Create administrator"}</DialogTitle>
          </DialogHeader>

          {editing ? (
            /* Editing existing administrator */
            <form
              key={editing.user_id}
              className="space-y-4"
              onSubmit={(event) => void saveAdmin(event)}
            >
              <FormField id="full_name" label="Full name">
                <Input
                  id="full_name"
                  name="full_name"
                  autoComplete="name"
                  maxLength={120}
                  defaultValue={editing.full_name}
                  required
                />
              </FormField>
              <FormField id="mobile_number" label="10-digit mobile number">
                <div className="flex items-center rounded-md border border-input">
                  <span className="border-r px-3 py-2 text-sm text-muted-foreground">+91</span>
                  <Input
                    id="mobile_number"
                    className="border-0 shadow-none focus-visible:ring-0"
                    name="mobile_number"
                    type="tel"
                    inputMode="numeric"
                    maxLength={10}
                    pattern="[0-9]{10}"
                    autoComplete="tel-national"
                    defaultValue={editing.mobile_number}
                    required
                  />
                </div>
              </FormField>

              <fieldset className="space-y-3 border-y py-4">
                <legend className="px-1 text-sm font-medium">Permissions</legend>
                {ADMIN_PERMISSIONS.map((permission) => (
                  <div key={permission} className="flex items-center gap-3">
                    <Checkbox
                      id={`permission-${permission}`}
                      checked={permissions.includes(permission)}
                      onCheckedChange={(checked) => togglePermission(permission, checked === true)}
                    />
                    <Label htmlFor={`permission-${permission}`} className="font-normal">
                      {permissionLabels[permission]}
                    </Label>
                  </div>
                ))}
              </fieldset>

              <div className="flex items-center justify-between">
                <div>
                  <Label htmlFor="admin-active">Account active</Label>
                  <p className="text-xs text-muted-foreground">
                    Inactive administrators cannot enter the back office.
                  </p>
                </div>
                <Switch id="admin-active" checked={active} onCheckedChange={setActive} />
              </div>

              {errorMessage && <InlineError message={errorMessage} />}
              <div className="flex justify-end gap-2">
                <Button type="button" variant="outline" onClick={() => setOpen(false)}>
                  Cancel
                </Button>
                <Button type="submit" disabled={busy}>
                  {busy ? "Saving…" : "Save changes"}
                  <ShieldCheck aria-hidden="true" />
                </Button>
              </div>
            </form>
          ) : (
            /* Creating new administrator: Select from Staff or Create New */
            <Tabs
              value={createMode}
              onValueChange={(val) => {
                setCreateMode(val as "staff" | "new");
                setErrorMessage("");
              }}
              className="w-full"
            >
              <TabsList className="grid w-full grid-cols-2 mb-4">
                <TabsTrigger value="staff" className="gap-2">
                  <UserCheck className="size-4" />
                  Select from Staff
                </TabsTrigger>
                <TabsTrigger value="new" className="gap-2">
                  <UserPlus className="size-4" />
                  New Account
                </TabsTrigger>
              </TabsList>

              <form className="space-y-4" onSubmit={(event) => void saveAdmin(event)}>
                <TabsContent value="staff" className="space-y-4 m-0">
                  <div className="space-y-2">
                    <Label htmlFor="staff_select">Choose Staff Member</Label>
                    {eligibleStaff.length === 0 ? (
                      <p className="text-sm text-muted-foreground rounded-md border border-dashed p-3">
                        No eligible staff members available (all active staff are already admins or none registered).
                      </p>
                    ) : (
                      <Select value={selectedStaffId} onValueChange={setSelectedStaffId}>
                        <SelectTrigger id="staff_select" className="w-full">
                          <SelectValue placeholder="Select an active staff member…" />
                        </SelectTrigger>
                        <SelectContent className="max-h-60">
                          {eligibleStaff.map((staff) => (
                            <SelectItem key={staff.user_id} value={staff.user_id}>
                              {staff.full_name} (+91 {staff.mobile_number})
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    )}
                  </div>

                  {selectedStaffMember && (
                    <div className="rounded-md border bg-muted/40 p-3 space-y-2 text-sm">
                      <div className="flex justify-between items-center">
                        <span className="text-muted-foreground">Full Name:</span>
                        <span className="font-medium">{selectedStaffMember.full_name}</span>
                      </div>
                      <div className="flex justify-between items-center">
                        <span className="text-muted-foreground">Mobile (Login Username):</span>
                        <span className="font-mono font-medium">+91 {selectedStaffMember.mobile_number}</span>
                      </div>
                      {selectedStaffMember.rank && (
                        <div className="flex justify-between items-center">
                          <span className="text-muted-foreground">Staff Rank:</span>
                          <Badge variant="secondary">{selectedStaffMember.rank}</Badge>
                        </div>
                      )}
                    </div>
                  )}

                  <div className="flex items-start gap-2.5 rounded-md border border-blue-200 bg-blue-50/60 p-3 text-xs text-blue-900 dark:border-blue-900/40 dark:bg-blue-950/30 dark:text-blue-300">
                    <Info className="size-4 shrink-0 mt-0.5 text-blue-600 dark:text-blue-400" />
                    <div>
                      <p className="font-medium">Same Username & Password</p>
                      <p className="text-blue-800 dark:text-blue-300/80">
                        This staff member will use their registered mobile number (+91) and existing staff password to sign into the admin panel. No new password is required.
                      </p>
                    </div>
                  </div>
                </TabsContent>

                <TabsContent value="new" className="space-y-4 m-0">
                  <FormField id="full_name" label="Full name">
                    <Input
                      id="full_name"
                      name="full_name"
                      autoComplete="name"
                      maxLength={120}
                      placeholder="e.g. Rahul Sharma"
                      required={createMode === "new"}
                    />
                  </FormField>

                  <FormField id="mobile_number" label="10-digit mobile number">
                    <div className="flex items-center rounded-md border border-input">
                      <span className="border-r px-3 py-2 text-sm text-muted-foreground">+91</span>
                      <Input
                        id="mobile_number"
                        className="border-0 shadow-none focus-visible:ring-0"
                        name="mobile_number"
                        type="tel"
                        inputMode="numeric"
                        maxLength={10}
                        pattern="[0-9]{10}"
                        autoComplete="tel-national"
                        placeholder="9876543210"
                        required={createMode === "new"}
                      />
                    </div>
                  </FormField>

                  <div className="grid gap-4 sm:grid-cols-2">
                    <FormField id="password" label="Password" hint="Use at least 8 characters.">
                      <Input
                        id="password"
                        name="password"
                        type="password"
                        autoComplete="new-password"
                        required={createMode === "new"}
                      />
                    </FormField>
                    <FormField id="confirm_password" label="Confirm password">
                      <Input
                        id="confirm_password"
                        name="confirm_password"
                        type="password"
                        autoComplete="new-password"
                        required={createMode === "new"}
                      />
                    </FormField>
                  </div>
                </TabsContent>

                <fieldset className="space-y-3 border-y py-4">
                  <legend className="px-1 text-sm font-medium">Permissions</legend>
                  {ADMIN_PERMISSIONS.map((permission) => (
                    <div key={permission} className="flex items-center gap-3">
                      <Checkbox
                        id={`permission-${permission}`}
                        checked={permissions.includes(permission)}
                        onCheckedChange={(checked) =>
                          togglePermission(permission, checked === true)
                        }
                      />
                      <Label htmlFor={`permission-${permission}`} className="font-normal">
                        {permissionLabels[permission]}
                      </Label>
                    </div>
                  ))}
                </fieldset>

                {errorMessage && <InlineError message={errorMessage} />}

                <div className="flex justify-end gap-2">
                  <Button type="button" variant="outline" onClick={() => setOpen(false)}>
                    Cancel
                  </Button>
                  <Button type="submit" disabled={busy}>
                    {busy
                      ? "Saving…"
                      : createMode === "staff"
                        ? "Assign Admin Access"
                        : "Create admin"}
                    <ShieldCheck aria-hidden="true" />
                  </Button>
                </div>
              </form>
            </Tabs>
          )}
        </DialogContent>
      </Dialog>
    </>
  );
}
