import { z } from "zod";
import type { JobStatus } from "./jobs.types";

function isCalendarDate(value: string) {
  const date = new Date(`${value}T00:00:00.000Z`);
  return Number.isFinite(date.getTime()) && date.toISOString().slice(0, 10) === value;
}

const calendarDateSchema = z.string().refine(isCalendarDate, "Enter a valid date.");
const jobContactSchema = z.object({
  name: z.string().trim().min(2, "Enter a contact person.").max(120),
  phone: z.string().trim().regex(/^\d{10}$/, "Each contact phone number must be exactly 10 digits."),
});

const contactsSchema = z.array(jobContactSchema).min(1, "Add at least one contact person.");

export const jobCreateSchema = z
  .object({
    title: z.string().trim().min(2, "Enter a job title.").max(150),
    short_description: z.string().trim().min(2, "Enter a short description.").max(500),
    job_explanation: z.string().trim().min(2, "Enter the full job explanation.").max(5000),
    contacts: contactsSchema,
    category_ids: z.array(z.string().uuid()).default([]),
    department_id: z.string().uuid().nullable().optional().or(z.literal("")).transform((v) => (v ? v : null)),
    start_date: calendarDateSchema,
    end_date: calendarDateSchema,
    panchayath_id: z.string().uuid().nullable().optional(),
    ward_id: z.string().uuid().nullable().optional(),
    available_slots: z.coerce.number().int().min(1, "Provide at least one staff slot."),
    cash_reward_amount: z.coerce.number().min(0).nullable().optional(),
    cash_reward_variable: z.boolean().default(false),
    points_reward: z.coerce.number().int().min(0).default(0),
  })
  .refine((value) => Boolean(value.department_id) || value.category_ids.length > 0, {
    path: ["category_ids"],
    message: "Choose at least one job category or select a department.",
  })
  .refine((value) => new Set(value.category_ids).size === value.category_ids.length, {
    path: ["category_ids"],
    message: "Remove duplicate categories.",
  })
  .refine((value) => value.end_date >= value.start_date, {
    path: ["end_date"],
    message: "End date must be on or after the start date.",
  })
  .refine((value) => Boolean(value.panchayath_id) || !value.ward_id, {
    path: ["ward_id"],
    message: "Choose all wards when the job covers all panchayaths.",
  });


export const jobUpdateSchema = z
  .object({
    job_id: z.string().uuid(),
    title: z.string().trim().min(2, "Enter a job title.").max(150),
    short_description: z.string().trim().min(2, "Enter a short description.").max(500),
    job_explanation: z.string().trim().min(2, "Enter the full job explanation.").max(5000),
    contacts: contactsSchema,
    category_ids: z.array(z.string().uuid()).default([]),
    department_id: z.string().uuid().nullable().optional().or(z.literal("")).transform((v) => (v ? v : null)),
    start_date: calendarDateSchema,
    end_date: calendarDateSchema,
    panchayath_id: z.string().uuid().nullable().optional(),
    ward_id: z.string().uuid().nullable().optional(),
    available_slots: z.coerce.number().int().min(1, "Provide at least one staff slot."),
    cash_reward_amount: z.coerce.number().min(0).nullable().optional(),
    cash_reward_variable: z.boolean().default(false),
    points_reward: z.coerce.number().int().min(0).default(0),
  })
  .refine((value) => Boolean(value.department_id) || value.category_ids.length > 0, {
    path: ["category_ids"],
    message: "Choose at least one job category or select a department.",
  })
  .refine((value) => new Set(value.category_ids).size === value.category_ids.length, {
    path: ["category_ids"],
    message: "Remove duplicate categories.",
  })
  .refine((value) => value.end_date >= value.start_date, {
    path: ["end_date"],
    message: "End date must be on or after the start date.",
  })
  .refine((value) => Boolean(value.panchayath_id) || !value.ward_id, {
    path: ["ward_id"],
    message: "Choose all wards when the job covers all panchayaths.",
  });

export const jobStatusSchema = z.object({
  job_id: z.string().uuid(),
  status: z.enum(["open", "locked", "closed", "completed"] satisfies [JobStatus, ...JobStatus[]]),
});


export const claimJobSchema = z.object({ job_id: z.string().uuid() });

export type JobCreateInput = z.infer<typeof jobCreateSchema>;
export type JobUpdateInput = z.infer<typeof jobUpdateSchema>;
