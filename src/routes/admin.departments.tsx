import { useState, type FormEvent } from "react";
import { createFileRoute } from "@tanstack/react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Building2, Pencil, Plus, Search, Trash2 } from "lucide-react";
import { toast } from "sonner";

import {
  AdminPageHeader,
  EmptyState,
  FormField,
  InlineError,
} from "@/components/admin/admin-shared";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Textarea } from "@/components/ui/textarea";
import {
  createDepartment,
  deleteDepartment,
  listDepartments,
  updateDepartment,
} from "@/lib/jobs.functions";

type DepartmentRow = {
  id: string;
  name: string;
  description: string | null;
  label: string;
};

export const Route = createFileRoute("/admin/departments")({
  head: () => ({
    meta: [
      { title: "Elife Operations | Departments" },
      {
        name: "description",
        content: "Create, rename, and remove departments used for staff and job targeting.",
      },
      { property: "og:title", content: "Elife Operations | Departments" },
      {
        property: "og:description",
        content: "Create, rename, and remove departments used for staff and job targeting.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: DepartmentsPage,
});

function DepartmentsPage() {
  const queryClient = useQueryClient();
  const { data: departments = [], isLoading, error } = useQuery<DepartmentRow[]>({
    queryKey: ["admin-departments"],
    queryFn: () => listDepartments(),
  });

  const [search, setSearch] = useState("");
  const [dialogOpen, setDialogOpen] = useState(false);
  const [editing, setEditing] = useState<DepartmentRow | null>(null);
  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [formError, setFormError] = useState("");
  const [busy, setBusy] = useState(false);

  const filtered = departments.filter((dept) => {
    const query = search.trim().toLowerCase();
    if (!query) return true;
    return (
      dept.name.toLowerCase().includes(query) ||
      (dept.description ?? "").toLowerCase().includes(query)
    );
  });

  function openCreate() {
    setEditing(null);
    setName("");
    setDescription("");
    setFormError("");
    setDialogOpen(true);
  }

  function openEdit(dept: DepartmentRow) {
    setEditing(dept);
    setName(dept.name);
    setDescription(dept.description ?? "");
    setFormError("");
    setDialogOpen(true);
  }

  async function handleSubmit(event: FormEvent) {
    event.preventDefault();
    const trimmedName = name.trim();
    if (trimmedName.length < 2) {
      setFormError("Department name must be at least 2 characters.");
      return;
    }

    setFormError("");
    setBusy(true);
    try {
      if (editing) {
        await updateDepartment({
          data: {
            id: editing.id,
            name: trimmedName,
            description: description.trim() || null,
          },
        });
        toast.success("Department updated.");
      } else {
        await createDepartment({
          data: {
            name: trimmedName,
            description: description.trim() || null,
          },
        });
        toast.success("Department created.");
      }
      await queryClient.invalidateQueries({ queryKey: ["admin-departments"] });
      setDialogOpen(false);
    } catch (err) {
      setFormError(err instanceof Error ? err.message : "Could not save department.");
    } finally {
      setBusy(false);
    }
  }

  async function handleDelete(dept: DepartmentRow) {
    if (!window.confirm(`Delete department "${dept.name}"? Staff assignments to it will be removed.`)) {
      return;
    }
    try {
      await deleteDepartment({ data: { id: dept.id } });
      await queryClient.invalidateQueries({ queryKey: ["admin-departments"] });
      toast.success("Department deleted.");
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Could not delete department.");
    }
  }

  return (
    <>
      <AdminPageHeader
        title="Departments"
        description="Manage departments used to target exclusive jobs and organize staff."
        action={
          <Button onClick={openCreate}>
            <Plus className="mr-2 size-4" />
            Add Department
          </Button>
        }
      />

      {error ? (
        <InlineError message={error instanceof Error ? error.message : "Failed to load departments."} />
      ) : null}

      <Card className="p-4">
        <div className="mb-4 flex items-center gap-2 max-w-sm">
          <Search className="size-4 text-muted-foreground" />
          <Input
            placeholder="Search departments..."
            value={search}
            onChange={(event) => setSearch(event.target.value)}
          />
        </div>

        {isLoading ? (
          <p className="py-8 text-center text-sm text-muted-foreground">Loading departments...</p>
        ) : filtered.length === 0 ? (
          <EmptyState
            title="No departments found"
            description="Create a department to assign staff and publish department-specific jobs."
          />
        ) : (
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Department</TableHead>
                <TableHead>Description</TableHead>
                <TableHead className="w-[120px] text-right">Actions</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {filtered.map((dept) => (
                <TableRow key={dept.id}>
                  <TableCell className="font-medium">
                    <div className="flex items-center gap-2">
                      <Building2 className="size-4 text-muted-foreground" />
                      {dept.name}
                    </div>
                  </TableCell>
                  <TableCell className="text-muted-foreground">
                    {dept.description || "—"}
                  </TableCell>
                  <TableCell className="text-right">
                    <div className="inline-flex items-center gap-1">
                      <Button
                        variant="ghost"
                        size="icon"
                        onClick={() => openEdit(dept)}
                        aria-label={`Edit ${dept.name}`}
                      >
                        <Pencil className="size-4" />
                      </Button>
                      <Button
                        variant="ghost"
                        size="icon"
                        onClick={() => handleDelete(dept)}
                        aria-label={`Delete ${dept.name}`}
                      >
                        <Trash2 className="size-4 text-destructive" />
                      </Button>
                    </div>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        )}
      </Card>

      <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{editing ? "Edit Department" : "Create Department"}</DialogTitle>
          </DialogHeader>
          <form onSubmit={handleSubmit} className="space-y-4">
            {formError ? <InlineError message={formError} /> : null}
            <FormField id="department-name" label="Department Name">
              <Input
                id="department-name"
                value={name}
                onChange={(event) => setName(event.target.value)}
                placeholder="e.g. Survey Team"
                required
              />
            </FormField>
            <FormField id="department-description" label="Description (Optional)">
              <Textarea
                id="department-description"
                value={description}
                onChange={(event) => setDescription(event.target.value)}
                placeholder="Short summary of this department's responsibilities"
                rows={3}
              />
            </FormField>
            <div className="flex justify-end gap-2">
              <Button type="button" variant="outline" onClick={() => setDialogOpen(false)}>
                Cancel
              </Button>
              <Button type="submit" disabled={busy}>
                {busy ? "Saving..." : editing ? "Save Changes" : "Create"}
              </Button>
            </div>
          </form>
        </DialogContent>
      </Dialog>
    </>
  );
}
