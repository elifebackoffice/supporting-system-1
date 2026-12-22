import { useState, type FormEvent, useEffect } from "react";
import { createFileRoute } from "@tanstack/react-router";
import { useQuery, useQueryClient, useSuspenseQuery } from "@tanstack/react-query";

import { useServerFn } from "@tanstack/react-start";
import { z } from "zod";
import {
  AlertTriangle,
  Award,
  Briefcase,
  Building2,
  Calendar,
  CheckCircle2,
  ChevronDown,
  Clock3,
  Eye,
  FileText,
  IndianRupee,
  MapPin,
  MessageSquare,
  Pencil,
  Phone,
  Plus,
  RotateCcw,
  Tag,
  User,
  Users,
  X,
} from "lucide-react";



import { AdminPageHeader, FormField, InlineError } from "@/components/admin/admin-shared";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Checkbox } from "@/components/ui/checkbox";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { cn } from "@/lib/utils";
import {
  Collapsible,
  CollapsibleContent,
  CollapsibleTrigger,
} from "@/components/ui/collapsible";

import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";

import { Textarea } from "@/components/ui/textarea";
import { categoriesQueryOptions, locationsQueryOptions } from "@/lib/admin-data";
import { adminJobsQueryOptions } from "@/lib/admin-queries";
import {
  approveStaffReward,
  createDepartment,
  createJob,
  listDepartments,
  updateJob,
  updateJobStatus,
} from "@/lib/jobs.functions";

import {
  formatDuration,
  formatTimestampUtc,
  getFirstClaimDurationMs,
  getJobPerformanceSummary,
  getScheduleHealth,
} from "@/lib/job-metrics";
import { jobCreateSchema, jobUpdateSchema } from "@/lib/jobs.schemas";
import { createWardNumbers } from "@/lib/location-utils";
import { supabase } from "@/integrations/supabase/client";
import type { AdminJob } from "@/lib/jobs.functions";
import { parseJobContacts } from "@/lib/job-utils";
import type { JobContact, JobStatus } from "@/lib/jobs.types";

const jobsSearchSchema = z.object({
  tab: z.string().default("active").catch("active"),
});

type JobsTab = "active" | "completed" | "all";

function normalizeJobsTab(value: string): JobsTab {
  return value === "completed" || value === "all" ? value : "active";
}

export const Route = createFileRoute("/admin/jobs")({
  validateSearch: jobsSearchSchema,
  loader: async ({ context }) => {
    await Promise.all([
      context.queryClient.ensureQueryData(adminJobsQueryOptions),
      context.queryClient.ensureQueryData(categoriesQueryOptions),
      context.queryClient.ensureQueryData(locationsQueryOptions),
    ]);
  },
  head: () => ({
    meta: [
      { title: "Elife Operations | Jobs" },
      {
        name: "description",
        content: "Create and manage staff jobs, locations, schedules, and available slots.",
      },
      { property: "og:title", content: "Elife Operations | Jobs" },
      {
        property: "og:description",
        content: "Create and manage staff jobs, locations, schedules, and available slots.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: AdminJobsPage,
});

const STAFF_WORK_STATUS_CONFIG: Record<
  string,
  { label: string; variant: "default" | "secondary" | "outline" | "destructive" }
> = {
  assigned: { label: "Assigned", variant: "secondary" },
  in_progress: { label: "In Progress", variant: "default" },
  completed: { label: "Completed", variant: "outline" },
  unable_to_complete: { label: "Unable to Complete", variant: "destructive" },
};

function statusLabel(status: JobStatus) {
  if (status === "completed") return "Completed";
  if (status === "locked") return "Fully staffed";
  return status === "open" ? "Open" : "Closed";
}

function ContactFields({
  idPrefix,
  initialContacts,
}: {
  idPrefix: string;
  initialContacts: JobContact[];
}) {
  const [contacts, setContacts] = useState<JobContact[]>(() =>
    initialContacts.length > 0
      ? initialContacts.map((contact) => ({ ...contact }))
      : [{ name: "", phone: "" }],
  );

  return (
    <section className="space-y-3 rounded-lg border border-border/70 bg-muted/20 p-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h3 className="text-sm font-semibold">Contact People</h3>
          <p className="text-xs text-muted-foreground">
            Add one or more supervisors or coordinators. Each phone must be exactly 10 digits.
          </p>
        </div>
        <Button
          type="button"
          variant="outline"
          size="sm"
          onClick={() => setContacts((current) => [...current, { name: "", phone: "" }])}
        >
          <Plus className="mr-1.5 size-4" /> Add Contact
        </Button>
      </div>

      <div className="space-y-3">
        {contacts.map((contact, index) => {
          const nameId = `${idPrefix}-contact-name-${index}`;
          const phoneId = `${idPrefix}-contact-phone-${index}`;
          return (
            <div
              key={`${idPrefix}-contact-${index}`}
              className="grid gap-3 rounded-md border bg-background p-3 sm:grid-cols-[minmax(0,1fr)_minmax(0,1fr)_auto] sm:items-end"
            >
              <div className="space-y-1.5">
                <label htmlFor={nameId} className="text-sm font-medium">
                  Contact person name <span className="text-destructive">*</span>
                </label>
                <Input
                  id={nameId}
                  name="contact_name"
                  value={contact.name}
                  onChange={(event) =>
                    setContacts((current) =>
                      current.map((item, itemIndex) =>
                        itemIndex === index ? { ...item, name: event.target.value } : item,
                      ),
                    )
                  }
                  placeholder="e.g., Suresh Kumar"
                  maxLength={120}
                  required
                />
              </div>

              <div className="space-y-1.5">
                <label htmlFor={phoneId} className="text-sm font-medium">
                  Contact phone number (10 digits) <span className="text-destructive">*</span>
                </label>
                <Input
                  id={phoneId}
                  name="contact_phone"
                  type="tel"
                  inputMode="numeric"
                  pattern="[0-9]{10}"
                  maxLength={10}
                  value={contact.phone}
                  onChange={(event) =>
                    setContacts((current) =>
                      current.map((item, itemIndex) =>
                        itemIndex === index ? { ...item, phone: event.target.value } : item,
                      ),
                    )
                  }
                  placeholder="9876543210"
                  required
                />
              </div>

              {contacts.length > 1 ? (
                <Button
                  type="button"
                  variant="ghost"
                  size="icon"
                  aria-label={`Remove contact ${index + 1}`}
                  onClick={() =>
                    setContacts((current) => current.filter((_, itemIndex) => itemIndex !== index))
                  }
                >
                  <X className="size-4" />
                </Button>
              ) : null}
            </div>
          );
        })}
      </div>
    </section>
  );
}

function collectContacts(formData: FormData): JobContact[] {
  const names = formData.getAll("contact_name").map(String);
  const phones = formData.getAll("contact_phone").map(String);
  return names.map((name, index) => ({ name, phone: phones[index] ?? "" }));
}

function StatusBadge({ status }: { status: JobStatus }) {
  return (
    <Badge
      variant={
        status === "open" || status === "completed"
          ? "default"
          : status === "locked"
            ? "secondary"
            : "outline"
      }
    >
      {statusLabel(status)}
    </Badge>
  );
}

function ScheduleBadge({ job }: { job: AdminJob }) {
  const schedule = getScheduleHealth(job);
  const variant =
    schedule.kind === "early" || schedule.kind === "on-time"
      ? "default"
      : schedule.kind === "late" || schedule.kind === "overdue"
        ? "destructive"
        : "outline";

  return <Badge variant={variant}>{schedule.label}</Badge>;
}

function RewardBadges({ job }: { job: AdminJob }) {
  const hasCash = job.cash_reward_amount !== null && job.cash_reward_amount !== undefined;
  const isVariable = Boolean(job.cash_reward_variable);
  const points = job.points_reward ?? 0;

  if (!hasCash && !isVariable && !points) {
    return <span className="text-xs text-muted-foreground">—</span>;
  }

  return (
    <div className="flex flex-wrap gap-1">
      {hasCash && (
        <Badge variant="outline" className="border-emerald-600/30 text-emerald-700 bg-emerald-50 text-[11px]">
          ₹{job.cash_reward_amount}
        </Badge>
      )}
      {isVariable && (
        <Badge variant="outline" className="border-sky-600/30 text-sky-700 bg-sky-50 text-[11px]">
          Variable Cash
        </Badge>
      )}
      {points > 0 && (
        <Badge variant="outline" className="border-amber-500/30 text-amber-700 bg-amber-50 text-[11px]">
          ⭐ {points} Pts
        </Badge>
      )}
    </div>
  );
}

function JobStatusSelector({
  job,
  busy,
  onChange,
}: {
  job: AdminJob;
  busy: boolean;
  onChange: (jobId: string, status: JobStatus) => void;
}) {
  return (
    <div className="flex items-center gap-1.5" onClick={(e) => e.stopPropagation()}>
      <Select
        value={job.status}
        disabled={busy}
        onValueChange={(val) => onChange(job.id, val as JobStatus)}
      >
        <SelectTrigger className="h-8 w-28 text-xs">
          <SelectValue />
        </SelectTrigger>
        <SelectContent>
          <SelectItem value="open" disabled={job.current_applied_count >= job.available_slots}>
            Open
          </SelectItem>
          <SelectItem value="locked">Locked</SelectItem>
          <SelectItem value="closed">Closed</SelectItem>
          <SelectItem value="completed">Completed</SelectItem>
        </SelectContent>
      </Select>
    </div>
  );
}

function JobCompletionAction({
  job,
  busy,
  onComplete,
}: {
  job: AdminJob;
  busy: boolean;
  onComplete: (jobId: string) => void;
}) {
  if (job.status === "completed") return null;

  return (
    <Button
      type="button"
      variant="outline"
      size="sm"
      disabled={busy}
      onClick={(event) => {
        event.stopPropagation();
        onComplete(job.id);
      }}
    >
      <CheckCircle2 className="mr-1.5 size-3.5" aria-hidden="true" />
      Mark completed
    </Button>
  );
}

function JobCard({
  job,
  busy,
  onChange,
  onComplete,
  onSelect,
  onEdit,
}: {
  job: AdminJob;
  busy: boolean;
  onChange: (jobId: string, status: JobStatus) => void;
  onComplete: (jobId: string) => void;
  onSelect: (job: AdminJob) => void;
  onEdit: (job: AdminJob) => void;
}) {
  const [isExpanded, setIsExpanded] = useState(false);
  const [remarksOpen, setRemarksOpen] = useState(false); // <-- ADD THIS LINE
  const claimDuration = getFirstClaimDurationMs(job);


  return (
    <Card
      className={cn(
        "transition-all duration-200 border shadow-xs overflow-hidden",
        isExpanded ? "ring-1 ring-primary/25 bg-card" : "hover:border-primary/30"
      )}
    >
      <Collapsible open={isExpanded} onOpenChange={setIsExpanded}>
        {/* Collapsed Header / Summary Bar */}
        <div className="p-4 flex flex-col md:flex-row md:items-center justify-between gap-3">
          <div className="flex items-start sm:items-center gap-3 min-w-0">
            {/* Job Briefcase Icon Badge */}
            <div className="size-10 rounded-lg bg-primary/10 text-primary font-semibold flex items-center justify-center shrink-0">
              <Briefcase className="size-5" />
            </div>

            <div className="min-w-0 space-y-1">
              {/* Title & Badges */}
              <div className="flex flex-wrap items-center gap-2">
                <span
                  className="font-semibold text-foreground truncate hover:underline cursor-pointer"
                  onClick={() => onSelect(job)}
                  title="Click to view full job details"
                >
                  {job.title}
                </span>
                                <StatusBadge status={job.status} />
                {job.department_name && (
                  <Badge
                    variant="outline"
                    className="border-purple-500/30 bg-purple-50 text-purple-700 dark:bg-purple-950/40 dark:text-purple-300 text-[11px] gap-1"
                  >
                    <Building2 className="size-3" />
                    {job.department_name}
                  </Badge>
                )}
                <RewardBadges job={job} />
                <ScheduleBadge job={job} />

              </div>
{job.applicants.some((a) => Boolean(a.remarks)) && (
  <button
    type="button"
    onClick={(e) => {
      e.stopPropagation();
      setRemarksOpen(true);
    }}
    className="inline-flex items-center gap-1 rounded-full border border-primary/30 bg-primary/10 px-2 py-0.5 text-[11px] font-medium text-primary hover:bg-primary/20 transition-colors cursor-pointer"
    title="Click to view staff remarks"
  >
    <MessageSquare className="size-3" />
    <span>
      {job.applicants.filter((a) => Boolean(a.remarks)).length} Remarks
    </span>
  </button>
)}

              {/* Subtitle / Key Metadata Line */}
              <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-muted-foreground">
                <span className="flex items-center gap-1 text-foreground/80">
                  <User className="size-3 text-muted-foreground shrink-0" />
                  By <strong>{job.creator?.full_name ?? "Admin"}</strong>
                </span>
                <span>&bull;</span>
                <span className="flex items-center gap-1">
                  <MapPin className="size-3 text-muted-foreground shrink-0" />
                  {job.location}
                </span>
                <span>&bull;</span>
                <span className="flex items-center gap-1">
                  <Calendar className="size-3 text-muted-foreground shrink-0" />
                  {job.start_date} – {job.end_date}
                </span>
                <span>&bull;</span>
                <span className="flex items-center gap-1 font-medium text-foreground/90">
                  <Users className="size-3 text-muted-foreground shrink-0" />
                  {job.current_applied_count} / {job.available_slots} Slots filled
                </span>
              </div>
            </div>
          </div>

          {/* Quick Actions & Collapse Toggle Button */}
          <div className="flex items-center gap-1.5 self-end md:self-auto shrink-0 pt-2 md:pt-0 border-t md:border-t-0 border-border/50 w-full md:w-auto justify-end">
            <Button
              type="button"
              variant="outline"
              size="sm"
              className="h-8 px-2.5 gap-1.5 text-xs text-primary border-primary/20 hover:bg-primary/10"
              title="View full job modal & applicants"
              onClick={(e) => {
                e.stopPropagation();
                onSelect(job);
              }}
            >
              <Eye className="size-3.5" />
              <span className="hidden sm:inline">View</span>
            </Button>

            <Button
              type="button"
              variant="ghost"
              size="sm"
              className="h-8 px-2.5 gap-1 text-xs text-muted-foreground hover:text-foreground"
              title="Edit job"
              onClick={(e) => {
                e.stopPropagation();
                onEdit(job);
              }}
            >
              <Pencil className="size-3.5" />
              <span className="hidden sm:inline">Edit</span>
            </Button>

            <JobCompletionAction job={job} busy={busy} onComplete={onComplete} />
            <JobStatusSelector job={job} busy={busy} onChange={onChange} />

            {/* Expand / Collapse Trigger */}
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
            {/* Job Descriptions & Protected Supervisor Info */}
            <div className="space-y-2">
              <div>
                <span className="text-xs font-medium text-muted-foreground block mb-0.5">
                  Job Overview
                </span>
                <p className="text-xs text-foreground leading-relaxed">
                  {job.short_description}
                </p>
              </div>

              {job.details && (
                <div className="rounded-lg border bg-background/60 p-3 space-y-2 text-xs">
                  <span className="font-semibold text-foreground flex items-center gap-1.5">
                    <FileText className="size-3.5 text-primary" />
                    Supervisor &amp; Protected Instructions (Staff Reveal)
                  </span>
                  <p className="whitespace-pre-line text-muted-foreground">
                    {job.details.job_explanation}
                  </p>
                  <div className="space-y-1.5 border-t pt-1.5 text-xs">
                    {job.details.contacts.map((contact, index) => (
                      <div key={`${contact.phone}-${index}`} className="flex flex-wrap items-center gap-x-3 gap-y-1">
                        <span className="flex items-center gap-1.5">
                          <User className="size-3.5 text-muted-foreground" />
                          <span className="font-medium">{contact.name}</span>
                        </span>
                        <span className="flex items-center gap-1.5">
                          <Phone className="size-3.5 text-muted-foreground" />
                          <a
                            href={`tel:${contact.phone}`}
                            className="font-medium text-primary hover:underline font-mono"
                            onClick={(event) => event.stopPropagation()}
                          >
                            {contact.phone}
                          </a>
                        </span>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>

            {/* Performance & Scheduling Grid */}
            <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-4 gap-3 p-3 rounded-lg border bg-background/50 text-xs">
              <div>
                <span className="text-muted-foreground block mb-0.5">Slots &amp; Applicants</span>
                <p className="font-medium text-foreground">
                  {job.current_applied_count} / {job.available_slots} Filled ({job.applicants.length} applied)
                </p>
              </div>
              <div>
                <span className="text-muted-foreground block mb-0.5">First Claim Speed</span>
                <p className="font-medium text-foreground">
                  {claimDuration === null
                    ? "Awaiting first claim"
                    : `Claimed in ${formatDuration(claimDuration)}`}
                </p>
              </div>
              <div>
                <span className="text-muted-foreground block mb-0.5">Schedule Window</span>
                <p className="font-medium text-foreground">
                  {job.start_date} – {job.end_date}
                </p>
              </div>
              <div>
                <span className="text-muted-foreground block mb-0.5">Timestamps</span>
                <p className="font-medium text-foreground">
                  Posted {formatTimestampUtc(job.created_at)}
                  {job.completed_at ? ` (Done ${formatTimestampUtc(job.completed_at)})` : ""}
                </p>
              </div>
            </div>

            {/* Job Categories Badges */}
                        {/* Job Categories / Department Badges */}
            <div className="space-y-1.5">
              <div className="flex items-center gap-1.5 text-xs font-medium text-muted-foreground">
                <Tag className="size-3.5" />
                <span>
                  {job.department_name ? "Assigned Department" : "Assigned Job Categories"}
                </span>
              </div>
              <div className="flex flex-wrap gap-1.5">
                {job.department_name ? (
                  <Badge
                    variant="outline"
                    className="border-purple-500/30 bg-purple-50 text-purple-700 dark:bg-purple-950/40 dark:text-purple-300 text-xs gap-1"
                  >
                    <Building2 className="size-3" />
                    {job.department_name}
                  </Badge>
                ) : job.category_names.length > 0 ? (
                  job.category_names.map((name, index) => (
                    <Badge
                      key={`${job.id}-${name}-${index}`}
                      variant="secondary"
                      className="text-xs px-2 py-0.5 bg-background border"
                    >
                      {name}
                    </Badge>
                  ))
                ) : (
                  <span className="text-xs text-muted-foreground">No category tags assigned</span>
                )}
              </div>
            </div>


                       {/* Claimed Staff & Work Remarks */}
            <div className="space-y-2">
              <div className="flex items-center justify-between text-xs">
                <span className="font-medium text-muted-foreground flex items-center gap-1.5">
                  <Users className="size-3.5" />
                  Claimed Staff &amp; Remarks ({job.applicants.length})
                </span>
                {job.applicants.length > 0 && (
                  <Button
                    type="button"
                    variant="link"
                    size="sm"
                    className="h-auto p-0 text-xs text-primary"
                    onClick={() => onSelect(job)}
                  >
                    Review applicants &amp; approve rewards &rarr;
                  </Button>
                )}
              </div>

              {job.applicants.length === 0 ? (
                <p className="text-xs text-muted-foreground italic bg-muted/30 p-2.5 rounded-md border border-dashed">
                  No staff members have claimed this job yet.
                </p>
              ) : (
                <div className="space-y-2">
                  {job.applicants.map((app) => {
                    const statusConfig =
                      STAFF_WORK_STATUS_CONFIG[app.work_status] ?? {
                        label: app.work_status,
                        variant: "secondary",
                      };
                    const isCompleted = app.work_status === "completed";
                    const isApproved = Boolean(app.reward_approved_at);

                    return (
                      <div
                        key={app.staff_id}
                        className="rounded-md border border-border/70 bg-card/60 p-2.5 text-xs space-y-2"
                      >
                        {/* Staff Header: Name, Mobile, Status Badge, Claimed Date */}
                        <div className="flex flex-wrap items-center justify-between gap-1.5">
                          <div className="flex items-center gap-2 flex-wrap">
                            <span className="font-semibold text-foreground">{app.full_name}</span>
                            {app.mobile_number && (
                              <a
                                href={`tel:${app.mobile_number}`}
                                className="text-[11px] text-muted-foreground hover:text-primary font-mono underline inline-flex items-center gap-1"
                                onClick={(e) => e.stopPropagation()}
                              >
                                <Phone className="size-2.5" />
                                {app.mobile_number}
                              </a>
                            )}
                          </div>
                          <div className="flex items-center gap-1.5">
                            <Badge variant={statusConfig.variant} className="text-[10px] py-0 px-1.5">
                              {statusConfig.label}
                            </Badge>
                            <span className="text-[11px] text-muted-foreground">
                              Claimed: {new Date(app.applied_at).toLocaleDateString()}
                            </span>
                          </div>
                        </div>

                                            {/* Staff Submitted Remarks Box */}
                        {app.remarks ? (
                          <div
                            onClick={() => setRemarksOpen(true)}
                            className="rounded bg-muted/60 hover:bg-muted p-2 text-foreground text-xs space-y-1 border border-border/40 cursor-pointer transition-colors"
                            title="Click to open full remarks popup"
                          >
                            <div className="flex items-center justify-between font-medium text-muted-foreground text-[11px]">
                              <div className="flex items-center gap-1.5">
                                <MessageSquare className="size-3 text-primary shrink-0" />
                                <span>Staff Remarks:</span>
                              </div>
                              <span className="text-[10px] text-primary hover:underline">Click to expand &rarr;</span>
                            </div>
                            <p className="whitespace-pre-line text-foreground/90 pl-4">{app.remarks}</p>
                            {app.status_updated_at && (
                              <p className="text-[10px] text-muted-foreground pl-4">
                                Updated: {new Date(app.status_updated_at).toLocaleString()}
                              </p>
                            )}
                          </div>
                        ) : (
                          <div className="text-[11px] text-muted-foreground italic flex items-center gap-1.5 pl-0.5">
                            <MessageSquare className="size-3 opacity-40 shrink-0" />
                            <span>No remarks submitted yet by this staff member.</span>
                          </div>
                        )}


                        {/* Reward Status for Completed Jobs */}
                        {isCompleted && (
                          <div className="text-[11px] pt-1.5 border-t border-border/40 flex items-center gap-1.5">
                            {isApproved ? (
                              <span className="text-emerald-600 dark:text-emerald-400 font-medium inline-flex items-center gap-1">
                                <CheckCircle2 className="size-3 shrink-0" />
                                Reward approved ({app.approved_cash_amount !== null ? `₹${app.approved_cash_amount}` : ""}
                                {app.approved_cash_amount !== null && app.approved_points_amount ? " + " : ""}
                                {app.approved_points_amount ? `${app.approved_points_amount} Pts` : ""})
                              </span>
                            ) : (
                              <span className="text-amber-600 dark:text-amber-400 font-medium inline-flex items-center gap-1">
                                <Clock3 className="size-3 shrink-0" />
                                Awaiting reward review
                              </span>
                            )}
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              )}
            </div>

                  {/* Expanded Footer Toolbar */}
            <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-border/40">
              <div className="text-xs text-muted-foreground">
                Job ID: <span className="font-mono">{job.id.slice(0, 8)}…</span>
              </div>

              <div className="flex flex-wrap items-center gap-1.5">
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  className="h-8 text-xs gap-1.5"
                  onClick={() => onSelect(job)}
                >
                  <Eye className="size-3.5" />
                  Full Details &amp; Review
                </Button>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  className="h-8 text-xs gap-1.5"
                  onClick={() => onEdit(job)}
                >
                  <Pencil className="size-3.5" />
                  Edit
                </Button>
                <JobCompletionAction job={job} busy={busy} onComplete={onComplete} />
                <JobStatusSelector job={job} busy={busy} onChange={onChange} />
              </div>
            </div>
          </div>
        </CollapsibleContent>
      </Collapsible>

      {/* Staff Remarks Click & Open Popup Dialog */}
      <Dialog open={remarksOpen} onOpenChange={setRemarksOpen}>
        <DialogContent className="max-w-lg max-h-[85vh] overflow-y-auto">
          <DialogHeader>
            <div className="flex items-center gap-2">
              <StatusBadge status={job.status} />
              <span className="text-xs text-muted-foreground font-mono">ID: {job.id.slice(0, 8)}</span>
            </div>
            <DialogTitle className="text-lg font-bold flex items-center gap-2">
              <MessageSquare className="size-4 text-primary" />
              Staff Work Remarks
            </DialogTitle>
            <DialogDescription>
              Submitted updates for &quot;{job.title}&quot;
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-3 py-2">
            {job.applicants.filter((a) => Boolean(a.remarks)).length === 0 ? (
              <p className="text-xs text-muted-foreground italic py-4 text-center">
                No remarks have been submitted yet for this job.
              </p>
            ) : (
              job.applicants
                .filter((a) => Boolean(a.remarks))
                .map((app) => {
                  const statusConfig =
                    STAFF_WORK_STATUS_CONFIG[app.work_status] ?? {
                      label: app.work_status,
                      variant: "secondary",
                    };
                  return (
                    <div
                      key={app.staff_id}
                      className="rounded-lg border border-border/70 bg-muted/30 p-3 space-y-2 text-xs"
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border/40 pb-2">
                        <div>
                          <p className="font-semibold text-foreground text-sm">{app.full_name}</p>
                          {app.mobile_number && (
                            <a
                              href={`tel:${app.mobile_number}`}
                              className="text-muted-foreground hover:text-primary font-mono text-[11px] inline-flex items-center gap-1"
                            >
                              <Phone className="size-2.5" />
                              {app.mobile_number}
                            </a>
                          )}
                        </div>
                        <div className="flex items-center gap-1.5">
                          <Badge variant={statusConfig.variant} className="text-[10px] py-0 px-1.5">
                            {statusConfig.label}
                          </Badge>
                        </div>
                      </div>

                      <div className="space-y-1">
                        <p className="whitespace-pre-line text-foreground/90 font-sans leading-relaxed">
                          {app.remarks}
                        </p>
                        {app.status_updated_at && (
                          <p className="text-[10px] text-muted-foreground pt-1">
                            Updated: {new Date(app.status_updated_at).toLocaleString()}
                          </p>
                        )}
                      </div>
                    </div>
                  );
                })
            )}
          </div>

          <div className="flex items-center justify-between pt-2 border-t border-border/40">
            <Button
              type="button"
              variant="link"
              size="sm"
              className="h-auto p-0 text-xs text-primary"
              onClick={() => {
                setRemarksOpen(false);
                onSelect(job);
              }}
            >
              Open Full Review &rarr;
            </Button>
                                <Button
              type="button"
              variant="outline"
              size="sm"
              className="h-8 text-xs"
              onClick={() => setRemarksOpen(false)}
            >
              Close
            </Button>
          </div>
        </DialogContent>
      </Dialog>
    </Card>
  );
}

function JobDetailDialog({
  job,
  onClose,
  busy,
  onStatusChange,
  onComplete,
  onApproveReward,
  onEdit,
}: {
  job: AdminJob | null;
  onClose: () => void;
  busy: boolean;
  onStatusChange: (jobId: string, status: JobStatus) => void;
  onComplete: (jobId: string) => void;
  onApproveReward: (applicationId: string, cashAmount?: number | null) => Promise<void>;
  onEdit: (job: AdminJob) => void;
}) {
  const claimDurationMs = job ? getFirstClaimDurationMs(job) : null;
  const [evalAmounts, setEvalAmounts] = useState<Record<string, string>>({});
  const [approvingId, setApprovingId] = useState<string>("");

  async function handleApprove(applicationId: string) {
    if (!job) return;
    setApprovingId(applicationId);
    try {
      const cashVal = job.cash_reward_variable
        ? Number(evalAmounts[applicationId])
        : null;
      await onApproveReward(applicationId, cashVal);
    } finally {
      setApprovingId("");
    }
  }

  return (
    <Dialog
      open={Boolean(job)}
      onOpenChange={(open) => {
        if (!open) onClose();
      }}
    >
      {job && (
        <DialogContent className="max-h-[90vh] max-w-2xl overflow-y-auto">
          <DialogHeader>
            <div className="flex items-center gap-2">
              <StatusBadge status={job.status} />
              <span className="text-xs text-muted-foreground">ID: {job.id.slice(0, 8)}</span>
            </div>
            <DialogTitle className="text-xl font-bold">{job.title}</DialogTitle>
            <DialogDescription>{job.short_description}</DialogDescription>
          </DialogHeader>

          <div className="space-y-5 py-2 text-sm">
            <div className="grid gap-3 rounded-md border bg-muted/30 p-3 sm:grid-cols-2">
              <div className="flex items-center gap-2">
                <MapPin className="size-4 text-muted-foreground" />
                <span>{job.location}</span>
              </div>
              <div className="flex items-center gap-2">
                <Calendar className="size-4 text-muted-foreground" />
                <span>
                  {job.start_date} to {job.end_date}
                </span>
              </div>
              <div className="flex items-center gap-2">
                <Users className="size-4 text-muted-foreground" />
                <span>
                  Slots: <strong>{job.current_applied_count}</strong> of <strong>{job.available_slots}</strong> filled
                </span>
              </div>
                          <div className="flex flex-wrap items-center gap-1">
                {job.department_name ? (
                  <Badge
                    variant="outline"
                    className="border-purple-500/30 bg-purple-50 text-purple-700 dark:bg-purple-950/40 dark:text-purple-300 text-xs gap-1"
                  >
                    <Building2 className="size-3" />
                    {job.department_name}
                  </Badge>
                ) : (
                  job.category_names.map((cat, idx) => (
                    <Badge key={idx} variant="secondary" className="text-xs">
                      {cat}
                    </Badge>
                  ))
                )}
              </div>

            </div>

            <div className="rounded-md border p-3 bg-muted/20">
              <h4 className="font-semibold text-xs text-muted-foreground mb-1 uppercase tracking-wider">
                Attached Compensation &amp; Rewards
              </h4>
              <RewardBadges job={job} />
            </div>

            <div className="grid gap-3 rounded-md border p-3 text-xs sm:grid-cols-2">
              <div className="flex items-center gap-2">
                <Clock3 className="size-4 shrink-0 text-muted-foreground" aria-hidden="true" />
                <span>
                  First claim: {claimDurationMs === null ? "No claim recorded" : formatDuration(claimDurationMs)}
                </span>
              </div>
              <div className="flex items-center gap-2">
                <Calendar className="size-4 shrink-0 text-muted-foreground" aria-hidden="true" />
                <ScheduleBadge job={job} />
              </div>
              <p>Posted: {formatTimestampUtc(job.created_at)}</p>
              {job.completed_at && <p>Completed: {formatTimestampUtc(job.completed_at)}</p>}
            </div>

            {job.details && (
              <div className="space-y-2 rounded-md border p-4 bg-muted/20">
                <h4 className="font-semibold text-foreground">Protected Details (Staff Reveal)</h4>
                <p className="whitespace-pre-line text-xs text-muted-foreground">
                  {job.details.job_explanation}
                </p>
                <div className="mt-3 space-y-2 border-t pt-2 text-xs">
                  {job.details.contacts.map((contact, index) => (
                    <div key={`${contact.phone}-${index}`} className="flex flex-wrap items-center gap-x-4 gap-y-1">
                      <span className="flex items-center gap-1.5">
                        <User className="size-3.5 text-muted-foreground" />
                        <span className="font-medium">{contact.name}</span>
                      </span>
                      <span className="flex items-center gap-1.5">
                        <Phone className="size-3.5 text-muted-foreground" />
                        <a href={`tel:${contact.phone}`} className="font-medium text-primary hover:underline">
                          {contact.phone}
                        </a>
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            )}

            <div>
              <h4 className="mb-2 font-semibold text-foreground">
                Claimed Staff Applicants ({job.applicants.length})
              </h4>
              {job.applicants.length === 0 ? (
                <p className="text-xs text-muted-foreground">No staff members have claimed a slot yet.</p>
              ) : (
                <div className="space-y-3">
                  {job.applicants.map((app) => {
                    const statusConfig =
                      STAFF_WORK_STATUS_CONFIG[app.work_status] ?? { label: app.work_status, variant: "secondary" };
                    const isCompleted = app.work_status === "completed";
                    const isApproved = Boolean(app.reward_approved_at);

                    return (
                      <div key={app.staff_id} className="rounded-lg border p-3 text-xs space-y-2.5 bg-card">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <div>
                            <p className="font-semibold text-foreground text-sm">{app.full_name}</p>
                            {app.mobile_number && (
                              <p className="text-muted-foreground font-mono">{app.mobile_number}</p>
                            )}
                          </div>
                          <div className="flex items-center gap-2">
                            <Badge variant={statusConfig.variant}>{statusConfig.label}</Badge>
                            <span className="text-muted-foreground">
                              Claimed: {new Date(app.applied_at).toLocaleDateString()}
                            </span>
                          </div>
                        </div>

                        {app.remarks && (
                          <div className="rounded bg-muted/60 p-2 text-foreground">
                            <span className="font-medium text-muted-foreground">Staff Remarks: </span>
                            {app.remarks}
                            {app.status_updated_at && (
                              <p className="mt-1 text-[10px] text-muted-foreground">
                                Updated: {new Date(app.status_updated_at).toLocaleString()}
                              </p>
                            )}
                          </div>
                        )}

                        {isCompleted && (
                          <div className="pt-2 border-t border-border/50">
                            {isApproved ? (
                              <div className="flex items-center gap-1.5 rounded-md bg-emerald-500/10 border border-emerald-500/30 p-2 text-xs text-emerald-700">
                                <CheckCircle2 className="size-4 shrink-0" />
                                <span>
                                  Reward approved &amp; credited to wallet:{" "}
                                  <strong>
                                    {app.approved_cash_amount !== null ? `₹${app.approved_cash_amount}` : ""}
                                    {app.approved_cash_amount !== null && app.approved_points_amount ? " + " : ""}
                                    {app.approved_points_amount ? `${app.approved_points_amount} Pts` : ""}
                                  </strong>
                                </span>
                              </div>
                            ) : (
                              <div className="rounded-md border border-amber-500/30 bg-amber-500/5 p-3 space-y-2">
                                <div className="flex items-center justify-between">
                                  <span className="font-semibold text-xs text-foreground">
                                    Verify &amp; Credit Reward
                                  </span>
                                  <span className="text-[11px] text-muted-foreground">Work Completed</span>
                                </div>

                                {job.cash_reward_variable && (
                                  <div className="space-y-1">
                                    <label className="text-[11px] font-medium text-foreground">
                                      Evaluated Cash Payout (₹)
                                    </label>
                                    <Input
                                      type="number"
                                      min="1"
                                      step="0.01"
                                      placeholder="e.g. 750.00"
                                      value={evalAmounts[app.application_id] ?? ""}
                                      onChange={(e) =>
                                        setEvalAmounts((prev) => ({
                                          ...prev,
                                          [app.application_id]: e.target.value,
                                        }))
                                      }
                                      className="h-8 text-xs bg-background"
                                    />
                                    <p className="text-[10px] text-muted-foreground">
                                      Enter the performance-evaluated payment amount to credit to the staff cash wallet.
                                    </p>
                                  </div>
                                )}

                                <Button
                                  size="sm"
                                  className="w-full bg-emerald-600 hover:bg-emerald-700 text-white h-8 text-xs gap-1.5"
                                  disabled={
                                    busy ||
                                    approvingId === app.application_id ||
                                    (job.cash_reward_variable && !evalAmounts[app.application_id])
                                  }
                                  onClick={() => void handleApprove(app.application_id)}
                                >
                                  <CheckCircle2 className="size-3.5" />
                                  {approvingId === app.application_id
                                    ? "Crediting Wallet…"
                                    : "Verify & Credit Wallet"}
                                </Button>
                              </div>
                            )}
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2 border-t pt-3">
            <Button
              type="button"
              variant="outline"
              onClick={() => {
                onClose();
                onEdit(job);
              }}
            >
              <Pencil className="mr-1.5 size-3.5" />
              Edit Job
            </Button>
            <div className="flex items-center gap-2">
              <Button variant="outline" onClick={onClose}>
                Close
              </Button>
              <JobStatusSelector
                job={job}
                busy={busy}
                onChange={(jobId, nextStatus) => {
                  onStatusChange(jobId, nextStatus);
                  onClose();
                }}
              />
              <JobCompletionAction
                job={job}
                busy={busy}
                onComplete={(jobId) => {
                  onComplete(jobId);
                  onClose();
                }}
              />
            </div>
          </div>
        </DialogContent>
      )}
    </Dialog>
  );
}

function JobEditDialog({
  job,
  onClose,
  activeCategories,
  activePanchayaths,
  locations,
  departments,
  onSuccess,
}: {
  job: AdminJob | null;
  onClose: () => void;
  activeCategories: Array<{ id: string; name: string }>;
  activePanchayaths: Array<{ id: string; name: string; district: string; ward_count: number | null }>;
  locations: { panchayaths: Array<{ id: string; name: string; ward_count: number | null }> };
  departments: Array<{ id: string; name: string }>;
  onSuccess: () => Promise<void>;
}) {
  const saveJobEdit = useServerFn(updateJob);

  const [selectedPanchayath, setSelectedPanchayath] = useState<string>("all");
  const [selectedWard, setSelectedWard] = useState<string>("all");
  const [panchayathWards, setPanchayathWards] = useState<Array<{ id: string; ward_number: number }>>([]);
  const [loadingWards, setLoadingWards] = useState(false);
  const [selectedCategories, setSelectedCategories] = useState<string[]>([]);

  // Department target state
  const [jobTargetType, setJobTargetType] = useState<"category" | "department">("category");
  const [selectedDepartmentId, setSelectedDepartmentId] = useState<string>("");

  const [enableCash, setEnableCash] = useState(false);
  const [cashVariable, setCashVariable] = useState(false);
  const [cashAmount, setCashAmount] = useState("");
  const [enablePoints, setEnablePoints] = useState(false);
  const [pointsAmount, setPointsAmount] = useState("");

  const [busy, setBusy] = useState(false);
  const [errorMessage, setErrorMessage] = useState("");

  useEffect(() => {
    if (!job) return;

    if (job.department_id) {
      setJobTargetType("department");
      setSelectedDepartmentId(job.department_id);
      setSelectedCategories([]);
    } else {
      setJobTargetType("category");
      setSelectedDepartmentId("");
      setSelectedCategories(job.category_ids ?? []);
    }

    setSelectedPanchayath(job.panchayath_id ?? "all");
    setSelectedWard(job.ward_id ?? "all");

    const hasCash = job.cash_reward_amount !== null || Boolean(job.cash_reward_variable);
    setEnableCash(hasCash);
    setCashVariable(Boolean(job.cash_reward_variable));
    setCashAmount(job.cash_reward_amount !== null ? String(job.cash_reward_amount) : "");

    const points = job.points_reward ?? 0;
    setEnablePoints(points > 0);
    setPointsAmount(points > 0 ? String(points) : "");
    setErrorMessage("");
  }, [job]);

  useEffect(() => {
    if (!selectedPanchayath || selectedPanchayath === "all") {
      setPanchayathWards([]);
      setSelectedWard("all");
      return;
    }

    let isMounted = true;
    setLoadingWards(true);

    async function loadOrGenerateWards() {
      const { data, error } = await supabase
        .from("wards")
        .select("id, ward_number")
        .eq("panchayath_id", selectedPanchayath)
        .order("ward_number");

      if (!isMounted) return;
      setLoadingWards(false);

      if (!error && data && data.length > 0) {
        setPanchayathWards(data);
      } else {
        setPanchayathWards([]);
      }
    }

    void loadOrGenerateWards();

    return () => {
      isMounted = false;
    };
  }, [selectedPanchayath, locations.panchayaths]);

  async function handleEditSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!job) return;

    setErrorMessage("");
    const form = event.currentTarget;
    const formData = new FormData(form);

    const panchayathVal = selectedPanchayath === "all" ? null : selectedPanchayath;
    const wardVal = selectedWard === "all" || selectedPanchayath === "all" ? null : selectedWard;

    const availableSlots = Number(formData.get("available_slots") ?? 1);
    if (availableSlots < job.current_applied_count) {
      setErrorMessage(
        `Available slots cannot be less than the current claimed count (${job.current_applied_count}).`,
      );
      return;
    }

    const result = jobUpdateSchema.safeParse({
      job_id: job.id,
      title: String(formData.get("title") ?? ""),
      short_description: String(formData.get("short_description") ?? ""),
      job_explanation: String(formData.get("job_explanation") ?? ""),
      contacts: collectContacts(formData),
      category_ids: jobTargetType === "category" ? selectedCategories : [],
      department_id: jobTargetType === "department" ? selectedDepartmentId : null,
      start_date: String(formData.get("start_date") ?? ""),
      end_date: String(formData.get("end_date") ?? ""),
      panchayath_id: panchayathVal,
      ward_id: wardVal,
      available_slots: availableSlots,
      cash_reward_amount: enableCash && !cashVariable ? Number(cashAmount) : null,
      cash_reward_variable: enableCash && cashVariable,
      points_reward: enablePoints ? Number(pointsAmount) : 0,
    });

    if (!result.success) {
      setErrorMessage(result.error.issues[0]?.message ?? "Invalid form fields.");
      return;
    }

    setBusy(true);
    try {
      await saveJobEdit({ data: result.data });
      await onSuccess();
      onClose();
    } catch (err) {
      setErrorMessage(err instanceof Error ? err.message : "Failed to save job edits.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <Dialog
      open={Boolean(job)}
      onOpenChange={(open) => {
        if (!open) onClose();
      }}
    >
      {job && (
        <DialogContent className="max-h-[90vh] max-w-3xl overflow-y-auto">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <Pencil className="size-5 text-primary" />
              Edit Job Details
            </DialogTitle>
            <DialogDescription>
              Update operational parameters, timing, reward incentives, and slots for #{job.id.slice(0, 8)}.
            </DialogDescription>
          </DialogHeader>

          {errorMessage && <InlineError message={errorMessage} />}

          <form onSubmit={handleEditSubmit} className="space-y-6 pt-2">
            <div className="grid gap-6 md:grid-cols-2">
              <FormField id="edit-job-title" label="Job title">
                <Input id="edit-job-title" name="title" defaultValue={job.title} required />
              </FormField>

              <div className="grid grid-cols-2 gap-4">
                <FormField id="edit-job-start-date" label="Start date">
                  <Input id="edit-job-start-date" name="start_date" type="date" defaultValue={job.start_date} required />
                </FormField>
                <FormField id="edit-job-end-date" label="End date">
                  <Input id="edit-job-end-date" name="end_date" type="date" defaultValue={job.end_date} required />
                </FormField>
              </div>
            </div>

            {/* Dynamic Contacts */}
            <ContactFields idPrefix="edit-job" initialContacts={job.details?.contacts ?? []} />

            <FormField id="edit-job-short-desc" label="Short description (visible in job feed)">
              <Input
                id="edit-job-short-desc"
                name="short_description"
                defaultValue={job.short_description}
                placeholder="Brief summary of duties and objectives"
                required
              />
            </FormField>

            <FormField id="edit-job-explanation" label="Full job explanation (revealed after staff claim)">
              <Textarea
                id="edit-job-explanation"
                name="job_explanation"
                rows={4}
                defaultValue={job.details?.job_explanation ?? ""}
                placeholder="Detailed instructions, reporting location, deliverables, and expectations"
                required
              />
            </FormField>

            {/* Target Assignment Selector: Category vs Department */}
            <div className="space-y-3 rounded-lg border p-4 bg-muted/20">
              <label className="text-sm font-medium block">Job Target Assignment</label>
              <div className="flex gap-4">
                <label className="flex items-center gap-2 cursor-pointer text-sm font-medium">
                  <input
                    type="radio"
                    name="edit_job_target_type"
                    value="category"
                    checked={jobTargetType === "category"}
                    onChange={() => {
                      setJobTargetType("category");
                      setSelectedDepartmentId("");
                    }}
                    className="accent-primary"
                  />
                  Standard Job (by Category)
                </label>
                <label className="flex items-center gap-2 cursor-pointer text-sm font-medium">
                  <input
                    type="radio"
                    name="edit_job_target_type"
                    value="department"
                    checked={jobTargetType === "department"}
                    onChange={() => {
                      setJobTargetType("department");
                      setSelectedCategories([]);
                    }}
                    className="accent-primary"
                  />
                  Department Job
                </label>
              </div>

              {jobTargetType === "category" ? (
                <div className="space-y-2 pt-1">
                  <label className="text-xs text-muted-foreground">Select one or more job categories:</label>
                  <div className="grid gap-2 sm:grid-cols-2 md:grid-cols-3">
                    {activeCategories.map((category) => {
                      const checked = selectedCategories.includes(category.id);
                      return (
                        <label
                          key={category.id}
                          className="flex cursor-pointer items-center gap-2 rounded-md border p-2.5 transition-colors hover:bg-muted/50 text-sm"
                        >
                          <Checkbox
                            checked={checked}
                            onCheckedChange={(isSelected) => {
                              setSelectedCategories((prev) =>
                                isSelected ? [...prev, category.id] : prev.filter((id) => id !== category.id),
                              );
                            }}
                          />
                          <span>{category.name}</span>
                        </label>
                      );
                    })}
                  </div>
                </div>
              ) : (
                <div className="space-y-2 pt-1">
                  <label className="text-xs text-muted-foreground">Select the target department:</label>
                  <Select value={selectedDepartmentId} onValueChange={setSelectedDepartmentId}>
                    <SelectTrigger className="w-full">
                      <SelectValue placeholder="Choose a department" />
                    </SelectTrigger>
                    <SelectContent>
                      {departments.map((dept) => (
                        <SelectItem key={dept.id} value={dept.id}>
                          {dept.name}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
              )}
            </div>

            {/* Compensation & Rewards Configuration */}
            <div className="rounded-lg border p-4 bg-muted/20 space-y-4">
              <h4 className="font-semibold text-sm">Compensation &amp; Incentives</h4>
              <div className="grid gap-4 sm:grid-cols-2">
                <div className="space-y-3 rounded-md border p-3 bg-background">
                  <div className="flex items-center gap-2">
                    <Checkbox
                      id="edit-enable-cash"
                      checked={enableCash}
                      onCheckedChange={(val) => {
                        setEnableCash(Boolean(val));
                        if (!val) {
                          setCashVariable(false);
                          setCashAmount("");
                        }
                      }}
                    />
                    <label htmlFor="edit-enable-cash" className="text-sm font-medium cursor-pointer">
                      Enable Cash Reward (₹)
                    </label>
                  </div>
                  {enableCash && (
                    <div className="space-y-2 pl-6 pt-1">
                      <div className="flex items-center gap-2">
                        <Checkbox
                          id="edit-cash-var"
                          checked={cashVariable}
                          onCheckedChange={(val) => {
                            setCashVariable(Boolean(val));
                            if (val) setCashAmount("");
                          }}
                        />
                        <label htmlFor="edit-cash-var" className="text-xs text-muted-foreground cursor-pointer">
                          Performance-evaluated (Admin sets amount on completion)
                        </label>
                      </div>
                      {!cashVariable && (
                        <Input
                          type="number"
                          placeholder="Fixed amount (e.g. 500)"
                          value={cashAmount}
                          onChange={(e) => setCashAmount(e.target.value)}
                          min={1}
                          required={enableCash && !cashVariable}
                        />
                      )}
                    </div>
                  )}
                </div>

                <div className="space-y-3 rounded-md border p-3 bg-background">
                  <div className="flex items-center gap-2">
                    <Checkbox
                      id="edit-enable-pts"
                      checked={enablePoints}
                      onCheckedChange={(val) => {
                        setEnablePoints(Boolean(val));
                        if (!val) setPointsAmount("");
                      }}
                    />
                    <label htmlFor="edit-enable-pts" className="text-sm font-medium cursor-pointer">
                      Enable Performance Points
                    </label>
                  </div>
                  {enablePoints && (
                    <div className="pl-6 pt-1">
                      <Input
                        type="number"
                        placeholder="Points awarded (e.g. 100)"
                        value={pointsAmount}
                        onChange={(e) => setPointsAmount(e.target.value)}
                        min={1}
                        required={enablePoints}
                      />
                    </div>
                  )}
                </div>
              </div>
            </div>

            {/* Geographical Coverage & Slots */}
            <div className="grid gap-6 md:grid-cols-3">
              <FormField id="edit-job-panchayath" label="Panchayath coverage">
                <Select value={selectedPanchayath} onValueChange={setSelectedPanchayath}>
                  <SelectTrigger id="edit-job-panchayath">
                    <SelectValue placeholder="Choose coverage" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="all">🌐 All Panchayaths (Global)</SelectItem>
                    {activePanchayaths.map((p) => (
                      <SelectItem key={p.id} value={p.id}>
                        {p.name} ({p.district})
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </FormField>

              <FormField id="edit-job-ward" label="Ward coverage">
                <Select
                  value={selectedWard}
                  onValueChange={setSelectedWard}
                  disabled={selectedPanchayath === "all" || loadingWards}
                >
                  <SelectTrigger id="edit-job-ward">
                    <SelectValue
                      placeholder={
                        selectedPanchayath === "all"
                          ? "All Wards (Global)"
                          : loadingWards
                            ? "Loading…"
                            : "Choose a ward"
                      }
                    />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="all">📍 All Wards (Entire Selected Panchayath)</SelectItem>
                    {panchayathWards.map((w) => (
                      <SelectItem key={w.id} value={w.id}>
                        Ward {w.ward_number}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </FormField>

              <FormField id="edit-job-slots" label="Available slots">
                <Input
                  id="edit-job-slots"
                  name="available_slots"
                  type="number"
                  min={Math.max(1, job.current_applied_count)}
                  defaultValue={job.available_slots}
                  required
                />
              </FormField>
            </div>

            <div className="flex justify-end gap-3 pt-4 border-t">
              <Button type="button" variant="outline" onClick={onClose} disabled={busy}>
                Cancel
              </Button>
              <Button
                type="submit"
                disabled={
                  busy || (jobTargetType === "category" ? selectedCategories.length === 0 : !selectedDepartmentId)
                }
              >
                {busy ? "Saving Changes…" : "Save Changes"}
              </Button>
            </div>
          </form>
        </DialogContent>
      )}
    </Dialog>
  );
}

function AdminJobsPage() {
  const [selectedJob, setSelectedJob] = useState<AdminJob | null>(null);
  const [editingJob, setEditingJob] = useState<AdminJob | null>(null);
  const [isCreateOpen, setIsCreateOpen] = useState(false);
  const { tab } = Route.useSearch();
  const navigate = Route.useNavigate();
  const jobsTab = normalizeJobsTab(tab);
  const setJobsTab = (nextTab: JobsTab) => {
    void navigate({
      to: ".",
      search: (previous) => ({ ...previous, tab: nextTab }),
    });
  };

  const { data: jobs } = useSuspenseQuery(adminJobsQueryOptions);
  // Separate active vs completed jobs
  const activeJobs = jobs.filter((job) => job.status !== "completed");
  const completedJobs = jobs.filter((job) => job.status === "completed");

  const displayedJobs =
    jobsTab === "completed"
      ? completedJobs
      : jobsTab === "all"
        ? jobs
        : activeJobs;
  const { data: categories } = useSuspenseQuery(categoriesQueryOptions);
  const { data: locations } = useSuspenseQuery(locationsQueryOptions);

  // Departments query and mutation
  const { data: departments = [], refetch: refetchDepartments } = useQuery({
    queryKey: ["admin-departments"],
    queryFn: () => listDepartments(),
  });
  const addDepartmentFn = useServerFn(createDepartment);

  const queryClient = useQueryClient();
  const saveJob = useServerFn(createJob);
  const changeJobStatus = useServerFn(updateJobStatus);
  const approveReward = useServerFn(approveStaffReward);

  const activeCategories = categories.filter((category) => category.is_active);
  const activePanchayaths = locations.panchayaths.filter((panchayath) => panchayath.is_active);
  const performance = getJobPerformanceSummary(jobs);

  const [selectedPanchayath, setSelectedPanchayath] = useState<string>("all");
  const [selectedWard, setSelectedWard] = useState<string>("all");
  const [panchayathWards, setPanchayathWards] = useState<Array<{ id: string; ward_number: number }>>([]);
  const [loadingWards, setLoadingWards] = useState(false);
  const [selectedCategories, setSelectedCategories] = useState<string[]>([]);

  // Department state for creation
  const [jobTargetType, setJobTargetType] = useState<"category" | "department">("category");
  const [selectedDepartmentId, setSelectedDepartmentId] = useState<string>("");
  const [newDepartmentName, setNewDepartmentName] = useState("");
  const [isAddingDept, setIsAddingDept] = useState(false);

  // Reward state
  const [enableCash, setEnableCash] = useState(false);
  const [cashVariable, setCashVariable] = useState(false);
  const [cashAmount, setCashAmount] = useState("");
  const [enablePoints, setEnablePoints] = useState(false);
  const [pointsAmount, setPointsAmount] = useState("");

  const [busy, setBusy] = useState(false);
  const [errorMessage, setErrorMessage] = useState("");
  const [notice, setNotice] = useState("");

  useEffect(() => {
    if (!selectedPanchayath || selectedPanchayath === "all") {
      setPanchayathWards([]);
      setSelectedWard("all");
      return;
    }

    let isMounted = true;
    setLoadingWards(true);

    async function loadOrGenerateWards() {
      const { data, error } = await supabase
        .from("wards")
        .select("id, ward_number")
        .eq("panchayath_id", selectedPanchayath)
        .order("ward_number");

      if (!isMounted) return;
      setLoadingWards(false);
      if (!error && data && data.length > 0) {
        setPanchayathWards(data);
        setSelectedWard("all");
      } else {
        setPanchayathWards([]);
        setSelectedWard("all");
      }
    }

    void loadOrGenerateWards();

    return () => {
      isMounted = false;
    };
  }, [selectedPanchayath, locations.panchayaths]);

  async function handleCreateDepartment() {
    if (!newDepartmentName.trim()) return;
    try {
      const created = await addDepartmentFn({ data: { name: newDepartmentName.trim() } });
      await refetchDepartments();
      setSelectedDepartmentId(created.id);
      setNewDepartmentName("");
      setIsAddingDept(false);
    } catch (err) {
      setErrorMessage(err instanceof Error ? err.message : "Failed to create department");
    }
  }

  async function submitJob(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setErrorMessage("");
    setNotice("");
    const form = event.currentTarget;
    const formData = new FormData(form);

    const panchayathVal = selectedPanchayath === "all" ? null : selectedPanchayath;
    const wardVal = selectedWard === "all" || selectedPanchayath === "all" ? null : selectedWard;

    const result = jobCreateSchema.safeParse({
      title: String(formData.get("title") ?? ""),
      short_description: String(formData.get("short_description") ?? ""),
      job_explanation: String(formData.get("job_explanation") ?? ""),
      contacts: collectContacts(formData),
      category_ids: jobTargetType === "category" ? selectedCategories : [],
      department_id: jobTargetType === "department" ? selectedDepartmentId : null,
      start_date: String(formData.get("start_date") ?? ""),
      end_date: String(formData.get("end_date") ?? ""),
      panchayath_id: panchayathVal,
      ward_id: wardVal,
      available_slots: String(formData.get("available_slots") ?? ""),
      cash_reward_amount: enableCash && !cashVariable ? Number(cashAmount) : null,
      cash_reward_variable: enableCash && cashVariable,
      points_reward: enablePoints ? Number(pointsAmount) : 0,
    });

    if (!result.success) {
      setErrorMessage(result.error.issues[0]?.message ?? "Check the job details and try again.");
      return;
    }

    setBusy(true);
    try {
      await saveJob({ data: result.data });
      form.reset();
      setSelectedCategories([]);
      setSelectedDepartmentId("");
      setJobTargetType("category");
      setSelectedPanchayath("all");
      setSelectedWard("all");
      setEnableCash(false);
      setCashVariable(false);
      setCashAmount("");
      setEnablePoints(false);
      setPointsAmount("");
      await queryClient.invalidateQueries({ queryKey: adminJobsQueryOptions.queryKey });
      setNotice("Job created successfully.");
      setIsCreateOpen(false);
    } catch (error) {
      setErrorMessage(error instanceof Error ? error.message : "Failed to create job");
    } finally {
      setBusy(false);
    }
  }

  async function changeStatus(jobId: string, nextStatus: JobStatus) {
    setErrorMessage("");
    setNotice("");
    setBusy(true);
    try {
      await changeJobStatus({ data: { job_id: jobId, status: nextStatus } });
      await queryClient.invalidateQueries({ queryKey: adminJobsQueryOptions.queryKey });
      setNotice(`Job moved to ${statusLabel(nextStatus)}.`);
    } catch (error) {
      setErrorMessage(error instanceof Error ? error.message : "Failed to update job status");
    } finally {
      setBusy(false);
    }
  }

  async function handleApproveReward(applicationId: string, cashAmountVal: number | null) {
    setErrorMessage("");
    setNotice("");
    setBusy(true);
    try {
      await approveReward({
        data: {
          application_id: applicationId,
          cash_amount: cashAmountVal,
        },
      });
      await queryClient.invalidateQueries({ queryKey: adminJobsQueryOptions.queryKey });
      setNotice("Staff reward successfully approved and credited to wallet.");
    } catch (error) {
      setErrorMessage(error instanceof Error ? error.message : "Failed to approve staff reward");
    } finally {
      setBusy(false);
    }
  }

  return (
    <>
      <AdminPageHeader
        title="Job Management"
        description="Create and assign jobs, verify coverage, and track staff completions"
        action={
          <Button onClick={() => setIsCreateOpen(!isCreateOpen)} variant={isCreateOpen ? "outline" : "default"}>
            {isCreateOpen ? (
              <>
                <X className="mr-2 size-4" /> Cancel
              </>
            ) : (
              <>
                <Plus className="mr-2 size-4" /> Create a staff job
              </>
            )}
          </Button>
        }
      />

      {/* KPI Overview */}
      <section aria-labelledby="kpi-heading" className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <h2 id="kpi-heading" className="sr-only">
          Job performance summary
        </h2>
        <Card className="p-4 border-l-4 border-l-primary shadow-xs">
          <p className="text-xs font-medium text-muted-foreground uppercase tracking-wider">Total Positions</p>
          <p className="mt-2 text-2xl font-bold tracking-tight">{jobs.length}</p>
          <p className="text-xs text-muted-foreground mt-1">Across all status levels</p>
        </Card>
        <Card className="p-4 border-l-4 border-l-emerald-500 shadow-xs">
          <p className="text-xs font-medium text-muted-foreground uppercase tracking-wider">Slots Utilization</p>
          <p className="mt-2 text-2xl font-bold tracking-tight text-emerald-600 dark:text-emerald-400">
            {performance.utilizationRate}%
          </p>
          <p className="text-xs text-muted-foreground mt-1">
            {performance.totalClaimedSlots} of {performance.totalAvailableSlots} slots filled
          </p>
        </Card>
        <Card className="p-4 border-l-4 border-l-blue-500 shadow-xs">
          <p className="text-xs font-medium text-muted-foreground uppercase tracking-wider">Active Assignments</p>
          <p className="mt-2 text-2xl font-bold tracking-tight text-blue-600 dark:text-blue-400">
            {performance.activeAssignments}
          </p>
          <p className="text-xs text-muted-foreground mt-1">Open, claimed, or in progress</p>
        </Card>
        <Card className="p-4 border-l-4 border-l-purple-500 shadow-xs">
          <p className="text-xs font-medium text-muted-foreground uppercase tracking-wider">Completed Work</p>
          <p className="mt-2 text-2xl font-bold tracking-tight text-purple-600 dark:text-purple-400">
            {performance.completedJobs}
          </p>
          <p className="text-xs text-muted-foreground mt-1">{performance.completionRate}% completion rate</p>
        </Card>
      </section>

      {errorMessage && <InlineError message={errorMessage} />}
      {notice && (
        <Card className="p-4 bg-emerald-50 text-emerald-800 dark:bg-emerald-950/40 dark:text-emerald-300 border-emerald-200 dark:border-emerald-800">
          <p className="text-sm font-medium">{notice}</p>
        </Card>
      )}

      {/* Creation Drawer */}
      {isCreateOpen && (
        <section aria-labelledby="create-job-heading">
          <Card className="p-6 border shadow-md animate-in fade-in-50 duration-200">
            <div className="flex items-center justify-between pb-4 mb-4 border-b">
              <div>
                <h2 id="create-job-heading" className="text-lg font-bold">
                  Post a New Staff Job
                </h2>
                <p className="text-xs text-muted-foreground">
                  Jobs appear immediately in staff feeds filtered by their assigned categories or department.
                </p>
              </div>
              <Button size="sm" variant="ghost" onClick={() => setIsCreateOpen(false)}>
                <X className="size-4" />
              </Button>
            </div>

            <form onSubmit={submitJob} className="space-y-6">
              <div className="grid gap-6 md:grid-cols-2">
                <FormField id="job-title" label="Job title">
                  <Input id="job-title" name="title" placeholder="e.g., Community Health Survey Worker" required />
                </FormField>
              </div>

              {/* Multiple Dynamic Contacts Field */}
              <ContactFields idPrefix="create-job" initialContacts={[]} />

              <div className="grid gap-6 md:grid-cols-2">
                <div className="grid grid-cols-2 gap-4">
                  <FormField id="job-start-date" label="Start date">
                    <Input id="job-start-date" name="start_date" type="date" required />
                  </FormField>
                  <FormField id="job-end-date" label="End date">
                    <Input id="job-end-date" name="end_date" type="date" required />
                  </FormField>
                </div>
              </div>

              <FormField id="job-short-desc" label="Short description (visible in job feed)">
                <Input
                  id="job-short-desc"
                  name="short_description"
                  placeholder="Brief summary of duties and objectives"
                  required
                />
              </FormField>

              <FormField id="job-explanation" label="Full job explanation (revealed after staff claim)">
                <Textarea
                  id="job-explanation"
                  name="job_explanation"
                  rows={4}
                  placeholder="Detailed instructions, reporting location, deliverables, and expectations"
                  required
                />
              </FormField>

              {/* Target Selector: Standard Job (by Category) vs Department Job */}
              <div className="space-y-3 rounded-lg border p-4 bg-muted/20">
                <label className="text-sm font-medium block">Job Target Assignment</label>
                <div className="flex gap-4">
                  <label className="flex items-center gap-2 cursor-pointer text-sm font-medium">
                    <input
                      type="radio"
                      name="job_target_type"
                      value="category"
                      checked={jobTargetType === "category"}
                      onChange={() => {
                        setJobTargetType("category");
                        setSelectedDepartmentId("");
                      }}
                      className="accent-primary"
                    />
                    Standard Job (by Category)
                  </label>
                  <label className="flex items-center gap-2 cursor-pointer text-sm font-medium">
                    <input
                      type="radio"
                      name="job_target_type"
                      value="department"
                      checked={jobTargetType === "department"}
                      onChange={() => {
                        setJobTargetType("department");
                        setSelectedCategories([]);
                      }}
                      className="accent-primary"
                    />
                    Department Job
                  </label>
                </div>

                {jobTargetType === "category" ? (
                  <div className="space-y-2 pt-1">
                    <label className="text-xs text-muted-foreground">Select one or more job categories:</label>
                    <div className="grid gap-2 sm:grid-cols-2 md:grid-cols-3">
                      {activeCategories.map((category) => {
                        const checked = selectedCategories.includes(category.id);
                        return (
                          <label
                            key={category.id}
                            className="flex cursor-pointer items-center gap-2 rounded-md border p-3 transition-colors hover:bg-muted/50"
                          >
                            <Checkbox
                              checked={checked}
                              onCheckedChange={(isSelected) => {
                                setSelectedCategories((prev) =>
                                  isSelected ? [...prev, category.id] : prev.filter((id) => id !== category.id),
                                );
                              }}
                            />
                            <span className="text-sm font-medium">{category.name}</span>
                          </label>
                        );
                      })}
                    </div>
                  </div>
                ) : (
                  <div className="space-y-3 pt-1">
                    <div className="flex items-center justify-between">
                      <label className="text-xs text-muted-foreground">Select the target department:</label>
                      <Button
                        type="button"
                        variant="ghost"
                        size="sm"
                        className="text-xs h-7 text-primary"
                        onClick={() => setIsAddingDept(!isAddingDept)}
                      >
                        {isAddingDept ? "Cancel" : "+ Add New Department"}
                      </Button>
                    </div>

                    {isAddingDept && (
                      <div className="flex gap-2 p-3 border rounded-md bg-background">
                        <Input
                          placeholder="Department name (e.g., Accounts, Field Inspection)"
                          value={newDepartmentName}
                          onChange={(e) => setNewDepartmentName(e.target.value)}
                          className="h-8 text-sm"
                        />
                        <Button
                          type="button"
                          size="sm"
                          className="h-8 shrink-0"
                          onClick={() => void handleCreateDepartment()}
                          disabled={!newDepartmentName.trim()}
                        >
                          Save
                        </Button>
                      </div>
                    )}

                    <Select value={selectedDepartmentId} onValueChange={setSelectedDepartmentId}>
                      <SelectTrigger className="w-full">
                        <SelectValue placeholder="Choose a department" />
                      </SelectTrigger>
                      <SelectContent>
                        {departments.map((dept) => (
                          <SelectItem key={dept.id} value={dept.id}>
                            {dept.name}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>
                )}
              </div>

              {/* Compensation & Rewards Configuration */}
              <div className="rounded-lg border p-4 bg-muted/20 space-y-4">
                <h3 className="font-semibold text-sm">Compensation &amp; Incentives (Optional)</h3>
                <p className="text-xs text-muted-foreground">
                  Incentives are credited automatically to staff wallets upon completion approval.
                </p>

                <div className="grid gap-4 sm:grid-cols-2">
                  <div className="space-y-3 rounded-md border p-3 bg-background">
                    <div className="flex items-center gap-2">
                      <Checkbox
                        id="enable-cash"
                        checked={enableCash}
                        onCheckedChange={(val) => {
                          setEnableCash(Boolean(val));
                          if (!val) {
                            setCashVariable(false);
                            setCashAmount("");
                          }
                        }}
                      />
                      <label htmlFor="enable-cash" className="text-sm font-medium cursor-pointer">
                        Enable Cash Reward (₹)
                      </label>
                    </div>

                    {enableCash && (
                      <div className="space-y-2 pl-6 pt-1">
                        <div className="flex items-center gap-2">
                          <Checkbox
                            id="cash-var"
                            checked={cashVariable}
                            onCheckedChange={(val) => {
                              setCashVariable(Boolean(val));
                              if (val) setCashAmount("");
                            }}
                          />
                          <label htmlFor="cash-var" className="text-xs text-muted-foreground cursor-pointer">
                            Performance-evaluated (Admin sets amount on completion)
                          </label>
                        </div>
                        {!cashVariable && (
                          <Input
                            type="number"
                            placeholder="Fixed amount (e.g. 500)"
                            value={cashAmount}
                            onChange={(e) => setCashAmount(e.target.value)}
                            min={1}
                            required={enableCash && !cashVariable}
                          />
                        )}
                      </div>
                    )}
                  </div>

                  <div className="space-y-3 rounded-md border p-3 bg-background">
                    <div className="flex items-center gap-2">
                      <Checkbox
                        id="enable-pts"
                        checked={enablePoints}
                        onCheckedChange={(val) => {
                          setEnablePoints(Boolean(val));
                          if (!val) setPointsAmount("");
                        }}
                      />
                      <label htmlFor="enable-pts" className="text-sm font-medium cursor-pointer">
                        Enable Performance Points
                      </label>
                    </div>

                    {enablePoints && (
                      <div className="pl-6 pt-1">
                        <Input
                          type="number"
                          placeholder="Points awarded (e.g. 100)"
                          value={pointsAmount}
                          onChange={(e) => setPointsAmount(e.target.value)}
                          min={1}
                          required={enablePoints}
                        />
                      </div>
                    )}
                  </div>
                </div>
              </div>

              {/* Geographical Coverage & Slots */}
              <div className="grid gap-6 md:grid-cols-2">
                <FormField id="job-panchayath" label="Panchayath coverage">
                  <Select value={selectedPanchayath} onValueChange={setSelectedPanchayath}>
                    <SelectTrigger id="job-panchayath">
                      <SelectValue placeholder="Choose coverage" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="all">🌐 All Panchayaths (Global)</SelectItem>
                      {activePanchayaths.map((p) => (
                        <SelectItem key={p.id} value={p.id}>
                          {p.name} ({p.district})
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </FormField>

                <FormField id="job-ward" label="Ward coverage">
                  <Select
                    value={selectedWard}
                    onValueChange={setSelectedWard}
                    disabled={selectedPanchayath === "all" || loadingWards}
                  >
                    <SelectTrigger id="job-ward">
                      <SelectValue
                        placeholder={
                          selectedPanchayath === "all"
                            ? "All Wards (Global)"
                            : loadingWards
                              ? "Loading…"
                              : "Choose a ward"
                        }
                      />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="all">📍 All Wards (Entire Selected Panchayath)</SelectItem>
                      {panchayathWards.map((w) => (
                        <SelectItem key={w.id} value={w.id}>
                          Ward {w.ward_number}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </FormField>
              </div>

              <div className="max-w-xs">
                <FormField id="job-slots" label="Available slots count">
                  <Input id="job-slots" name="available_slots" type="number" min="1" defaultValue="1" required />
                </FormField>
              </div>

              <div className="flex justify-end gap-3 pt-4 border-t">
                <Button type="button" variant="outline" onClick={() => setIsCreateOpen(false)}>
                  Cancel
                </Button>
                <Button
                  type="submit"
                  disabled={
                    busy || (jobTargetType === "category" ? selectedCategories.length === 0 : !selectedDepartmentId)
                  }
                >
                  {busy ? "Creating job…" : "Create Job"}
                </Button>
              </div>
            </form>
          </Card>
        </section>
      )}

      {/* Jobs Tabs & Table Section */}
      <section aria-labelledby="jobs-table-heading" className="space-y-4">
        <Tabs
          value={jobsTab}
          onValueChange={(val) => setJobsTab(val as "active" | "completed" | "all")}
          className="w-full"
        >
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
            <TabsList className="grid grid-cols-3 w-full sm:w-[420px]">
              <TabsTrigger value="active" className="gap-2">
                Active Jobs
                <Badge variant="secondary" className="px-1.5 py-0 text-[11px]">
                  {activeJobs.length}
                </Badge>
              </TabsTrigger>
              <TabsTrigger value="completed" className="gap-2">
                Completed
                <Badge variant="secondary" className="px-1.5 py-0 text-[11px]">
                  {completedJobs.length}
                </Badge>
              </TabsTrigger>
              <TabsTrigger value="all" className="gap-2">
                All Jobs
                <Badge variant="secondary" className="px-1.5 py-0 text-[11px]">
                  {jobs.length}
                </Badge>
              </TabsTrigger>
            </TabsList>

            <span className="text-xs text-muted-foreground">
              Showing <strong>{displayedJobs.length}</strong> {jobsTab} positions
            </span>
          </div>

          <TabsContent value={jobsTab} className="mt-4">
            <div className="space-y-3">
              {displayedJobs.length === 0 ? (
                <Card className="p-8 text-center border-dashed">
                  <p className="text-sm text-muted-foreground">
                    {jobsTab === "completed"
                      ? "No completed jobs yet. Jobs marked as completed will appear here."
                      : jobsTab === "active"
                        ? "No active jobs. Click '+ Create a staff job' above to post a new position."
                        : "No jobs created yet."}
                  </p>
                </Card>
              ) : (
                displayedJobs.map((job) => (
                  <JobCard
                    key={job.id}
                    job={job}
                    busy={busy}
                    onChange={(jobId, nextStatus) => void changeStatus(jobId, nextStatus)}
                    onComplete={(jobId) => void changeStatus(jobId, "completed")}
                    onSelect={(selected) => setSelectedJob(selected)}
                    onEdit={(toEdit) => setEditingJob(toEdit)}
                  />
                ))
              )}
            </div>
          </TabsContent>
        </Tabs>
      </section>

      <JobDetailDialog
        job={selectedJob}
        onClose={() => setSelectedJob(null)}
        busy={busy}
        onStatusChange={(jobId, nextStatus) => void changeStatus(jobId, nextStatus)}
        onComplete={(jobId) => void changeStatus(jobId, "completed")}
        onApproveReward={handleApproveReward}
        onEdit={(toEdit) => setEditingJob(toEdit)}
      />

      <JobEditDialog
        job={editingJob}
        onClose={() => setEditingJob(null)}
        activeCategories={activeCategories}
        activePanchayaths={activePanchayaths}
        locations={locations}
        departments={departments}
        onSuccess={async () => {
          await queryClient.invalidateQueries({ queryKey: adminJobsQueryOptions.queryKey });
          setNotice("Job updated successfully.");
        }}
      />
    </>
  );
}

